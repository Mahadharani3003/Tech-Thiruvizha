import io
import openpyxl
from django.conf import settings
from django.db.models import Q, Sum
from django.http import HttpResponse
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes, permission_classes, throttle_classes
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.tokens import RefreshToken

from achievements.models import AchievementSubmission, AuditLog
from semesters.models import Semester
from .models import Notification, StudentProfile, User
from .permissions import IsAdminRole, IsStudentRole
from .serializers import (
    AdminProfileSerializer,
    AdminStudentCreateSerializer,
    AdminStudentUpdateSerializer,
    ChangePasswordSerializer,
    NotificationSerializer,
    StudentProfileSerializer,
    StudentSelfUpdateSerializer,
)
from .services import bulk_import_students, create_single_student


def _build_auth_payload(user: User) -> dict:
    refresh = RefreshToken.for_user(user)
    payload = {
        'access': str(refresh.access_token),
        'refresh': str(refresh),
        'user': {
            'id': user.id,
            'username': user.username,
            'role': user.role,
            'must_change_password': user.must_change_password,
        },
    }
    if user.is_student_role and hasattr(user, 'student_profile'):
        payload['profile'] = StudentProfileSerializer(user.student_profile).data
    elif user.is_admin_role and hasattr(user, 'admin_profile'):
        payload['profile'] = AdminProfileSerializer(user.admin_profile).data
    return payload


class LoginRateThrottle(ScopedRateThrottle):
    scope = 'login'


def _authenticate_with_inactive_check(username: str, password: str):
    """Verify password without leaking existence, while distinguishing deactivated accounts."""
    try:
        user = User.objects.get(username=username)
    except User.DoesNotExist:
        return None, False
    if not user.check_password(password):
        return None, False
    return user, True


def _parse_page_size(raw_val, default: int = 25, max_size: int = 100) -> int:
    try:
        val = int(raw_val)
        return max(1, min(val, max_size))
    except (TypeError, ValueError):
        return default


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([LoginRateThrottle])
def student_login_view(request):
    username = (request.data.get('username') or request.data.get('roll_number') or '').strip().upper()
    password = request.data.get('password') or ''
    if not username or not password:
        return Response({'detail': 'Roll number and password are required.'}, status=status.HTTP_400_BAD_REQUEST)

    user, matched = _authenticate_with_inactive_check(username, password)
    if not matched or user is None:
        return Response({'detail': 'Invalid roll number or password.'}, status=status.HTTP_401_UNAUTHORIZED)
    if not user.is_active:
        return Response({'detail': 'Your student account is deactivated. Contact SRC Admin.'}, status=status.HTTP_403_FORBIDDEN)
    if user.role != User.Role.STUDENT:
        return Response({'detail': 'Please use the Admin Login portal for administrative accounts.'}, status=status.HTTP_403_FORBIDDEN)

    return Response(_build_auth_payload(user), status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
@throttle_classes([LoginRateThrottle])
def admin_login_view(request):
    username = (request.data.get('username') or '').strip()
    password = request.data.get('password') or ''
    if not username or not password:
        return Response({'detail': 'Username and password are required.'}, status=status.HTTP_400_BAD_REQUEST)

    user, matched = _authenticate_with_inactive_check(username, password)
    if not matched or user is None:
        return Response({'detail': 'Invalid admin credentials.'}, status=status.HTTP_401_UNAUTHORIZED)
    if not user.is_active:
        return Response({'detail': 'This admin account is deactivated.'}, status=status.HTTP_403_FORBIDDEN)
    if user.role != User.Role.ADMIN:
        return Response({'detail': 'Unauthorized. Admin credentials required.'}, status=status.HTTP_403_FORBIDDEN)

    return Response(_build_auth_payload(user), status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    refresh_token = request.data.get('refresh')
    if refresh_token:
        try:
            token = RefreshToken(refresh_token)
            token.blacklist()
        except Exception:
            pass
    return Response({'detail': 'Logged out successfully.'}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me_view(request):
    user = request.user
    data = {
        'user': {
            'id': user.id,
            'username': user.username,
            'role': user.role,
            'must_change_password': user.must_change_password,
        },
        'profile': None,
    }
    if user.is_student_role and hasattr(user, 'student_profile'):
        data['profile'] = StudentProfileSerializer(user.student_profile).data
    elif user.is_admin_role and hasattr(user, 'admin_profile'):
        data['profile'] = AdminProfileSerializer(user.admin_profile).data
    return Response(data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def change_password_view(request):
    serializer = ChangePasswordSerializer(data=request.data, context={'user': request.user})
    serializer.is_valid(raise_exception=True)

    user = request.user
    if not user.check_password(serializer.validated_data['old_password']):
        return Response({'old_password': ['Current password is incorrect.']}, status=status.HTTP_400_BAD_REQUEST)

    new_pwd = serializer.validated_data['new_password']
    if new_pwd == settings.DEFAULT_STUDENT_PASSWORD and user.is_student_role:
        return Response({'new_password': ['New password must be different from the default password.']}, status=status.HTTP_400_BAD_REQUEST)

    user.set_password(new_pwd)
    user.must_change_password = False
    user.save(update_fields=['password', 'must_change_password'])

    AuditLog.objects.create(
        actor=user,
        action='PASSWORD_CHANGED',
        target_type='User',
        target_id=user.username,
        description=f'User {user.username} changed password.',
    )
    return Response({'detail': 'Password updated successfully.', 'must_change_password': False})


@api_view(['GET', 'PATCH'])
@permission_classes([IsStudentRole])
def student_profile_view(request):
    profile = request.user.student_profile
    if request.method == 'GET':
        active_sem = Semester.objects.filter(is_active=True).first()
        points_qs = profile.point_records.all()
        if active_sem:
            points_qs = points_qs.filter(semester=active_sem)
        total_points = points_qs.aggregate(total=Sum('final_points'))['total'] or 0
        data = StudentProfileSerializer(profile).data
        data['total_approved_points'] = total_points
        return Response(data)

    serializer = StudentSelfUpdateSerializer(profile, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(StudentProfileSerializer(profile).data)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def notifications_view(request):
    if request.method == 'GET':
        qs = Notification.objects.filter(recipient=request.user)[:50]
        unread_count = Notification.objects.filter(recipient=request.user, is_read=False).count()
        return Response({
            'unread_count': unread_count,
            'results': NotificationSerializer(qs, many=True).data,
        })

    # POST marks all or specific notification read
    notif_id = request.data.get('id')
    if notif_id:
        Notification.objects.filter(recipient=request.user, id=notif_id).update(is_read=True)
    else:
        Notification.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
    return Response({'detail': 'Notifications marked as read.'})


# ==================== ADMIN STUDENT MANAGEMENT ====================

def _filter_students_qs(request):
    qs = StudentProfile.objects.select_related('user').all()
    year = request.query_params.get('year')
    department = request.query_params.get('department')
    is_active = request.query_params.get('is_active')
    search = (request.query_params.get('search') or '').strip()

    if year:
        qs = qs.filter(year_of_study=year)
    if department:
        qs = qs.filter(Q(department__iexact=department) | Q(department_code__iexact=department))
    if is_active in ('true', 'false'):
        qs = qs.filter(user__is_active=(is_active == 'true'))
    if search:
        qs = qs.filter(
            Q(roll_number__icontains=search)
            | Q(full_name__icontains=search)
            | Q(department__icontains=search)
            | Q(department_code__icontains=search)
        )
    return qs


@api_view(['GET', 'POST'])
@permission_classes([IsAdminRole])
def admin_students_list_create_view(request):
    if request.method == 'GET':
        qs = _filter_students_qs(request)
        active_sem = Semester.objects.filter(is_active=True).first()
        paginator = PageNumberPagination()
        paginator.page_size = _parse_page_size(request.query_params.get('page_size'), default=25, max_size=100)
        page = paginator.paginate_queryset(qs, request)
        serializer = StudentProfileSerializer(page, many=True)
        results = serializer.data
        if active_sem:
            roll_ids = [item['id'] for item in results]
            from achievements.models import StudentPoints
            pts_map = dict(
                StudentPoints.objects.filter(semester=active_sem, student_id__in=roll_ids)
                .values('student_id')
                .annotate(total=Sum('final_points'))
                .values_list('student_id', 'total')
            )
            for item in results:
                item['semester_points'] = pts_map.get(item['id'], 0)
        return paginator.get_paginated_response(results)

    serializer = AdminStudentCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    profile = create_single_student(serializer.validated_data, actor=request.user)
    return Response(StudentProfileSerializer(profile).data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'PATCH'])
@permission_classes([IsAdminRole])
def admin_student_detail_view(request, pk):
    try:
        profile = StudentProfile.objects.select_related('user').get(pk=pk)
    except StudentProfile.DoesNotExist:
        return Response({'detail': 'Student not found.'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'GET':
        active_sem = Semester.objects.filter(is_active=True).first()
        subs = AchievementSubmission.objects.filter(student=profile).select_related('event_category', 'semester')
        if request.query_params.get('semester_id'):
            subs = subs.filter(semester_id=request.query_params.get('semester_id'))
        total_points = profile.point_records.filter(semester=active_sem).aggregate(total=Sum('final_points'))['total'] or 0 if active_sem else 0
        from achievements.serializers import AdminSubmissionSerializer
        data = StudentProfileSerializer(profile).data
        data['total_approved_points'] = total_points
        data['submissions'] = AdminSubmissionSerializer(subs, many=True, context={'request': request}).data
        return Response(data)

    serializer = AdminStudentUpdateSerializer(profile, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    AuditLog.objects.create(
        actor=request.user,
        action='STUDENT_UPDATED',
        target_type='StudentProfile',
        target_id=profile.roll_number,
        description=f'Updated profile/status for student {profile.roll_number}.',
    )
    return Response(StudentProfileSerializer(profile).data)


@api_view(['POST'])
@permission_classes([IsAdminRole])
def admin_student_reset_password_view(request, pk):
    try:
        profile = StudentProfile.objects.select_related('user').get(pk=pk)
    except StudentProfile.DoesNotExist:
        return Response({'detail': 'Student not found.'}, status=status.HTTP_404_NOT_FOUND)

    user = profile.user
    user.set_password(settings.DEFAULT_STUDENT_PASSWORD)
    user.must_change_password = True
    user.save(update_fields=['password', 'must_change_password'])

    AuditLog.objects.create(
        actor=request.user,
        action='STUDENT_PASSWORD_RESET',
        target_type='StudentProfile',
        target_id=profile.roll_number,
        description=f'Reset password to default for {profile.roll_number}.',
    )
    return Response({'detail': f'Password reset to default for {profile.roll_number}. Student must change password on next login.'})


@api_view(['POST'])
@permission_classes([IsAdminRole])
@parser_classes([MultiPartParser])
def admin_students_bulk_import_view(request):
    uploaded_file = request.FILES.get('file')
    if not uploaded_file:
        return Response({'detail': 'Please upload a CSV or Excel (.xlsx) file.'}, status=status.HTTP_400_BAD_REQUEST)
    try:
        result = bulk_import_students(uploaded_file, uploaded_file.name, actor=request.user)
        return Response(result, status=status.HTTP_200_OK)
    except ValueError as exc:
        return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    except Exception as exc:
        return Response({'detail': f'Failed to process import file: {exc}'}, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAdminRole])
def admin_students_export_view(request):
    qs = _filter_students_qs(request)
    active_sem = Semester.objects.filter(is_active=True).first()
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = 'Students'
    ws.append(['Roll Number', 'Student Name', 'Year', 'Department Code', 'Department', 'Contact Number', 'Status', 'Active Semester Points'])

    from achievements.models import StudentPoints
    pts_map = {}
    if active_sem:
        pts_map = dict(
            StudentPoints.objects.filter(semester=active_sem)
            .values('student_id')
            .annotate(total=Sum('final_points'))
            .values_list('student_id', 'total')
        )

    for s in qs:
        ws.append([
            s.roll_number,
            s.full_name,
            s.year_of_study,
            s.department_code,
            s.department,
            s.contact_number,
            'Active' if s.user.is_active else 'Inactive',
            pts_map.get(s.id, 0),
        ])

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    response = HttpResponse(
        buf.getvalue(),
        content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    )
    response['Content-Disposition'] = 'attachment; filename="tech_thiruvizha_students.xlsx"'
    return response


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def department_list_view(request):
    depts = (
        StudentProfile.objects.values('department', 'department_code')
        .distinct()
        .order_by('department')
    )
    return Response(list(depts))
