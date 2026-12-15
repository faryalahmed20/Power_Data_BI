from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from apps.users.models.group_profile import GroupProfile
from apps.users.serializers.group_profile import GroupProfileSerializer
from apps.common.utils.custom_response import CustomResponse


class GroupProfileViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = GroupProfile.objects.all()
    serializer_class = GroupProfileSerializer
    permission_classes = [IsAuthenticated]

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)
        return CustomResponse.success_response(
            data=serializer.data, message="Roles retrieved successfully"
        )

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        return CustomResponse.success_response(
            data=serializer.data, message="Roles retrieved successfully"
        )
