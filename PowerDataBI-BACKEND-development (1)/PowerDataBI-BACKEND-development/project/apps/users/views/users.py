from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework import status
import logging

# MODEL IMPORTS
from apps.users.models.user import User

# SERIALIZER IMPORTS
from apps.users.serializers.users import UserDetailSerializer, UserListSerializer

# UTILS IMPORTS
from apps.common.utils.custom_response import CustomResponse

logger = logging.getLogger("django")


class UsersAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, user_id):

        user = request.user if request.user.is_authenticated else None

        try:
            serializer = None
            if user_id:
                # Fetch detail of the required user nly
                user = User.objects.get(pk=user_id)

                serializer = UserDetailSerializer(data=user)

            else:
                users = User.objects.get()
                serializer = UserListSerializer(data=users, many=True)

            if serializer:
                return CustomResponse.success_response(
                    message="Users retrieved successfully", data=serializer.data
                )
        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}][GET-USERS] {str(e)}"
            )

            return CustomResponse.error_response(
                message="An unexpected error occured while processing your request",
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
