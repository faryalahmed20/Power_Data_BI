from django.conf import settings as django_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.views import APIView
import logging

from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token

from apps.authentication.serializers.google_auth import GoogleAuthSerializer
from apps.common.utils.custom_response import CustomResponse
from apps.common.utils.extract_validation_error_message import (
    extract_validation_error_message,
)
from apps.users.models.user import User
from .utils import get_token_for_user

logger = logging.getLogger("django")


class GoogleAuthView(APIView):

    def post(self, request):
        try:
            logger.info("[GOOGLE-AUTH]: Google OAuth authentication request received")
            serializer = GoogleAuthSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)

            if not django_settings.GOOGLE_CLIENT_ID:
                logger.error("[GOOGLE-AUTH-ERROR]: GOOGLE_CLIENT_ID not configured")
                return CustomResponse.error_response(
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    success=False,
                    message="Google authentication is not configured.",
                    error="GOOGLE_CLIENT_ID_MISSING",
                )

            token = serializer.validated_data["id_token"]

            try:
                google_user_info = google_id_token.verify_oauth2_token(
                    token,
                    google_requests.Request(),
                    django_settings.GOOGLE_CLIENT_ID,
                )
                logger.info(
                    f"[GOOGLE-AUTH]: Token verified successfully for email: {google_user_info.get('email')}"
                )
            except ValueError as e:
                logger.error(f"[GOOGLE-AUTH-ERROR]: Invalid Google ID token — {e}")
                return CustomResponse.error_response(
                    status=status.HTTP_401_UNAUTHORIZED,
                    success=False,
                    message="Invalid Google token.",
                    error=str(e),
                )

            email = google_user_info.get("email")
            if not email or not google_user_info.get("email_verified"):
                logger.error("[GOOGLE-AUTH-ERROR]: Google email not verified")
                return CustomResponse.error_response(
                    status=status.HTTP_400_BAD_REQUEST,
                    success=False,
                    message="Google authentication failed.",
                    error="Email not verified by Google.",
                )

            email = email.lower()
            first_name = google_user_info.get("given_name", "")
            last_name = google_user_info.get("family_name", "")

            user = User.objects.filter(email=email).first()
            is_new_user = False

            if user is None:
                username = email.split("@")[0]
                base_username = username
                counter = 1
                while User.objects.filter(username=username).exists():
                    username = f"{base_username}{counter}"
                    counter += 1

                user = User.objects.create_user(
                    username=username,
                    email=email,
                    first_name=first_name,
                    last_name=last_name,
                )
                user.set_unusable_password()
                user.is_active = True
                user.save(update_fields=["password", "is_active"])
                is_new_user = True
                logger.info(f"[GOOGLE-AUTH]: New user created: {username} ({email})")
            else:
                logger.info(f"[GOOGLE-AUTH]: Existing user login: {user.email}")
                if not user.is_active:
                    return CustomResponse.error_response(
                        status=status.HTTP_403_FORBIDDEN,
                        success=False,
                        message="Your account is deactivated.",
                        error="USER_INACTIVE",
                    )

                changed_fields = []
                if first_name and not user.first_name:
                    user.first_name = first_name
                    changed_fields.append("first_name")
                if last_name and not user.last_name:
                    user.last_name = last_name
                    changed_fields.append("last_name")
                if changed_fields:
                    user.save(update_fields=changed_fields)
                    logger.info(
                        f"[GOOGLE-AUTH]: Updated user profile fields: {', '.join(changed_fields)} for {user.email}"
                    )

            user.last_login = timezone.now()
            user.save(update_fields=["last_login"])

            token_payload = get_token_for_user(user)
            role_name = user.groups.first().name if user.groups.exists() else "admin"

            logger.info(
                f"[GOOGLE-AUTH]: User {user.email} authenticated successfully (is_new_user={is_new_user})"
            )

            return CustomResponse.success_response(
                status=status.HTTP_200_OK,
                success=True,
                message="Login Successful",
                data={
                    "token": token_payload,
                    "user": {
                        "user_id": user.id,
                        "username": user.username,
                        "email": user.email,
                        "first_name": user.first_name,
                        "last_name": user.last_name,
                        "profile_image_url": (
                            request.build_absolute_uri(user.profile_image.url)
                            if user.profile_image
                            else None
                        ),
                        "role": role_name,
                    },
                    "is_new_user": is_new_user,
                },
            )

        except ValidationError as e:
            error_message = extract_validation_error_message(e)
            logger.error(f"[GOOGLE-AUTH-ERROR]: {error_message}")
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="Google authentication failed.",
                error=error_message,
            )
        except Exception as e:
            logger.exception(f"[GOOGLE-AUTH-ERROR]: {e}")
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="Google authentication failed.",
                error="Something went wrong.",
            )
