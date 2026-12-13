import hashlib
import re
from decimal import Decimal
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from PIL import Image, ExifTags
from rest_framework.exceptions import ValidationError

from accounts.models import Notification
from scoring.services import calculate_submission_points
from semesters.models import PlatformSetting
from .models import (
    AchievementSubmission,
    AuditLog,
    StudentPoints,
    VerificationHistory,
)

ALLOWED_IMAGE_EXTENSIONS = {'jpg', 'jpeg', 'png'}


def normalize_event_name(name: str) -> str:
    cleaned = re.sub(r'[^a-z0-9\s]', ' ', (name or '').lower())
    return re.sub(r'\s+', ' ', cleaned).strip()


def _dms_to_decimal(dms, ref: str) -> Decimal | None:
    try:
        def _to_float(v):
            if hasattr(v, 'numerator') and hasattr(v, 'denominator'):
                return float(v.numerator) / float(v.denominator) if v.denominator else 0.0
            if isinstance(v, tuple) and len(v) == 2:
                return float(v[0]) / float(v[1]) if v[1] else 0.0
            return float(v)

        deg = _to_float(dms[0])
        minutes = _to_float(dms[1])
        seconds = _to_float(dms[2])
        decimal_val = deg + (minutes / 60.0) + (seconds / 3600.0)
        if str(ref).upper() in ('S', 'W'):
            decimal_val = -decimal_val
        return Decimal(str(round(decimal_val, 6)))
    except Exception:
        return None


def extract_gps_from_image(image_file) -> tuple[Decimal | None, Decimal | None]:
    """Extract GPS latitude & longitude from EXIF metadata using Pillow."""
    image_file.seek(0)
    try:
        with Image.open(image_file) as img:
            exif = img.getexif()
            gps_ifd = {}
            if exif:
                try:
                    gps_ifd = exif.get_ifd(0x8825) or {}
                except Exception:
                    gps_ifd = {}
            if not gps_ifd and hasattr(img, '_getexif'):
                raw_exif = img._getexif() or {}
                for tag_id, val in raw_exif.items():
                    if ExifTags.TAGS.get(tag_id) == 'GPSInfo' and isinstance(val, dict):
                        gps_ifd = val
                        break

            if not gps_ifd:
                return None, None

            lat = gps_ifd.get(2)
            lat_ref = gps_ifd.get(1, 'N')
            lon = gps_ifd.get(4)
            lon_ref = gps_ifd.get(3, 'E')
            if lat and lon:
                return _dms_to_decimal(lat, lat_ref), _dms_to_decimal(lon, lon_ref)
    except Exception:
        return None, None
    finally:
        image_file.seek(0)
    return None, None


def validate_uploaded_image(file_obj, field_label: str, is_geotag: bool = False) -> dict:
    """Validate extension, file size, Pillow image integrity, SHA-256, and optional EXIF GPS."""
    setting = PlatformSetting.get_solo()
    max_bytes = setting.max_upload_size_mb * 1024 * 1024

    ext = file_obj.name.rsplit('.', 1)[-1].lower() if '.' in file_obj.name else ''
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError({field_label: f'Invalid file format ".{ext}". Only JPG, JPEG, and PNG files are allowed.'})

    if file_obj.size > max_bytes:
        raise ValidationError({field_label: f'File size exceeds maximum limit of {setting.max_upload_size_mb} MB.'})

    file_obj.seek(0)
    try:
        with Image.open(file_obj) as img:
            img.verify()
    except Exception:
        raise ValidationError({field_label: 'Uploaded file is not a valid or readable image.'})

    file_obj.seek(0)
    sha256_hash = hashlib.sha256()
    for chunk in iter(lambda: file_obj.read(8192), b''):
        sha256_hash.update(chunk)
    digest = sha256_hash.hexdigest()
    file_obj.seek(0)

    lat, lon = None, None
    exif_verified = False
    if is_geotag:
        lat, lon = extract_gps_from_image(file_obj)
        exif_verified = lat is not None and lon is not None
        if setting.require_strict_geotag_exif and not exif_verified:
            raise ValidationError({
                field_label: (
                    'Geotagged photograph must contain verifiable EXIF GPS location metadata '
                    '(latitude & longitude). Please upload an original camera geotagged JPG/JPEG photo.'
                )
            })

    return {
        'sha256': digest,
        'latitude': lat,
        'longitude': lon,
        'exif_verified': exif_verified,
    }


def check_duplicate_submission(
    student,
    event_name: str,
    event_date,
    event_category,
    certificate_sha256: str = '',
    exclude_id: int | None = None,
) -> tuple[AchievementSubmission | None, str]:
    """
    Prevent exact duplicate submissions by the same student and flag suspected duplicates for admin review.
    """
    norm_name = normalize_event_name(event_name)
    base_qs = AchievementSubmission.objects.all()
    if exclude_id:
        base_qs = base_qs.exclude(pk=exclude_id)

    # Exact duplicate by same student (non-rejected)
    exact_dup = base_qs.filter(
        student=student,
        normalized_event_name=norm_name,
        event_date=event_date,
        event_category=event_category,
    ).exclude(status=AchievementSubmission.Status.REJECTED).first()
    if exact_dup:
        raise ValidationError({
            'non_field_errors': [
                f'Duplicate submission detected: You have already submitted "{exact_dup.event_name}" '
                f'for this date and category (ID: {exact_dup.submission_uid}).'
            ]
        })

    # Suspected duplicate by same certificate SHA-256 hash
    if certificate_sha256:
        hash_match = base_qs.filter(certificate_sha256=certificate_sha256).exclude(
            status=AchievementSubmission.Status.REJECTED
        ).first()
        if hash_match:
            return hash_match, f'Matching certificate file hash with {hash_match.submission_uid} ({hash_match.student.roll_number}).'

    # Suspected duplicate by same student on same date & category
    same_day_match = base_qs.filter(
        student=student,
        event_date=event_date,
        event_category=event_category,
    ).exclude(status=AchievementSubmission.Status.REJECTED).first()
    if same_day_match:
        return same_day_match, f'Same student submitted another {event_category.name} achievement on {event_date} ({same_day_match.submission_uid}).'

    return None, ''


def generate_submission_uid(semester) -> str:
    import uuid
    prefix = f'TT1-{timezone.now().year}'
    last = AchievementSubmission.objects.filter(submission_uid__startswith=prefix).order_by('-id').first()
    seq = 1
    if last:
        try:
            parts = last.submission_uid.split('-')
            seq = int(parts[2]) + 1
        except (IndexError, ValueError):
            seq = AchievementSubmission.objects.count() + 1
    candidate = f'{prefix}-{seq:05d}'
    if AchievementSubmission.objects.filter(submission_uid=candidate).exists():
        candidate = f'{prefix}-{seq:05d}-{uuid.uuid4().hex[:4].upper()}'
    return candidate


@transaction.atomic
def approve_submission(submission_id: int, admin_user, remarks: str = '') -> AchievementSubmission:
    """Atomically approve a submission, calculate points, update ledger, audit log, and notify student."""
    submission = (
        AchievementSubmission.objects.select_for_update()
        .select_related('student__user', 'semester', 'event_category')
        .get(pk=submission_id)
    )

    if submission.status == AchievementSubmission.Status.APPROVED:
        raise ValidationError('This submission has already been approved.')
    if submission.status == AchievementSubmission.Status.REJECTED:
        raise ValidationError('Rejected submissions cannot be approved directly.')
    if StudentPoints.objects.filter(submission=submission).exists():
        raise ValidationError('Points have already been allocated for this submission.')

    calc = calculate_submission_points(submission)
    now = timezone.now()

    StudentPoints.objects.create(
        student=submission.student,
        semester=submission.semester,
        submission=submission,
        points_rule=calc['points_rule'],
        base_points=calc['base_points'],
        place_applied_points=calc['place_applied_points'],
        bonus_points=calc['bonus_points'],
        deduction_points=calc['deduction_points'],
        final_points=calc['final_points'],
        calculation_breakdown=calc['calculation_breakdown'],
        awarded_at=now,
    )

    submission.status = AchievementSubmission.Status.APPROVED
    submission.points_awarded = calc['final_points']
    submission.scoring_rule = calc['points_rule']
    submission.admin_remarks = remarks.strip()
    submission.verified_by = admin_user
    submission.verified_at = now
    submission.save()

    VerificationHistory.objects.create(
        submission=submission,
        action=VerificationHistory.Action.APPROVED,
        performed_by=admin_user,
        remarks=remarks.strip() or 'Verified and approved by SRC Admin.',
        points_snapshot=calc['final_points'],
    )

    AuditLog.objects.create(
        actor=admin_user,
        action='SUBMISSION_APPROVED',
        target_type='AchievementSubmission',
        target_id=submission.submission_uid,
        description=f'Approved {submission.submission_uid} for {submission.student.roll_number} (+{calc["final_points"]} pts).',
        metadata={'points_awarded': calc['final_points'], 'rule_version': calc['points_rule'].version},
    )

    Notification.objects.create(
        recipient=submission.student.user,
        title=f'Achievement Approved: {submission.event_name}',
        message=f'Your submission ({submission.submission_uid}) was approved! You earned {calc["final_points"]} points.',
        notification_type=Notification.NotificationType.APPROVED,
        related_submission_id=submission.id,
    )
    return submission


@transaction.atomic
def reject_submission(submission_id: int, admin_user, remarks: str) -> AchievementSubmission:
    if not (remarks or '').strip():
        raise ValidationError({'remarks': 'A rejection reason is mandatory.'})

    submission = (
        AchievementSubmission.objects.select_for_update()
        .select_related('student__user')
        .get(pk=submission_id)
    )
    if submission.status == AchievementSubmission.Status.APPROVED:
        raise ValidationError('Already approved submissions cannot be rejected without revoking points.')

    now = timezone.now()
    submission.status = AchievementSubmission.Status.REJECTED
    submission.points_awarded = 0
    submission.admin_remarks = remarks.strip()
    submission.verified_by = admin_user
    submission.verified_at = now
    submission.save()

    VerificationHistory.objects.create(
        submission=submission,
        action=VerificationHistory.Action.REJECTED,
        performed_by=admin_user,
        remarks=remarks.strip(),
        points_snapshot=0,
    )

    AuditLog.objects.create(
        actor=admin_user,
        action='SUBMISSION_REJECTED',
        target_type='AchievementSubmission',
        target_id=submission.submission_uid,
        description=f'Rejected {submission.submission_uid} for {submission.student.roll_number}. Reason: {remarks.strip()}',
    )

    Notification.objects.create(
        recipient=submission.student.user,
        title=f'Submission Rejected: {submission.event_name}',
        message=f'Your submission ({submission.submission_uid}) was rejected. Reason: {remarks.strip()}',
        notification_type=Notification.NotificationType.REJECTED,
        related_submission_id=submission.id,
    )
    return submission


@transaction.atomic
def request_resubmission(submission_id: int, admin_user, remarks: str) -> AchievementSubmission:
    if not (remarks or '').strip():
        raise ValidationError({'remarks': 'Remarks explaining required changes are mandatory.'})

    submission = (
        AchievementSubmission.objects.select_for_update()
        .select_related('student__user')
        .get(pk=submission_id)
    )
    if submission.status == AchievementSubmission.Status.APPROVED:
        raise ValidationError('Approved submissions cannot be sent back for resubmission.')

    now = timezone.now()
    submission.status = AchievementSubmission.Status.RESUBMISSION_REQUIRED
    submission.points_awarded = 0
    submission.admin_remarks = remarks.strip()
    submission.verified_by = admin_user
    submission.verified_at = now
    submission.save()

    VerificationHistory.objects.create(
        submission=submission,
        action=VerificationHistory.Action.RESUBMISSION_REQUESTED,
        performed_by=admin_user,
        remarks=remarks.strip(),
        points_snapshot=0,
    )

    AuditLog.objects.create(
        actor=admin_user,
        action='SUBMISSION_RESUBMISSION_REQUESTED',
        target_type='AchievementSubmission',
        target_id=submission.submission_uid,
        description=f'Requested resubmission for {submission.submission_uid}. Remarks: {remarks.strip()}',
    )

    Notification.objects.create(
        recipient=submission.student.user,
        title=f'Resubmission Required: {submission.event_name}',
        message=f'Please update and resubmit {submission.submission_uid}. Remarks: {remarks.strip()}',
        notification_type=Notification.NotificationType.RESUBMISSION,
        related_submission_id=submission.id,
    )
    return submission
