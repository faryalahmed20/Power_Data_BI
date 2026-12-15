"""
Visualization API Layer - Public interface for visualization generation.

This layer provides validated, logged entry points for the Django views.
"""

import logging
from typing import Dict, Any, Optional, Tuple
from apps.dataset.models import Dataset
from apps.dashboard.models import Dashboard
from agents.domain.visualization import generate_visualization_from_dataset

logger = logging.getLogger(__name__)


class VisualizationValidationError(Exception):
    """Raised when validation fails"""
    pass


def validate_dashboard_for_visualization(dashboard: Dashboard) -> Tuple[bool, Optional[str]]:
    """
    Validate that a dashboard is ready for visualization generation.
    
    Args:
        dashboard: Dashboard instance
        
    Returns:
        Tuple of (is_valid, error_message)
    """
    try:
        # Check if dashboard has datasets
        if not dashboard.datasets.exists():
            return False, "Dashboard has no linked datasets"
        
        # Check if at least one dataset has schema and data
        has_valid_dataset = False
        for dataset in dashboard.datasets.all():
            if hasattr(dataset, 'schema') and dataset.schema:
                if dataset.schema.record_count > 0:
                    has_valid_dataset = True
                    break
        
        if not has_valid_dataset:
            return False, "Dashboard has no datasets with ingested data"
        
        return True, None
        
    except Exception as e:
        logger.error(f"[VIZ-API] Validation error: {str(e)}")
        return False, f"Validation error: {str(e)}"


def validate_query(query: str) -> Tuple[bool, Optional[str]]:
    """
    Validate user query.
    
    Args:
        query: User's natural language query
        
    Returns:
        Tuple of (is_valid, error_message)
    """
    if not query or not query.strip():
        return False, "Query cannot be empty"
    
    if len(query) > 1000:
        return False, "Query is too long (max 1000 characters)"
    
    if len(query.strip()) < 3:
        return False, "Query is too short (min 3 characters)"
    
    return True, None


def select_best_dataset(dashboard: Dashboard) -> Optional[Dataset]:
    """
    Select the best dataset from a dashboard for visualization.
    
    Currently selects the most recently ingested dataset.
    Future: Could use LLM to select based on query.
    
    Args:
        dashboard: Dashboard instance
        
    Returns:
        Dataset instance or None
    """
    try:
        # Get datasets with completed ingestion
        datasets = dashboard.datasets.filter(
            ingestion_status='completed'
        ).order_by('-ingestion_completed_at')
        
        if not datasets.exists():
            logger.warning(f"[VIZ-API] No completed datasets for dashboard {dashboard.id}")
            return None
        
        # For now, return the most recent
        selected = datasets.first()
        logger.info(f"[VIZ-API] Selected dataset {selected.id} ({selected.file_name})")
        return selected
        
    except Exception as e:
        logger.error(f"[VIZ-API] Error selecting dataset: {str(e)}")
        return None


def generate_visualization_async(
    dashboard_id: int,
    query: str,
    user_id: int,
    processing_mode: str = "language-model",
    on_status_change=None,
) -> Tuple[bool, Optional[Dict[str, Any]], Optional[str]]:
    """
    API entry point for async visualization generation.
    
    This function performs validation and delegates to the domain layer.
    
    Args:
        dashboard_id: ID of the dashboard
        query: Natural language query
        user_id: ID of the requesting user
        processing_mode: 'semantic-parsing' or 'language-model'
        
    Returns:
        Tuple of (success, result_dict, error_message)
        result_dict contains: vega_spec, agent_response, all_visualizations
    """
    try:
        logger.info("=" * 60)
        logger.info("API LAYER - VISUALIZATION GENERATION STARTED")
        logger.info("=" * 60)
        logger.info(f"Dashboard ID: {dashboard_id}")
        logger.info(f"User ID: {user_id}")
        logger.info(f"Query: '{query[:100]}...'")
        logger.info(f"Processing Mode: {processing_mode}")
        
        # Validate query
        logger.info("Step 1: Validating query...")
        is_valid, error = validate_query(query)
        if not is_valid:
            logger.warning(f"Query validation failed: {error}")
            return False, None, error
        logger.info("Query validation passed")
        
        # Get dashboard
        logger.info(f"Step 2: Fetching dashboard {dashboard_id}...")
        try:
            dashboard = Dashboard.objects.get(id=dashboard_id)
            logger.info(f"Dashboard found: {dashboard.title}")
        except Dashboard.DoesNotExist:
            error = f"Dashboard {dashboard_id} not found"
            logger.error(error)
            return False, None, error
        
        # Validate dashboard
        logger.info("Step 3: Validating dashboard...")
        is_valid, error = validate_dashboard_for_visualization(dashboard)
        if not is_valid:
            logger.warning(f"Dashboard validation failed: {error}")
            return False, None, error
        logger.info("Dashboard validation passed")
        
        # Select dataset
        logger.info("Step 4: Selecting best dataset...")
        dataset = select_best_dataset(dashboard)
        if not dataset:
            error = "No suitable dataset found for visualization"
            logger.error(error)
            return False, None, error
        
        logger.info(f"Selected dataset: {dataset.id} ({dataset.file_name})")
        
        # Delegate to domain layer
        logger.info("Step 5: Calling domain layer...")
        logger.info("About to call generate_visualization_from_dataset...")
        
        success, result, error = generate_visualization_from_dataset(
            dataset=dataset,
            query=query,
            processing_mode=processing_mode,
            on_status_change=on_status_change,
        )
        
        if success:
            logger.info("Domain layer succeeded!")
        else:
            logger.error(f"Domain layer failed: {error}")
        
        logger.info("=" * 60)
        logger.info("API LAYER - VISUALIZATION GENERATION COMPLETE")
        logger.info("=" * 60)
        return success, result, error
        
    except Exception as e:
        error_msg = f"Unexpected error in visualization API: {str(e)}"
        logger.error(error_msg, exc_info=True)
        import traceback
        traceback.print_exc()
        return False, None, error_msg


def get_visualization_status(task_id: str) -> Dict[str, Any]:
    """
    Get the status of a visualization generation task.
    
    Args:
        task_id: Celery task ID
        
    Returns:
        Status dictionary
    """
    from celery.result import AsyncResult
    
    try:
        task = AsyncResult(task_id)
        
        return {
            "task_id": task_id,
            "status": task.state,
            "ready": task.ready(),
            "successful": task.successful() if task.ready() else None,
            "result": task.result if task.ready() and task.successful() else None,
            "error": str(task.result) if task.ready() and task.failed() else None
        }
        
    except Exception as e:
        logger.error(f"[VIZ-API] Error checking task status: {str(e)}")
        return {
            "task_id": task_id,
            "status": "UNKNOWN",
            "error": str(e)
        }
