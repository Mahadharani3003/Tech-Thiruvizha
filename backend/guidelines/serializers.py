from rest_framework import serializers
from .models import Guideline


class GuidelineSerializer(serializers.ModelSerializer):
    created_by_username = serializers.CharField(source='created_by.username', read_only=True, default='')

    class Meta:
        model = Guideline
        fields = [
            'id',
            'title',
            'content',
            'display_order',
            'is_published',
            'effective_date',
            'created_by_username',
            'created_at',
            'updated_at',
        ]
