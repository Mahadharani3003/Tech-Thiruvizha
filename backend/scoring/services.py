from decimal import Decimal, ROUND_HALF_UP
from django.core.exceptions import ValidationError

from .models import CategoryPointsConfig, PointsRule


def get_active_points_rule() -> PointsRule:
    rule = PointsRule.objects.filter(is_active=True).prefetch_related('category_configs__category').first()
    if not rule:
        raise ValidationError('No active PointsRule is configured.')
    return rule


def calculate_submission_points(submission, points_rule: PointsRule | None = None) -> dict:
    """
    Calculate final points for an AchievementSubmission using the active (or specified) PointsRule.
    Order:
      1. Achievement / place score
      2. Eligible Hackathon bonuses (+Outside TN, +Company/Organization)
      3. Online deduction (except Patent)
      4. Round to nearest whole number and cap at max winning (3000) / max participation (750)
    """
    rule = points_rule or get_active_points_rule()
    config = CategoryPointsConfig.objects.filter(
        points_rule=rule,
        category=submission.event_category,
    ).first()
    if not config:
        raise ValidationError(f'No scoring config found for category "{submission.event_category.name}".')

    hundred = Decimal('100')

    if submission.achievement_type == 'PARTICIPATION':
        base_points = config.participation_points
        place_multiplier = Decimal('1.00')
        cap_max = rule.max_participation_points
    else:
        base_points = config.winning_points
        cap_max = rule.max_winning_points
        if submission.event_category.is_patent:
            place_multiplier = Decimal('1.00')
        else:
            place_map = {
                'FIRST': rule.first_prize_pct / hundred,
                'SECOND': rule.second_prize_pct / hundred,
                'THIRD': rule.third_prize_pct / hundred,
                'OTHERS': rule.others_prize_pct / hundred,
            }
            place_multiplier = place_map.get(submission.place, rule.others_prize_pct / hundred)

    place_applied = Decimal(base_points) * place_multiplier

    bonus_pct_applied = Decimal('0.00')
    bonus_reasons = []
    if submission.event_category.is_hackathon:
        if submission.location_scope == 'OUTSIDE_TN':
            bonus_pct_applied += rule.hackathon_outside_tn_bonus_pct
            bonus_reasons.append(f'Outside Tamil Nadu (+{rule.hackathon_outside_tn_bonus_pct}%)')
        if submission.conducted_by_type == 'COMPANY':
            bonus_pct_applied += rule.hackathon_company_bonus_pct
            bonus_reasons.append(f'Company / Organization (+{rule.hackathon_company_bonus_pct}%)')

    bonus_points = place_applied * (bonus_pct_applied / hundred)
    after_bonus = place_applied + bonus_points

    deduction_pct_applied = Decimal('0.00')
    deduction_reason = ''
    if submission.event_mode == 'ONLINE' and not submission.event_category.is_patent:
        deduction_pct_applied = rule.online_deduction_pct
        deduction_points = after_bonus * (deduction_pct_applied / hundred)
        after_deduction = after_bonus - deduction_points
        deduction_reason = f'Online event (-{deduction_pct_applied}%)'
    else:
        deduction_points = Decimal('0.00')
        after_deduction = after_bonus

    rounded = int(after_deduction.quantize(Decimal('1'), rounding=ROUND_HALF_UP))
    final_points = max(0, min(rounded, cap_max))

    breakdown = {
        'rule_version': rule.version,
        'category': submission.event_category.name,
        'achievement_type': submission.achievement_type,
        'place': submission.place,
        'base_points': base_points,
        'place_multiplier_pct': str((place_multiplier * hundred).quantize(Decimal('0.01'))),
        'place_applied_points': str(place_applied.quantize(Decimal('0.01'))),
        'bonus_pct': str(bonus_pct_applied),
        'bonus_points': str(bonus_points.quantize(Decimal('0.01'))),
        'bonus_reasons': bonus_reasons,
        'deduction_pct': str(deduction_pct_applied),
        'deduction_points': str(deduction_points.quantize(Decimal('0.01'))),
        'deduction_reason': deduction_reason,
        'raw_total_before_cap': rounded,
        'cap_applied': cap_max,
        'final_points': final_points,
    }

    return {
        'points_rule': rule,
        'base_points': base_points,
        'place_applied_points': place_applied.quantize(Decimal('0.01')),
        'bonus_points': bonus_points.quantize(Decimal('0.01')),
        'deduction_points': deduction_points.quantize(Decimal('0.01')),
        'final_points': final_points,
        'calculation_breakdown': breakdown,
    }
