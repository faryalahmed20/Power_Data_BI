from rest_framework.views import APIView
from rest_framework import status
from rest_framework.exceptions import ValidationError
import logging

# SERIALIZERS IMPORTS
from apps.authentication.serializers.send_reset_password_email import (
    SendResetPasswordEmailSerializer,
)


# UTILS IMPORT
from apps.common.utils.custom_response import CustomResponse
from apps.common.utils.extract_validation_error_message import (
    extract_validation_error_message,
)


logger = logging.getLogger("django")


class SendResetPasswordEmail(APIView):

    def post(self, request):
        try:
            serializer = SendResetPasswordEmailSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)

            logger.info(f"[SEND-RESET-PASSWORD-EMAIL] successfull.")
            return CustomResponse.success_response(
                status=status.HTTP_200_OK,
                success=True,
                message="Email sent successfully.",
            )
        except ValidationError as e:
            error_message = extract_validation_error_message(e)
            logger.error(f"[RESET-PASSWORD-EMAIL-ERROR] {error_message}")
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="Failed to send Reset Password email",
                error=error_message,
            )
        except Exception as e:
            logger.exception(f"[RESET-EMAIL-ERROR] {e}")
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="Failed to send Reset Password email",
                error="Something went wrong.",
            )
