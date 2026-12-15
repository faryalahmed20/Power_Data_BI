"""
Ingestion Orchestration Service
Coordinates the three-agent workflow to ingest and normalize datasets.
"""

from typing import Dict, Any, Optional
import logging
from datetime import datetime, date
from django.utils import timezone

from apps.dataset.models import Dataset, DataSchema, ColumnMetadata, DataRecord
from apps.dataset.agents import (
    FileStructureAnalyzer,
    DataNormalizationAgent,
    SemanticEnrichmentAgent,
)

logger = logging.getLogger(__name__)


def _make_json_serializable(obj: Any) -> Any:
    """Convert values so they can be stored in a JSONField (datetime, date, numpy, etc.)."""
    if obj is None:
        return None
    if isinstance(obj, (datetime, date)):
        return obj.isoformat()
    if hasattr(obj, "item"):  # numpy scalar
        return obj.item()
    if hasattr(obj, "isoformat"):
        return obj.isoformat()
    if isinstance(obj, dict):
        return {k: _make_json_serializable(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_make_json_serializable(v) for v in obj]
    return obj


class IngestionService:
    """Orchestrates the multi-agent data ingestion pipeline"""

    def __init__(self, api_key: Optional[str] = None):
        """
        Initialize the ingestion service with all three agents.

        Args:
            api_key: OpenRouter API key (optional, will use environment if not provided)
        """
        self.structure_analyzer = FileStructureAnalyzer(api_key=api_key)
        self.normalization_agent = DataNormalizationAgent(api_key=api_key)
        self.semantic_agent = SemanticEnrichmentAgent(api_key=api_key)

    def ingest_dataset(self, dataset_id: int) -> Dict[str, Any]:
        """
        Run the complete ingestion pipeline for a dataset.

        Args:
            dataset_id: ID of the Dataset model instance

        Returns:
            Dictionary with ingestion results and statistics
        """
        try:
            # Fetch the dataset
            dataset = Dataset.objects.get(id=dataset_id)

            # Update status to analyzing
            dataset.ingestion_status = "analyzing"
            dataset.ingestion_started_at = timezone.now()
            dataset.save()

            logger.info(
                f"Starting ingestion for dataset {dataset.file_name} (ID: {dataset_id})"
            )

            # === PHASE 1: Structure Analysis ===
            logger.info("Phase 1: Analyzing file structure...")
            structure_info = self.structure_analyzer.analyze(
                file_path=dataset.storage_path, file_type=dataset.file_type
            )

            logger.info(
                f"Structure detected: {structure_info['orientation']}, "
                f"confidence: {structure_info['confidence_score']}"
            )

            # Update status to extracting
            dataset.ingestion_status = "extracting"
            dataset.save()

            # === PHASE 2: Data Extraction & Normalization ===
            logger.info("Phase 2: Extracting and normalizing data...")
            normalized_data = self.normalization_agent.extract_and_normalize(
                file_path=dataset.storage_path,
                file_type=dataset.file_type,
                structure_info=structure_info,
            )

            logger.info(
                f"Extracted {len(normalized_data['records'])} records with "
                f"{len(normalized_data['columns'])} columns"
            )

            # Update status to enriching
            dataset.ingestion_status = "enriching"
            dataset.save()

            # === PHASE 3: Semantic Enrichment ===
            logger.info("Phase 3: Enriching columns with semantic metadata...")
            enriched_columns = self.semantic_agent.enrich_columns(
                columns=normalized_data["columns"], records=normalized_data["records"]
            )

            logger.info(
                f"Enriched {len(enriched_columns)} columns with semantic metadata"
            )

            # === PHASE 4: Save to Database ===
            logger.info("Phase 4: Persisting to database...")
            self._save_to_database(
                dataset=dataset,
                structure_info=structure_info,
                normalized_data=normalized_data,
                enriched_columns=enriched_columns,
            )

            # Update dataset status to completed
            dataset.ingestion_status = "completed"
            dataset.ingestion_completed_at = timezone.now()
            dataset.is_preprocessed = True
            dataset.save()

            logger.info(f"Ingestion completed successfully for dataset {dataset_id}")

            try:
                from apps.dataset.tasks import generate_dataset_suggestions_task

                generate_dataset_suggestions_task.delay(dataset.id)
                logger.info("Queued suggestion generation for dataset %s", dataset_id)
            except Exception as e:
                logger.warning(
                    "Failed to queue suggestion generation for dataset %s: %s",
                    dataset_id,
                    str(e),
                )

            return {
                "status": "success",
                "dataset_id": dataset_id,
                "record_count": len(normalized_data["records"]),
                "column_count": len(enriched_columns),
                "confidence_score": structure_info["confidence_score"],
                "warnings": normalized_data.get("extraction_warnings", []),
            }

        except Exception as e:
            logger.error(
                f"Ingestion failed for dataset {dataset_id}: {str(e)}", exc_info=True
            )

            # Update dataset with error status
            try:
                dataset.ingestion_status = "failed"
                dataset.ingestion_error = str(e)
                dataset.ingestion_completed_at = timezone.now()
                dataset.save()
            except:
                pass

            raise

    def _save_to_database(
        self,
        dataset: Dataset,
        structure_info: Dict[str, Any],
        normalized_data: Dict[str, Any],
        enriched_columns: list,
    ):
        """Save the normalized and enriched data to the database"""

        # Create DataSchema
        schema = DataSchema.objects.create(
            dataset=dataset,
            columns=normalized_data["columns"],
            header_structure=normalized_data.get("header_structure"),
            data_boundaries={
                "start_row": structure_info["data_start_row"],
                "end_row": structure_info["data_end_row"],
                "start_col": structure_info["data_start_col"],
                "end_col": structure_info["data_end_col"],
                "orientation": structure_info["orientation"],
            },
            confidence_score=structure_info["confidence_score"],
            record_count=len(normalized_data["records"]),
        )

        logger.info(f"Created DataSchema with ID {schema.id}")

        # Create ColumnMetadata entries
        column_metadata_objects = []
        for col_meta in enriched_columns:
            column_metadata_objects.append(
                ColumnMetadata(
                    schema=schema,
                    column_name=col_meta["column_name"],
                    original_label=col_meta["original_label"],
                    column_index=col_meta["column_index"],
                    data_type=col_meta.get("data_type", "text"),
                    semantic_role=col_meta.get("semantic_role"),
                    description=col_meta.get("description"),
                    unit=col_meta.get("unit"),
                    statistics=col_meta.get("statistics"),
                    is_nullable=col_meta.get("is_nullable", True),
                    cardinality=col_meta.get("cardinality"),
                    ai_metadata=col_meta.get("ai_metadata"),
                )
            )

        ColumnMetadata.objects.bulk_create(column_metadata_objects)
        logger.info(f"Created {len(column_metadata_objects)} ColumnMetadata entries")

        # Create DataRecord entries (batch for efficiency)
        batch_size = 500
        record_objects = []

        for rec in normalized_data["records"]:
            record_objects.append(
                DataRecord(
                    dataset=dataset,
                    row_index=rec["row_index"],
                    data=_make_json_serializable(rec["data"]),
                    extraction_metadata=_make_json_serializable(rec.get("metadata")),
                )
            )

            # Batch insert every 500 records
            if len(record_objects) >= batch_size:
                DataRecord.objects.bulk_create(record_objects)
                logger.info(f"Inserted batch of {len(record_objects)} records")
                record_objects = []

        # Insert remaining records
        if record_objects:
            DataRecord.objects.bulk_create(record_objects)
            logger.info(f"Inserted final batch of {len(record_objects)} records")

        logger.info(
            f"Total {len(normalized_data['records'])} DataRecord entries created"
        )


def trigger_ingestion(dataset_id: int, api_key: Optional[str] = None) -> Dict[str, Any]:
    """
    Convenience function to trigger ingestion for a dataset.
    Can be called from views, celery tasks, or management commands.

    Args:
        dataset_id: ID of the dataset to ingest
        api_key: Optional OpenRouter API key

    Returns:
        Ingestion results dictionary
    """
    service = IngestionService(api_key=api_key)
    return service.ingest_dataset(dataset_id)
