from django.db.models import Count, Q, Sum
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from accounts.models import StudentProfile
from accounts.permissions import IsAdminRole
from achievements.models import AchievementSubmission, StudentPoints
from semesters.models import Semester
from .services import _filtered_submissions_qs, build_report_dataset, render_excel_report, render_pdf_report


@api_view(['GET'])
@permission_classes([IsAdminRole])
def admin_analytics_dashboard_view(request):
    params = request.query_params
    qs = _filtered_submissions_qs(params)

    students_qs = StudentProfile.objects.filter(user__is_active=True)
    if params.get('department'):
        dept = params['department']
        students_qs = students_qs.filter(Q(department__iexact=dept) | Q(department_code__iexact=dept))
    if params.get('year'):
        students_qs = students_qs.filter(year_of_study=params['year'])

    total_students = students_qs.count()
    total_submissions = qs.count()
    pending_count = qs.filter(status=AchievementSubmission.Status.PENDING).count()
    approved_count = qs.filter(status=AchievementSubmission.Status.APPROVED).count()
    rejected_count = qs.filter(status=AchievementSubmission.Status.REJECTED).count()
    resub_count = qs.filter(status=AchievementSubmission.Status.RESUBMISSION_REQUIRED).count()
    total_points = qs.filter(status=AchievementSubmission.Status.APPROVED).aggregate(total=Sum('points_awarded'))['total'] or 0

    dept_participation = list(
        qs.values('student__department_code', 'student__department')
        .annotate(
            submissions=Count('id'),
            approved=Count('id', filter=Q(status='APPROVED')),
            points=Sum('points_awarded', filter=Q(status='APPROVED')),
        )
        .order_by('-submissions')
    )

    year_participation = list(
        qs.values('student__year_of_study')
        .annotate(
            submissions=Count('id'),
            approved=Count('id', filter=Q(status='APPROVED')),
            points=Sum('points_awarded', filter=Q(status='APPROVED')),
        )
        .order_by('student__year_of_study')
    )

    category_submissions = list(
        qs.values('event_category__priority', 'event_category__name')
        .annotate(
            submissions=Count('id'),
            approved=Count('id', filter=Q(status='APPROVED')),
            points=Sum('points_awarded', filter=Q(status='APPROVED')),
        )
        .order_by('event_category__priority')
    )

    top_students = list(
        qs.filter(status=AchievementSubmission.Status.APPROVED)
        .values(
            'student_id',
            'student__roll_number',
            'student__full_name',
            'student__department_code',
            'student__department',
            'student__year_of_study',
        )
        .annotate(
            total_points=Sum('points_awarded'),
            approved_events=Count('id'),
        )
        .order_by('-total_points', '-approved_events')[:10]
    )

    return Response({
        'kpis': {
            'total_registered_students': total_students,
            'total_submissions': total_submissions,
            'pending_verifications': pending_count,
            'approved_submissions': approved_count,
            'rejected_submissions': rejected_count,
            'resubmission_required': resub_count,
            'total_points_awarded': total_points,
        },
        'department_participation': dept_participation,
        'year_participation': year_participation,
        'category_submissions': category_submissions,
        'top_performing_students': top_students,
    })


@api_view(['GET'])
@permission_classes([IsAdminRole])
def admin_report_preview_view(request):
    report_type = request.query_params.get('report_type', 'student_wise')
    try:
        title, headers, rows = build_report_dataset(report_type, request.query_params)
    except ValueError as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    return Response({
        'report_type': report_type,
        'title': title,
        'headers': headers,
        'rows': rows[:200],
        'total_rows': len(rows),
    })


@api_view(['GET'])
@permission_classes([IsAdminRole])
def admin_report_export_view(request):
    report_type = request.query_params.get('report_type', 'student_wise')
    export_format = (request.query_params.get('export_format') or request.query_params.get('format') or 'xlsx').lower()
    try:
        title, headers, rows = build_report_dataset(report_type, request.query_params)
    except ValueError as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    filename = f'tech_thiruvizha_{report_type}'
    if export_format == 'pdf':
        return render_pdf_report(title, headers, rows, filename)
    return render_excel_report(title, headers, rows, filename)
