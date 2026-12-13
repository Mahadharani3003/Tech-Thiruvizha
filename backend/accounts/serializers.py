import re
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from .models import AdminProfile, Notification, StudentProfile, User


class StudentProfileSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    is_active = serializers.BooleanField(source='user.is_active', read_only=True)
    must_change_password = serializers.BooleanField(source='user.must_change_password', read_only=True)

    class Meta:
        model = StudentProfile
        fields = [
            'id',
            'username',
            'roll_number',
            'full_name',
            'department',
            'department_code',
            'year_of_study',
            'contact_number',
            'is_active',
            'must_change_password',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'username', 'roll_number', 'full_name', 'department', 'department_code', 'year_of_study']


class StudentSelfUpdateSerializer(serializers.ModelSerializer):
    """Students may only update their contact number."""

    class Meta:
        model = StudentProfile
        fields = ['contact_number']

    def validate_contact_number(self, value):
        cleaned = value.strip()
        if cleaned and not re.match(r'^[0-9+\-\s]{7,20}$', cleaned):
            raise serializers.ValidationError('Enter a valid contact number (7-20 digits).')
        return cleaned


class AdminStudentCreateSerializer(serializers.Serializer):
    roll_number = serializers.CharField(max_length=32)
    full_name = serializers.CharField(max_length=150)
    department = serializers.CharField(max_length=150)
    department_code = serializers.CharField(max_length=20, required=False, allow_blank=True, default='')
    year_of_study = serializers.ChoiceField(choices=StudentProfile.YearChoices.choices)
    contact_number = serializers.CharField(max_length=20, required=False, allow_blank=True, default='')

    def validate_roll_number(self, value):
        roll = value.strip().upper()
        if StudentProfile.objects.filter(roll_number=roll).exists() or User.objects.filter(username=roll).exists():
            raise serializers.ValidationError(f'Student with roll number {roll} already exists.')
        return roll


class AdminStudentUpdateSerializer(serializers.ModelSerializer):
    is_active = serializers.BooleanField(required=False)

    class Meta:
        model = StudentProfile
        fields = ['full_name', 'department', 'department_code', 'year_of_study', 'contact_number', 'is_active']

    def update(self, instance, validated_data):
        is_active = validated_data.pop('is_active', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if is_active is not None:
            instance.user.is_active = is_active
            instance.user.save(update_fields=['is_active'])
        return instance


class AdminProfileSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)

    class Meta:
        model = AdminProfile
        fields = ['id', 'username', 'email', 'full_name', 'designation', 'department', 'contact_number']


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)

    def validate_new_password(self, value):
        validate_password(value, user=self.context.get('user'))
        return value


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ['id', 'title', 'message', 'notification_type', 'is_read', 'related_submission_id', 'created_at']
