from rest_framework.views import APIView
from rest_framework import status
from rest_framework.exceptions import ValidationError
import logging

# SERIALIZERS IMPORTS
from apps.authentication.serializers.reset_password import (
    UserPasswordResetSerializer,
)


# UTILS IMPORT
from apps.common.utils.custom_response import CustomResponse
from apps.common.utils.extract_validation_error_message import (
    extract_validation_error_message,
)

logger = logging.getLogger("django")


class PasswordResetView(APIView):

    def post(
        self,
        request,
        uid,
        token,
    ):
        try:
            serializer = UserPasswordResetSerializer(
                data=request.data, context={"uid": uid, "token": token}
            )
            serializer.is_valid(raise_exception=True)
            logger.info(f"[USER-PASSWORD-RESET] successfull.")
            return CustomResponse.success_response(
                status=status.HTTP_200_OK,
                success=True,
                message="Password reset successfully.",
            )
        except ValidationError as e:
            # Extract the first human-readable error message
            error_message = extract_validation_error_message(e)
            logger.error(f"[USER-PASSWORD-RESET-ERROR] {error_message}")
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="Password reset failed.",
                error=error_message,
            )
        except Exception as e:
            logger.exception(f"[RESET-PASSWORD-ERROR] {e}")
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="Password reset failed.",
                error="Something went wrong.",
            )
