from rest_framework.views import APIView
from rest_framework import status
from rest_framework.exceptions import ValidationError
import logging

# PERMISSION IMPORTS
from rest_framework.permissions import IsAuthenticated

# SERIALIZERS IMPORTS
from apps.authentication.serializers.change_password import (
    ChangePasswordSerializer,
)


# UTILS IMPORT
from apps.common.utils.custom_response import CustomResponse
from apps.common.utils.extract_validation_error_message import (
    extract_validation_error_message,
)

logger = logging.getLogger("django")


class ChangePasswordAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:

            serializer = ChangePasswordSerializer(
                data=request.data, context={"request": request}
            )

            if serializer.is_valid():
                user = request.user
                user.set_password(serializer.validated_data["new_password"])
                user.is_initial_password_changed = True
                user.save()
                logger.info(
                    f"[USER:{request.user.id}] [USER-CHANGE-PASSWORD] Password changed successfully."
                )
                return CustomResponse.success_response(
                    status=status.HTTP_200_OK,
                    success=True,
                    message="Password changed successfully.",
                )
            logger.error(
                f"[USER:{request.user.id}] [USER-CHANGE-PASSWORD] {serializer.errors}"
            )
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="Password change failed.",
                error=serializer.errors,
            )
        except ValidationError as e:
            # Extract the first human-readable error message
            error_message = extract_validation_error_message(e)
            logger.error(
                f"[USER:{request.user.id}] [USER-CHANGE-PASSWORD] {error_message}"
            )
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="Failed to change password",
                error=error_message,
            )
        except Exception as e:
            logger.exception(f"[USER:{request.user.id}] [USER-CHANGE-PASSWORD] {e}")
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="Failed to changed password",
                error="Something went wrong.",
            )
