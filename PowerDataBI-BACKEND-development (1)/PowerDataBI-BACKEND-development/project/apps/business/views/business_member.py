from rest_framework.views import APIView
from rest_framework.viewsets import ViewSet
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from django.utils import timezone
import logging

# PERMISSION IMPORTS
from rest_framework.permissions import IsAuthenticated

# SERIALIZER IMPORTS,
from apps.business.serializers.business_member import (
    ListBusinessMemberSerializer,
    DetailBusinessMemberSerializer,
)

# MODEL IMPORTS
from apps.business.models.business import Business
from apps.business.models.business_member import BusinessMember
from apps.users.models.group_profile import GroupProfile

# UTILS IMPORTS
from apps.common.utils.custom_response import CustomResponse
from apps.common.utils.extract_validation_error_message import (
    extract_validation_error_message,
)
from apps.common.models.utils import Status


logger = logging.getLogger("django")


class BusinessMemberViewsetAPIView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request, business_id, id=None):

        user = request.user if request.user.is_authenticated else None

        try:

            if not business_id:
                logger.error(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}][GET-BUSINESS-MEMBERS] 'business_id' missing"
                )
                return CustomResponse.error_response(
                    message="Business ID is required",
                    status=status.HTTP_400_BAD_REQUEST,
                )
            serializer = None

            business = Business.objects.filter(pk=business_id).first()
            if not business:
                logger.error(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}][GET-BUSINESS-MEMBERS] Business {business_id} not found"
                )
                return CustomResponse.error_response(
                    message="Business not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            if id:
                try:
                    business_members = BusinessMember.objects.get(
                        pk=id, business=business_id
                    )
                    logger.info(
                        f"[USER: {getattr(user, 'id', 'Anonymous')}][GET-BUSINESS-MEMBERS] fetching details for BusinessMember ID: {id}"
                    )
                    serializer = DetailBusinessMemberSerializer(
                        instance=business_members
                    )
                except BusinessMember.DoesNotExist:
                    logger.error(
                        f"[USER: {getattr(user, 'id', 'Anonymous')}][GET-BUSINESS-MEMBERS] BusinessMember ID {id} not found in business {business_id}"
                    )
                    return CustomResponse.error_response(
                        message="Member not found in this business",
                        status=status.HTTP_404_NOT_FOUND,
                    )
            else:
                business_members = BusinessMember.objects.filter(business=business_id)
                serializer = ListBusinessMemberSerializer(
                    instance=business_members, many=True
                )
                logger.info(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}][GET-BUSINESS-MEMBERS] Fetched members for Business ID: {business_id}"
                )
            if serializer:
                logger.info(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}][GET-BUSINESS-MEMBERS] Data retrieved successfully"
                )
                return CustomResponse.success_response(
                    message=f"Members for the business retrieved successfully",
                    data=serializer.data,
                )

            logger.error(
                f"[USER: {user.id}] [GET-BUSINESS-MEMBERS] {serializer._errors}"
            )
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message="Unexpected error occurred while processing your request",
            )

        except ValidationError as e:
            error_message = extract_validation_error_message(e)
            logger.error(f"[USER: {user.id}] [GET-BUSINESS-MEMBERS] {error_message}")
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message=error_message,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}][GET-BUSINESS-MEMBERS] {str(e)}"
            )

            return CustomResponse.error_response(
                message="An unexpected error occured while processing your request",
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def delete(self, request, business_id, id):
        user = request.user if request.user.is_authenticated else None

        try:
            # Validate required parameters
            if not business_id:
                logger.error(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}][DELETE-BUSINESS-MEMBERS] 'business_id' missing"
                )
                return CustomResponse.error_response(
                    message="Business ID is required",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not id:
                logger.error(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}][DELETE-BUSINESS-MEMBERS] 'id' missing"
                )
                return CustomResponse.error_response(
                    message="Member ID is required",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            from apps.business.models.business import Business

            # Verify user owns the business
            try:
                business = Business.objects.get(pk=business_id, owner=user)
            except Business.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}][DELETE-BUSINESS-MEMBERS] Business {business_id} not found or user is not the owner"
                )
                return CustomResponse.error_response(
                    message="Business not found or you do not have permission to manage members",
                    status=status.HTTP_403_FORBIDDEN,
                )

            # Retrieve the business member to delete
            try:
                business_member = BusinessMember.objects.get(pk=id, business=business)
            except BusinessMember.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}][DELETE-BUSINESS-MEMBERS] BusinessMember ID {id} not found in business {business_id}"
                )
                return CustomResponse.error_response(
                    message="Member not found in this business",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Prevent deletion of business owner
            if business_member.is_owner:
                logger.warning(
                    f"[USER: {user.id}][DELETE-BUSINESS-MEMBERS] Attempted to delete business owner with BusinessMember ID {id}"
                )
                return CustomResponse.error_response(
                    message="Cannot remove the business owner from the business",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Prevent self-deletion
            if business_member.member_id == user.id:
                logger.warning(
                    f"[USER: {user.id}][DELETE-BUSINESS-MEMBERS] Attempted self-deletion from business {business_id}"
                )
                return CustomResponse.error_response(
                    message="You cannot remove yourself from the business. Please ask another owner to do this.",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Store member info for logging before deletion
            member_name = (
                business_member.member.get_full_name()
                or business_member.member.username
            )
            member_email = business_member.member.email
            role_name = (
                business_member.role.group.name if business_member.role else "Unknown"
            )

            # Delete the business member
            business_member.delete()

            logger.info(
                f"[USER: {user.id}][DELETE-BUSINESS-MEMBERS] Successfully removed member '{member_name}' "
                f"({member_email}) with role '{role_name}' from business {business_id}"
            )

            return CustomResponse.success_response(
                message=f"Member '{member_name}' has been successfully removed from the business",
                status=status.HTTP_200_OK,
            )

        except ValidationError as e:
            error_message = extract_validation_error_message(e)
            logger.error(
                f"[USER: {getattr(user, 'id', 'Anonymous')}][DELETE-BUSINESS-MEMBERS] {error_message}"
            )
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message=error_message,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}][DELETE-BUSINESS-MEMBERS] {str(e)}"
            )

            return CustomResponse.error_response(
                message="An unexpected error occurred while processing your request",
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def put(self, request, business_id, id):
        """
        Update business member's status (active/inactive) and/or role

        Expected payload:
        {
            "is_active": true/false (optional),
            "role_id": <role_id> (optional)
        }
        """
        user = request.user if request.user.is_authenticated else None

        try:
            # Validate required parameters
            if not business_id:
                logger.error(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}][UPDATE-BUSINESS-MEMBERS] 'business_id' missing"
                )
                return CustomResponse.error_response(
                    message="Business ID is required",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not id:
                logger.error(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}][UPDATE-BUSINESS-MEMBERS] 'id' missing"
                )
                return CustomResponse.error_response(
                    message="ID is required",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Import Business model for ownership check
            from apps.business.models.business import Business

            # Verify user owns the business
            try:
                business = Business.objects.get(pk=business_id, owner=user)
            except Business.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}][UPDATE-BUSINESS-MEMBERS] Business {business_id} not found or user is not the owner"
                )
                return CustomResponse.error_response(
                    message="Business not found or you do not have permission to manage members",
                    status=status.HTTP_403_FORBIDDEN,
                )

            # Retrieve the business member to update
            try:
                business_member = BusinessMember.objects.get(pk=id, business=business)
            except BusinessMember.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}][UPDATE-BUSINESS-MEMBERS] ID {id} not found "
                )
                return CustomResponse.error_response(
                    message="Member not found in this business",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Extract update data
            data = request.data
            is_active = data.get("is_active", None)
            role_id = data.get("role_id", None)

            # Validate that at least one field is provided for update
            if is_active is None and role_id is None:
                logger.error(
                    f"[USER: {user.id}][UPDATE-BUSINESS-MEMBERS] No update fields provided"
                )
                return CustomResponse.error_response(
                    message="No data to update",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Prevent updating the business owner
            if business_member.is_owner:
                logger.warning(
                    f"[USER: {user.id}][UPDATE-BUSINESS-MEMBERS] Attempted to update business owner {id}"
                )
                return CustomResponse.error_response(
                    message="Cannot modify the business owner's details",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Store original values for logging
            original_is_active = business_member.is_active
            original_role = business_member.role

            # Update is_active if provided
            if is_active is not None:
                if not isinstance(is_active, bool):
                    logger.error(
                        f"[USER: {user.id}][UPDATE-BUSINESS-MEMBERS] Invalid 'is_active' value: {is_active}"
                    )
                    return CustomResponse.error_response(
                        message="Status must be boolean variable",
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                business_member.is_active = is_active

            # Update role if provided
            if role_id is not None:
                try:
                    new_role = GroupProfile.objects.get(pk=role_id)
                except GroupProfile.DoesNotExist:
                    logger.error(
                        f"[USER: {user.id}][UPDATE-BUSINESS-MEMBERS] Role {role_id} does not exist"
                    )
                    return CustomResponse.error_response(
                        message="Role does not exist",
                        status=status.HTTP_404_NOT_FOUND,
                    )

                # Validate that the new role is active
                if new_role.status != Status.ACTIVE:
                    logger.warning(
                        f"[USER: {user.id}][UPDATE-BUSINESS-MEMBERS] Attempted to assign inactive role {role_id}"
                    )
                    return CustomResponse.error_response(
                        message="Cannot assign an inactive role to a member",
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                # Check for unique_together constraint (business, member, role)
                duplicate_member = (
                    BusinessMember.objects.filter(
                        business=business, member=business_member.member, role=new_role
                    )
                    .exclude(pk=business_member.pk)
                    .exists()
                )

                if duplicate_member:
                    logger.error(
                        f"[USER: {user.id}][UPDATE-BUSINESS-MEMBERS] Member with BusinessMember ID {id} already has role {role_id} in business {business_id}"
                    )
                    return CustomResponse.error_response(
                        message="Member already has this role in the business",
                        status=status.HTTP_409_CONFLICT,
                    )

                business_member.role = new_role

            # Save the updated business member
            business_member.save()

            # Prepare detailed logging
            changes_log = []
            if is_active is not None and is_active != original_is_active:
                status_change = "activated" if is_active else "deactivated"
                changes_log.append(f"status changed to {status_change}")

            if role_id is not None and new_role.id != original_role.id:
                changes_log.append(
                    f"role changed from '{original_role.group.name}' to '{new_role.group.name}'"
                )

            changes_str = ", ".join(changes_log) if changes_log else "no changes"

            logger.info(
                f"[USER: {user.id}][UPDATE-BUSINESS-MEMBERS] Successfully updated member '{business_member.member.get_full_name() or business_member.member.username}' "
                f"({business_member.member.email}): {changes_str} in business {business_id}"
            )

            # Serialize and return updated member
            serializer = DetailBusinessMemberSerializer(business_member)

            return CustomResponse.success_response(
                message="Member updated successfully",
                data=serializer.data,
                status=status.HTTP_200_OK,
            )

        except ValidationError as e:
            error_message = extract_validation_error_message(e)
            logger.error(
                f"[USER: {getattr(user, 'id', 'Anonymous')}][UPDATE-BUSINESS-MEMBERS] {error_message}"
            )
            return CustomResponse.error_response(
                status=status.HTTP_400_BAD_REQUEST,
                success=False,
                message=error_message,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}][UPDATE-BUSINESS-MEMBERS] {str(e)}"
            )

            return CustomResponse.error_response(
                message="An unexpected error occurred while processing your request",
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
