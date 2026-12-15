"""
Celery tasks for dataset processing
"""

from celery import shared_task
from apps.dataset.services import trigger_ingestion
import logging

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=3, default_retry_delay=60, queue="ingestion_queue")
def trigger_dataset_ingestion_task(self, dataset_id):
    """
    Asynchronous task to trigger dataset ingestion.

    Args:
        dataset_id: ID of the dataset to process

    Returns:
        dict: Ingestion result with status and details
    """
    try:
        logger.info(f"[CELERY-TASK] Starting ingestion for dataset {dataset_id}")

        # Trigger the ingestion process
        result = trigger_ingestion(dataset_id)

        logger.info(
            f"[CELERY-TASK] Ingestion completed for dataset {dataset_id}: {result}"
        )
        return result

    except Exception as e:
        logger.error(
            f"[CELERY-TASK] Ingestion failed for dataset {dataset_id}: {str(e)}"
        )

        # Retry the task if it fails
        try:
            self.retry(exc=e)
        except self.MaxRetriesExceededError:
            logger.error(f"[CELERY-TASK] Max retries exceeded for dataset {dataset_id}")

            # Update dataset status to failed
            from apps.dataset.models import Dataset

            try:
                dataset = Dataset.objects.get(id=dataset_id)
                dataset.ingestion_status = "failed"
                dataset.ingestion_error = str(e)
                dataset.save()
                logger.error(f"[CELERY-TASK] Dataset {dataset_id} marked as failed")
            except Dataset.DoesNotExist:
                logger.error(f"[CELERY-TASK] Dataset {dataset_id} not found")

            raise


@shared_task(
    bind=True, max_retries=2, default_retry_delay=60, queue="visualization_queue"
)
def generate_dataset_suggestions_task(self, dataset_id):
    """
    Asynchronous task to generate dataset suggestion queries using the AI agent.

    Args:
        dataset_id: ID of the dataset to process

    Returns:
        dict: Suggestion generation result
    """
    from apps.dataset.models import Dataset
    from apps.dataset.agents.suggestion_agent import DatasetSuggestionAgent

    try:
        logger.info(
            "[CELERY-TASK] Starting suggestion generation for dataset %s",
            dataset_id,
        )

        try:
            dataset = Dataset.objects.get(id=dataset_id)
        except Dataset.DoesNotExist:
            logger.error(
                "[CELERY-TASK] Dataset %s not found for suggestions", dataset_id
            )
            return {"status": "failed", "error": "Dataset not found"}

        agent = DatasetSuggestionAgent()
        result = agent.generate(dataset_id)

        if result.get("status") != "success":
            logger.warning(
                "[CELERY-TASK] Suggestion generation failed for dataset %s: %s",
                dataset_id,
                result.get("error_message"),
            )
            return result

        dataset.suggested_dashboard_queries = result.get("visualization_queries", [])
        dataset.suggested_queries = result.get("trend_analyzer_queries", [])
        dataset.save(update_fields=["suggested_queries", "suggested_dashboard_queries"])

        logger.info(
            "[CELERY-TASK] Suggestions saved for dataset %s (source=%s)",
            dataset_id,
            result.get("source"),
        )

        return {
            "status": "success",
            "dataset_id": dataset_id,
            "source": result.get("source"),
        }

    except Exception as e:
        logger.error(
            "[CELERY-TASK] Suggestion generation failed for dataset %s: %s",
            dataset_id,
            str(e),
        )

        try:
            self.retry(exc=e)
        except self.MaxRetriesExceededError:
            logger.error(
                "[CELERY-TASK] Max retries exceeded for dataset %s suggestions",
                dataset_id,
            )
            raise
