"""
Custom permissions for business-related views
"""

from rest_framework import permissions
import logging

logger = logging.getLogger(__name__)


class IsBusinessMember(permissions.BasePermission):
    """
    Permission to check if user is an active member of the business.

    Expects business_id to be in view.kwargs or request.data
    """

    message = "You do not have permission to access this business"

    def has_permission(self, request, view):
        """
        Check if user is an active member of the business
        """
        if not request.user or not request.user.is_authenticated:
            return False

        # Get business_id from URL kwargs or request data
        business_id = view.kwargs.get("business_id") or request.data.get("business_id")

        if not business_id:
            logger.warning(
                f"[USER: {request.user.id}] [PERMISSION-CHECK] business_id not provided"
            )
            return False

        # Import here to avoid circular imports
        from apps.business.models.business import Business
        from apps.business.models.business_member import BusinessMember

        # Check if business exists
        try:
            business = Business.objects.get(pk=business_id)
        except Business.DoesNotExist:
            logger.error(
                f"[USER: {request.user.id}] [PERMISSION-CHECK] Business {business_id} not found"
            )
            return False

        # Check if user is an active member
        is_member = BusinessMember.objects.filter(
            business=business, member=request.user, is_active=True
        ).exists()

        if not is_member:
            logger.warning(
                f"[USER: {request.user.id}] [PERMISSION-CHECK] User not a member of business {business_id}"
            )

        return is_member


class IsBusinessOwnerOrPartner(permissions.BasePermission):
    """
    Permission to check if user is business owner or has partner role.

    Used for sensitive operations like inviting members, changing settings, etc.
    """

    message = "Only business owners or partners can perform this action"

    def has_permission(self, request, view):
        """
        Check if user is owner or partner of the business
        """
        if not request.user or not request.user.is_authenticated:
            return False

        business_id = view.kwargs.get("business_id") or request.data.get("business_id")

        if not business_id:
            return False

        from apps.business.models.business import Business
        from apps.business.models.business_member import BusinessMember

        try:
            business = Business.objects.get(pk=business_id)
        except Business.DoesNotExist:
            return False

        # Check if owner
        if business.owner_id == request.user.id:
            return True

        # Check if partner
        is_partner = BusinessMember.objects.filter(
            business=business,
            member=request.user,
            role__group__name="partner",
            is_active=True,
        ).exists()

        return is_partner


class IsDatasetOwnerOrPartnerOrUploader(permissions.BasePermission):
    """
    Permission to check if user can modify/delete a dataset.

    Allows: business owner, partners, or the person who uploaded the dataset
    """

    message = (
        "Only the business owner, partners, or the uploader can perform this action"
    )

    def has_object_permission(self, request, view, obj):
        """
        Check if user can modify the dataset object
        """
        if not request.user or not request.user.is_authenticated:
            return False

        from apps.business.models.business_member import BusinessMember

        business = obj.business

        # Check if owner
        is_owner = business.owner_id == request.user.id

        # Check if partner
        is_partner = BusinessMember.objects.filter(
            business=business,
            member=request.user,
            role__group__name="partner",
            is_active=True,
        ).exists()

        # Check if uploader
        is_uploader = (
            obj.uploaded_by_id == request.user.id
            if hasattr(obj, "uploaded_by_id") and obj.uploaded_by_id
            else False
        )

        return is_owner or is_partner or is_uploader
