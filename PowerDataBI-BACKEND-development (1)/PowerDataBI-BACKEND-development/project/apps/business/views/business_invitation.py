from rest_framework.viewsets import ViewSet
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
import logging

# PERMISSION IMPORTS
from rest_framework.permissions import IsAuthenticated

# SERIALIZER IMPORTS
from apps.business.serializers.business_invitation import (
    SendBusinessInvitationSerializer,
    ListBusinessInvitationSerializer,
    DetailBusinessInvitationSerializer,
)
from apps.business.serializers.business_member import CreateBusinessMemberSerializer

# MODEL IMPORTS
from apps.business.models.business import Business
from apps.business.models.business_invitation import BusinessInvitation
from apps.users.models.user import User

# UTILS IMPORTS
from apps.common.utils.custom_response import CustomResponse
from apps.common.utils.extract_validation_error_message import (
    extract_validation_error_message,
)

logger = logging.getLogger("django")


class BusinessInvitationAPI(ViewSet):
    permission_classes = [IsAuthenticated]

    def send_invitation(self, request, business_id=None):
        """
        Send business invitations to an email with specified role

        Expected payload:
        {
            "email": "user2@example.com",
            "role_id": 2
        }
        """
        user = request.user if request.user.is_authenticated else None

        if not user:
            logger.error("[SEND-BUSINESS-INVITATION-EMAIL] User not authenticated")
            return CustomResponse.error_response(
                message="Authentication required",
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            data = request.data.copy()

            # Validate business_id
            if not business_id:
                logger.error(
                    f"[USER: {user.id}] [SEND-BUSINESS-INVITATION-EMAIL] 'business_id' not provided"
                )
                return CustomResponse.error_response(
                    message="Business ID is required",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Check if user is business owner
            try:
                business = Business.objects.get(pk=business_id, owner=user)
            except Business.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}] [SEND-BUSINESS-INVITATION-EMAIL] Business {business_id} not found or not owned by user"
                )
                return CustomResponse.error_response(
                    message="Business not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            serializer = SendBusinessInvitationSerializer(
                data=data, context={"business": business}
            )
            if not serializer.is_valid():

                logger.error(
                    f"[USER: {user.id}] [SEND-BUSINESS-INVITATION-EMAIL] Validation error: {serializer.errors}"
                )
                return CustomResponse.error_response(
                    message="Invalid data provided",
                    error=serializer.errors,
                    status=status.HTTP_400_BAD_REQUEST,
                )

            email = serializer.validated_data["email"]
            role = serializer.validated_data["role_id"]

            logger.info(
                f"[USER: {user.id}] [SEND-BUSINESS-INVITATION-EMAIL] Processing invitation for {email} "
                f"for business {business_id} with role {role.group.name}"
            )

            # Create invitation and queue email task
            from apps.celery.tasks.tasks_business_invitation import (
                send_business_invitation_email_task,
            )

            try:
                # Clean up expired invitations for this email
                BusinessInvitation.delete_expired(email, business)

                # Create new invitation
                invitation = BusinessInvitation.objects.create(
                    business=business,
                    email=email,
                    role=role,
                    invited_by=user,
                )

                logger.info(
                    f"[USER: {user.id}] [SEND-BUSINESS-INVITATION-EMAIL] Created invitation for {email} "
                    f"with token {invitation.token}"
                )

                # Queue async email task
                try:
                    send_business_invitation_email_task.delay(invitation.id)
                except Exception as e:
                    logger.error(
                        f"[USER: {user.id}] [SEND-BUSINESS-INVITATION-EMAIL] Failed to queue email task for invitation {invitation.id}: {str(e)}"
                    )

                response_message = f"Successfully sent invitation to {email}"
                response_data = {
                    "email": email,
                    "invitation_id": invitation.id,
                    "token": str(invitation.token),
                }
                return CustomResponse.success_response(
                    message=response_message,
                    data=response_data,
                    status=status.HTTP_201_CREATED,
                )

            except ValidationError as e:
                # Re-raise validation errors to outer handler
                raise e
            except Exception as e:
                logger.error(
                    f"[USER: {user.id}] [SEND-BUSINESS-INVITATION-EMAIL] Failed to create invitation for {email}: {str(e)}"
                )
                return CustomResponse.error_response(
                    message="Failed to create invitation",
                    error=str(e),
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )

        except ValidationError as e:
            error_message = extract_validation_error_message(e)

            logger.error(
                f"[USER: {user.id}] [SEND-BUSINESS-INVITATION-EMAIL] Validation error: {error_message}"
            )
            return CustomResponse.error_response(
                message=error_message,
                status=status.HTTP_400_BAD_REQUEST,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {user.id}] [SEND-BUSINESS-INVITATION-EMAIL] Unexpected error: {str(e)}"
            )
            return CustomResponse.error_response(
                message="An error occurred while sending invitations",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=False, methods=["GET"])
    def check_invitation(self, request):
        """
        Check if an invitation token is valid

        If the token is invalid then send and

        Expired:
        {
            invitation:{
                valid:False
                reason: EXPIRED
            }
        }

        Already Used:
        {
            invitation:{
                valid:False
                reason: ALREADY_USED
            }
        }

        If token is valid and user acc
        Exists:
        {
            invitation:{
                valid:True
            }
            user_acc_exists: True
        }

        Does not Exists:
        {
            invitation:{
                valid:True
            }
            user_acc_exists: False
            token: sa8ofsjpxadk3dt0mk21lf21ile-aasda912  // token is sent so that FRONTEND will later send it later on signup to complete the
                                                            invitation process
        }

        Query params:
        - token: UUID of the invitation token
        """
        # user = request.user if request.user.is_authenticated else None

        try:
            token = request.query_params.get("token", None)
            response = {"invitation": {"valid": False}}

            if not token:
                logger.error("[CHECK-INVITATION] 'token' query parameter not provided")
                return CustomResponse.error_response(
                    message="Invitation token is required",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            try:
                invitation = BusinessInvitation.objects.get(token=token)
            except BusinessInvitation.DoesNotExist:
                logger.error(f"[CHECK-INVITATION] Invalid token: {token}")
                return CustomResponse.error_response(
                    message="Invalid invitation token",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Check if invitation is still valid
            if invitation.is_used:
                logger.warning(f"[CHECK-INVITATION] Invitation {token} already used")
                response["invitation"]["valid"] = False
                response["invitation"]["reason"] = "ALREADY_USED"
                return CustomResponse.success_response(
                    message="Invitation has already been used",
                    status=status.HTTP_400_BAD_REQUEST,
                    data=response,
                )

            if not invitation.is_valid():
                logger.warning(f"[CHECK-INVITATION] Invitation {token} expired")
                response["invitation"]["valid"] = False
                response["invitation"]["reason"] = "EXPIRED"
                return CustomResponse.success_response(
                    message="Invitation has expired",
                    status=status.HTTP_400_BAD_REQUEST,
                    data=response,
                )

            response["invitation"]["valid"] = True

            logger.info(f"[CHECK-INVITATION] Successfully verified token: {token}")

            user_email = invitation.email
            user_exist = False

            logger.info(
                f"[CHECK-INVITATION] Now checking user existence for email {user_email}"
            )

            user = User.objects.filter(email=user_email).first()

            if user:
                user_exist = True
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
                        f"[CHECK-INVITATION] User and Business membership created successfully"
                    )
            else:
                response["token"] = token

            logger.info(f"[CHECK-INVITATION] User account existence = {user_exist}")

            response["user_acc_exists"] = user_exist
            response["user_email"] = invitation.email

            return CustomResponse.success_response(
                message="Invitation is valid",
                data=response,
                status=status.HTTP_200_OK,
            )

        except ValidationError as e:
            error_message = extract_validation_error_message(e)

            logger.error(f"[USER: {user.id}] [CHECK-INVITATION] Validation error: {e}")
            return CustomResponse.error_response(
                message=error_message,
                status=status.HTTP_400_BAD_REQUEST,
            )

        except Exception as e:
            logger.exception(f"[CHECK-INVITATION] Error: {str(e)}")
            return CustomResponse.error_response(
                message="An error occurred while checking invitation",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def list(self, request, business_id=None):

        user = request.user if request.user.is_authenticated else None

        try:
            business = Business.objects.filter(pk=business_id).first()

            if not business:
                logger.error(
                    f"[USER: {getattr(user,'id','Anonymous')}][VIEW-INVITATION] Business not found"
                )
                return CustomResponse.error_response(
                    message="Business not found", status=status.HTTP_400_BAD_REQUEST
                )

            business_invitations = BusinessInvitation.objects.filter(
                business=business.id
            )

            serializer = ListBusinessInvitationSerializer(
                instance=business_invitations, many=True
            )

            if serializer and serializer.data:

                return CustomResponse.success_response(
                    message="Invitations retrieved successfully",
                    data=serializer.data,
                )

            return CustomResponse.success_response(
                message="No invitations found", status=status.HTTP_204_NO_CONTENT
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user,'id','Anonymous')}][VIEW-INVITATION] Error: {str(e)}"
            )
            return CustomResponse.error_response(
                message="An unexpected error occurred while processing your request",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def retrieve(self, request, pk=None, business_id=None):

        user = request.user if request.user.is_authenticated else None

        try:
            business_invitation = BusinessInvitation.objects.filter(
                pk=pk, business=business_id
            ).first()
            if not business_invitation:
                logger.error(
                    f"[USER: {getattr(user,'id','Anonymous')}][VIEW-INVITATION] Invitation not found"
                )
                return CustomResponse.error_response(
                    message="Invitation not found", status=status.HTTP_400_BAD_REQUEST
                )

            serializer = DetailBusinessInvitationSerializer(
                instance=business_invitation
            )

            return CustomResponse.success_response(
                message="Invitation retrieved successfully",
                data=serializer.data,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user,'id','Anonymous')}][VIEW-INVITATION] Error: {str(e)}"
            )
            return CustomResponse.error_response(
                message="An unexpected error occurred while processing your request",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
