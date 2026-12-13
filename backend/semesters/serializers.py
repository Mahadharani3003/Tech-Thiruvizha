from rest_framework import serializers
from .models import PlatformSetting, Semester


class SemesterSerializer(serializers.ModelSerializer):
    class Meta:
        model = Semester
        fields = [
            'id',
            'name',
            'code',
            'start_date',
            'end_date',
            'submission_deadline',
            'is_active',
            'is_archived',
            'created_at',
            'updated_at',
        ]

    def validate(self, attrs):
        start = attrs.get('start_date', getattr(self.instance, 'start_date', None))
        end = attrs.get('end_date', getattr(self.instance, 'end_date', None))
        deadline = attrs.get('submission_deadline', getattr(self.instance, 'submission_deadline', None))
        if start and end and end < start:
            raise serializers.ValidationError({'end_date': 'End date must be on or after start date.'})
        if start and end and deadline and (deadline < start or deadline > end):
            raise serializers.ValidationError({'submission_deadline': 'Submission deadline must fall within semester dates.'})
        return attrs


class PlatformSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlatformSetting
        fields = [
            'id',
            'institution_name',
            'initiative_title',
            'require_strict_geotag_exif',
            'allow_student_submissions',
            'max_upload_size_mb',
            'updated_at',
        ]
