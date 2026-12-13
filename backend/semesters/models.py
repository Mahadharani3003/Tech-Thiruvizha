from django.db import models


class Semester(models.Model):
    """Academic semester configuration governing active submissions and rankings."""

    name = models.CharField(max_length=120, unique=True)
    code = models.CharField(max_length=32, unique=True)
    start_date = models.DateField()
    end_date = models.DateField()
    submission_deadline = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=False, db_index=True)
    is_archived = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-start_date']

    def __str__(self) -> str:
        return f'{self.name} ({self.code})'


class PlatformSetting(models.Model):
    """Singleton administrative settings for Tech Thiruvizha 1.0."""

    institution_name = models.CharField(
        max_length=200,
        default='Dr. Mahalingam College of Engineering and Technology',
    )
    initiative_title = models.CharField(
        max_length=120,
        default='TECH THIRUVIZHA 1.0',
    )
    require_strict_geotag_exif = models.BooleanField(default=True)
    allow_student_submissions = models.BooleanField(default=True)
    max_upload_size_mb = models.PositiveIntegerField(default=5)
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self) -> str:
        return self.initiative_title
