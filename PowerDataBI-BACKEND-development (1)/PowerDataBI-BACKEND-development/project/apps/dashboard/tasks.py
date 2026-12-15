"""
Celery tasks for visualization generation.
"""

from celery import shared_task
from django.utils import timezone
import logging
import time

logger = logging.getLogger(__name__)


@shared_task(
    bind=True, max_retries=1, default_retry_delay=30, queue="visualization_queue"
)
def generate_visualization_task(
    self, graph_id: int, dashboard_id: int, query: str, user_id: int, history_id: int = None
):
    """
    Celery task to generate visualization asynchronously.

    Args:
        graph_id: ID of the Graph record to update
        dashboard_id: ID of the dashboard
        query: Natural language query
        user_id: ID of the requesting user
        history_id: ID of the GraphEditPromptHistory record (optional)
    """
    from apps.dashboard.models import Graphs
    from apps.dashboard.models.graph_edit_prompt_history import GraphEditPromptHistory
    from agents.api.visualization import generate_visualization_async

    logger.info("=" * 70)
    logger.info("CELERY TASK - VISUALIZATION GENERATION")
    logger.info("=" * 70)
    logger.info(f"Task received - Graph ID: {graph_id}, Dashboard ID: {dashboard_id}")
    logger.info(f"Query: '{query}'")
    logger.info(f"User ID: {user_id}")
    logger.info(f"History ID: {history_id}")

    start_time = timezone.now()

    graph = None  # Initialize graph to None for error handling
    history = None  # Initialize history to None for error handling

    try:
        # Get the graph object
        logger.info(f"Fetching graph record {graph_id}...")
        try:

            graph = Graphs.objects.get(id=graph_id)

            logger.info(f"Graph found: {graph.title}")
        except Graphs.DoesNotExist:
            error_msg = f"Graph {graph_id} not found"
            logger.error(error_msg)
            return {"status": "failed", "error": error_msg}
        
        # Get the history object if provided
        if history_id:
            try:
                history = GraphEditPromptHistory.objects.get(id=history_id)
                logger.info(f"History record found: {history.id} (dialog_id={history.dialog_id})")
            except GraphEditPromptHistory.DoesNotExist:
                logger.warning(f"History record {history_id} not found, continuing without history tracking")
                history = None

        # Record processing start time and task ID (status will be set by callback)
        graph.processing_started_at = start_time
        graph.task_id = self.request.id
        graph.save(update_fields=["processing_started_at", "task_id"])

        # Update history status to processing
        if history:
            history.edit_status = "processing"
            history.save(update_fields=["edit_status"])

        # Callback that the domain layer calls to report progress
        def on_status_change(new_status):
            graph.status = new_status
            graph.save(update_fields=["status"])
            logger.info(f"Graph {graph_id} status → '{new_status}'")

        # Call the visualization API
        logger.info("Calling visualization API...")
        logger.info(
            f"Parameters: dashboard_id={dashboard_id}, query='{query}', user_id={user_id}"
        )

        success = False
        result = None
        error = None
        try:
            success, result, error = generate_visualization_async(
                dashboard_id=dashboard_id,
                query=query,
                user_id=user_id,
                processing_mode="language-model",
                on_status_change=on_status_change,
            )
            logger.info(f"API call completed. Success: {success}")

            if not success:
                logger.error(f"API call failed with error: {error}")
        except Exception as api_error:
            logger.error(f"Exception during API call: {str(api_error)}", exc_info=True)
            success = False
            error = str(api_error)
            result = None

        if success and result:
            # Extract vega spec
            with open("debug_vega_spec.json", "w") as debug_file:
                import json

                json.dump(result, debug_file, indent=4)

            vega_spec = result.get("vega_spec", {})
            
            # Defensive check: if vega_spec is a list, take the first item
            if isinstance(vega_spec, list):
                logger.warning("Received vega_spec as a list, using first element")
                vega_spec = vega_spec[0] if vega_spec else {}
                
            agent_response = result.get("agent_response")

            # Determine graph type from vega spec
            graph_type = vega_spec.get("mark", "unknown")
            if isinstance(graph_type, dict):
                graph_type = graph_type.get("type", "unknown")

            # Determine title from query or vega spec
            title = query[:100] if len(query) <= 100 else query[:97] + "..."
            if agent_response and "title" in agent_response:
                title = agent_response.get("title", title)

            # Update graph with results
            graph.vega_spec = vega_spec
            graph.agent_response = agent_response
            graph.graph_type = graph_type
            graph.title = title
            graph.status = "completed"
            graph.processing_completed_at = timezone.now()

            # Calculate duration
            duration = (
                graph.processing_completed_at - graph.processing_started_at
            ).total_seconds()
            graph.processing_duration = duration
            graph.error_message = None

            graph.save()

            # Update history with results
            if history:
                # Extract NL4DV's actual dialog and query IDs from the response
                nl4dv_dialog_id = agent_response.get("dialogId") if agent_response else None
                nl4dv_query_id = agent_response.get("queryId") if agent_response else None
                
                # Update history with NL4DV's actual IDs (critical for conversation continuity)
                history.new_visualization = vega_spec
                history.nl4dv_response = agent_response
                history.edit_status = "completed"
                
                # Only update dialog/query IDs if NL4DV provided them
                if nl4dv_dialog_id is not None:
                    history.dialog_id = str(nl4dv_dialog_id)
                    logger.info(f"Updated history dialog_id to NL4DV's value: {nl4dv_dialog_id}")
                if nl4dv_query_id is not None:
                    history.query_id = str(nl4dv_query_id)
                    logger.info(f"Updated history query_id to NL4DV's value: {nl4dv_query_id}")
                
                history.save(update_fields=["new_visualization", "nl4dv_response", "edit_status", "dialog_id", "query_id"])
                logger.info(f"History {history.id} updated with nl4dv_response and vega_spec")

            logger.info(
                f"Task completed successfully. Graph type: {graph_type}, Duration: {duration}s"
            )

            return {
                "status": "completed",
                "graph_id": graph_id,
                "graph_type": graph_type,
                "duration": duration,
            }
        else:
            # Handle failure
            error_message = error or "Unknown error during visualization generation"

            graph.status = "failed"
            graph.error_message = error_message
            graph.processing_completed_at = timezone.now()

            duration = (
                graph.processing_completed_at - graph.processing_started_at
            ).total_seconds()
            graph.processing_duration = duration

            graph.save()

            # Update history with error
            if history:
                history.edit_status = "failed"
                history.error_message = error_message
                history.save(update_fields=["edit_status", "error_message"])
                logger.info(f"History {history.id} updated with error status")

            logger.error(f"Task failed: {error_message}")

            return {
                "status": "failed",
                "graph_id": graph_id,
                "error": error_message,
                "duration": duration,
            }

    except Exception as e:
        error_msg = f"Unexpected error in visualization task: {str(e)}"
        logger.error(error_msg, exc_info=True)

        # Try to update graph status
        if graph:  # If graph object was successfully fetched
            try:
                graph.status = "failed"
                graph.error_message = error_msg
                graph.processing_completed_at = timezone.now()

                if graph.processing_started_at:
                    duration = (
                        graph.processing_completed_at - graph.processing_started_at
                    ).total_seconds()
                    graph.processing_duration = duration
                else:
                    graph.processing_duration = (
                        timezone.now() - start_time
                    ).total_seconds()

                graph.save()
                logger.info("Graph status updated to 'failed'")
            except Exception as update_error:
                logger.error(f"Could not update graph status: {str(update_error)}")
        
        # Try to update history status
        if history:
            try:
                history.edit_status = "failed"
                history.error_message = error_msg
                history.save(update_fields=["edit_status", "error_message"])
                logger.info("History status updated to 'failed'")
            except Exception as update_error:
                logger.error(f"Could not update history status: {str(update_error)}")

        # Check if we should retry
        if self.request.retries < self.max_retries:
            logger.info(
                f"Retrying task (attempt {self.request.retries + 1}/{self.max_retries})..."
            )
            raise self.retry(exc=e)
        else:
            logger.error("Max retries exceeded. Task failed permanently.")

            # Calculate duration for the final failed return
            duration = (timezone.now() - start_time).total_seconds()

            return {
                "status": "failed",
                "graph_id": graph_id,
                "error": error_msg,
                "duration": duration,
            }


@shared_task(
    bind=True, max_retries=0, default_retry_delay=30, queue="visualization_queue"
)
def edit_graph_task(
    self, edit_history_id: int, graph_id: int, user_query: str, user_id: int
):
    """
    Celery task to edit a graph asynchronously with conversation context.
    
    Args:
        edit_history_id: ID of the GraphEditPromptHistory record to update
        graph_id: ID of the Graph to edit
        user_query: Natural language edit instruction
        user_id: ID of the requesting user
    """
    from apps.dashboard.models.graphs import Graphs
    from apps.dashboard.models.graph_edit_prompt_history import GraphEditPromptHistory
    from agents.api.visualization.edit_service import edit_graph_async
    
    logger.info("=" * 70)
    logger.info("CELERY TASK - GRAPH EDIT")
    logger.info("=" * 70)
    logger.info(f"Task received - Graph ID: {graph_id}, Edit History ID: {edit_history_id}")
    logger.info(f"Query: '{user_query}'")
    logger.info(f"User ID: {user_id}")
    
    start_time = timezone.now()
    
    try:
        # Get the edit history record
        logger.info(f"Fetching edit history record {edit_history_id}...")
        try:
            edit_history = GraphEditPromptHistory.objects.get(id=edit_history_id)
            logger.info("Edit history record found")
        except GraphEditPromptHistory.DoesNotExist:
            error_msg = f"Edit history record {edit_history_id} not found"
            logger.error(error_msg)
            return {"status": "failed", "error": error_msg}
        
        # Get the graph
        try:
            graph = Graphs.objects.get(id=graph_id)
            logger.info(f"Graph found: {graph.title}")
        except Graphs.DoesNotExist:
            error_msg = f"Graph {graph_id} not found"
            logger.error(error_msg)
            edit_history.edit_status = "failed"
            edit_history.save()
            return {"status": "failed", "error": error_msg}
        
        # Update status to processing
        edit_history.edit_status = "processing"
        edit_history.save(update_fields=["edit_status"])
        graph.status = "processing"
        graph.save(update_fields=["status"])
        
        logger.info("Calling edit service...")
        
        # Call the edit service
        success, new_vega_spec, dialog_id, query_id, nl4dv_response, error = edit_graph_async(
            graph_id=graph_id,
            user_query=user_query,
            user_id=user_id
        )
        
        if success and new_vega_spec:
            logger.info("Edit completed successfully")
            
            # Save old visualization for audit trail
            edit_history.old_visualization = graph.vega_spec
            
            # Update graph with new specification
            graph.vega_spec = new_vega_spec
            graph.agent_response = nl4dv_response
            graph.status = "completed"
            graph.updated_by_id = user_id
            graph.save(update_fields=["vega_spec", "agent_response", "status", "updated_by_id"])
            
            # Update edit history with results
            edit_history.new_visualization = new_vega_spec
            edit_history.dialog_id = dialog_id
            edit_history.query_id = query_id
            edit_history.nl4dv_response = nl4dv_response
            edit_history.edit_status = "completed"
            edit_history.save(update_fields=["old_visualization", "new_visualization", "dialog_id", "query_id", "nl4dv_response", "edit_status"])
            
            duration = (timezone.now() - start_time).total_seconds()
            
            logger.info(f"Graph edit completed in {duration:.2f} seconds")
            logger.info("=" * 70)
            
            return {
                "status": "completed",
                "graph_id": graph_id,
                "edit_history_id": edit_history_id,
                "dialog_id": dialog_id,
                "query_id": query_id,
                "duration": duration,
            }
        else:
            error_msg = error or "Unknown error during graph edit"
            logger.error(f"Edit failed: {error_msg}")
            
            # Update status and store error
            edit_history.edit_status = "failed"
            edit_history.error_message = error_msg
            edit_history.save(update_fields=["edit_status", "error_message"])
            
            # Revert graph status to completed (don't mark as failed)
            graph.status = "completed"
            graph.save(update_fields=["status"])
            
            # Retry if possible
            if self.request.retries < self.max_retries:
                logger.warning(f"Retrying task (attempt {self.request.retries + 1}/{self.max_retries})")
                raise self.retry(exc=Exception(error_msg))
            else:
                logger.error("Max retries exceeded. Task failed permanently.")
                
                duration = (timezone.now() - start_time).total_seconds()
                
                return {
                    "status": "failed",
                    "graph_id": graph_id,
                    "edit_history_id": edit_history_id,
                    "error": error_msg,
                    "duration": duration,
                }
                
    except Exception as e:
        error_msg = f"Unexpected error in edit task: {str(e)}"
        logger.exception(error_msg)
        
        # Update statuses and store error
        try:
            edit_history = GraphEditPromptHistory.objects.get(id=edit_history_id)
            edit_history.edit_status = "failed"
            edit_history.error_message = error_msg
            edit_history.save(update_fields=["edit_status", "error_message"])
        except:
            pass
            
        try:
            graph = Graphs.objects.get(id=graph_id)
            # Revert graph status to completed (don't mark as failed)
            graph.status = "completed"
            graph.save(update_fields=["status"])
        except:
            pass
        
        # Retry if possible
        if self.request.retries < self.max_retries:
            logger.warning(f"Retrying due to exception (attempt {self.request.retries + 1}/{self.max_retries})")
            raise self.retry(exc=e)
        else:
            logger.error("Max retries exceeded after exception. Task failed permanently.")
            
            duration = (timezone.now() - start_time).total_seconds()
            
            return {
                "status": "failed",
                "graph_id": graph_id,
                "edit_history_id": edit_history_id,
                "error": error_msg,
                "duration": duration,
            }
