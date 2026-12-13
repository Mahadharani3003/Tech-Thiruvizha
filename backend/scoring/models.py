from decimal import Decimal
from django.conf import settings
from django.db import models


class EventCategory(models.Model):
    """Technical event categories with priority ordering and category-specific flags."""

    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=120, unique=True)
    priority = models.PositiveIntegerField(unique=True)
    participation_label = models.CharField(max_length=64, default='Participation')
    winning_label = models.CharField(max_length=64, default='Winning')
    is_patent = models.BooleanField(default=False)
    is_hackathon = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['priority']
        verbose_name_plural = 'Event Categories'

    def __str__(self) -> str:
        return f'{self.priority}. {self.name}'


class PointsRule(models.Model):
    """Versioned scoring rules configuration so approved records retain historical rule context."""

    version = models.PositiveIntegerField(unique=True)
    is_active = models.BooleanField(default=True, db_index=True)

    max_winning_points = models.PositiveIntegerField(default=3000)
    min_winning_points = models.PositiveIntegerField(default=450)
    max_participation_points = models.PositiveIntegerField(default=750)
    min_participation_points = models.PositiveIntegerField(default=150)

    first_prize_pct = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('100.00'))
    second_prize_pct = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('85.00'))
    third_prize_pct = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('70.00'))
    others_prize_pct = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('50.00'))

    hackathon_outside_tn_bonus_pct = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('15.00'))
    hackathon_company_bonus_pct = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('15.00'))
    online_deduction_pct = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('15.00'))

    notes = models.TextField(blank=True, default='')
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='created_points_rules',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-version']

    def __str__(self) -> str:
        return f'PointsRule v{self.version} ({"Active" if self.is_active else "Historical"})'


class CategoryPointsConfig(models.Model):
    """Base participation and winning points per EventCategory under a PointsRule version."""

    points_rule = models.ForeignKey(
        PointsRule,
        on_delete=models.CASCADE,
        related_name='category_configs',
    )
    category = models.ForeignKey(
        EventCategory,
        on_delete=models.CASCADE,
        related_name='rule_configs',
    )
    participation_points = models.PositiveIntegerField()
    winning_points = models.PositiveIntegerField()

    class Meta:
        unique_together = ('points_rule', 'category')
        ordering = ['category__priority']

    def __str__(self) -> str:
        return f'v{self.points_rule.version} | {self.category.name}: P={self.participation_points}, W={self.winning_points}'
