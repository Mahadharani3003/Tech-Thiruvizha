from django.db import transaction
from django.db.models import Max
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.permissions import IsAdminRole
from achievements.models import AuditLog
from .models import CategoryPointsConfig, EventCategory, PointsRule
from .serializers import (
    AdminPointsRuleCreateSerializer,
    AdminPointsRuleSerializer,
    EventCategorySerializer,
    PublicCategoryPointsSerializer,
)
from .services import get_active_points_rule


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def categories_list_view(request):
    cats = EventCategory.objects.filter(is_active=True).order_by('priority')
    return Response(EventCategorySerializer(cats, many=True).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def public_points_rules_view(request):
    """
    Student-safe Points Allocation endpoint.
    Exposes only category base points and transparent descriptive notes—never percentage ratios/formulas.
    """
    rule = get_active_points_rule()
    configs = rule.category_configs.select_related('category').filter(category__is_active=True).order_by('category__priority')
    return Response({
        'rule_version': rule.version,
        'max_winning_points': rule.max_winning_points,
        'min_winning_points': rule.min_winning_points,
        'max_participation_points': rule.max_participation_points,
        'min_participation_points': rule.min_participation_points,
        'categories': PublicCategoryPointsSerializer(configs, many=True).data,
        'notes': [
            'Winning scores depend on the category and the recognized prize tier (1st Prize receives full category winning points, followed by 2nd Prize, 3rd Prize, and other recognized awards).',
            'Hackathon achievements conducted outside Tamil Nadu or organized by a Company / Organization are eligible for additional bonus points (combinable, subject to the maximum winning/participation cap).',
            'Online event achievements carry a standard online adjustment, except Patent submissions which are exempt from online deduction.',
            'Points are awarded only after official verification and approval by the Student Research Council (SRC).',
        ],
    })


@api_view(['GET', 'POST'])
@permission_classes([IsAdminRole])
def admin_points_rules_view(request):
    if request.method == 'GET':
        active_rule = get_active_points_rule()
        history = PointsRule.objects.prefetch_related('category_configs__category').all()[:20]
        return Response({
            'active_rule': AdminPointsRuleSerializer(active_rule).data,
            'history': AdminPointsRuleSerializer(history, many=True).data,
        })

    serializer = AdminPointsRuleCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    with transaction.atomic():
        max_ver = PointsRule.objects.aggregate(m=Max('version'))['m'] or 0
        PointsRule.objects.filter(is_active=True).update(is_active=False)
        new_rule = PointsRule.objects.create(
            version=max_ver + 1,
            is_active=True,
            max_winning_points=data['max_winning_points'],
            min_winning_points=data['min_winning_points'],
            max_participation_points=data['max_participation_points'],
            min_participation_points=data['min_participation_points'],
            first_prize_pct=data['first_prize_pct'],
            second_prize_pct=data['second_prize_pct'],
            third_prize_pct=data['third_prize_pct'],
            others_prize_pct=data['others_prize_pct'],
            hackathon_outside_tn_bonus_pct=data['hackathon_outside_tn_bonus_pct'],
            hackathon_company_bonus_pct=data['hackathon_company_bonus_pct'],
            online_deduction_pct=data['online_deduction_pct'],
            notes=data.get('notes', ''),
            created_by=request.user,
        )
        for cat_cfg in data['categories']:
            try:
                cat = EventCategory.objects.get(pk=cat_cfg['category_id'])
            except EventCategory.DoesNotExist:
                return Response({'detail': f"Invalid category_id: {cat_cfg.get('category_id')}"}, status=status.HTTP_400_BAD_REQUEST)
            CategoryPointsConfig.objects.create(
                points_rule=new_rule,
                category=cat,
                participation_points=int(cat_cfg['participation_points']),
                winning_points=int(cat_cfg['winning_points']),
            )
        AuditLog.objects.create(
            actor=request.user,
            action='POINTS_RULE_UPDATED',
            target_type='PointsRule',
            target_id=f'v{new_rule.version}',
            description=f'Published scoring rule version v{new_rule.version}.',
            metadata={'version': new_rule.version, 'notes': new_rule.notes},
        )
    return Response(AdminPointsRuleSerializer(new_rule).data, status=status.HTTP_201_CREATED)
