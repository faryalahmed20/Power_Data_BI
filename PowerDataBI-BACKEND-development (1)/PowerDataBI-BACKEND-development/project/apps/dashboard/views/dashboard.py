"""
Dashboard views for API endpoints
"""

from rest_framework import viewsets, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import JSONParser
from rest_framework.decorators import action

from apps.dashboard.models.dashboard import Dashboard
from apps.dashboard.serializers.dashboard import (
    DashboardCreateSerializer,
    DashboardListSerializer,
    DashboardDetailSerializer,
)
from apps.dataset.models import Dataset
from apps.dashboard.causal_analysis.serializers import (
    CausalAnalysisRequestSerializer,
)
from apps.dashboard.models.executive_summary import ExecutiveSummary

from apps.dashboard.causal_analysis.analyzer import (
    CausalAnalyzer,
    ColumnValidationError,
)
from apps.dashboard.models.ai_analysis_result import AIAnalysisResult
from apps.dashboard.models.causal_analysis_result import CausalAnalysisResult
from apps.dashboard.models.trend_analyzer_question import TrendAnalyzerQuestion
from apps.dataset.agents.causal_analysis_agent import CausalAnalysisAgent
from apps.business.permissions import IsBusinessMember

# UTILS IMPORTS
from apps.common.utils.custom_response import CustomResponse

import logging
import hashlib
import json

from django.utils import timezone
from django.db.models import Q

logger = logging.getLogger(__name__)


class DashboardViewSet(viewsets.ModelViewSet):
    """
    ViewSet for dashboard management including creation, listing, and retrieval.
    """

    queryset = Dashboard.objects.all()
    permission_classes = [IsAuthenticated, IsBusinessMember]
    parser_classes = [JSONParser]

    def get_serializer_class(self):
        if self.action == "create":
            return DashboardCreateSerializer
        elif self.action == "retrieve":
            return DashboardDetailSerializer
        return DashboardListSerializer

    def create(self, request, *args, **kwargs):
        """
        Create a new dashboard.

        POST /api/business/<business_id>/dashboard/

        Body (JSON):
        - title: (required) dashboard title
        - description: (optional) dashboard description
        - visibility: (optional) PUBLIC, PRIVATE, or SHARED (default: PRIVATE)
        - dataset_ids: (optional) array of dataset IDs to link with dashboard

        Validations:
        - User must be an active member of the business (checked by IsBusinessMember permission)
        - All dataset IDs must exist and belong to the same business (checked in serializer)
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            # Get business_id from URL kwargs
            business_id = kwargs.get("business_id") or request.data.get("business_id")

            if not business_id:
                logger.error(
                    f"[USER: {user.id}] [CREATE-DASHBOARD] business_id not provided"
                )
                return CustomResponse.error_response(
                    message="Business ID is required",
                    error="business_id not found in URL or request body",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Import here to avoid circular imports
            from apps.business.models.business import Business

            # Check if business exists
            try:
                business = Business.objects.get(pk=business_id)
            except Business.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}] [CREATE-DASHBOARD] Business {business_id} not found"
                )
                return CustomResponse.error_response(
                    message=f"Business with ID {business_id} not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Validate and create dashboard via serializer
            serializer = DashboardCreateSerializer(
                data=request.data, context={"request": request, "business": business}
            )

            if not serializer.is_valid():
                logger.warning(
                    f"[USER: {user.id}] [CREATE-DASHBOARD] Validation failed: {serializer.errors}"
                )
                return CustomResponse.error_response(
                    message="Validation failed",
                    error=serializer.errors,
                    status=status.HTTP_400_BAD_REQUEST,
                )

            dashboard = serializer.save()

            response_serializer = DashboardDetailSerializer(dashboard)

            return CustomResponse.success_response(
                message="Dashboard created successfully",
                data=response_serializer.data,
                status=status.HTTP_201_CREATED,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [CREATE-DASHBOARD] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to create dashboard",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def list(self, request, *args, **kwargs):
        """
        List all dashboards for a specific business.

        GET /api/business/<business_id>/dashboard/

        Returns all dashboards that belong to the specified business.
        User must be an active member of the business (checked by IsBusinessMember permission).
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            # Get business_id from URL kwargs
            business_id = kwargs.get("business_id") or request.query_params.get(
                "business_id"
            )

            if not business_id:
                logger.error(
                    f"[USER: {user.id}] [LIST-DASHBOARDS] business_id not provided"
                )
                return CustomResponse.error_response(
                    message="Business ID is required",
                    error="business_id not found in URL",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Import here to avoid circular imports
            from apps.business.models.business import Business

            # Check if business exists
            try:
                business = Business.objects.get(pk=business_id)
            except Business.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}] [LIST-DASHBOARDS] Business {business_id} not found"
                )
                return CustomResponse.error_response(
                    message=f"Business with ID {business_id} not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Get all dashboards for this business
            dashboards = Dashboard.objects.filter(business=business).order_by(
                "-created_at"
            )

            if not dashboards.exists():
                logger.info(
                    f"[USER: {user.id}] [LIST-DASHBOARDS] No dashboards found for business {business_id}"
                )
                return CustomResponse.success_response(
                    message="No dashboards found for this business",
                    data=[],
                    status=status.HTTP_200_OK,
                )

            # Serialize dashboards
            serializer = DashboardListSerializer(dashboards, many=True)

            logger.info(
                f"[USER: {user.id}] [LIST-DASHBOARDS] Retrieved {dashboards.count()} dashboard(s) for business {business_id}"
            )
            return CustomResponse.success_response(
                message="Dashboards retrieved successfully",
                data=serializer.data,
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [LIST-DASHBOARDS] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to retrieve dashboards",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def retrieve(self, request, *args, **kwargs):
        """
        Get details of a specific dashboard.

        GET /api/business/<business_id>/dashboard/<pk>/

        Returns detailed information about a specific dashboard including:
        - Basic info (title, description, visibility)
        - Context summary
        - Linked datasets
        - Creator information
        User must be an active member of the business (checked by IsBusinessMember permission).
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            # Get dashboard ID from URL
            dashboard_id = kwargs.get("pk")
            business_id = kwargs.get("business_id")

            if not dashboard_id:
                logger.error(
                    f"[USER: {user.id}] [RETRIEVE-DASHBOARD] dashboard_id not provided"
                )
                return CustomResponse.error_response(
                    message="Dashboard ID is required",
                    error="dashboard_id not found in URL",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not business_id:
                logger.error(
                    f"[USER: {user.id}] [RETRIEVE-DASHBOARD] business_id not provided"
                )
                return CustomResponse.error_response(
                    message="Business ID is required",
                    error="business_id not found in URL",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Import here to avoid circular imports
            from apps.business.models.business import Business

            # Check if business exists
            try:
                business = Business.objects.get(pk=business_id)
            except Business.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}] [RETRIEVE-DASHBOARD] Business {business_id} not found"
                )
                return CustomResponse.error_response(
                    message=f"Business with ID {business_id} not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Get the specific dashboard
            try:
                dashboard = Dashboard.objects.get(pk=dashboard_id, business=business)
            except Dashboard.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}] [RETRIEVE-DASHBOARD] Dashboard {dashboard_id} not found for business {business_id}"
                )
                return CustomResponse.error_response(
                    message=f"Dashboard with ID {dashboard_id} not found for this business",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Serialize dashboard
            serializer = DashboardDetailSerializer(dashboard)

            logger.info(
                f"[USER: {user.id}] [RETRIEVE-DASHBOARD] Retrieved dashboard {dashboard_id} - {dashboard.title}"
            )
            return CustomResponse.success_response(
                message="Dashboard retrieved successfully",
                data=serializer.data,
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [RETRIEVE-DASHBOARD] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to retrieve dashboard",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def destroy(self, request, *args, **kwargs):
        """
        Delete a dashboard.

        DELETE /api/business/<business_id>/dashboard/<pk>/

        Validation:
        - Only business owner, partner, or the person who created the dashboard can delete it
        - User must be an active member of the business
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            dashboard_id = kwargs.get("pk")
            business_id = kwargs.get("business_id")

            if not dashboard_id:
                logger.error(
                    f"[USER: {user.id}] [DELETE-DASHBOARD] dashboard_id not provided"
                )
                return CustomResponse.error_response(
                    message="Dashboard ID is required",
                    error="dashboard_id not found in URL",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not business_id:
                logger.error(
                    f"[USER: {user.id}] [DELETE-DASHBOARD] business_id not provided"
                )
                return CustomResponse.error_response(
                    message="Business ID is required",
                    error="business_id not found in URL",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Import here to avoid circular imports
            from apps.business.models.business import Business
            from apps.business.models.business_member import BusinessMember

            # Check if business exists
            try:
                business = Business.objects.get(pk=business_id)
            except Business.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}] [DELETE-DASHBOARD] Business {business_id} not found"
                )
                return CustomResponse.error_response(
                    message=f"Business with ID {business_id} not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Get the dashboard
            try:
                dashboard = Dashboard.objects.get(pk=dashboard_id, business=business)
            except Dashboard.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}] [DELETE-DASHBOARD] Dashboard {dashboard_id} not found for business {business_id}"
                )
                return CustomResponse.error_response(
                    message=f"Dashboard with ID {dashboard_id} not found for this business",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Check if user has permission to delete
            # Allow: 1) Business owner, 2) Partner role, 3) Dashboard creator
            is_owner = business.owner_id == request.user.id

            is_partner = BusinessMember.objects.filter(
                business=business,
                member=request.user,
                role__group__name="partner",
                is_active=True,
            ).exists()

            is_creator = (
                dashboard.created_by == request.user.id
                if hasattr(dashboard, "created_by") and dashboard.created_by
                else False
            )

            if not (is_owner or is_partner or is_creator):
                logger.error(
                    f"[USER: {user.id}] [DELETE-DASHBOARD] User does not have permission to delete dashboard {dashboard_id}"
                )
                return CustomResponse.error_response(
                    message="You do not have permission to delete this dashboard. Only the business owner, partners, or the person who created it can delete.",
                    status=status.HTTP_403_FORBIDDEN,
                )

            # Store dashboard info before deletion
            dashboard_title = dashboard.title
            dataset_count = dashboard.datasets.count()

            # Delete the dashboard
            dashboard.delete()

            logger.info(
                f"[USER: {user.id}] [DELETE-DASHBOARD] Successfully deleted dashboard {dashboard_id} - {dashboard_title}"
            )

            return CustomResponse.success_response(
                message="Dashboard deleted successfully",
                data={
                    "id": dashboard_id,
                    "title": dashboard_title,
                    "datasets_unlinked": dataset_count,
                },
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [DELETE-DASHBOARD] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to delete dashboard",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def partial_update(self, request, *args, **kwargs):
        """
        Update dashboard title or description.

        PATCH /api/business/<business_id>/dashboard/<pk>/

        Body (JSON):
        - title: (optional) new title
        - description: (optional) new description

        Validation:
        - Only business owner, partner, or the person who created the dashboard can update it
        - User must be an active member of the business
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            dashboard_id = kwargs.get("pk")
            business_id = kwargs.get("business_id")

            if not dashboard_id:
                logger.error(
                    f"[USER: {user.id}] [UPDATE-DASHBOARD] dashboard_id not provided"
                )
                return CustomResponse.error_response(
                    message="Dashboard ID is required",
                    error="dashboard_id not found in URL",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not business_id:
                logger.error(
                    f"[USER: {user.id}] [UPDATE-DASHBOARD] business_id not provided"
                )
                return CustomResponse.error_response(
                    message="Business ID is required",
                    error="business_id not found in URL",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Import here to avoid circular imports
            from apps.business.models.business import Business
            from apps.business.models.business_member import BusinessMember

            # Check if business exists
            try:
                business = Business.objects.get(pk=business_id)
            except Business.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}] [UPDATE-DASHBOARD] Business {business_id} not found"
                )
                return CustomResponse.error_response(
                    message=f"Business with ID {business_id} not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Get the dashboard
            try:
                dashboard = Dashboard.objects.get(pk=dashboard_id, business=business)
            except Dashboard.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}] [UPDATE-DASHBOARD] Dashboard {dashboard_id} not found for business {business_id}"
                )
                return CustomResponse.error_response(
                    message=f"Dashboard with ID {dashboard_id} not found for this business",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Check if user has permission to update
            # Allow: 1) Business owner, 2) Partner role, 3) Dashboard creator
            is_owner = business.owner_id == request.user.id

            is_partner = BusinessMember.objects.filter(
                business=business,
                member=request.user,
                role__group__name="partner",
                is_active=True,
            ).exists()

            is_creator = (
                dashboard.created_by.id == request.user.id
                if hasattr(dashboard, "created_by") and dashboard.created_by
                else False
            )

            if not (is_owner or is_partner or is_creator):
                logger.error(
                    f"[USER: {user.id}] [UPDATE-DASHBOARD] User does not have permission to update dashboard {dashboard_id}"
                )
                return CustomResponse.error_response(
                    message="You do not have permission to update this dashboard. Only the business owner, partners, or the person who created it can update.",
                    status=status.HTTP_403_FORBIDDEN,
                )

            # Get update fields
            title = request.data.get("title")
            description = request.data.get("description")

            # Track what was updated
            updated_fields = []

            if title is not None:
                dashboard.title = title
                updated_fields.append("title")

            if description is not None:
                dashboard.description = description
                updated_fields.append("description")

            if not updated_fields:
                logger.warning(
                    f"[USER: {user.id}] [UPDATE-DASHBOARD] No fields provided to update for dashboard {dashboard_id}"
                )
                return CustomResponse.error_response(
                    message="No fields provided to update",
                    error="Please provide title or description",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Update last modified by
            dashboard.last_modified_by = request.user

            # Save changes
            dashboard.save(
                update_fields=["title", "description", "last_modified_by", "updated_at"]
            )

            logger.info(
                f"[USER: {user.id}] [UPDATE-DASHBOARD] Successfully updated dashboard {dashboard_id} - Fields: {', '.join(updated_fields)}"
            )

            return CustomResponse.success_response(
                message=f"Dashboard updated successfully",
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [UPDATE-DASHBOARD] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to update dashboard",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["get"], url_path="prompt-history")
    def get_dashboard_prompt_history(self, request, *args, **kwargs):
        """
        Retrieve the prompt history for a specific dashboard.

        GET /api/business/<business_id>/dashboard/<pk>/prompt-history/
        """
        from apps.dashboard.models.dashboard_prompt_history import (
            DashboardPromptHistory,
        )

        dashboard = self.get_object()

        history = (
            DashboardPromptHistory.objects.filter(dashboard=dashboard)
            .select_related("user", "response_graph")
            .order_by("executed_at")
        )

        data = [
            {
                "id": entry.id,
                "prompt_text": entry.prompt_text,
                "executed_at": entry.executed_at.strftime("%Y-%m-%d %H:%M:%S"),
                "user": {
                    "id": entry.user.id,
                    "full_name": entry.user.get_full_name(),
                },
                "response_graph": (
                    {
                        "id": entry.response_graph.id,
                        "title": entry.response_graph.title,
                        "status": entry.response_graph.status,
                    }
                    if entry.response_graph
                    else None
                ),
            }
            for entry in history
        ]

        return CustomResponse.success_response(
            message="Prompt history retrieved successfully",
            data=data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="ai-insights")
    def generate_ai_insights(self, request, *args, **kwargs):
        """
        Generate AI-powered business insights for a dashboard.

        Retrieves the first linked dataset from the dashboard and generates
        AI-powered insights (trends, anomalies, comparisons, predictions).

        POST /api/business/<business_id>/dashboard/<pk>/ai-insights/

        Request Body (JSON):
        {
            "options": {
                "sample_size": 50,
                "num_top_values": 5
            }
        }

        Response: {
            "insights": [
                {
                    "type": "trends|anomalies|comparisons|predictions",
                    "title": str,
                    "description": str,
                    "metric": str,
                    "change": str,
                    "confidence": str,
                    "period": str,
                    "timestamp": str
                },
                ...
            ],
            "metadata": dict
        }
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )
        restart_raw = request.query_params.get("restart", "false")
        restart = str(restart_raw).strip().lower() in {"1", "true", "yes", "on"}

        try:
            dashboard_id = kwargs.get("pk")
            business_id = kwargs.get("business_id")

            # Validate dashboard_id
            if not dashboard_id:
                logger.error(
                    f"[USER: {user.id}] [DASHBOARD-AI-INSIGHTS] dashboard_id not provided"
                )
                return CustomResponse.error_response(
                    message="Dashboard ID is required",
                    error="dashboard_id not found in URL",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Validate business_id
            if not business_id:
                logger.error(
                    f"[USER: {user.id}] [DASHBOARD-AI-INSIGHTS] business_id not provided"
                )
                return CustomResponse.error_response(
                    message="Business ID is required",
                    error="business_id not found in URL",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Import here to avoid circular imports
            from apps.business.models.business import Business

            # Check if business exists
            try:
                business = Business.objects.get(pk=business_id)
            except Business.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}] [DASHBOARD-AI-INSIGHTS] Business {business_id} not found"
                )
                return CustomResponse.error_response(
                    message=f"Business with ID {business_id} not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Get the dashboard
            try:
                dashboard = Dashboard.objects.get(pk=dashboard_id, business=business)
            except Dashboard.DoesNotExist:
                logger.error(
                    f"[USER: {user.id}] [DASHBOARD-AI-INSIGHTS] Dashboard {dashboard_id} not found for business {business_id}"
                )
                return CustomResponse.error_response(
                    message=f"Dashboard with ID {dashboard_id} not found for this business",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Check if dashboard has linked datasets
            if not dashboard.datasets.exists():
                logger.error(
                    f"[USER: {user.id}] [DASHBOARD-AI-INSIGHTS] Dashboard {dashboard_id} has no linked datasets"
                )
                return CustomResponse.error_response(
                    message="Dashboard has no linked datasets",
                    error="Please link at least one dataset to the dashboard before generating AI insights",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Get the first linked dataset
            dataset = dashboard.datasets.first()

            if not hasattr(dataset, "schema"):
                logger.error(
                    f"[USER: {user.id}] [DASHBOARD-AI-INSIGHTS] Dataset {dataset.id} has not been ingested yet"
                )
                return CustomResponse.error_response(
                    message="Dataset has not been ingested yet",
                    error=f"Dataset {dataset.id} requires ingestion before generating insights",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            try:
                from apps.dataset.agents.ai_insights_agent_v2 import AIInsightsAgentV2

                logger.info(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}] [DASHBOARD-AI-INSIGHTS] "
                    f"Generating insights for dashboard {dashboard_id} using dataset {dataset.id}"
                )

                agent = AIInsightsAgentV2()

                options = request.data.get("options", {}) if request.data else {}
                hash_payload = {
                    "dashboard_id": dashboard.id,
                    "dataset_id": dataset.id,
                    "options": options,
                }
                input_hash = hashlib.sha256(
                    json.dumps(hash_payload, sort_keys=True, default=str).encode(
                        "utf-8"
                    )
                ).hexdigest()

                if not restart:
                    cached_result = (
                        AIAnalysisResult.objects.filter(
                            dashboard=dashboard,
                            dataset=dataset,
                            input_hash=input_hash,
                            status="success",
                        )
                        .exclude(result_json__isnull=True)
                        .order_by("-computed_at", "-updated_at")
                        .first()
                    )

                    if cached_result:
                        logger.info(
                            f"[USER: {getattr(user, 'id', 'Anonymous')}] [DASHBOARD-AI-INSIGHTS] "
                            f"Returning cached insights for dashboard {dashboard_id}"
                        )
                        return CustomResponse.success_response(
                            message="AI insights retrieved successfully",
                            data=cached_result.result_json,
                            status=status.HTTP_200_OK,
                        )

                result = agent.analyze(
                    dataset_id=dataset.id,
                    business_id=business_id,
                    user_id=getattr(user, "id", None),
                    optional_params=options,
                )

                if result["success"]:
                    AIAnalysisResult.objects.update_or_create(
                        dashboard=dashboard,
                        dataset=dataset,
                        input_hash=input_hash,
                        defaults={
                            "result_json": result.get("data"),
                            "status": "success",
                            "error_message": None,
                            "computed_at": timezone.now(),
                        },
                    )

                    logger.info(
                        f"[USER: {getattr(user, 'id', 'Anonymous')}] [DASHBOARD-AI-INSIGHTS] "
                        f"Successfully generated insights for dashboard {dashboard_id}"
                    )
                    return CustomResponse.success_response(
                        message=result["message"],
                        data=result["data"],
                        status=status.HTTP_200_OK,
                    )
                else:
                    AIAnalysisResult.objects.update_or_create(
                        dashboard=dashboard,
                        dataset=dataset,
                        input_hash=input_hash,
                        defaults={
                            "result_json": (
                                result.get("data") if isinstance(result, dict) else None
                            ),
                            "status": "failed",
                            "error_message": (
                                result.get("message", "Unknown error")
                                if isinstance(result, dict)
                                else "Unknown error"
                            ),
                            "computed_at": timezone.now(),
                        },
                    )

                    logger.warning(
                        f"[USER: {getattr(user, 'id', 'Anonymous')}] [DASHBOARD-AI-INSIGHTS] "
                        f"Failed to generate insights: {result.get('message', 'Unknown error')}"
                    )
                    return CustomResponse.error_response(
                        message=result["message"],
                        error=result.get("message", "Unknown error"),
                        status=status.HTTP_400_BAD_REQUEST,
                    )

            except ImportError:
                logger.error(
                    f"[USER: {user.id}] [DASHBOARD-AI-INSIGHTS] AIInsightsAgentV2 could not be imported"
                )
                return CustomResponse.error_response(
                    message="AI insights module not available",
                    error="AIInsightsAgentV2 could not be imported",
                    status=status.HTTP_501_NOT_IMPLEMENTED,
                )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [DASHBOARD-AI-INSIGHTS] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to generate AI insights",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["post"], url_path="trend-analyze")
    def trend_analyze(self, request, *args, **kwargs):
        """
        Analyze trends for a dashboard and store the question/answer.

        POST /api/business/<business_id>/dashboard/<pk>/trend-analyze/
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            dashboard_id = kwargs.get("pk")
            business_id = kwargs.get("business_id")

            if not dashboard_id:
                return CustomResponse.error_response(
                    message="Dashboard ID is required",
                    error="dashboard_id not found in URL",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not business_id:
                return CustomResponse.error_response(
                    message="Business ID is required",
                    error="business_id not found in URL",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            user_question = request.data.get("question") if request.data else None
            if not user_question:
                return CustomResponse.error_response(
                    message="Question is required",
                    error="Please provide a question in the request body",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            from apps.business.models.business import Business

            try:
                business = Business.objects.get(pk=business_id)
            except Business.DoesNotExist:
                return CustomResponse.error_response(
                    message=f"Business with ID {business_id} not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            try:
                dashboard = Dashboard.objects.get(pk=dashboard_id, business=business)
            except Dashboard.DoesNotExist:
                return CustomResponse.error_response(
                    message=f"Dashboard with ID {dashboard_id} not found for this business",
                    status=status.HTTP_404_NOT_FOUND,
                )

            if not dashboard.datasets.exists():
                return CustomResponse.error_response(
                    message="Dashboard has no linked datasets",
                    error="Please link at least one dataset to the dashboard before running trend analysis",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            dataset = dashboard.datasets.first()

            if not hasattr(dataset, "schema"):
                return CustomResponse.error_response(
                    message="Dataset has not been ingested yet",
                    error=f"Dataset {dataset.id} requires ingestion before running trend analysis",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            from apps.dataset.agents import TrendAnalyzerAgent

            logger.info(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [DASHBOARD-TREND-ANALYZE] "
                f"Running trend analysis for dashboard {dashboard_id}, dataset {dataset.id}"
            )

            agent = TrendAnalyzerAgent()
            options = request.data.get("options", {}) if request.data else {}

            result = agent.analyze(
                dataset_id=dataset.id,
                business_id=business_id,
                user_id=getattr(user, "id", None),
                user_question=user_question,
                optional_params=options,
            )

            if result.get("status") != "success":
                return CustomResponse.error_response(
                    message=result.get("error_message", "Trend analysis failed"),
                    error=result.get("error_message", "Unknown error"),
                    status=status.HTTP_400_BAD_REQUEST,
                )

            featured_raw = (
                request.data.get("featured", False) if request.data else False
            )
            if isinstance(featured_raw, str):
                featured = featured_raw.strip().lower() in {"1", "true", "yes", "on"}
            else:
                featured = bool(featured_raw)

            trend_record = TrendAnalyzerQuestion.objects.create(
                dashboard=dashboard,
                dataset=dataset,
                question=user_question,
                answer_json=result.get("data"),
                featured=featured,
            )

            return CustomResponse.success_response(
                message="Trend analysis completed successfully",
                data={
                    "dashboard_id": dashboard.id,
                    "dataset_id": dataset.id,
                    "trend_question_id": trend_record.id,
                    "featured": trend_record.featured,
                    "result": result.get("data"),
                },
                status=status.HTTP_200_OK,
            )

        except ImportError:
            return CustomResponse.error_response(
                message="Trend analyzer module not available",
                error="TrendAnalyzerAgent could not be imported",
                status=status.HTTP_501_NOT_IMPLEMENTED,
            )
        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [DASHBOARD-TREND-ANALYZE] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to analyze trends",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["get"], url_path="causal-analysis-columns")
    def causal_analysis_columns(self, request, *args, **kwargs):
        """
        Get available numeric columns for causal analysis.

        GET /api/business/<business_id>/dashboard/<pk>/causal-analysis-columns/
        """
        try:
            dashboard_id = kwargs.get("pk")
            business_id = kwargs.get("business_id")

            if not dashboard_id or not business_id:
                return CustomResponse.error_response(
                    message="Dashboard ID and Business ID are required",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            from apps.business.models.business import Business

            try:
                business = Business.objects.get(pk=business_id)
            except Business.DoesNotExist:
                return CustomResponse.error_response(
                    message=f"Business with ID {business_id} not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            try:
                dashboard = Dashboard.objects.get(pk=dashboard_id, business=business)
            except Dashboard.DoesNotExist:
                return CustomResponse.error_response(
                    message=f"Dashboard with ID {dashboard_id} not found for this business",
                    status=status.HTTP_404_NOT_FOUND,
                )

            if not dashboard.datasets.exists():
                return CustomResponse.error_response(
                    message="Dashboard has no linked datasets",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            dataset = dashboard.datasets.first()

            if not hasattr(dataset, "schema"):
                return CustomResponse.error_response(
                    message="Dataset has not been ingested yet",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Get column metadata
            column_metadata = dataset.schema.column_metadata.all()

            numeric_columns = []
            all_columns = []

            for col in column_metadata:
                col_info = {
                    "name": col.column_name,
                    "data_type": col.data_type,
                    "semantic_role": col.semantic_role,
                }
                all_columns.append(col_info)

                if col.data_type == "numeric":
                    numeric_columns.append(col_info)

            return CustomResponse.success_response(
                message="Available columns retrieved successfully",
                data={
                    "numeric_columns": numeric_columns,
                    "all_columns": all_columns,
                    "dataset_id": dataset.id,
                    "dataset_name": dataset.name,
                },
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(f"Failed to get available columns: {str(e)}")
            return CustomResponse.error_response(
                message="Failed to retrieve available columns",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["post"], url_path="causal-analysis")
    def causal_analysis(self, request, *args, **kwargs):
        """
        Run causal/what-if analysis immediately for a dashboard.

        POST /api/business/<business_id>/dashboard/<pk>/causal-analysis/

                Request Body (JSON) - OPTIONAL:
        {
            "outcome_column": "net_revenue"  // Optional - will auto-select best column if not provided
        }

                Query Params:
                - restart: true|false (default false). If false, cached success for the requested
                    column is returned when available.

                Or send empty body {} or no body at all for automatic column selection.
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            dashboard_id = kwargs.get("pk")
            business_id = kwargs.get("business_id")

            if not dashboard_id:
                return CustomResponse.error_response(
                    message="Dashboard ID is required",
                    error="dashboard_id not found in URL",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not business_id:
                return CustomResponse.error_response(
                    message="Business ID is required",
                    error="business_id not found in URL",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            serializer = CausalAnalysisRequestSerializer(data=request.data)
            if not serializer.is_valid():
                return CustomResponse.error_response(
                    message="Validation failed",
                    error=serializer.errors,
                    status=status.HTTP_400_BAD_REQUEST,
                )

            outcome_column = serializer.validated_data.get("outcome_column") or None
            restart_raw = request.query_params.get("restart", "false")
            restart = str(restart_raw).strip().lower() in {"1", "true", "yes", "on"}

            from apps.business.models.business import Business

            try:
                business = Business.objects.get(pk=business_id)
            except Business.DoesNotExist:
                return CustomResponse.error_response(
                    message=f"Business with ID {business_id} not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            try:
                dashboard = Dashboard.objects.get(pk=dashboard_id, business=business)
            except Dashboard.DoesNotExist:
                return CustomResponse.error_response(
                    message=f"Dashboard with ID {dashboard_id} not found for this business",
                    status=status.HTTP_404_NOT_FOUND,
                )

            if not dashboard.datasets.exists():
                return CustomResponse.error_response(
                    message="Dashboard has no linked datasets",
                    error="Please link at least one dataset to the dashboard before running causal analysis",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            dataset = dashboard.datasets.first()

            if not hasattr(dataset, "schema"):
                return CustomResponse.error_response(
                    message="Dataset has not been ingested yet",
                    error=f"Dataset {dataset.id} requires ingestion before running causal analysis",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            causal_result = CausalAnalysisResult.objects.filter(
                dashboard=dashboard, dataset=dataset
            ).first()

            # If user has not provided a colum then return the first stored result
            if not outcome_column and causal_result and causal_result.result_json:

                return CustomResponse.success_response(
                    message="Causal analysis retrieved successfully",
                    data=causal_result.result_json,
                    status=status.HTTP_200_OK,
                )

            requested_column_obj = None
            if outcome_column:
                requested_column_obj = (
                    dataset.schema.column_metadata.filter(
                        Q(column_name=outcome_column)
                        | Q(column_name__iexact=outcome_column)
                        | Q(original_label=outcome_column)
                        | Q(original_label__iexact=outcome_column)
                    )
                    .order_by("id")
                    .first()
                )

                if not requested_column_obj:
                    available_columns = list(
                        dataset.schema.column_metadata.values_list(
                            "column_name", flat=True
                        )
                    )
                    return CustomResponse.error_response(
                        message="Invalid outcome column",
                        error={
                            "requested_column": outcome_column,
                            "detail": "Requested outcome column does not exist in dataset schema",
                            "available_columns": available_columns,
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )

            if not restart and requested_column_obj:
                cached_result = (
                    CausalAnalysisResult.objects.filter(
                        dashboard=dashboard,
                        dataset=dataset,
                        column=requested_column_obj,
                        status="success",
                    )
                    .exclude(result_json__isnull=True)
                    .order_by("-computed_at", "-updated_at")
                    .first()
                )

                if cached_result:
                    return CustomResponse.success_response(
                        message="Causal analysis retrieved successfully",
                        data=cached_result.result_json,
                        status=status.HTTP_200_OK,
                    )

            logger.info(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [CAUSAL-ANALYSIS] "
                f"Running causal analysis for dashboard {dashboard_id}, outcome={outcome_column or 'auto-select'}, restart={restart}"
            )

            hash_payload = {
                "dashboard_id": dashboard.id,
                "dataset_id": dataset.id,
                "outcome_column": outcome_column,
                "request_data": request.data if request.data else {},
            }
            input_hash = hashlib.sha256(
                json.dumps(hash_payload, sort_keys=True, default=str).encode("utf-8")
            ).hexdigest()

            agent = CausalAnalysisAgent()
            result = agent.analyze(
                dataset_id=dataset.id,
                business_id=business_id,
                user_id=getattr(user, "id", 0),
                outcome_column=outcome_column,
            )

            # Resolve actual column used by the analysis (auto-selection may change it).
            actual_outcome_column = (
                result.get("data", {}).get("outcome_column")
                if isinstance(result, dict)
                else None
            )
            actual_column_obj = None
            if actual_outcome_column:
                actual_column_obj = (
                    dataset.schema.column_metadata.filter(
                        Q(column_name=actual_outcome_column)
                        | Q(column_name__iexact=actual_outcome_column)
                        | Q(original_label=actual_outcome_column)
                        | Q(original_label__iexact=actual_outcome_column)
                    )
                    .order_by("id")
                    .first()
                )
            if not actual_column_obj:
                actual_column_obj = requested_column_obj

            if not result.get("success"):
                if actual_column_obj:
                    CausalAnalysisResult.objects.update_or_create(
                        dashboard=dashboard,
                        dataset=dataset,
                        column=actual_column_obj,
                        input_hash=input_hash,
                        defaults={
                            "result_json": result,
                            "status": "failed",
                            "error_message": result.get("error", "Unknown error"),
                            "computed_at": timezone.now(),
                        },
                    )

                return CustomResponse.error_response(
                    message="Causal analysis failed",
                    error=result.get("error")
                    or result.get("message")
                    or "Unknown error",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Get the actual outcome column used (might have been auto-selected)
            actual_outcome_column = result["data"]["outcome_column"]

            response_data = {
                "dashboard_id": dashboard.id,
                "dataset_id": dataset.id,
                "outcome_column": actual_outcome_column,
                "auto_selected": outcome_column is None,
                "executive_summary": result["data"].get("executive_summary", ""),
                "key_insights": result["data"].get("recommendations", []),
                "ui_sections": {
                    "overview": {
                        "executive_summary": result["data"].get(
                            "executive_summary", ""
                        ),
                        "confidence_score": result["data"]["metadata"].get(
                            "confidence_score", 0
                        ),
                    },
                    "quick_scenarios": result["data"].get("scenarios", []),
                    "detected_relationships": result["data"].get("drivers", []),
                    "recommendations": result["data"].get("recommendations", []),
                },
                "metadata": result["data"].get("metadata", {}),
            }

            if not actual_column_obj:
                return CustomResponse.error_response(
                    message="Failed to persist causal analysis",
                    error={
                        "detail": "Could not map outcome column to dataset schema",
                        "outcome_column": actual_outcome_column,
                    },
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )

            CausalAnalysisResult.objects.update_or_create(
                dashboard=dashboard,
                dataset=dataset,
                column=actual_column_obj,
                input_hash=input_hash,
                defaults={
                    "result_json": response_data,
                    "status": "success",
                    "error_message": None,
                    "computed_at": timezone.now(),
                },
            )

            return CustomResponse.success_response(
                message="Causal analysis generated successfully",
                data=response_data,
                status=status.HTTP_200_OK,
            )

        except ColumnValidationError as e:
            # Handle column validation errors with structured data
            logger.warning(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [CAUSAL-ANALYSIS] Validation error: {str(e)}"
            )

            return CustomResponse.error_response(
                message="Invalid outcome column",
                error={
                    "detail": str(e),
                    "requested_column": e.requested_column,
                    "column_exists": e.column_exists,
                    "suggestions": e.suggestions,
                    "available_columns": e.available_columns,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        except ValueError as e:
            # Handle other validation errors
            error_msg = str(e)
            logger.warning(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [CAUSAL-ANALYSIS] Validation error: {error_msg}"
            )

            return CustomResponse.error_response(
                message="Causal analysis validation failed",
                error=error_msg,
                status=status.HTTP_400_BAD_REQUEST,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [CAUSAL-ANALYSIS] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to run causal analysis",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["post"], url_path="causal-analysis/simulate")
    def simulate_causal_impact(self, request, *args, **kwargs):
        """
        Simulate the impact of driver adjustments.
        Used for real-time slider updates in the What-If Simulator.

        POST /api/business/<business_id>/dashboard/<pk>/causal-analysis/simulate/

        Body:
        {
            "outcome_column": "Revenue",
            "drivers": [...],  // Drivers list from initial analysis
            "adjustments": {
                "Marketing Spend": 5000.0,  // Absolute delta change
                "Unit Price": -2.5
            }
        }
        """
        try:
            outcome_column = request.data.get("outcome_column")
            drivers = request.data.get("drivers", [])
            adjustments = request.data.get("adjustments", {})

            if not outcome_column:
                return CustomResponse.error_response(
                    message="Outcome column is required",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            dashboard_id = kwargs.get("pk")
            dashboard = Dashboard.objects.get(pk=dashboard_id)
            dataset = dashboard.datasets.first()

            agent = CausalAnalysisAgent()
            agent.dataset = dataset
            agent._load_data_to_df()

            simulation_result = agent.simulate(
                adjustments=adjustments, outcome_column=outcome_column, drivers=drivers
            )

            if not simulation_result.get("success"):
                return CustomResponse.error_response(
                    message="Simulation failed",
                    error=simulation_result.get("message"),
                    status=status.HTTP_400_BAD_REQUEST,
                )

            return CustomResponse.success_response(
                message="Simulation completed",
                data=simulation_result,
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(f"Simulation API failed: {str(e)}")
            return CustomResponse.error_response(
                message="Failed to simulate impact",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["post"], url_path="executive-summary")
    def generate_executive_summary(self, request, *args, **kwargs):
        """
        Generate executive summary by synthesizing AI Insights, Causal Analysis, and Trend Analysis.

        POST /api/business/<business_id>/dashboard/<pk>/executive-summary/

        Returns a high-level executive summary combining all three analysis modules.
        """
        user = request.user
        dashboard = self.get_object()

        restart = request.query_params.get("restart", "false").lower()

        try:
            if restart == "false":
                logger.info(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}] [EXECUTIVE-SUMMARY] "
                    f"Retrieving existing summary for Dashboard {dashboard.id}"
                )

                # If not restarting, just return existing summary if it exists
                executive_summary = ExecutiveSummary.objects.filter(
                    dashboard=dashboard
                ).first()

                if executive_summary and executive_summary.summary_text:

                    executive_summary = {
                        **executive_summary.summary_text,
                        "generated_at": executive_summary.updated_at.isoformat(),
                    }

                    return CustomResponse.success_response(
                        message="Executive summary generated successfully",
                        data=executive_summary,
                        status=status.HTTP_200_OK,
                    )

            # Either restart=true, or restart=false with no cached summary -> generate.
            # Get the first dataset linked to this dashboard
            dataset = dashboard.datasets.first()
            if not dataset:
                return CustomResponse.error_response(
                    message="No dataset linked to this dashboard",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            logger.info(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [EXECUTIVE-SUMMARY] "
                f"Generating summary for Dashboard {dashboard.id}, Dataset {dataset.id}"
            )

            # Load stored analysis results
            ai_result = (
                AIAnalysisResult.objects.filter(
                    dashboard=dashboard, dataset=dataset, status="success"
                )
                .order_by("-computed_at")
                .first()
            )

            causal_result = (
                CausalAnalysisResult.objects.filter(
                    dashboard=dashboard, dataset=dataset, status="success"
                )
                .order_by("-computed_at")
                .first()
            )

            trend_questions = TrendAnalyzerQuestion.objects.filter(
                dashboard=dashboard, dataset=dataset, featured=True
            ).order_by("-created_at")[
                :5
            ]  # Get up to 5 featured questions
            trend_questions_data = [
                {"question": tq.question, "answer": tq.answer_json}
                for tq in trend_questions
            ]

            # Check eligibility (at least AI and Causal must exist)
            missing_analyses = []
            if not ai_result:
                missing_analyses.append("AI Insights")
            if not causal_result:
                missing_analyses.append("Causal Analysis")

            if missing_analyses:
                return CustomResponse.error_response(
                    message="Insufficient analysis data to generate executive summary",
                    error={
                        "missing": missing_analyses,
                        "detail": f"Please run {' and '.join(missing_analyses)} first",
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Invoke ExecutiveSummaryAgent for synthesis
            from apps.dataset.agents.executive_summary_agent import (
                ExecutiveSummaryAgent,
            )

            logger.info(f"Synthesizing summary with AI for Dashboard {dashboard.id}")
            agent = ExecutiveSummaryAgent()

            summary_data = agent.synthesize(
                dashboard_title=dashboard.title,
                dataset_name=dataset.file_name,
                ai_insights=ai_result.result_json,
                causal_analysis=causal_result.result_json,
                trend_questions=trend_questions_data,
            )

            executive_summary_obj, _ = ExecutiveSummary.objects.update_or_create(
                dashboard=dashboard,
                defaults={
                    "ai_analysis": ai_result.result_json,
                    "causal_analysis": causal_result.result_json,
                    "trends_analysis": trend_questions_data or None,
                    "summary_text": summary_data,
                },
            )

            # Combine synthesized results with metadata
            executive_summary = {
                **summary_data,
                "generated_at": executive_summary_obj.updated_at.isoformat(),
            }

            logger.info(f"Synthesis complete for Dashboard {dashboard.id}")
            return CustomResponse.success_response(
                message="Executive summary generated successfully",
                data=executive_summary,
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [EXECUTIVE-SUMMARY] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to generate executive summary",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["GET"], url_path="visualization-queries")
    def dashboard_queries(self, request, pk=None, business_id=None):
        """
        Get all visualization queries for the dashboard.

        GET /api/business/<business_id>/dashboard/{id}/visualization-queries/
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            dashboard = self.get_object()

            # Security: Verify User is member of the business
            from apps.business.models.business_member import BusinessMember

            is_member = BusinessMember.objects.filter(
                business_id=dashboard.business_id, member=request.user, is_active=True
            ).exists()

            if not is_member:
                logger.error(
                    f"[USER: {user.id}] [DASHBOARD-DASHBOARD-QUERIES] User not a member of business {dashboard.business_id}"
                )
                return CustomResponse.error_response(
                    message="You do not have permission to access this dashboard",
                    status=status.HTTP_403_FORBIDDEN,
                )

            dataset = dashboard.datasets.first()

            return CustomResponse.success_response(
                message="Dashboards and queries retrieved successfully",
                data=dataset.suggested_dashboard_queries,
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [DASHBOARD-DASHBOARD-QUERIES] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to retrieve dashboards and queries",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["GET"], url_path="trend-analyzer-queries")
    def trend_analyzer_queries(self, request, pk=None, business_id=None):
        """
        Get all trend analyzer queries for the dashboard.

        GET /api/business/<business_id>/dashboard/{id}/trend-analyzer-queries/
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            dashboard = self.get_object()

            # Security: Verify User is member of the business
            from apps.business.models.business_member import BusinessMember

            is_member = BusinessMember.objects.filter(
                business_id=dashboard.business_id, member=request.user, is_active=True
            ).exists()

            if not is_member:
                logger.error(
                    f"[USER: {user.id}] [DASHBOARD-TREND-ANALYZER-QUERIES] User not a member of business {dashboard.business_id}"
                )
                return CustomResponse.error_response(
                    message="You do not have permission to access this dashboard",
                    status=status.HTTP_403_FORBIDDEN,
                )

            dataset = dashboard.datasets.first()

            return CustomResponse.success_response(
                message="Trend analyzer queries retrieved successfully",
                data=dataset.suggested_queries,
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [DASHBOARD-TREND-ANALYZER-QUERIES] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to retrieve trend analyzer queries",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
