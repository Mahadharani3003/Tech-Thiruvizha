from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Custom user model enforcing strict two-role access control (Admin / Student)."""

    class Role(models.TextChoices):
        ADMIN = 'ADMIN', 'Admin'
        STUDENT = 'STUDENT', 'Student'

    role = models.CharField(
        max_length=16,
        choices=Role.choices,
        default=Role.STUDENT,
        db_index=True,
    )
    must_change_password = models.BooleanField(default=True)

    @property
    def is_admin_role(self) -> bool:
        return self.role == self.Role.ADMIN

    @property
    def is_student_role(self) -> bool:
        return self.role == self.Role.STUDENT

    def __str__(self) -> str:
        return f'{self.username} ({self.role})'


class StudentProfile(models.Model):
    """Student institutional profile linked 1-to-1 with a Student User."""

    class YearChoices(models.TextChoices):
        FIRST = 'I Year', 'I Year'
        SECOND = 'II Year', 'II Year'
        THIRD = 'III Year', 'III Year'

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='student_profile',
    )
    roll_number = models.CharField(max_length=32, unique=True, db_index=True)
    full_name = models.CharField(max_length=150)
    department = models.CharField(max_length=150, db_index=True)
    department_code = models.CharField(max_length=20, blank=True, default='', db_index=True)
    year_of_study = models.CharField(
        max_length=20,
        choices=YearChoices.choices,
        db_index=True,
    )
    contact_number = models.CharField(max_length=20, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['roll_number']
        indexes = [
            models.Index(fields=['year_of_study', 'department_code']),
        ]

    def __str__(self) -> str:
        return f'{self.roll_number} - {self.full_name}'


class AdminProfile(models.Model):
    """SRC Admin profile linked 1-to-1 with an Admin User."""

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='admin_profile',
    )
    full_name = models.CharField(max_length=150)
    designation = models.CharField(max_length=120, default='SRC Coordinator')
    department = models.CharField(max_length=150, blank=True, default='Student Research Council')
    contact_number = models.CharField(max_length=20, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f'{self.full_name} ({self.designation})'


class Notification(models.Model):
    """In-app notifications for students and admins."""

    class NotificationType(models.TextChoices):
        APPROVED = 'APPROVED', 'Approved'
        REJECTED = 'REJECTED', 'Rejected'
        RESUBMISSION = 'RESUBMISSION', 'Resubmission Required'
        INFO = 'INFO', 'Information'

    recipient = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='notifications',
    )
    title = models.CharField(max_length=200)
    message = models.TextField()
    notification_type = models.CharField(
        max_length=24,
        choices=NotificationType.choices,
        default=NotificationType.INFO,
    )
    is_read = models.BooleanField(default=False, db_index=True)
    related_submission_id = models.IntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self) -> str:
        return f'{self.recipient.username}: {self.title}'
