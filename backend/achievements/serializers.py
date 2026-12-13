import re
from django.utils import timezone
from rest_framework import serializers

from scoring.models import EventCategory
from scoring.services import calculate_submission_points
from semesters.models import PlatformSetting, Semester
from .models import AchievementSubmission, AuditLog, VerificationHistory
from .services import (
    check_duplicate_submission,
    generate_submission_uid,
    normalize_event_name,
    validate_uploaded_image,
)


class VerificationHistorySerializer(serializers.ModelSerializer):
    performed_by_username = serializers.CharField(source='performed_by.username', read_only=True, default='')

    class Meta:
        model = VerificationHistory
        fields = ['id', 'action', 'performed_by_username', 'remarks', 'points_snapshot', 'created_at']


class StudentSubmissionSerializer(serializers.ModelSerializer):
    event_category_name = serializers.CharField(source='event_category.name', read_only=True)
    semester_name = serializers.CharField(source='semester.name', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    achievement_type_display = serializers.CharField(source='get_achievement_type_display', read_only=True)
    place_display = serializers.CharField(source='get_place_display', read_only=True)
    event_mode_display = serializers.CharField(source='get_event_mode_display', read_only=True)
    conducted_by_display = serializers.CharField(source='get_conducted_by_type_display', read_only=True)
    location_scope_display = serializers.CharField(source='get_location_scope_display', read_only=True)
    certificate_url = serializers.SerializerMethodField()
    geotag_url = serializers.SerializerMethodField()
    verification_history = VerificationHistorySerializer(many=True, read_only=True)

    class Meta:
        model = AchievementSubmission
        fields = [
            'id',
            'submission_uid',
            'semester',
            'semester_name',
            'contact_number_at_submission',
            'event_name',
            'conducted_by_type',
            'conducted_by_display',
            'organizer_name',
            'event_date',
            'event_category',
            'event_category_name',
            'achievement_type',
            'achievement_type_display',
            'place',
            'place_display',
            'other_achievement_details',
            'event_mode',
            'event_mode_display',
            'has_preliminary_rounds',
            'preliminary_rounds_count',
            'preliminary_rounds_description',
            'location_scope',
            'location_scope_display',
            'exact_location',
            'certificate_url',
            'geotag_url',
            'geotag_latitude',
            'geotag_longitude',
            'geotag_exif_verified',
            'declaration_accepted',
            'status',
            'status_display',
            'points_awarded',
            'admin_remarks',
            'verified_at',
            'submitted_at',
            'updated_at',
            'verification_history',
        ]

    def get_certificate_url(self, obj):
        request = self.context.get('request')
        if obj.certificate_file and request:
            return request.build_absolute_uri(obj.certificate_file.url)
        return obj.certificate_file.url if obj.certificate_file else None

    def get_geotag_url(self, obj):
        request = self.context.get('request')
        if obj.geotag_photo and request:
            return request.build_absolute_uri(obj.geotag_photo.url)
        return obj.geotag_photo.url if obj.geotag_photo else None


class StudentSubmissionWriteSerializer(serializers.ModelSerializer):
    """Validates all business rules and file uploads on Student submission create/edit."""

    certificate_file = serializers.FileField(required=False, allow_null=True)
    geotag_photo = serializers.FileField(required=False, allow_null=True)

    class Meta:
        model = AchievementSubmission
        fields = [
            'contact_number_at_submission',
            'event_name',
            'conducted_by_type',
            'organizer_name',
            'event_date',
            'event_category',
            'achievement_type',
            'place',
            'other_achievement_details',
            'event_mode',
            'has_preliminary_rounds',
            'preliminary_rounds_count',
            'preliminary_rounds_description',
            'location_scope',
            'exact_location',
            'certificate_file',
            'geotag_photo',
            'declaration_accepted',
        ]

    def validate_contact_number_at_submission(self, value):
        cleaned = (value or '').strip()
        if not re.match(r'^[0-9+\-\s]{7,20}$', cleaned):
            raise serializers.ValidationError('Please enter a valid contact number (7-20 digits).')
        return cleaned

    def validate(self, attrs):
        instance = self.instance
        student = self.context['student']
        setting = PlatformSetting.get_solo()

        if not setting.allow_student_submissions:
            raise serializers.ValidationError('Student submissions are currently paused by SRC Admin.')

        semester = Semester.objects.filter(is_active=True).first()
        if not semester:
            raise serializers.ValidationError('No active semester is configured. Please contact SRC Admin.')

        today = timezone.localdate()
        if semester.submission_deadline and today > semester.submission_deadline:
            raise serializers.ValidationError(f'Submission deadline ({semester.submission_deadline}) for {semester.name} has passed.')

        event_date = attrs.get('event_date', getattr(instance, 'event_date', None))
        if event_date and (event_date < semester.start_date or event_date > semester.end_date):
            raise serializers.ValidationError({
                'event_date': f'Event date must fall within the active semester ({semester.start_date} to {semester.end_date}).'
            })

        achievement_type = attrs.get('achievement_type', getattr(instance, 'achievement_type', None))
        category = attrs.get('event_category', getattr(instance, 'event_category', None))
        place = attrs.get('place', getattr(instance, 'place', 'NA'))
        other_details = (attrs.get('other_achievement_details', getattr(instance, 'other_achievement_details', '')) or '').strip()

        if achievement_type == AchievementSubmission.AchievementType.PARTICIPATION:
            attrs['place'] = AchievementSubmission.PlaceChoices.NA
            attrs['other_achievement_details'] = ''
        elif achievement_type == AchievementSubmission.AchievementType.WINNING:
            if category and category.is_patent:
                # Approved Patent doesn't require 1st/2nd/3rd prize selection
                attrs['place'] = place if place in ('FIRST', 'NA') else 'NA'
            elif place not in ('FIRST', 'SECOND', 'THIRD', 'OTHERS'):
                raise serializers.ValidationError({'place': 'Please select a prize / place for a Winning achievement.'})
            if attrs.get('place', place) == 'OTHERS':
                if not other_details:
                    raise serializers.ValidationError({'other_achievement_details': 'Please specify the achievement details.'})
                if len(other_details) > 300:
                    raise serializers.ValidationError({'other_achievement_details': 'Maximum 300 characters allowed.'})

        has_prelim = attrs.get('has_preliminary_rounds', getattr(instance, 'has_preliminary_rounds', False))
        prelim_count = attrs.get('preliminary_rounds_count', getattr(instance, 'preliminary_rounds_count', None))
        prelim_desc = (attrs.get('preliminary_rounds_description', getattr(instance, 'preliminary_rounds_description', '')) or '').strip()

        if has_prelim:
            if not prelim_count or int(prelim_count) < 1:
                raise serializers.ValidationError({'preliminary_rounds_count': 'Enter the number of preliminary rounds (at least 1).'})
            if not prelim_desc:
                raise serializers.ValidationError({'preliminary_rounds_description': 'Provide a brief explanation of the preliminary rounds.'})
            if len(prelim_desc) > 500:
                raise serializers.ValidationError({'preliminary_rounds_description': 'Maximum 500 characters allowed.'})
        else:
            attrs['preliminary_rounds_count'] = None
            attrs['preliminary_rounds_description'] = ''

        declaration = attrs.get('declaration_accepted', getattr(instance, 'declaration_accepted', False))
        if not declaration:
            raise serializers.ValidationError({'declaration_accepted': 'You must confirm the authenticity declaration.'})

        # Validate certificate & geotag photo
        cert_file = attrs.get('certificate_file')
        if not instance and not cert_file:
            raise serializers.ValidationError({'certificate_file': 'Certificate photograph is mandatory.'})

        cert_meta = None
        if cert_file:
            cert_meta = validate_uploaded_image(cert_file, 'certificate_file', is_geotag=False)

        event_mode = attrs.get('event_mode', getattr(instance, 'event_mode', None))
        geotag_file = attrs.get('geotag_photo')
        existing_geotag = getattr(instance, 'geotag_photo', None)
        if event_mode == AchievementSubmission.EventMode.OFFLINE and not geotag_file and not existing_geotag:
            raise serializers.ValidationError({'geotag_photo': 'Geotagged event photograph is mandatory for Offline events.'})

        geotag_meta = None
        if geotag_file:
            geotag_meta = validate_uploaded_image(geotag_file, 'geotag_photo', is_geotag=True)

        # Duplicate check
        event_name = attrs.get('event_name', getattr(instance, 'event_name', ''))
        cert_hash = cert_meta['sha256'] if cert_meta else getattr(instance, 'certificate_sha256', '')
        suspected_dup, dup_reason = check_duplicate_submission(
            student=student,
            event_name=event_name,
            event_date=event_date,
            event_category=category,
            certificate_sha256=cert_hash,
            exclude_id=instance.id if instance else None,
        )

        attrs['_semester'] = semester
        attrs['_cert_meta'] = cert_meta
        attrs['_geotag_meta'] = geotag_meta
        attrs['_suspected_dup'] = suspected_dup
        attrs['_dup_reason'] = dup_reason
        return attrs

    def create(self, validated_data):
        student = self.context['student']
        semester = validated_data.pop('_semester')
        cert_meta = validated_data.pop('_cert_meta')
        geotag_meta = validated_data.pop('_geotag_meta')
        suspected_dup = validated_data.pop('_suspected_dup')
        dup_reason = validated_data.pop('_dup_reason')

        # Update student contact number on profile
        contact = validated_data['contact_number_at_submission']
        if contact and student.contact_number != contact:
            student.contact_number = contact
            student.save(update_fields=['contact_number', 'updated_at'])

        submission = AchievementSubmission.objects.create(
            submission_uid=generate_submission_uid(semester),
            student=student,
            semester=semester,
            normalized_event_name=normalize_event_name(validated_data['event_name']),
            certificate_sha256=cert_meta['sha256'] if cert_meta else '',
            geotag_latitude=geotag_meta['latitude'] if geotag_meta else None,
            geotag_longitude=geotag_meta['longitude'] if geotag_meta else None,
            geotag_exif_verified=geotag_meta['exif_verified'] if geotag_meta else False,
            suspected_duplicate_of=suspected_dup,
            duplicate_flag_reason=dup_reason,
            status=AchievementSubmission.Status.PENDING,
            points_awarded=0,
            **validated_data,
        )

        VerificationHistory.objects.create(
            submission=submission,
            action=VerificationHistory.Action.SUBMITTED,
            performed_by=student.user,
            remarks='Submitted by student for SRC verification.',
        )
        return submission

    def update(self, instance, validated_data):
        student = self.context['student']
        validated_data.pop('_semester', None)
        cert_meta = validated_data.pop('_cert_meta', None)
        geotag_meta = validated_data.pop('_geotag_meta', None)
        suspected_dup = validated_data.pop('_suspected_dup', None)
        dup_reason = validated_data.pop('_dup_reason', '')

        was_resubmission = instance.status == AchievementSubmission.Status.RESUBMISSION_REQUIRED

        for field, val in validated_data.items():
            setattr(instance, field, val)

        instance.normalized_event_name = normalize_event_name(instance.event_name)
        if cert_meta:
            instance.certificate_sha256 = cert_meta['sha256']
        if geotag_meta:
            instance.geotag_latitude = geotag_meta['latitude']
            instance.geotag_longitude = geotag_meta['longitude']
            instance.geotag_exif_verified = geotag_meta['exif_verified']
        if instance.event_mode == AchievementSubmission.EventMode.ONLINE and 'geotag_photo' not in validated_data:
            pass

        instance.suspected_duplicate_of = suspected_dup
        instance.duplicate_flag_reason = dup_reason
        instance.status = AchievementSubmission.Status.PENDING
        instance.points_awarded = 0
        instance.save()

        contact = validated_data.get('contact_number_at_submission')
        if contact and student.contact_number != contact:
            student.contact_number = contact
            student.save(update_fields=['contact_number', 'updated_at'])

        VerificationHistory.objects.create(
            submission=instance,
            action=(
                VerificationHistory.Action.RESUBMITTED
                if was_resubmission
                else VerificationHistory.Action.EDITED
            ),
            performed_by=student.user,
            remarks='Updated and resubmitted by student.' if was_resubmission else 'Pending submission edited by student.',
        )
        return instance


class AdminSubmissionSerializer(StudentSubmissionSerializer):
    student_id = serializers.IntegerField(source='student.id', read_only=True)
    student_name = serializers.CharField(source='student.full_name', read_only=True)
    roll_number = serializers.CharField(source='student.roll_number', read_only=True)
    department = serializers.CharField(source='student.department', read_only=True)
    department_code = serializers.CharField(source='student.department_code', read_only=True)
    year_of_study = serializers.CharField(source='student.year_of_study', read_only=True)
    verified_by_username = serializers.CharField(source='verified_by.username', read_only=True, default='')
    suspected_duplicate_uid = serializers.CharField(source='suspected_duplicate_of.submission_uid', read_only=True, default='')
    duplicate_flag_reason = serializers.CharField(read_only=True)
    points_preview = serializers.SerializerMethodField()

    class Meta(StudentSubmissionSerializer.Meta):
        fields = StudentSubmissionSerializer.Meta.fields + [
            'student_id',
            'student_name',
            'roll_number',
            'department',
            'department_code',
            'year_of_study',
            'verified_by_username',
            'suspected_duplicate_of',
            'suspected_duplicate_uid',
            'duplicate_flag_reason',
            'points_preview',
        ]

    def get_points_preview(self, obj):
        if hasattr(obj, 'point_record'):
            return obj.point_record.calculation_breakdown
        try:
            calc = calculate_submission_points(obj)
            return calc['calculation_breakdown']
        except Exception:
            return None


class AuditLogSerializer(serializers.ModelSerializer):
    actor_username = serializers.CharField(source='actor.username', read_only=True, default='System')

    class Meta:
        model = AuditLog
        fields = ['id', 'actor_username', 'action', 'target_type', 'target_id', 'description', 'metadata', 'created_at']
