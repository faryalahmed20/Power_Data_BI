from rest_framework.views import APIView
from rest_framework.exceptions import ValidationError
from django.contrib.auth import authenticate
from rest_framework import status
from django.db import transaction
import logging

# SERIALIZER IMPORTS
from apps.authentication.serializers.register import RegisterUserSerializer
from apps.business.serializers.business_member import CreateBusinessMemberSerializer

# MODEL IMPORTS
from apps.business.models.business_invitation import BusinessInvitation

# UTILS IMPORTS
from apps.common.utils.custom_response import CustomResponse
from apps.common.utils.extract_validation_error_message import (
    extract_validation_error_message,
)
from .utils import get_token_for_user

logger = logging.getLogger("django")


class UserRegistrationAPIView(APIView):

    def post(self, request):
        try:
            user_data = request.data

            if user_data is None:
                logger.error(
                    "[USER-REGISTRATION-ERROR]: 'user_data' not provided in request."
                )
                return CustomResponse.error_response(
                    status=status.HTTP_400_BAD_REQUEST,
                    success=False,
                    message="User data is required",
                    error="'user_data' field is missing in the request.",
                )

            with transaction.atomic():
                serializer = RegisterUserSerializer(
                    data=user_data, context={"request": request}
                )

                if serializer.is_valid():

                    user = serializer.save()
                    token = user_data.get("token", None)

                    response = {"invitation": {}}
                    response = self.handle_business_invitation(
                        token=token, user=user, response=response
                    )

                    token = get_token_for_user(user)
                    response["token"] = token

                    return CustomResponse.success_response(
                        status=status.HTTP_201_CREATED,
                        success=True,
                        message="User registered successfully",
                        data=response,
                    )

                else:
                    logger.error(
                        f"[USER-REGISTRATION-ERROR]: Validation errors - {serializer.errors}"
                    )
                    return CustomResponse.error_response(
                        status=status.HTTP_400_BAD_REQUEST,
                        success=False,
                        message="Invalid data provided",
                        error=serializer.errors,
                    )

        except ValidationError as e:
            # Extract the first human-readable error message
            error_message = extract_validation_error_message(e)
            logger.error(
                f"[USER:{request.user.id}] [USER-REGISTRATION-ERROR] {error_message}"
            )
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="User registration failed",
                error=error_message,
            )

        except Exception as e:
            logger.exception(f"[USER-REGISTRATION-ERROR]: {e}")
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="Failed to register user",
                error="Something went wrong.",
            )

    def handle_business_invitation(self, token, user, response):
        """
        This function will check whether the invitation exits for the
        given token if it exists then create an entry in BusinessMember Table
        if not then returns the error
        """
        if token:
            try:
                invitation = BusinessInvitation.objects.get(token=token)

            except BusinessInvitation.DoesNotExist:
                logger.error(
                    f"[USER-REGISTRATION-CHECK-INVITATION] Invalid token: {token}"
                )
                response["invitation"]["valid"] = False

            # If the email entered by the user is not same as the invitation email
            if invitation.email != user.email:
                response["invitation"][
                    "email_error"
                ] = "Invitation is not associated with the email being submit"

            # Check if invitation is still valid
            elif invitation.is_used:
                logger.warning(
                    f"[USER-REGISTRATION-CHECK-INVITATION] Invitation {token} already used"
                )
                response["invitation"]["valid"] = False
                response["invitation"]["reason"] = "ALREADY_USED"

            elif not invitation.is_valid():
                logger.warning(f"[CHECK-INVITATION] Invitation {token} expired")
                response["invitation"]["valid"] = False
                response["invitation"]["reason"] = "EXPIRED"

            else:
                data = {
                    "business": invitation.business.id,
                    "member": user.id,
                    "role": invitation.role.id,
                    "invited_by": invitation.invited_by.id,
                    "invited_at": invitation.created_at,
                }

                serializer = CreateBusinessMemberSerializer(data=data)

                if serializer.is_valid(raise_exception=True):
                    serializer.save()
                    # Marking the invitation as USED
                    invitation.is_used = True
                    invitation.save()
                    logger.info(
                        f"[USER-REGISTRATION-CHECK-INVITATION] User and Business membership created successfully"
                    )

                    response["invitation"]["valid"] = True

        return response
