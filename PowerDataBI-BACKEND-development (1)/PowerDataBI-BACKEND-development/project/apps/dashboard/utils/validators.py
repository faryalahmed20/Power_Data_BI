"""
Validation utilities for dashboard operations
"""

import logging
from rest_framework import status
from apps.common.utils.custom_response import CustomResponse

logger = logging.getLogger(__name__)


def validate_business(business_id, user, operation_name="OPERATION"):
    """
    Validate that business exists.

    Args:
        business_id: ID of the business to validate
        user: User object making the request (for logging)
        operation_name: Name of the operation calling this function (for logging)

    Returns:
        tuple: (business, error_response)
            - If validation passes: (business_obj, None)
            - If validation fails: (None, error_response)
    """
    from apps.business.models.business import Business

    user_id = getattr(user, "id", "Anonymous")

    # Validate business_id
    if not business_id:
        logger.error(f"[USER: {user_id}] [{operation_name}] business_id not provided")
        return None, CustomResponse.error_response(
            message="Business ID is required",
            error="business_id not found",
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Check if business exists
    try:
        business = Business.objects.get(pk=business_id)
        logger.debug(
            f"[USER: {user_id}] [{operation_name}] Validated business {business_id}"
        )
        return business, None
    except Business.DoesNotExist:
        logger.error(
            f"[USER: {user_id}] [{operation_name}] Business {business_id} not found"
        )
        return None, CustomResponse.error_response(
            message=f"Business with ID {business_id} not found",
            status=status.HTTP_404_NOT_FOUND,
        )


def validate_dashboard(dashboard_id, business, user, operation_name="OPERATION"):
    """
    Validate that dashboard exists and belongs to the specified business.

    Args:
        dashboard_id: ID of the dashboard to validate
        business: Business object that should own the dashboard
        user: User object making the request (for logging)
        operation_name: Name of the operation calling this function (for logging)

    Returns:
        tuple: (dashboard, error_response)
            - If validation passes: (dashboard_obj, None)
            - If validation fails: (None, error_response)
    """
    from apps.dashboard.models.dashboard import Dashboard

    user_id = getattr(user, "id", "Anonymous")

    # Validate dashboard_id
    if not dashboard_id:
        logger.error(f"[USER: {user_id}] [{operation_name}] dashboard_id not provided")
        return None, CustomResponse.error_response(
            message="Dashboard ID is required",
            error="dashboard_id not found",
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Check if dashboard exists and belongs to the business
    try:
        dashboard = Dashboard.objects.get(pk=dashboard_id, business=business)
        logger.debug(
            f"[USER: {user_id}] [{operation_name}] Validated dashboard {dashboard_id} for business {business.id}"
        )
        return dashboard, None
    except Dashboard.DoesNotExist:
        logger.error(
            f"[USER: {user_id}] [{operation_name}] Dashboard {dashboard_id} not found for business {business.id}"
        )
        return None, CustomResponse.error_response(
            message=f"Dashboard with ID {dashboard_id} not found for this business",
            status=status.HTTP_404_NOT_FOUND,
        )


def validate_business_and_dashboard(
    business_id, dashboard_id, user, operation_name="OPERATION"
):
    """
    Validate that business and dashboard exist and dashboard belongs to business.

    This is a convenience function that combines validate_business()
    and validate_dashboard() calls.

    Args:
        business_id: ID of the business to validate
        dashboard_id: ID of the dashboard to validate
        user: User object making the request (for logging)
        operation_name: Name of the operation calling this function (for logging)

    Returns:
        tuple: (business, dashboard, error_response)
            - If validation passes: (business_obj, dashboard_obj, None)
            - If validation fails: (None, None, error_response)
    """
    # Validate business
    business, error_response = validate_business(business_id, user, operation_name)
    if error_response:
        return None, None, error_response

    # Validate dashboard
    dashboard, error_response = validate_dashboard(
        dashboard_id, business, user, operation_name
    )
    if error_response:
        return None, None, error_response

    return business, dashboard, None
