from rest_framework.views import APIView
from django.contrib.auth import authenticate
from rest_framework import status
from rest_framework.exceptions import ValidationError
from django.utils import timezone
import logging


# SERIALIZERS IMPORTS
from apps.authentication.serializers.login import UserLoginSerializer


# UTILS IMPORT
from apps.common.utils.custom_response import CustomResponse
from apps.common.utils.extract_validation_error_message import (
    extract_validation_error_message,
)
from .utils import get_token_for_user

logger = logging.getLogger("django")


class UserLoginAPIView(APIView):

    def post(self, request):
        try:
            serializer = UserLoginSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)

            username = serializer.data.get("username")
            password = request.data.get("password")

            user = authenticate(request, username=username, password=password)
            if user and not user.is_active:
                logger.error(
                    f"[LOGIN-ERROR]: Inactive user attempted login: {username}"
                )
                return CustomResponse.error_response(
                    status=status.HTTP_403_FORBIDDEN,
                    success=False,
                    message="Your account is deactivated",
                    error={"non_field_errors": ["User account is inactive"]},
                )
            if user is not None:
                user.last_login = timezone.now()
                user.save()
                token = get_token_for_user(user)

                role_name = (
                    user.groups.first().name if user.groups.exists() else "admin"
                )

                if not user.is_superuser:
                    logger.info(
                        f"[LOGIN-SUCCESS]: User {user.username} logged in successfully."
                    )

                    response = {
                        "token": token,
                        "user": {
                            "user_id": user.id,
                            "username": user.username,
                            "email": user.email,
                            "profile_image_url": (
                                request.build_absolute_uri(user.profile_image.url)
                                if user.profile_image
                                else None
                            ),
                            "role": role_name,
                        },
                    }

                    return CustomResponse.success_response(
                        status=status.HTTP_200_OK,
                        success=True,
                        message="Login Successful",
                        data=response,
                    )

                else:

                    response = {
                        "token": token,
                        "user": {
                            "username": user.username,
                            "email": user.email,
                            "role": role_name,
                        },
                    }
                    return CustomResponse.success_response(
                        status=status.HTTP_200_OK,
                        success=True,
                        message="Login Successful",
                        data=response,
                    )

            else:
                logger.error(
                    f"[LOGIN-ERROR]: Invalid credentials for username: {username}"
                )
                return CustomResponse.error_response(
                    status=status.HTTP_404_NOT_FOUND,
                    success=False,
                    message="Username or Password is not Valid",
                    error={"non_field_errors": ["Username or Password is not valid"]},
                )

        except ValidationError as e:
            error_message = extract_validation_error_message(e)
            logger.error(f"[LOGIN-ERROR]: {error_message}")
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="Failed to login",
                error=error_message,
            )

        except Exception as e:
            logger.exception(f"[LOGIN-ERROR]: {e}")
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="Failed to login",
                error="Something went wrong.",
            )
