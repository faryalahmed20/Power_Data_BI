"""
Dashboard views for API endpoints
"""

import json
from urllib import response
from rest_framework import viewsets, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.parsers import JSONParser
from rest_framework.decorators import action
from rest_framework.response import Response
from django.db import transaction


from apps.dashboard.models.graphs import Graphs
from apps.dashboard.models.graph_edit_prompt_history import GraphEditPromptHistory
from apps.dashboard.models.dashboard_prompt_history import DashboardPromptHistory
from apps.dataset.models import Dataset
from apps.business.permissions import IsBusinessMember
from apps.dashboard.serializers.graphs import GraphListSerializer

# UTILS IMPORTS
from apps.common.utils.custom_response import CustomResponse
from apps.dashboard.utils.validators import (
    validate_business,
    validate_dashboard,
    validate_business_and_dashboard,
)

import logging

logger = logging.getLogger(__name__)


class GraphsViewSet(viewsets.ViewSet):
    """
    ViewSet for managing graphs including creation, listing, and retrieval.
    """

    permission_classes = [IsAuthenticated, IsBusinessMember]
    parser_classes = [JSONParser]

    @action(detail=False, methods=["POST"], url_path="generate")
    def generate_visualization(self, request, **kwargs):
        """
        Generate visualization based on the query provided in the request.

        This endpoint creates a Graph record and triggers async processing.

        POST api/business/<business_id>/dashboard/<dashboard_id>/graphs/generate/

        Body (JSON):
        - query: (required) user query for generating visualization

        Validations:
        - User must be an active member of the business (checked by IsBusinessMember permission)
        - Dashboard must exist and belong to the business
        - Query must be provided

        Returns:
        - graph_id: ID of the created graph
        - task_id: Celery task ID for status polling
        - status: Current status (will be 'pending')
        """

        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            business_id = kwargs.get("business_id")
            dashboard_id = kwargs.get("dashboard_id")

            # Validate business and dashboard
            business, dashboard, error_response = validate_business_and_dashboard(
                business_id, dashboard_id, user, "GENERATE-VISUALIZATION"
            )
            if error_response:
                return error_response

            # Validate user query
            user_query = request.data.get("query", "").strip()
            if not user_query:
                logger.error(
                    f"[USER: {user.id}] [GENERATE-VISUALIZATION] Query not provided"
                )
                return CustomResponse.error_response(
                    message="Query is required",
                    error="Please provide a query for generating visualization",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Check if dashboard has linked datasets
            if not dashboard.datasets.exists():
                logger.warning(
                    f"[USER: {user.id}] [GENERATE-VISUALIZATION] Dashboard {dashboard_id} has no linked datasets"
                )
                return CustomResponse.error_response(
                    message="Dashboard has no linked datasets",
                    error="Please link at least one dataset to the dashboard before generating visualizations",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            logger.info(
                f"[USER: {user.id}] [GENERATE-VISUALIZATION] Starting visualization generation for dashboard {dashboard_id} with query: '{user_query[:50]}...'"
            )

            # Create Graph record with pending status
            graph = Graphs.objects.create(
                dashboard=dashboard,
                created_by=user,
                query=user_query,
                status="pending",
                title=f"Visualization: {user_query[:50]}...",
                vega_spec={},  # Empty vega spec initially
            )

            logger.info(
                f"[USER: {user.id}] [GENERATE-VISUALIZATION] Created graph {graph.id}"
            )

            # Store prompt history for the dashboard
            DashboardPromptHistory.objects.create(
                dashboard=dashboard,
                user=user,
                prompt_text=user_query,
                response_graph=graph,
            )

            # Create GraphEditPromptHistory record for conversation tracking
            # Use placeholder values - NL4DV will assign actual IDs during processing
            history = GraphEditPromptHistory.objects.create(
                graph=graph,
                user=user,
                prompt_text=user_query,
                old_visualization=None,  # No previous visualization
                new_visualization=None,  # Will be populated after generation
                edit_status="pending",
                dialog_id=None,  # Will be set to NL4DV's actual dialog_id after processing
                query_id=None,  # Will be set to NL4DV's actual query_id after processing
            )

            logger.info(
                f"[USER: {user.id}] [GENERATE-VISUALIZATION] Created prompt history {history.id} (dialog/query IDs will be assigned by NL4DV)"
            )

            # Trigger async task
            from apps.dashboard.tasks import generate_visualization_task

            logger.info(
                f"[USER: {user.id}] [GENERATE-VISUALIZATION] About to trigger Celery task..."
            )

            task = generate_visualization_task.delay(
                graph_id=graph.id,
                dashboard_id=dashboard_id,
                query=user_query,
                user_id=user.id,
                history_id=history.id,
            )

            logger.info(
                f"[USER: {user.id}] [GENERATE-VISUALIZATION] Task triggered with ID: {task.id}"
            )

            # Update graph with task ID
            graph.task_id = task.id
            graph.save(update_fields=["task_id"])

            logger.info(
                f"[USER: {user.id}] [GENERATE-VISUALIZATION] Graph {graph.id} updated with task_id {task.id}"
            )

            return CustomResponse.success_response(
                message="Visualization generation started",
                data={
                    "graph_id": graph.id,
                    # "task_id": task.id,
                    "status": graph.status,
                    "query": user_query,
                },
                status=status.HTTP_202_ACCEPTED,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [GENERATE-VISUALIZATION] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Error generating visualization",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["GET"], url_path="status")
    def check_status(self, request, pk=None, **kwargs):
        """
        Check the status of a visualization generation task.

        GET api/business/<business_id>/dashboard/<dashboard_id>/graphs/<graph_id>/status/

        Returns:
        - status: Current status (pending, processing, completed, failed)
        - vega_spec: Vega-Lite specification (if completed)
        - error_message: Error details (if failed)
        - processing_duration: Time taken (if completed/failed)
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            business_id = kwargs.get("business_id")
            dashboard_id = kwargs.get("dashboard_id")

            # Get the graph
            try:
                graph = Graphs.objects.get(
                    id=pk, dashboard_id=dashboard_id, dashboard__business_id=business_id
                )
            except Graphs.DoesNotExist:
                logger.error(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}] [CHECK-STATUS] Graph {pk} not found"
                )
                return CustomResponse.error_response(
                    message="Graph not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Build response
            response_data = {
                "graph_id": graph.id,
                "status": graph.status,
                "task_id": graph.task_id,
                "query": graph.query,
                "title": graph.title,
                "graph_type": graph.graph_type,
                "processing_started_at": graph.processing_started_at,
                "processing_completed_at": graph.processing_completed_at,
                "processing_duration": graph.processing_duration,
            }

            # Add vega_spec if completed
            if graph.status == "completed" and graph.vega_spec:
                response_data["vega_spec"] = graph.vega_spec

            # Add error if failed
            if graph.status == "failed":
                response_data["error_message"] = graph.error_message

            return CustomResponse.success_response(
                message=f"Graph status: {graph.status}",
                data=response_data,
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [CHECK-STATUS] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Error checking status",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def list(self, request, **kwargs):
        """
        List all graphs for a given dashboard.

        GET api/business/<business_id>/dashboard/<dashboard_id>/graphs/

        Query Parameters:
        - status: (optional) Filter by status (pending, processing, completed, failed)

        Returns:
        - graphs: List of all graphs with basic info
        - total_count: Total number of graphs
        - status_breakdown: Count by status
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            business_id = kwargs.get("business_id")
            dashboard_id = kwargs.get("dashboard_id")

            # Validate business and dashboard
            business, dashboard, error_response = validate_business_and_dashboard(
                business_id, dashboard_id, user, "LIST-GRAPHS"
            )
            if error_response:
                return error_response

            # Get optional status filter
            status_filter = request.query_params.get("status", None)
            if status_filter and status_filter not in [
                "pending",
                "processing",
                "completed",
                "failed",
            ]:
                logger.warning(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}] [LIST-GRAPHS] Invalid status filter: {status_filter}"
                )
                return CustomResponse.error_response(
                    message="Invalid status filter",
                    error="Status must be one of: pending, processing, completed, failed",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            logger.info(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [LIST-GRAPHS] Fetching graphs for dashboard {dashboard_id}"
            )

            # Query graphs
            graphs_queryset = (
                Graphs.objects.filter(dashboard=dashboard)
                .select_related("created_by", "updated_by")
                .order_by("-created_at")
            )

            # Apply status filter if provided
            if status_filter:
                graphs_queryset = graphs_queryset.filter(status=status_filter)
                logger.info(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}] [LIST-GRAPHS] Applied status filter: {status_filter}"
                )

            # Get status breakdown (use base queryset without filter)
            base_queryset = Graphs.objects.filter(dashboard=dashboard)
            status_breakdown = {
                "pending": base_queryset.filter(status="pending").count(),
                "processing": base_queryset.filter(status="processing").count(),
                "completed": base_queryset.filter(status="completed").count(),
                "failed": base_queryset.filter(status="failed").count(),
            }

            # Serialize graphs using GraphListSerializer
            serializer = GraphListSerializer(graphs_queryset, many=True)
            graphs_data = serializer.data
            total_count = len(graphs_data)

            logger.info(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [LIST-GRAPHS] Found {total_count} graphs for dashboard {dashboard_id}"
            )

            # First dataset linked to this dashboard
            first_dataset = dashboard.datasets.order_by("created_at").first()
            dataset_info = None
            if first_dataset:
                dataset_info = {
                    "title": (
                        first_dataset.file_name
                        if first_dataset.dataset_title is None
                        else first_dataset.dataset_title
                    ),
                    "file_type": first_dataset.file_type,
                    "ingestion_status": first_dataset.ingestion_status,
                    "record_count": (
                        first_dataset.schema.record_count
                        if hasattr(first_dataset, "schema")
                        else None
                    ),
                }

            return CustomResponse.success_response(
                message=f"Retrieved {total_count} graph(s)",
                data={
                    "graphs": graphs_data,
                    "total_count": total_count,
                    "status_breakdown": status_breakdown,
                    "dashboard": {
                        "id": dashboard.id,
                        "title": dashboard.title,
                        "dataset": dataset_info,
                    },
                },
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [LIST-GRAPHS] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Error retrieving graphs",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def partial_update(
        self,
        request,
        **kwargs,
    ):
        """
        Update graph details such as title or description.

        PUT api/business/<business_id>/dashboard/<dashboard_id>/graphs/<graph_id>/

        Body (JSON):
        - title: (optional) New title for the graph
        - description: (optional) New description for the graph

        Returns:
        - Updated graph details
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            business_id = kwargs.get("business_id")
            dashboard_id = kwargs.get("dashboard_id")

            # Validate business and dashboard
            business, dashboard, error_response = validate_business_and_dashboard(
                business_id, dashboard_id, user, "UPDATE-GRAPH"
            )
            if error_response:
                return error_response

            pk = kwargs.get("pk")
            try:
                graph = Graphs.objects.get(id=pk, dashboard=dashboard)
            except Graphs.DoesNotExist:
                logger.error(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}] [UPDATE-GRAPH] Graph {pk} not found"
                )
                return CustomResponse.error_response(
                    message="Graph not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Get update fields
            title = request.data.get("title", None)
            description = request.data.get("description", None)
            vega_spec = request.data.get("vega_spec", None)
            layout_config = request.data.get("layout_config", None)

            response = {"graph_id": graph.id}

            # Update fields if provided
            if title is not None:
                graph.title = title.strip()
                response["title"] = graph.title
            if description is not None:
                graph.description = description.strip()
                response["description"] = graph.description
            if vega_spec is not None:
                graph.vega_spec = vega_spec
                response["vega_spec"] = graph.vega_spec
            if layout_config is not None:
                graph.layout_config = layout_config
                response["layout_config"] = graph.layout_config

            graph.updated_by = user
            graph.save()

            logger.info(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [UPDATE-GRAPH] Graph {pk} updated successfully"
            )

            return CustomResponse.success_response(
                message="Graph updated successfully",
                data=response,
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [UPDATE-GRAPH] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Unable to process the request",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=False, methods=["post"], url_path="batch-update-layout")
    def batch_update_layout(self, request, business_id=None, dashboard_id=None):
        """
        Batch update layout configurations for multiple graphs.

        POST api/business/<business_id>/dashboard/<dashboard_id>/graphs/batch-update-layout/

        Body (JSON):
        - updates: (required) Array of update objects
          - graph_id: (required) ID of the graph to update
          - layout_config: (required) New layout configuration object

        Returns:
        - updated_graph_ids: List of successfully updated graph IDs
        - failed_updates: List of failed updates with reasons
        - total_requested: Total number of updates requested
        - total_updated: Total number of successfully updated
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            # Validate business and dashboard
            business, dashboard, error_response = validate_business_and_dashboard(
                business_id, dashboard_id, user, "BATCH-UPDATE-LAYOUT"
            )
            if error_response:
                return error_response

            # Get and validate updates array
            updates = request.data.get("updates", [])
            with open("batch_update_layout.log", "a") as log_file:
                json.dump(
                    {"user": getattr(user, "id", "Anonymous"), "updates": updates},
                    indent=4,
                    fp=log_file,
                )
            if not updates:
                logger.error(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}] [BATCH-UPDATE-LAYOUT] No updates provided"
                )
                return CustomResponse.error_response(
                    message="No updates provided",
                    error="Please provide an array of updates",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not isinstance(updates, list):
                logger.error(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}] [BATCH-UPDATE-LAYOUT] Updates is not an array"
                )
                return CustomResponse.error_response(
                    message="Invalid updates format",
                    error="Updates must be an array",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Validate and extract graph IDs
            graph_ids = []
            layout_configs = {}
            failed_updates = []

            for idx, update in enumerate(updates):
                if not isinstance(update, dict):
                    failed_updates.append(
                        {
                            "index": idx,
                            "reason": "Update item must be an object",
                            "data": update,
                        }
                    )
                    continue

                graph_id = update.get("graph_id")
                layout_config = update.get("layout_config")

                # Validate graph_id
                if not graph_id:
                    failed_updates.append(
                        {
                            "index": idx,
                            "reason": "Missing graph_id",
                            "data": update,
                        }
                    )
                    continue

                # Validate layout_config
                if layout_config is None:
                    failed_updates.append(
                        {
                            "index": idx,
                            "graph_id": graph_id,
                            "reason": "Missing layout_config",
                        }
                    )
                    continue

                if not isinstance(layout_config, dict):
                    failed_updates.append(
                        {
                            "index": idx,
                            "graph_id": graph_id,
                            "reason": "layout_config must be an object",
                        }
                    )
                    continue

                graph_ids.append(graph_id)
                layout_configs[graph_id] = layout_config

            if not graph_ids:
                logger.warning(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}] [BATCH-UPDATE-LAYOUT] No valid graph IDs to update"
                )
                return CustomResponse.error_response(
                    message="No valid updates to process",
                    error="All update items failed validation",
                    status=status.HTTP_400_BAD_REQUEST,
                    data={"failed_updates": failed_updates},
                )

            logger.info(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [BATCH-UPDATE-LAYOUT] Updating {len(graph_ids)} graphs for dashboard {dashboard_id}"
            )

            # Fetch all graphs in a single query (optimization)
            graphs = Graphs.objects.filter(
                id__in=graph_ids, dashboard=dashboard
            ).select_for_update()

            # Create a mapping of graph_id to graph object
            graph_map = {graph.id: graph for graph in graphs}

            # Track which graphs were found
            found_graph_ids = set(graph_map.keys())
            requested_graph_ids = set(graph_ids)
            missing_graph_ids = requested_graph_ids - found_graph_ids

            # Add missing graphs to failed_updates
            for missing_id in missing_graph_ids:
                failed_updates.append(
                    {
                        "graph_id": missing_id,
                        "reason": "Graph not found or does not belong to this dashboard",
                    }
                )

            if not graph_map:
                logger.warning(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}] [BATCH-UPDATE-LAYOUT] No graphs found for update"
                )
                return CustomResponse.error_response(
                    message="No graphs found to update",
                    error="None of the specified graphs exist in this dashboard",
                    status=status.HTTP_404_NOT_FOUND,
                    data={"failed_updates": failed_updates},
                )

            # Perform atomic update
            updated_graph_ids = []
            with transaction.atomic():
                for graph_id, graph in graph_map.items():
                    try:
                        graph.layout_config = layout_configs[graph_id]
                        graph.updated_by = user if user != "Anonymous" else None
                        graph.save(
                            update_fields=["layout_config", "updated_by", "updated_at"]
                        )
                        updated_graph_ids.append(graph_id)
                    except Exception as e:
                        logger.error(
                            f"[USER: {getattr(user, 'id', 'Anonymous')}] [BATCH-UPDATE-LAYOUT] Failed to update graph {graph_id}: {str(e)}"
                        )
                        failed_updates.append(
                            {
                                "graph_id": graph_id,
                                "reason": f"Update failed: {str(e)}",
                            }
                        )

            total_requested = len(updates)
            total_updated = len(updated_graph_ids)
            total_failed = len(failed_updates)

            logger.info(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [BATCH-UPDATE-LAYOUT] Successfully updated {total_updated}/{total_requested} graphs"
            )

            return CustomResponse.success_response(
                message=f"Updated {total_updated} out of {total_requested} graph layout(s)",
                data={
                    "updated_graph_ids": updated_graph_ids,
                    "failed_updates": failed_updates if failed_updates else [],
                    "total_requested": total_requested,
                    "total_updated": total_updated,
                    "total_failed": total_failed,
                },
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [BATCH-UPDATE-LAYOUT] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Error updating graph layouts",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["POST"], url_path="edit")
    def edit_graph(self, request, pk=None, **kwargs):
        """
        Edit a graph using natural language with conversation context.

        POST api/business/<business_id>/dashboard/<dashboard_id>/graphs/<graph_id>/edit/

        Body (JSON):
        - query: (required) Natural language edit instruction (e.g., "add gender as color", "change to bar chart")

        Returns:
        - edit_id: ID of the GraphEditPromptHistory record
        - task_id: Celery task ID for status polling
        - status: Current status (will be 'pending')
        """
        from apps.dashboard.models.graph_edit_prompt_history import (
            GraphEditPromptHistory,
        )
        from apps.dashboard.tasks import edit_graph_task

        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            business_id = kwargs.get("business_id")
            dashboard_id = kwargs.get("dashboard_id")

            # Validate business and dashboard
            business, dashboard, error_response = validate_business_and_dashboard(
                business_id, dashboard_id, user, "EDIT-GRAPH"
            )
            if error_response:
                return error_response

            # Get the graph
            try:
                graph = Graphs.objects.get(
                    id=pk, dashboard_id=dashboard_id, dashboard__business_id=business_id
                )
            except Graphs.DoesNotExist:
                logger.error(f"[USER: {user.id}] [EDIT-GRAPH] Graph {pk} not found")
                return CustomResponse.error_response(
                    message="Graph not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Validate graph status - can't edit while processing
            if graph.status == "processing":
                logger.warning(
                    f"[USER: {user.id}] [EDIT-GRAPH] Graph {pk} is still processing"
                )
                return CustomResponse.error_response(
                    message="Cannot edit graph while it is still processing",
                    error="Please wait for the current operation to complete",
                    status=status.HTTP_409_CONFLICT,
                )

            if graph.status != "completed":
                logger.warning(
                    f"[USER: {user.id}] [EDIT-GRAPH] Graph {pk} status is {graph.status}"
                )
                return CustomResponse.error_response(
                    message="Can only edit completed graphs",
                    error=f"Graph status is '{graph.status}', must be 'completed'",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Validate edit query
            edit_query = request.data.get("query", "").strip()
            if not edit_query:
                logger.error(f"[USER: {user.id}] [EDIT-GRAPH] Query not provided")
                return CustomResponse.error_response(
                    message="Query is required",
                    error="Please provide an edit instruction",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            logger.info(
                f"[USER: {user.id}] [EDIT-GRAPH] Creating edit history record for graph {pk}"
            )

            # Create edit history record
            edit_history = GraphEditPromptHistory.objects.create(
                graph=graph,
                user=request.user,
                prompt_text=edit_query,
                edit_status="pending",
            )

            logger.info(
                f"[USER: {user.id}] [EDIT-GRAPH] Triggering async edit task for graph {pk}"
            )

            # Trigger async editing task
            task = edit_graph_task.delay(
                edit_history_id=edit_history.id,
                graph_id=graph.id,
                user_query=edit_query,
                user_id=request.user.id,
            )

            logger.info(
                f"[USER: {user.id}] [EDIT-GRAPH] Edit task queued with ID: {task.id}"
            )

            return CustomResponse.success_response(
                message="Graph edit initiated successfully",
                data={
                    "edit_id": edit_history.id,
                    "task_id": task.id,
                    "status": edit_history.edit_status,
                    "query": edit_query,
                },
                status=status.HTTP_202_ACCEPTED,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [EDIT-GRAPH] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Error initiating graph edit",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def destroy(self, request, pk=None, **kwargs):
        """
        Delete a graph and all its associated edit history.

        DELETE api/business/<business_id>/dashboard/<dashboard_id>/graphs/<graph_id>/

        Returns:
        - 204 No Content on success
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            business_id = kwargs.get("business_id")
            dashboard_id = kwargs.get("dashboard_id")

            # Validate business and dashboard
            business, dashboard, error_response = validate_business_and_dashboard(
                business_id, dashboard_id, user, "DELETE-GRAPH"
            )
            if error_response:
                return error_response

            try:
                graph = Graphs.objects.get(
                    id=pk, dashboard_id=dashboard_id, dashboard__business_id=business_id
                )
            except Graphs.DoesNotExist:
                logger.error(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}] [DELETE-GRAPH] Graph {pk} not found"
                )
                return CustomResponse.error_response(
                    message="Graph not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            if graph.status == "processing":
                logger.warning(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}] [DELETE-GRAPH] Graph {pk} is still processing"
                )
                return CustomResponse.error_response(
                    message="Cannot delete graph while it is still processing",
                    error="Please wait for the current operation to complete",
                    status=status.HTTP_409_CONFLICT,
                )

            graph.delete()

            logger.info(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [DELETE-GRAPH] Graph {pk} deleted successfully"
            )

            return Response(
                status=status.HTTP_200_OK,
                data={"message": "Graph deleted successfully"},
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [DELETE-GRAPH] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Error deleting graph",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["GET"], url_path="history")
    def edit_history(self, request, pk=None, **kwargs):
        """
        Get edit history for a graph.

        GET api/business/<business_id>/dashboard/<dashboard_id>/graphs/<graph_id>/history/

        Query Parameters:
        - page: Page number (default: 1)
        - page_size: Results per page (default: 10, max: 50)

        Returns:
        - results: List of edit history records
        - count: Total number of edits
        - has_next: Whether there are more results
        """
        from apps.dashboard.models.graph_edit_prompt_history import (
            GraphEditPromptHistory,
        )
        from django.core.paginator import Paginator, EmptyPage, PageNotAnInteger

        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            business_id = kwargs.get("business_id")
            dashboard_id = kwargs.get("dashboard_id")

            # Validate business and dashboard
            business, dashboard, error_response = validate_business_and_dashboard(
                business_id, dashboard_id, user, "EDIT-HISTORY"
            )
            if error_response:
                return error_response

            # Get the graph
            try:
                graph = Graphs.objects.get(
                    id=pk, dashboard_id=dashboard_id, dashboard__business_id=business_id
                )
            except Graphs.DoesNotExist:
                logger.error(
                    f"[USER: {getattr(user, 'id', 'Anonymous')}] [EDIT-HISTORY] Graph {pk} not found"
                )
                return CustomResponse.error_response(
                    message="Graph not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Get edit history
            history_queryset = GraphEditPromptHistory.objects.filter(
                graph=graph
            ).order_by("executed_at")

            # Pagination
            page_size = min(int(request.query_params.get("page_size", 10)), 50)
            page = request.query_params.get("page", 1)

            paginator = Paginator(history_queryset, page_size)

            try:
                history_page = paginator.page(page)
            except PageNotAnInteger:
                history_page = paginator.page(1)
            except EmptyPage:
                history_page = paginator.page(paginator.num_pages)

            # Serialize edit history
            results = []
            for edit in history_page:
                results.append(
                    {
                        "id": edit.id,
                        "prompt_text": edit.prompt_text,
                        "edit_status": edit.edit_status,
                        "executed_at": edit.executed_at.isoformat(),
                        "dialog_id": edit.dialog_id,
                        "query_id": edit.query_id,
                        "user": (
                            {
                                "id": edit.user.id,
                                "username": edit.user.username,
                            }
                            if edit.user
                            else None
                        ),
                    }
                )

            logger.info(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [EDIT-HISTORY] Retrieved {len(results)} edit records for graph {pk}"
            )

            return CustomResponse.success_response(
                message="Edit history retrieved successfully",
                data={
                    "results": results,
                    "count": paginator.count,
                    "has_next": history_page.has_next(),
                    "has_previous": history_page.has_previous(),
                    "current_page": history_page.number,
                    "total_pages": paginator.num_pages,
                },
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [EDIT-HISTORY] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Error retrieving edit history",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
