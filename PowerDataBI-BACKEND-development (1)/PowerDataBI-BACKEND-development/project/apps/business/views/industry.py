from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from apps.business.models.industry import Industry
from apps.business.serializers.industry import IndustrySerializer
from apps.common.utils.custom_response import CustomResponse


class IndustryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Industry.objects.all()
    serializer_class = IndustrySerializer
    permission_classes = [IsAuthenticated]

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        serializer = self.get_serializer(queryset, many=True)
        return CustomResponse.success_response(
            data=serializer.data, message="Industries retrieved successfully"
        )

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        return CustomResponse.success_response(
            data=serializer.data, message="Industry retrieved successfully"
        )
