from decimal import Decimal
from rest_framework import serializers
from .models import CategoryPointsConfig, EventCategory, PointsRule


class EventCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = EventCategory
        fields = [
            'id',
            'name',
            'slug',
            'priority',
            'participation_label',
            'winning_label',
            'is_patent',
            'is_hackathon',
            'is_active',
        ]


class CategoryPointsConfigSerializer(serializers.ModelSerializer):
    category = EventCategorySerializer(read_only=True)
    category_id = serializers.IntegerField(write_only=True)

    class Meta:
        model = CategoryPointsConfig
        fields = ['id', 'category', 'category_id', 'participation_points', 'winning_points']


class PublicCategoryPointsSerializer(serializers.ModelSerializer):
    """Student-safe category scoring table without exposing internal percentage formulas."""

    category_id = serializers.IntegerField(source='category.id')
    category_name = serializers.CharField(source='category.name')
    priority = serializers.IntegerField(source='category.priority')
    participation_label = serializers.CharField(source='category.participation_label')
    winning_label = serializers.CharField(source='category.winning_label')
    is_patent = serializers.BooleanField(source='category.is_patent')

    class Meta:
        model = CategoryPointsConfig
        fields = [
            'category_id',
            'priority',
            'category_name',
            'participation_label',
            'winning_label',
            'is_patent',
            'participation_points',
            'winning_points',
        ]


class AdminPointsRuleSerializer(serializers.ModelSerializer):
    category_configs = CategoryPointsConfigSerializer(many=True, read_only=True)
    created_by_username = serializers.CharField(source='created_by.username', read_only=True, default='')

    class Meta:
        model = PointsRule
        fields = [
            'id',
            'version',
            'is_active',
            'max_winning_points',
            'min_winning_points',
            'max_participation_points',
            'min_participation_points',
            'first_prize_pct',
            'second_prize_pct',
            'third_prize_pct',
            'others_prize_pct',
            'hackathon_outside_tn_bonus_pct',
            'hackathon_company_bonus_pct',
            'online_deduction_pct',
            'notes',
            'created_by_username',
            'created_at',
            'category_configs',
        ]


class AdminPointsRuleCreateSerializer(serializers.Serializer):
    max_winning_points = serializers.IntegerField(min_value=450, max_value=3000, default=3000)
    min_winning_points = serializers.IntegerField(min_value=450, max_value=3000, default=450)
    max_participation_points = serializers.IntegerField(min_value=150, max_value=750, default=750)
    min_participation_points = serializers.IntegerField(min_value=150, max_value=750, default=150)

    first_prize_pct = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=Decimal('1'), max_value=Decimal('100'))
    second_prize_pct = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=Decimal('1'), max_value=Decimal('100'))
    third_prize_pct = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=Decimal('1'), max_value=Decimal('100'))
    others_prize_pct = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=Decimal('1'), max_value=Decimal('100'))

    hackathon_outside_tn_bonus_pct = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=Decimal('0'), max_value=Decimal('100'))
    hackathon_company_bonus_pct = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=Decimal('0'), max_value=Decimal('100'))
    online_deduction_pct = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=Decimal('0'), max_value=Decimal('100'))
    notes = serializers.CharField(required=False, allow_blank=True, default='')

    categories = serializers.ListField(
        child=serializers.DictField(),
        min_length=1,
    )

    def validate(self, attrs):
        if attrs['min_winning_points'] > attrs['max_winning_points']:
            raise serializers.ValidationError('Minimum winning points cannot exceed maximum winning points.')
        if attrs['min_participation_points'] > attrs['max_participation_points']:
            raise serializers.ValidationError('Minimum participation points cannot exceed maximum participation points.')

        for item in attrs['categories']:
            p_pts = int(item.get('participation_points', 0))
            w_pts = int(item.get('winning_points', 0))
            if not (attrs['min_participation_points'] <= p_pts <= attrs['max_participation_points']):
                raise serializers.ValidationError(
                    f"Participation points ({p_pts}) must be between {attrs['min_participation_points']} and {attrs['max_participation_points']}."
                )
            if not (attrs['min_winning_points'] <= w_pts <= attrs['max_winning_points']):
                raise serializers.ValidationError(
                    f"Winning points ({w_pts}) must be between {attrs['min_winning_points']} and {attrs['max_winning_points']}."
                )
        return attrs
