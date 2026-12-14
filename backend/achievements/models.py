from django.conf import settings
from django.db import models

from accounts.models import StudentProfile
from scoring.models import EventCategory, PointsRule
from semesters.models import Semester


class AchievementSubmission(models.Model):
    """Student technical achievement submission subject to SRC admin verification."""

    class ConductedByType(models.TextChoices):
        COLLEGE = 'COLLEGE', 'College'
        COMPANY = 'COMPANY', 'Company / Organization'

    class AchievementType(models.TextChoices):
        PARTICIPATION = 'PARTICIPATION', 'Participation'
        WINNING = 'WINNING', 'Winning'

    class PlaceChoices(models.TextChoices):
        FIRST = 'FIRST', '1st Prize'
        SECOND = 'SECOND', '2nd Prize'
        THIRD = 'THIRD', '3rd Prize'
        OTHERS = 'OTHERS', 'Others'
        NA = 'NA', 'Not Applicable'

    class EventMode(models.TextChoices):
        ONLINE = 'ONLINE', 'Online'
        OFFLINE = 'OFFLINE', 'Offline'

    class LocationScope(models.TextChoices):
        WITHIN_TN = 'WITHIN_TN', 'Within Tamil Nadu'
        OUTSIDE_TN = 'OUTSIDE_TN', 'Outside Tamil Nadu'

    class Status(models.TextChoices):
        PENDING = 'PENDING', 'Pending Verification'
        APPROVED = 'APPROVED', 'Approved'
        REJECTED = 'REJECTED', 'Rejected'
        RESUBMISSION_REQUIRED = 'RESUBMISSION_REQUIRED', 'Resubmission Required'

    submission_uid = models.CharField(max_length=32, unique=True, db_index=True)
    student = models.ForeignKey(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name='submissions',
    )
    semester = models.ForeignKey(
        Semester,
        on_delete=models.PROTECT,
        related_name='submissions',
    )
    contact_number_at_submission = models.CharField(max_length=20)

    event_name = models.CharField(max_length=255)
    normalized_event_name = models.CharField(max_length=255, db_index=True)
    conducted_by_type = models.CharField(max_length=16, choices=ConductedByType.choices)
    organizer_name = models.CharField(max_length=255)
    event_date = models.DateField(db_index=True)
    event_category = models.ForeignKey(
        EventCategory,
        on_delete=models.PROTECT,
        related_name='submissions',
    )
    achievement_type = models.CharField(max_length=20, choices=AchievementType.choices)
    place = models.CharField(max_length=16, choices=PlaceChoices.choices, default=PlaceChoices.NA)
    other_achievement_details = models.CharField(max_length=300, blank=True, default='')

    event_mode = models.CharField(max_length=16, choices=EventMode.choices)
    has_preliminary_rounds = models.BooleanField(default=False)
    preliminary_rounds_count = models.PositiveIntegerField(null=True, blank=True)
    preliminary_rounds_description = models.CharField(max_length=500, blank=True, default='')

    location_scope = models.CharField(max_length=16, choices=LocationScope.choices)
    exact_location = models.CharField(max_length=255)

    certificate_file = models.FileField(upload_to='certificates/%Y/%m/', max_length=500)
    certificate_sha256 = models.CharField(max_length=64, blank=True, default='', db_index=True)
    geotag_photo = models.FileField(upload_to='geotags/%Y/%m/', max_length=500, null=True, blank=True)
    geotag_latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    geotag_longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    geotag_exif_verified = models.BooleanField(default=False)

    declaration_accepted = models.BooleanField(default=False)
    status = models.CharField(
        max_length=28,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    points_awarded = models.PositiveIntegerField(default=0)
    scoring_rule = models.ForeignKey(
        PointsRule,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='submissions',
    )
    admin_remarks = models.TextField(blank=True, default='')
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='verified_submissions',
    )
    verified_at = models.DateTimeField(null=True, blank=True, db_index=True)

    suspected_duplicate_of = models.ForeignKey(
        'self',
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='suspected_duplicates',
    )
    duplicate_flag_reason = models.CharField(max_length=255, blank=True, default='')

    submitted_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-submitted_at']
        indexes = [
            models.Index(fields=['semester', 'status', 'verified_at']),
            models.Index(fields=['student', 'semester', 'status']),
            models.Index(fields=['event_category', 'status']),
        ]

    def __str__(self) -> str:
        return f'{self.submission_uid} | {self.student.roll_number} | {self.event_name}'


class StudentPoints(models.Model):
    """Immutable ledger of approved points tied 1-to-1 to a verified submission."""

    student = models.ForeignKey(
        StudentProfile,
        on_delete=models.CASCADE,
        related_name='point_records',
    )
    semester = models.ForeignKey(
        Semester,
        on_delete=models.PROTECT,
        related_name='point_records',
    )
    submission = models.OneToOneField(
        AchievementSubmission,
        on_delete=models.CASCADE,
        related_name='point_record',
    )
    points_rule = models.ForeignKey(
        PointsRule,
        on_delete=models.PROTECT,
        related_name='point_records',
    )
    base_points = models.PositiveIntegerField()
    place_applied_points = models.DecimalField(max_digits=10, decimal_places=2)
    bonus_points = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    deduction_points = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    final_points = models.PositiveIntegerField()
    calculation_breakdown = models.JSONField(default=dict)
    awarded_at = models.DateTimeField(db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-awarded_at']
        indexes = [
            models.Index(fields=['semester', 'awarded_at']),
            models.Index(fields=['student', 'semester']),
        ]

    def __str__(self) -> str:
        return f'{self.student.roll_number} -> {self.final_points} pts ({self.submission.submission_uid})'


class VerificationHistory(models.Model):
    """Audit trail of submission lifecycle and verification actions."""

    class Action(models.TextChoices):
        SUBMITTED = 'SUBMITTED', 'Submitted'
        EDITED = 'EDITED', 'Edited'
        APPROVED = 'APPROVED', 'Approved'
        REJECTED = 'REJECTED', 'Rejected'
        RESUBMISSION_REQUESTED = 'RESUBMISSION_REQUESTED', 'Resubmission Requested'
        RESUBMITTED = 'RESUBMITTED', 'Resubmitted'
        POINTS_RECALCULATED = 'POINTS_RECALCULATED', 'Points Recalculated'

    submission = models.ForeignKey(
        AchievementSubmission,
        on_delete=models.CASCADE,
        related_name='verification_history',
    )
    action = models.CharField(max_length=32, choices=Action.choices)
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        on_delete=models.SET_NULL,
        related_name='verification_actions',
    )
    remarks = models.TextField(blank=True, default='')
    points_snapshot = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self) -> str:
        return f'{self.submission.submission_uid} - {self.action}'


class AuditLog(models.Model):
    """System-wide audit log for all administrative actions, rule changes, and verifications."""

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='audit_logs',
    )
    action = models.CharField(max_length=100, db_index=True)
    target_type = models.CharField(max_length=80)
    target_id = models.CharField(max_length=80, blank=True, default='')
    description = models.TextField()
    metadata = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self) -> str:
        return f'[{self.created_at}] {self.action}: {self.target_type}({self.target_id})'


class TieResolution(models.Model):
    """Optional admin tie-break override when automatic tie-breakers remain tied."""

    semester = models.ForeignKey(Semester, on_delete=models.CASCADE, related_name='tie_resolutions')
    year_of_study = models.CharField(max_length=20)
    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name='tie_resolutions')
    priority_order = models.PositiveIntegerField(default=0)
    notes = models.TextField(blank=True, default='')
    resolved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        on_delete=models.SET_NULL,
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('semester', 'student')
        ordering = ['priority_order', 'student__roll_number']
