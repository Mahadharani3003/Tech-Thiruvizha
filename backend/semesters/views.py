from django.db import transaction
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.permissions import IsAdminRole
from achievements.models import AuditLog
from .models import PlatformSetting, Semester
from .serializers import PlatformSettingSerializer, SemesterSerializer


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def active_semester_view(request):
    sem = Semester.objects.filter(is_active=True).first()
    if not sem:
        return Response({'active_semester': None})
    return Response({
        'active_semester': SemesterSerializer(sem).data,
        'settings': PlatformSettingSerializer(PlatformSetting.get_solo()).data,
    })


@api_view(['GET', 'POST'])
@permission_classes([IsAdminRole])
def admin_semesters_view(request):
    if request.method == 'GET':
        sems = Semester.objects.all()
        return Response(SemesterSerializer(sems, many=True).data)

    serializer = SemesterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    with transaction.atomic():
        is_active = serializer.validated_data.get('is_active', False)
        if is_active:
            Semester.objects.filter(is_active=True).update(is_active=False)
        sem = serializer.save()
        AuditLog.objects.create(
            actor=request.user,
            action='SEMESTER_CREATED',
            target_type='Semester',
            target_id=str(sem.id),
            description=f'Created semester "{sem.name}" ({sem.code}).',
        )
    return Response(SemesterSerializer(sem).data, status=status.HTTP_201_CREATED)


@api_view(['PATCH'])
@permission_classes([IsAdminRole])
def admin_semester_detail_view(request, pk):
    try:
        sem = Semester.objects.get(pk=pk)
    except Semester.DoesNotExist:
        return Response({'detail': 'Semester not found.'}, status=status.HTTP_404_NOT_FOUND)

    serializer = SemesterSerializer(sem, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    with transaction.atomic():
        if serializer.validated_data.get('is_active'):
            Semester.objects.exclude(pk=sem.pk).update(is_active=False)
        if serializer.validated_data.get('is_archived'):
            serializer.validated_data['is_active'] = False
        sem = serializer.save()
        AuditLog.objects.create(
            actor=request.user,
            action='SEMESTER_UPDATED',
            target_type='Semester',
            target_id=str(sem.id),
            description=f'Updated semester "{sem.name}" (active={sem.is_active}, archived={sem.is_archived}).',
        )
    return Response(SemesterSerializer(sem).data)


@api_view(['POST'])
@permission_classes([IsAdminRole])
def admin_semester_activate_view(request, pk):
    try:
        sem = Semester.objects.get(pk=pk)
    except Semester.DoesNotExist:
        return Response({'detail': 'Semester not found.'}, status=status.HTTP_404_NOT_FOUND)

    with transaction.atomic():
        Semester.objects.update(is_active=False)
        sem.is_active = True
        sem.is_archived = False
        sem.save(update_fields=['is_active', 'is_archived', 'updated_at'])
        AuditLog.objects.create(
            actor=request.user,
            action='SEMESTER_ACTIVATED',
            target_type='Semester',
            target_id=str(sem.id),
            description=f'Activated semester "{sem.name}".',
        )
    return Response(SemesterSerializer(sem).data)


@api_view(['POST'])
@permission_classes([IsAdminRole])
def admin_semester_archive_view(request, pk):
    try:
        sem = Semester.objects.get(pk=pk)
    except Semester.DoesNotExist:
        return Response({'detail': 'Semester not found.'}, status=status.HTTP_404_NOT_FOUND)

    sem.is_archived = True
    sem.is_active = False
    sem.save(update_fields=['is_archived', 'is_active', 'updated_at'])
    AuditLog.objects.create(
        actor=request.user,
        action='SEMESTER_ARCHIVED',
        target_type='Semester',
        target_id=str(sem.id),
        description=f'Archived semester "{sem.name}".',
    )
    return Response(SemesterSerializer(sem).data)


@api_view(['GET', 'PATCH'])
@permission_classes([IsAdminRole])
def admin_platform_settings_view(request):
    setting = PlatformSetting.get_solo()
    if request.method == 'GET':
        return Response(PlatformSettingSerializer(setting).data)

    serializer = PlatformSettingSerializer(setting, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    AuditLog.objects.create(
        actor=request.user,
        action='PLATFORM_SETTINGS_UPDATED',
        target_type='PlatformSetting',
        target_id=str(setting.id),
        description='Updated administrative platform settings.',
        metadata=serializer.data,
    )
    return Response(serializer.data)
