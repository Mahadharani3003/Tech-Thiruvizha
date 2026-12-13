from datetime import datetime, time, timedelta
from django.db.models import Count, Q, Sum
from django.utils import timezone

from accounts.models import StudentProfile
from semesters.models import Semester
from .models import AchievementSubmission, StudentPoints, TieResolution

YEARS = ['I Year', 'II Year', 'III Year']


def get_current_week_bounds(reference_dt=None):
    """Return (week_start_dt, week_end_dt, start_date, end_date) for Mon..Sun in local timezone."""
    now = timezone.localtime(reference_dt or timezone.now())
    today = now.date()
    start_date = today - timedelta(days=today.weekday())
    end_date = start_date + timedelta(days=6)
    tz = timezone.get_current_timezone()
    start_dt = timezone.make_aware(datetime.combine(start_date, time.min), tz)
    end_dt = timezone.make_aware(datetime.combine(end_date, time.max), tz)
    return start_dt, end_dt, start_date, end_date


def get_weekly_leaderboard(semester: Semester | None = None, limit: int = 5) -> dict:
    """Compute top N (default 5) students per year based on approved points awarded during current week."""
    active_sem = semester or Semester.objects.filter(is_active=True).first()
    start_dt, end_dt, start_date, end_date = get_current_week_bounds()

    by_year = {}
    for year in YEARS:
        if not active_sem:
            by_year[year] = []
            continue

        rows = (
            StudentPoints.objects.filter(
                semester=active_sem,
                awarded_at__range=(start_dt, end_dt),
                student__year_of_study=year,
                student__user__is_active=True,
                submission__status=AchievementSubmission.Status.APPROVED,
            )
            .values(
                'student_id',
                'student__full_name',
                'student__department',
                'student__department_code',
            )
            .annotate(
                weekly_points=Sum('final_points'),
                first_prizes=Count('id', filter=Q(submission__place=AchievementSubmission.PlaceChoices.FIRST, submission__achievement_type=AchievementSubmission.AchievementType.WINNING)),
                approved_count=Count('id'),
            )
            .order_by('-weekly_points', '-first_prizes', '-approved_count', 'student__full_name')[:limit]
        )

        by_year[year] = [
            {
                'rank': idx,
                'student_id': row['student_id'],
                'student_name': row['student__full_name'],
                'department': row['student__department'],
                'department_code': row['student__department_code'],
                'points': row['weekly_points'] or 0,
            }
            for idx, row in enumerate(rows, start=1)
        ]

    return {
        'semester': {'id': active_sem.id, 'name': active_sem.name, 'code': active_sem.code} if active_sem else None,
        'week_start': start_date.isoformat(),
        'week_end': end_date.isoformat(),
        'leaderboards': by_year,
    }


def get_semester_leaderboard(
    semester: Semester | None = None,
    year_filter: str | None = None,
    department_filter: str | None = None,
    include_roll_number: bool = True,
) -> dict:
    """
    Compute semester rankings per year with transparent tie-breakers:
      1. Total approved points (desc)
      2. Number of 1st Prize achievements (desc)
      3. Number of approved achievements (desc)
      4. Admin TieResolution priority_order (asc) if set, flagging unresolved ties.
    """
    active_sem = semester or Semester.objects.filter(is_active=True).first()
    target_years = [year_filter] if year_filter in YEARS else YEARS

    by_year = {}
    unresolved_ties = []

    for year in target_years:
        if not active_sem:
            by_year[year] = []
            continue

        qs = StudentPoints.objects.filter(
            semester=active_sem,
            student__year_of_study=year,
            student__user__is_active=True,
            submission__status=AchievementSubmission.Status.APPROVED,
        )
        if department_filter:
            qs = qs.filter(
                Q(student__department__iexact=department_filter)
                | Q(student__department_code__iexact=department_filter)
            )

        rows = list(
            qs.values(
                'student_id',
                'student__roll_number',
                'student__full_name',
                'student__department',
                'student__department_code',
            )
            .annotate(
                total_points=Sum('final_points'),
                first_prizes=Count(
                    'id',
                    filter=Q(
                        submission__place=AchievementSubmission.PlaceChoices.FIRST,
                        submission__achievement_type=AchievementSubmission.AchievementType.WINNING,
                    ),
                ),
                approved_count=Count('id'),
            )
        )

        tie_overrides = dict(
            TieResolution.objects.filter(semester=active_sem, year_of_study=year).values_list('student_id', 'priority_order')
        )

        rows.sort(
            key=lambda r: (
                -(r['total_points'] or 0),
                -(r['first_prizes'] or 0),
                -(r['approved_count'] or 0),
                tie_overrides.get(r['student_id'], 999999),
                r['student__roll_number'],
            )
        )

        # Detect ties on all automatic criteria
        sig_counts = {}
        for r in rows:
            sig = (r['total_points'] or 0, r['first_prizes'] or 0, r['approved_count'] or 0)
            sig_counts[sig] = sig_counts.get(sig, 0) + 1

        ranked = []
        for idx, r in enumerate(rows, start=1):
            sig = (r['total_points'] or 0, r['first_prizes'] or 0, r['approved_count'] or 0)
            has_auto_tie = sig_counts[sig] > 1
            is_resolved = r['student_id'] in tie_overrides
            unresolved_tie = has_auto_tie and not is_resolved
            entry = {
                'rank': idx,
                'student_id': r['student_id'],
                'student_name': r['student__full_name'],
                'department': r['student__department'],
                'department_code': r['student__department_code'],
                'year_of_study': year,
                'total_points': r['total_points'] or 0,
                'first_prizes': r['first_prizes'] or 0,
                'approved_count': r['approved_count'] or 0,
                'has_tie': has_auto_tie,
                'unresolved_tie': unresolved_tie,
                'tie_override_order': tie_overrides.get(r['student_id']),
            }
            if include_roll_number:
                entry['roll_number'] = r['student__roll_number']
            ranked.append(entry)
            if unresolved_tie and idx <= 10:
                unresolved_ties.append(entry)

        by_year[year] = ranked

    return {
        'semester': {'id': active_sem.id, 'name': active_sem.name, 'code': active_sem.code} if active_sem else None,
        'leaderboards': by_year,
        'unresolved_ties': unresolved_ties,
    }


def get_student_rank_summary(student: StudentProfile, semester: Semester | None = None) -> dict:
    active_sem = semester or Semester.objects.filter(is_active=True).first()
    if not active_sem:
        return {'semester_points': 0, 'rank': None, 'total_ranked_in_year': 0, 'year_of_study': student.year_of_study}

    data = get_semester_leaderboard(semester=active_sem, year_filter=student.year_of_study, include_roll_number=False)
    year_list = data['leaderboards'].get(student.year_of_study, [])
    rank = None
    pts = 0
    for item in year_list:
        if item['student_id'] == student.id:
            rank = item['rank']
            pts = item['total_points']
            break

    return {
        'semester_points': pts,
        'rank': rank,
        'total_ranked_in_year': len(year_list),
        'year_of_study': student.year_of_study,
    }


def get_final_top_three_recognition(semester: Semester | None = None) -> dict:
    """Identify the Top 3 students from each year (9 students total) for Tech Thiruvizha 1.0 recognition."""
    sem_data = get_semester_leaderboard(semester=semester, include_roll_number=True)
    recognition = {}
    all_nine = []
    for year in YEARS:
        top3 = sem_data['leaderboards'].get(year, [])[:3]
        recognition[year] = top3
        all_nine.extend(top3)
    return {
        'semester': sem_data['semester'],
        'recognition_by_year': recognition,
        'all_recipients': all_nine,
        'unresolved_ties': sem_data['unresolved_ties'],
    }
