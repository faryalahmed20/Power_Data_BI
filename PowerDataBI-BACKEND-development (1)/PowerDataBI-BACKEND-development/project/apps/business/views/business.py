from rest_framework.views import APIView
from rest_framework.viewsets import ViewSet
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from django.utils import timezone
import logging

# PERMISSION IMPORTS
from rest_framework.permissions import IsAuthenticated

# SERIALIZER IMPORTS
from apps.business.serializers.business import (
    CreateBusinessSerializer,
    BusinessListSerializer,
    BusinessDetailSerializer,
)
from apps.business.serializers.business_invitation import (
    SendBusinessInvitationSerializer,
)
from apps.business.serializers.business_member import CreateBusinessMemberSerializer

# MODEL IMPORTS
from apps.business.models.business import Business
from apps.business.models.business_invitation import BusinessInvitation
from apps.users.models.user import User
from apps.business.models.business_member import BusinessMember

# UTILS IMPORTS
from apps.common.utils.custom_response import CustomResponse
from apps.common.utils.extract_validation_error_message import (
    extract_validation_error_message,
)

logger = logging.getLogger("django")


class BusinessAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, business_id=None):
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )
        try:
            if business_id:

                try:
                    business = Business.objects.get(pk=business_id)

                    # Check if user is a member of this business and is active
                    user_membership = BusinessMember.objects.filter(
                        business=business, member=request.user, is_active=True
                    ).exists()

                    if not user_membership:
                        raise BusinessMember.DoesNotExist

                except Business.DoesNotExist:
                    logger.error(
                        f"[USER: {user.id}] [GET-BUSINESS] Business with ID {business_id} does not exist."
                    )
                    return CustomResponse.error_response(
                        message=f"Business with ID {business_id} does not exist.",
                        status=status.HTTP_404_NOT_FOUND,
                    )
                except BusinessMember.DoesNotExist:
                    logger.error(
                        f"[USER: {user.id}] [GET-BUSINESS] User is not a member of business {business_id}."
                    )
                    return CustomResponse.error_response(
                        message="You do not have permission to access this business.",
                        status=status.HTTP_403_FORBIDDEN,
                    )

                # try:
                #     business = Business.objects.get(pk=business_id, owner=request.user)
                # except Business.DoesNotExist:
                #     logger.error(
                #         f"[USER: {user.id}] [GET-BUSINESS] Business with ID {business_id} does not exist or you do not have permission."
                #     )
                #     return CustomResponse.error_response(
                #         message=f"Business with ID {business_id} does not exist or you do not have permission to access it.",
                #         status=status.HTTP_404_NOT_FOUND,
                #     )
                serializer = BusinessDetailSerializer(
                    business, context={"request": request}
                )
                logger.info(
                    f"[USER: {user.id}] [GET-BUSINESS] Business {business_id} retrieved."
                )
                return CustomResponse.success_response(
                    message="Business retrieved successfully",
                    data=serializer.data,
                    status=status.HTTP_200_OK,
                )
            else:

                try:
                    user_memberships = BusinessMember.objects.filter(
                        member=request.user, is_active=True
                    ).select_related("business", "role__group")

                    if not user_memberships.exists():
                        return CustomResponse.success_response(
                            message="You are not a member of any business.",
                            data=[],
                            status=status.HTTP_200_OK,
                        )

                    # Build response with business id, role, name, and logo
                    businesses_data = []
                    for membership in user_memberships:
                        business_info = {
                            "id": membership.business.id,
                            "role": membership.role.group.name,
                            "business_name": membership.business.business_name,
                            "logo": (
                                request.build_absolute_uri(membership.business.logo.url)
                                if membership.business.logo
                                else None
                            ),
                        }
                        businesses_data.append(business_info)

                except Exception as e:
                    logger.error(
                        f"[USER: {user.id}] [GET-BUSINESS] Error retrieving user businesses: {str(e)}"
                    )
                    return CustomResponse.error_response(
                        message="You do not have permission to access any business.",
                        status=status.HTTP_403_FORBIDDEN,
                    )

                logger.info(
                    f"[USER: {user.id}] [GET-BUSINESS] All businesses retrieved."
                )
                return CustomResponse.success_response(
                    message="Businesses retrieved successfully",
                    data=businesses_data,
                    status=status.HTTP_200_OK,
                )
        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [GET-BUSINESS] {str(e)}"
            )
            return CustomResponse.error_response(
                message="An error occurred while retrieving business(es)",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def post(self, request):
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )
        try:
            data = request.data
            if not data:
                logger.error(f"[USER: {user.id}] [CREATE-BUSINESS] 'data' not provided")
                return CustomResponse.error_response(
                    message="Data for business not provided",
                    error="'data' not found",
                    status=status.HTTP_400_BAD_REQUEST,
                )
            business_name = data.get("business_name", None)
            if not business_name:
                logger.error(
                    f"[USER: {user.id}] [CREATE-BUSINESS] 'business_name' not provided"
                )
                return CustomResponse.error_response(
                    message="Business name is required",
                    error="'business_name' not found",
                    status=status.HTTP_400_BAD_REQUEST,
                )
            industry = data.get("industry_type", None)
            if not industry:
                logger.error(
                    f"[USER: {user.id}] [CREATE-BUSINESS] 'industry' not provided"
                )
                return CustomResponse.error_response(
                    message="Industry type is required",
                    error="'industry' not found",
                    status=status.HTTP_400_BAD_REQUEST,
                )
            payload = data.copy()
            payload["owner"] = request.user.id
            serializer = CreateBusinessSerializer(data=payload)
            if serializer.is_valid(raise_exception=True):
                serializer.save()
                logger.info(
                    f"[USER: {user.id}] [CREATE-BUSINESS] Business created successfully."
                )
                return CustomResponse.success_response(
                    message="Business created successfully",
                    status=status.HTTP_201_CREATED,
                )
            logger.error(f"[USER: {user.id}] [CREATE-BUSINESS] {serializer.errors}")
            return CustomResponse.error_response(
                message="Unable to create business",
                status=status.HTTP_400_BAD_REQUEST,
            )
        except ValidationError as e:
            error_message = extract_validation_error_message(e)
            logger.error(f"[USER: {user.id}] [CREATE-BUSINESS] {error_message}")
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message=error_message,
            )
        except Exception as e:
            logger.exception(f"[USER: {user.id}] [CREATE-BUSINESS] {str(e)}")
            return CustomResponse.error_response(
                message="An unexpected error occurred while processing your request",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def put(self, request, business_id=None):
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )
        try:
            if not business_id:
                logger.error(
                    f"[USER: {user.id}] [UPDATE-BUSINESS] 'business_id' not provided"
                )
                return CustomResponse.error_response(
                    message="Business ID is required for update",
                    error="'business_id' not found",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            try:
                business = Business.objects.get(pk=business_id, owner=request.user)
            except Business.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}] [DELETE-BUSINESS] Business with ID {business_id}"
                )

                return CustomResponse.error_response(
                    message=f"Business with ID {business_id} does not exist",
                    status=status.HTTP_404_NOT_FOUND,
                )

            data = request.data.copy()
            data["owner"] = request.user.id

            # Handle logo: only include if it's an actual file upload
            if "logo" in data:
                from django.core.files.uploadedfile import (
                    InMemoryUploadedFile,
                    TemporaryUploadedFile,
                )

                # Remove logo if it's not a file (e.g., empty string, null, or URL string)
                if not isinstance(
                    data["logo"], (InMemoryUploadedFile, TemporaryUploadedFile)
                ):
                    print(
                        "logo is not a file upload, removing from data",
                    )
                    data.pop("logo")

            serializer = CreateBusinessSerializer(business, data=data, partial=True)

            if serializer.is_valid(raise_exception=True):
                serializer.save()
                logger.info(
                    f"[USER: {user.id}] [UPDATE-BUSINESS] Business {business_id} updated."
                )

                return CustomResponse.success_response(
                    message="Business updated successfully",
                    data=serializer.data,
                    status=status.HTTP_200_OK,
                )

            logger.error(f"[USER: {user.id}] [UPDATE-BUSINESS] {serializer.errors}")
            return CustomResponse.error_response(
                message="Unable to update business",
                status=status.HTTP_400_BAD_REQUEST,
            )

        except ValidationError as e:
            error_message = extract_validation_error_message(e)
            logger.error(f"[USER: {user.id}] [UPDATE-BUSINESS] {error_message}")

            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message=error_message,
            )

        except Exception as e:
            logger.exception(f"[USER: {user.id}] [UPDATE-BUSINESS] {str(e)}")

            return CustomResponse.error_response(
                message="An unexpected error occurred while updating the business",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def delete(self, request, business_id=None):
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:

            if not business_id:
                logger.error(
                    f"[USER: {user.id}] [DELETE-BUSINESS] 'business_id' not provided"
                )
                return CustomResponse.error_response(
                    message="Business ID is required for deletion",
                    error="'business_id' not found",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            try:
                business = Business.objects.get(pk=business_id, owner=request.user)
            except Business.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}] [DELETE-BUSINESS] Business with ID {business_id}"
                )

                return CustomResponse.error_response(
                    message=f"Business with ID {business_id} does not exist",
                    status=status.HTTP_404_NOT_FOUND,
                )

            business_name = business.business_name
            business.delete()

            logger.info(
                f"[USER: {user.id}] [DELETE-BUSINESS] Business {business_id} deleted."
            )
            return CustomResponse.success_response(
                message=f"Business '{business_name}' deleted successfully",
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(f"[USER: {user.id}] [DELETE-BUSINESS] {str(e)}")
            return CustomResponse.error_response(
                message="An unexpected error occurred while deleting the business",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
