from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.permissions import IsAdminRole
from achievements.models import AuditLog
from .models import Guideline
from .serializers import GuidelineSerializer


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def published_guidelines_view(request):
    qs = Guideline.objects.filter(is_published=True).order_by('display_order', 'id')
    return Response(GuidelineSerializer(qs, many=True).data)


@api_view(['GET', 'POST'])
@permission_classes([IsAdminRole])
def admin_guidelines_list_create_view(request):
    if request.method == 'GET':
        qs = Guideline.objects.all().order_by('display_order', 'id')
        return Response(GuidelineSerializer(qs, many=True).data)

    serializer = GuidelineSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    guideline = serializer.save(created_by=request.user)
    AuditLog.objects.create(
        actor=request.user,
        action='GUIDELINE_CREATED',
        target_type='Guideline',
        target_id=str(guideline.id),
        description=f'Created guideline "{guideline.title}".',
    )
    return Response(GuidelineSerializer(guideline).data, status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
@permission_classes([IsAdminRole])
def admin_guideline_detail_view(request, pk):
    try:
        guideline = Guideline.objects.get(pk=pk)
    except Guideline.DoesNotExist:
        return Response({'detail': 'Guideline not found.'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'DELETE':
        title = guideline.title
        guideline.delete()
        AuditLog.objects.create(
            actor=request.user,
            action='GUIDELINE_DELETED',
            target_type='Guideline',
            target_id=str(pk),
            description=f'Deleted guideline "{title}".',
        )
        return Response({'detail': 'Guideline removed.'}, status=status.HTTP_200_OK)

    serializer = GuidelineSerializer(guideline, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    updated = serializer.save()
    AuditLog.objects.create(
        actor=request.user,
        action='GUIDELINE_UPDATED',
        target_type='Guideline',
        target_id=str(updated.id),
        description=f'Updated guideline "{updated.title}" (published={updated.is_published}).',
    )
    return Response(GuidelineSerializer(updated).data)
