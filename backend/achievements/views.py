from django.db.models import Q, Sum
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import StudentProfile
from accounts.permissions import IsAdminRole, IsStudentRole
from semesters.models import Semester
from .leaderboard_service import (
    get_final_top_three_recognition,
    get_semester_leaderboard,
    get_student_rank_summary,
    get_weekly_leaderboard,
)
from .models import AchievementSubmission, AuditLog, TieResolution
from .serializers import (
    AdminSubmissionSerializer,
    AuditLogSerializer,
    StudentSubmissionSerializer,
    StudentSubmissionWriteSerializer,
)
from .services import approve_submission, reject_submission, request_resubmission


# ==================== STUDENT SUBMISSION & SCOREBOARD ENDPOINTS ====================

@api_view(['GET'])
@permission_classes([IsStudentRole])
def student_home_summary_view(request):
    student = request.user.student_profile
    active_sem = Semester.objects.filter(is_active=True).first()
    weekly = get_weekly_leaderboard(semester=active_sem, limit=5)
    rank_summary = get_student_rank_summary(student, semester=active_sem)
    submissions_qs = AchievementSubmission.objects.filter(student=student)
    if active_sem:
        submissions_qs = submissions_qs.filter(semester=active_sem)
    counts = {
        'total': submissions_qs.count(),
        'pending': submissions_qs.filter(status=AchievementSubmission.Status.PENDING).count(),
        'approved': submissions_qs.filter(status=AchievementSubmission.Status.APPROVED).count(),
        'rejected': submissions_qs.filter(status=AchievementSubmission.Status.REJECTED).count(),
        'resubmission_required': submissions_qs.filter(status=AchievementSubmission.Status.RESUBMISSION_REQUIRED).count(),
    }
    return Response({
        'weekly_leaderboard': weekly,
        'my_rank': rank_summary,
        'submission_counts': counts,
    })


@api_view(['GET', 'POST'])
@permission_classes([IsStudentRole])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def student_submissions_view(request):
    student = request.user.student_profile
    if request.method == 'GET':
        qs = (
            AchievementSubmission.objects.filter(student=student)
            .select_related('event_category', 'semester')
            .prefetch_related('verification_history__performed_by')
        )
        semester_id = request.query_params.get('semester_id')
        if semester_id:
            qs = qs.filter(semester_id=semester_id)
        else:
            active_sem = Semester.objects.filter(is_active=True).first()
            if active_sem and request.query_params.get('all_semesters') != 'true':
                qs = qs.filter(semester=active_sem)

        total_approved_points = (
            qs.filter(status=AchievementSubmission.Status.APPROVED)
            .aggregate(total=Sum('points_awarded'))['total'] or 0
        )
        return Response({
            'total_approved_points': total_approved_points,
            'results': StudentSubmissionSerializer(qs, many=True, context={'request': request}).data,
        })

    serializer = StudentSubmissionWriteSerializer(data=request.data, context={'student': student})
    serializer.is_valid(raise_exception=True)
    submission = serializer.save()
    return Response(
        StudentSubmissionSerializer(submission, context={'request': request}).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(['GET', 'PATCH', 'DELETE'])
@permission_classes([IsStudentRole])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def student_submission_detail_view(request, pk):
    student = request.user.student_profile
    try:
        submission = AchievementSubmission.objects.select_related('event_category', 'semester').get(pk=pk, student=student)
    except AchievementSubmission.DoesNotExist:
        return Response({'detail': 'Submission not found.'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'GET':
        return Response(StudentSubmissionSerializer(submission, context={'request': request}).data)

    editable_statuses = {
        AchievementSubmission.Status.PENDING,
        AchievementSubmission.Status.RESUBMISSION_REQUIRED,
    }
    if submission.status not in editable_statuses:
        return Response(
            {'detail': 'Approved or rejected submissions cannot be edited or withdrawn.'},
            status=status.HTTP_403_FORBIDDEN,
        )

    if request.method == 'DELETE':
        uid = submission.submission_uid
        submission.delete()
        AuditLog.objects.create(
            actor=request.user,
            action='SUBMISSION_WITHDRAWN',
            target_type='AchievementSubmission',
            target_id=uid,
            description=f'Student {student.roll_number} withdrew pending submission {uid}.',
        )
        return Response({'detail': f'Submission {uid} withdrawn successfully.'}, status=status.HTTP_200_OK)

    serializer = StudentSubmissionWriteSerializer(
        submission,
        data=request.data,
        partial=True,
        context={'student': student},
    )
    serializer.is_valid(raise_exception=True)
    updated = serializer.save()
    return Response(StudentSubmissionSerializer(updated, context={'request': request}).data)


# ==================== PUBLIC / SHARED LEADERBOARD ENDPOINTS ====================

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def weekly_leaderboard_view(request):
    sem_id = request.query_params.get('semester_id')
    sem = Semester.objects.filter(pk=sem_id).first() if sem_id else None
    return Response(get_weekly_leaderboard(semester=sem, limit=5))


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def semester_leaderboard_view(request):
    sem_id = request.query_params.get('semester_id')
    year_filter = request.query_params.get('year')
    department_filter = request.query_params.get('department')
    sem = Semester.objects.filter(pk=sem_id).first() if sem_id else None
    include_roll = request.user.role == 'ADMIN'
    return Response(
        get_semester_leaderboard(
            semester=sem,
            year_filter=year_filter,
            department_filter=department_filter,
            include_roll_number=include_roll,
        )
    )


@api_view(['GET'])
@permission_classes([IsAdminRole])
def admin_final_recognition_view(request):
    sem_id = request.query_params.get('semester_id')
    sem = Semester.objects.filter(pk=sem_id).first() if sem_id else None
    return Response(get_final_top_three_recognition(semester=sem))


@api_view(['POST'])
@permission_classes([IsAdminRole])
def admin_resolve_tie_view(request):
    semester_id = request.data.get('semester_id')
    semester = Semester.objects.filter(pk=semester_id).first() if semester_id else Semester.objects.filter(is_active=True).first()
    if not semester:
        return Response({'detail': 'Semester not found.'}, status=status.HTTP_400_BAD_REQUEST)

    resolutions = request.data.get('resolutions', [])
    if not isinstance(resolutions, list) or not resolutions:
        return Response({'detail': 'Provide a list of {student_id, priority_order, notes}.'}, status=status.HTTP_400_BAD_REQUEST)

    for item in resolutions:
        try:
            student = StudentProfile.objects.get(pk=item.get('student_id'))
            order = int(item.get('priority_order', 1))
        except (StudentProfile.DoesNotExist, TypeError, ValueError):
            return Response({'detail': 'Invalid student_id or priority_order in tie resolutions.'}, status=status.HTTP_400_BAD_REQUEST)
        TieResolution.objects.update_or_create(
            semester=semester,
            student=student,
            defaults={
                'year_of_study': student.year_of_study,
                'priority_order': order,
                'notes': item.get('notes', ''),
                'resolved_by': request.user,
            },
        )
    AuditLog.objects.create(
        actor=request.user,
        action='LEADERBOARD_TIE_RESOLVED',
        target_type='Semester',
        target_id=str(semester.id),
        description=f'Updated tie resolution order for {len(resolutions)} students in {semester.name}.',
    )
    return Response({'detail': 'Tie resolution saved.'})


# ==================== ADMIN VERIFICATION ENDPOINTS ====================

def _filter_admin_submissions(request):
    qs = (
        AchievementSubmission.objects.select_related(
            'student',
            'event_category',
            'semester',
            'verified_by',
            'suspected_duplicate_of',
            'point_record',
        )
        .prefetch_related('verification_history__performed_by')
        .all()
    )
    status_filter = request.query_params.get('status')
    dept = request.query_params.get('department')
    year = request.query_params.get('year')
    category_id = request.query_params.get('category_id')
    semester_id = request.query_params.get('semester_id')
    date_from = request.query_params.get('date_from')
    date_to = request.query_params.get('date_to')
    duplicates_only = request.query_params.get('duplicates_only')
    search = (request.query_params.get('search') or '').strip()

    if status_filter:
        qs = qs.filter(status=status_filter)
    if dept:
        qs = qs.filter(Q(student__department__iexact=dept) | Q(student__department_code__iexact=dept))
    if year:
        qs = qs.filter(student__year_of_study=year)
    if category_id:
        qs = qs.filter(event_category_id=category_id)
    if semester_id:
        qs = qs.filter(semester_id=semester_id)
    if date_from:
        qs = qs.filter(submitted_at__date__gte=date_from)
    if date_to:
        qs = qs.filter(submitted_at__date__lte=date_to)
    if duplicates_only == 'true':
        qs = qs.filter(suspected_duplicate_of__isnull=False)
    if search:
        qs = qs.filter(
            Q(submission_uid__icontains=search)
            | Q(event_name__icontains=search)
            | Q(student__roll_number__icontains=search)
            | Q(student__full_name__icontains=search)
            | Q(organizer_name__icontains=search)
        )
    return qs


@api_view(['GET'])
@permission_classes([IsAdminRole])
def admin_submissions_list_view(request):
    qs = _filter_admin_submissions(request)
    paginator = PageNumberPagination()
    try:
        ps = max(1, min(int(request.query_params.get('page_size', 20)), 100))
    except (TypeError, ValueError):
        ps = 20
    paginator.page_size = ps
    page = paginator.paginate_queryset(qs, request)
    serializer = AdminSubmissionSerializer(page, many=True, context={'request': request})
    return paginator.get_paginated_response(serializer.data)


@api_view(['GET'])
@permission_classes([IsAdminRole])
def admin_submission_detail_view(request, pk):
    try:
        sub = (
            AchievementSubmission.objects.select_related(
                'student',
                'event_category',
                'semester',
                'verified_by',
                'suspected_duplicate_of',
                'point_record',
            )
            .prefetch_related('verification_history__performed_by')
            .get(pk=pk)
        )
    except AchievementSubmission.DoesNotExist:
        return Response({'detail': 'Submission not found.'}, status=status.HTTP_404_NOT_FOUND)
    return Response(AdminSubmissionSerializer(sub, context={'request': request}).data)


@api_view(['POST'])
@permission_classes([IsAdminRole])
def admin_approve_submission_view(request, pk):
    remarks = request.data.get('remarks', '')
    try:
        sub = approve_submission(pk, request.user, remarks=remarks)
        return Response(AdminSubmissionSerializer(sub, context={'request': request}).data)
    except AchievementSubmission.DoesNotExist:
        return Response({'detail': 'Submission not found.'}, status=status.HTTP_404_NOT_FOUND)
    except ValidationError as exc:
        return Response(exc.detail, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAdminRole])
def admin_reject_submission_view(request, pk):
    remarks = request.data.get('remarks', '')
    try:
        sub = reject_submission(pk, request.user, remarks=remarks)
        return Response(AdminSubmissionSerializer(sub, context={'request': request}).data)
    except AchievementSubmission.DoesNotExist:
        return Response({'detail': 'Submission not found.'}, status=status.HTTP_404_NOT_FOUND)
    except ValidationError as exc:
        return Response(exc.detail, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([IsAdminRole])
def admin_request_resubmission_view(request, pk):
    remarks = request.data.get('remarks', '')
    try:
        sub = request_resubmission(pk, request.user, remarks=remarks)
        return Response(AdminSubmissionSerializer(sub, context={'request': request}).data)
    except AchievementSubmission.DoesNotExist:
        return Response({'detail': 'Submission not found.'}, status=status.HTTP_404_NOT_FOUND)
    except ValidationError as exc:
        return Response(exc.detail, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAdminRole])
def admin_audit_logs_view(request):
    qs = AuditLog.objects.select_related('actor').all()[:100]
    return Response(AuditLogSerializer(qs, many=True).data)
