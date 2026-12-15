from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework import status
import logging

# PERMISSION IMPORTS
from rest_framework.permissions import IsAuthenticated

# UTILS IMPORT
from apps.common.utils.custom_response import CustomResponse

logger = logging.getLogger("django")


class LogoutAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            refresh_token = request.data.get("refresh")
            if not refresh_token:
                logger.error(
                    f"[USER:{request.user.id}] Refresh token is required for logout."
                )
                return CustomResponse.error_response(
                    status=status.HTTP_400_BAD_REQUEST,
                    success=False,
                    message="Refresh token is required.",
                    error="refresh_token",
                )

            token = RefreshToken(refresh_token)
            token.blacklist()  # Blacklist the token

            logger.info(f"[USER:{request.user.id}] Successfully logged out.")
            return CustomResponse.success_response(
                status=status.HTTP_205_RESET_CONTENT,
                success=True,
                message="Successfully logged out.",
            )

        except Exception as e:
            logger.exception(f"[USER:{request.user.id}] {e}")
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="Invalid token or already logged out.",
                error=str(e),
            )
