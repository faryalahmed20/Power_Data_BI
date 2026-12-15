"""
Dataset views for API endpoints
"""

import os
from datetime import datetime, date
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.permissions import IsAuthenticated
from django.core.files.storage import default_storage
from django.core.files.base import ContentFile
from django.conf import settings
from django_filters.rest_framework import DjangoFilterBackend
from django.http import StreamingHttpResponse
import json

from apps.dataset.models import Dataset, DataSchema, ColumnMetadata, DataRecord
from apps.dataset.serializers import (
    DatasetUploadSerializer,
    DatasetListSerializer,
    DatasetDetailSerializer,
    DataSchemaSerializer,
    DataRecordSerializer,
)
from apps.dataset.services import trigger_ingestion
from apps.dashboard.models import Dashboard
from apps.dataset.filters import DatasetFilter

# UTILS IMPORTS
from apps.common.utils.custom_response import CustomResponse
from apps.common.utils.extract_validation_error_message import (
    extract_validation_error_message,
)

import logging

logger = logging.getLogger(__name__)


class DatasetViewSet(viewsets.ModelViewSet):
    """
    ViewSet for dataset management including upload, ingestion, and retrieval.
    """

    queryset = Dataset.objects.all()
    parser_classes = (MultiPartParser, FormParser)
    permission_classes = (IsAuthenticated,)
    filter_backends = [DjangoFilterBackend]
    filterset_class = DatasetFilter

    def get_parsers(self):
        """
        Use JSONParser for PATCH and JSON endpoints; MultiPartParser for file uploads.
        """
        if self.request.method == "PATCH":
            return [JSONParser()]
        # Check if request is for JSON endpoints
        if "executive-summary" in self.request.path:
            return [JSONParser()]
        return [MultiPartParser(), FormParser()]

    def get_serializer_class(self):
        if self.action == "create" or self.action == "upload":
            return DatasetUploadSerializer
        elif self.action == "retrieve":
            return DatasetDetailSerializer
        return DatasetListSerializer

    def create(self, request, *args, **kwargs):
        """
        Upload and ingest a dataset file.

        POST /api/datasets/
        Body (multipart/form-data):
        - file: uploaded file
        - business_id: ID of the business this dataset belongs to
        - dataset_title: (optional) title of the dataset
        - description: (optional) description of the dataset
        - auto_ingest: (optional) whether to automatically trigger ingestion (default: true)
        """

        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )
        try:

            file = request.FILES.get("file")
            auto_ingest = request.data.get("auto_ingest", "true").lower() == "true"
            dataset_title = request.data.get("dataset_title", "")
            description = request.data.get("description", "")

            if not file:
                return CustomResponse.error_response(
                    message="No file provided",
                    error="File is required",
                    status=status.HTTP_400_BAD_REQUEST,
                )
            # Get business_id from URL kwargs
            business_id = kwargs.get("business_id") or request.query_params.get(
                "business_id"
            )

            if not business_id:
                logger.error(
                    f"[USER: {user.id}] [LIST-DATASETS] business_id not provided"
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
                    f"[USER: {user.id}] [LIST-DATASETS] Business {business_id} not found"
                )
                return CustomResponse.error_response(
                    message=f"Business with ID {business_id} not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Determine file type
            file_name = file.name
            file_extension = os.path.splitext(file_name)[1].lower().replace(".", "")

            if file_extension not in ["csv", "xlsx", "xls"]:
                return CustomResponse.error_response(
                    message=f"Unsupported file type: {file_extension}",
                    error="Supported file types: csv, xlsx, xls",
                    status=status.HTTP_400_BAD_REQUEST,
                )

                       # Save file using a relative storage path
            safe_file_name = os.path.basename(
                file_name.replace("\\", "/")
            )

            file_path = (
                f"business/{business_id}/datasets/{safe_file_name}"
            )

            file.seek(0)
            path = default_storage.save(file_path, file)

            full_path = default_storage.path(path)

            dataset = Dataset.objects.create(
                file_name=file_name,
                file_type=file_extension,
                storage_path=full_path,
                source_type="upload",
                business=business,
                ingestion_status="pending",
                dataset_title=dataset_title,
                description=description,
                uploaded_by=user,
            )

            logger.info(
                f"[USER: {user.id}] [UPLOAD-DATASET] Dataset created: {dataset.id} - {file_name}"
            )

                        # Save uploaded file in PostgreSQL for Celery access
            from django.db import connection
            from pathlib import Path

            if connection.vendor == "postgresql":
                raw_file = Path(full_path).read_bytes()

                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        INSERT INTO dataset_file_backup
                        (dataset_id, file_content)
                        VALUES (%s, %s)
                        ON CONFLICT (dataset_id)
                        DO NOTHING
                        """,
                        [dataset.id, raw_file],
                    )

                logger.info(
                    f"Dataset {dataset.id} backed up successfully"
                )

            # Trigger ingestion asynchronously if auto_ingest is true
            if auto_ingest:
                try:
                    logger.info(
                        f"[USER: {user.id}] [UPLOAD-DATASET] Triggering async ingestion for dataset {dataset.id}"
                    )
                    
                    # Trigger ingestion in background (non-blocking)
                    from apps.dataset.tasks import trigger_dataset_ingestion_task

                    trigger_dataset_ingestion_task.delay(dataset.id)

                    logger.info(
                        f"[USER: {user.id}] [UPLOAD-DATASET] Async ingestion task queued for dataset {dataset.id}"
                    )
                except Exception as e:
                    logger.error(
                        f"[USER: {user.id}] [UPLOAD-DATASET] Failed to queue ingestion task for dataset {dataset.id}: {str(e)}"
                    )

            # Return minimal response with only ID and filename
            return CustomResponse.success_response(
                message="Dataset uploaded successfully. Ingestion started in background.",
                data={"id": dataset.id, "file_name": dataset.file_name},
                status=status.HTTP_201_CREATED,
            )
        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [UPLOAD-DATASET] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to upload dataset",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["post"])
    def trigger_ingestion(self, request, pk=None, business_id=None):
        """
        Manually trigger ingestion for a dataset.

        POST /api/datasets/{id}/trigger_ingestion/
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        dataset = self.get_object()

        if dataset.ingestion_status == "completed":
            logger.info(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [TRIGGER-INGESTION] Dataset {dataset.id} already ingested"
            )
            return CustomResponse.success_response(
                message="Dataset already ingested. Re-ingesting...",
                status=status.HTTP_200_OK,
            )

        try:
            logger.info(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [TRIGGER-INGESTION] Triggering ingestion for dataset {dataset.id}"
            )
            result = trigger_ingestion(dataset.id)
            return CustomResponse.success_response(
                message="Ingestion triggered successfully",
                data=result,
                status=status.HTTP_200_OK,
            )
        except Exception as e:
            logger.error(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [TRIGGER-INGESTION] Manual ingestion failed for dataset {dataset.id}: {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to trigger ingestion",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["get"], url_path="schema")
    def schema(self, request, pk=None, business_id=None):
        """
        Get the schema for a dataset.

        GET /api/datasets/{id}/schema/
        """
        dataset = self.get_object()

        if not hasattr(dataset, "schema"):
            return CustomResponse.error_response(
                message="Dataset has not been ingested yet",
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = DataSchemaSerializer(dataset.schema)
        return CustomResponse.success_response(
            message="Schema retrieved successfully",
            data=serializer.data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["get"], url_path="columns")
    def columns(self, request, pk=None, business_id=None):
        """
        Get column names and basic metadata for a dataset.

        GET /api/business/<business_id>/dataset/<pk>/columns/
        """
        dataset = self.get_object()

        if not hasattr(dataset, "schema"):
            return CustomResponse.error_response(
                message="Dataset has not been ingested yet",
                status=status.HTTP_404_NOT_FOUND,
            )
        # Return every dataset column, not only numeric columns. CrowdMind needs
        # customer IDs, dates, product names and statuses as well as numeric fields.
        cols = (
            dataset.schema.column_metadata
            .order_by("column_index")
            .values("column_name", "data_type")
        )

        return CustomResponse.success_response(
            message="Columns retrieved successfully",
            data=list(cols),
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["get"], url_path="records")
    def records(self, request, pk=None, business_id=None):
        """
        Get paginated records for a dataset.

        GET /api/business/datasets/{id}/records/?page=1&page_size=100
        """
        dataset = self.get_object()

        page = int(request.query_params.get("page", 1))
        page_size = int(request.query_params.get("page_size", 100))

        if page_size > 1000:
            page_size = 1000  # Cap at 1000 records per page

        start = (page - 1) * page_size
        end = start + page_size

        records = dataset.records.all()[start:end]
        total_count = dataset.records.count()

        serializer = DataRecordSerializer(records, many=True)

        return CustomResponse.success_response(
            message="Records retrieved successfully",
            data={
                "page": page,
                "page_size": page_size,
                "total_count": total_count,
                "total_pages": (total_count + page_size - 1) // page_size,
                "records": serializer.data,
            },
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["get"])
    def status(self, request, pk=None, business_id=None):
        """
        Get ingestion status for a dataset.

        GET /api/business/33/dataset/45/status/
        """
        dataset = self.get_object()

        return CustomResponse.success_response(
            message="Dataset status retrieved successfully",
            data={
                "id": dataset.id,
                "file_name": dataset.file_name,
                "ingestion_status": dataset.ingestion_status,
                "ingestion_error": dataset.ingestion_error,
                "ingestion_started_at": (
                    date.strftime(dataset.ingestion_started_at, "%Y-%m-%d %H:%M:%S")
                    if dataset.ingestion_started_at
                    else None
                ),
                "ingestion_completed_at": (
                    date.strftime(dataset.ingestion_completed_at, "%Y-%m-%d %H:%M:%S")
                    if dataset.ingestion_completed_at
                    else None
                ),
                "record_count": (
                    dataset.schema.record_count if hasattr(dataset, "schema") else 0
                ),
            },
            status=status.HTTP_200_OK,
        )

    def list(self, request, *args, **kwargs):
        """
        List datasets for a particular business

        GET /api/business/<business_id>/dataset/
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
                    f"[USER: {user.id}] [LIST-DATASETS] business_id not provided"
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
                    f"[USER: {user.id}] [LIST-DATASETS] Business {business_id} not found"
                )
                return CustomResponse.error_response(
                    message=f"Business with ID {business_id} not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Check if user is a member of this business
            is_member = BusinessMember.objects.filter(
                business=business, member=request.user, is_active=True
            ).exists()

            if not is_member:
                logger.error(
                    f"[USER: {user.id}] [LIST-DATASETS] User not a member of business {business_id}"
                )
                return CustomResponse.error_response(
                    message="You do not have permission to access datasets for this business",
                    status=status.HTTP_403_FORBIDDEN,
                )

            # Get all datasets for this business
            datasets = Dataset.objects.filter(business=business).order_by("-created_at")

            # Apply filters using the filterset
            filterset = DatasetFilter(request.GET, queryset=datasets)
            if filterset.is_valid():
                datasets = filterset.qs
            else:
                logger.warning(
                    f"[USER: {user.id}] [LIST-DATASETS] Invalid filters: {filterset.errors}"
                )

            if not datasets.exists():
                logger.info(
                    f"[USER: {user.id}] [LIST-DATASETS] No datasets found for business {business_id}"
                )
                return CustomResponse.success_response(
                    message="No datasets found for this business",
                    data=[],
                    status=status.HTTP_200_OK,
                )

            # Serialize datasets
            serializer = DatasetListSerializer(datasets, many=True)

            logger.info(
                f"[USER: {user.id}] [LIST-DATASETS] Retrieved {datasets.count()} datasets for business {business_id}"
            )
            return CustomResponse.success_response(
                message="Datasets retrieved successfully",
                data=serializer.data,
                status=status.HTTP_200_OK,
            )

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [LIST-DATASETS] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to retrieve datasets",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def destroy(self, request, *args, **kwargs):
        """
        Delete a dataset.

        DELETE /api/business/<business_id>/dataset/<id>/

        Validation:
        - Dataset cannot be deleted if it's linked to any dashboard
        - Only business owner, partner, or the person who uploaded the dataset can delete it
        - User must be an active member of the business
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            dataset = self.get_object()
            business_id = kwargs.get("business_id")

            # Import here to avoid circular imports
            from apps.business.models.business_member import BusinessMember
            from apps.business.models.business import Business

            # Get business
            try:
                business = Business.objects.get(pk=business_id or dataset.business_id)
            except Business.DoesNotExist:
                logger.error(f"[USER: {user.id}] [DELETE-DATASET] Business not found")
                return CustomResponse.error_response(
                    message="Business not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Validate business membership if business_id is provided
            if business_id:
                is_member = BusinessMember.objects.filter(
                    business_id=business_id, member=request.user, is_active=True
                ).exists()

                if not is_member:
                    logger.error(
                        f"[USER: {user.id}] [DELETE-DATASET] User not a member of business {business_id}"
                    )
                    return CustomResponse.error_response(
                        message="You do not have permission to delete datasets for this business",
                        status=status.HTTP_403_FORBIDDEN,
                    )

            # Check if user has permission to delete
            # Allow: 1) Business owner, 2) Partner role, 3) Uploader
            is_owner = business.owner_id == request.user.id

            is_partner = BusinessMember.objects.filter(
                business=business,
                member=request.user,
                role__group__name="partner",
                is_active=True,
            ).exists()

            is_uploader = (
                dataset.uploaded_by_id == request.user.id
                if hasattr(dataset, "uploaded_by_id") and dataset.uploaded_by_id
                else False
            )

            if not (is_owner or is_partner or is_uploader):
                logger.error(
                    f"[USER: {user.id}] [DELETE-DATASET] User does not have permission to delete dataset {dataset.id}"
                )
                return CustomResponse.error_response(
                    message="You do not have permission to delete this dataset. Only the business owner, partners, or the person who uploaded it can delete.",
                    status=status.HTTP_403_FORBIDDEN,
                )

            # Check if dataset is linked to any dashboards
            if dataset.dashboard.exists():
                dashboard_titles = list(
                    dataset.dashboard.values_list("title", flat=True)
                )
                logger.warning(
                    f"[USER: {user.id}] [DELETE-DATASET] Cannot delete dataset {dataset.id} - linked to {len(dashboard_titles)} dashboard(s): {', '.join(dashboard_titles)}"
                )
                return CustomResponse.error_response(
                    message="Cannot delete dataset. It is currently linked to one or more dashboards.",
                    error=f"Linked dashboards: {', '.join(dashboard_titles)}",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Store dataset info before deletion
            dataset_id = dataset.id
            dataset_name = dataset.dataset_title or dataset.file_name

            # Delete the dataset
            dataset.delete()

            logger.info(
                f"[USER: {user.id}] [DELETE-DATASET] Successfully deleted dataset {dataset_id} - {dataset_name}"
            )

            return CustomResponse.success_response(
                message="Dataset deleted successfully",
                data={"id": dataset_id, "file_name": dataset_name},
                status=status.HTTP_200_OK,
            )

        except Dataset.DoesNotExist:
            logger.error(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [DELETE-DATASET] Dataset not found"
            )
            return CustomResponse.error_response(
                message="Dataset not found",
                status=status.HTTP_404_NOT_FOUND,
            )
        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [DELETE-DATASET] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to delete dataset",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    def partial_update(self, request, *args, **kwargs):
        """
        Update dataset title or description.

        PATCH /api/business/<business_id>/dataset/<id>/

        Body (JSON):
        - dataset_title: (optional) new title
        - description: (optional) new description

        Validation:
        - Only business owner, partner, or the person who uploaded the dataset can update it
        - User must be an active member of the business
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            dataset = self.get_object()
            business_id = kwargs.get("business_id")

            # Import here to avoid circular imports
            from apps.business.models.business_member import BusinessMember
            from apps.business.models.business import Business

            # Get business
            try:
                business = Business.objects.get(pk=business_id or dataset.business_id)
            except Business.DoesNotExist:
                logger.error(f"[USER: {user.id}] [UPDATE-DATASET] Business not found")
                return CustomResponse.error_response(
                    message="Business not found",
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Validate business membership
            if business_id:
                is_member = BusinessMember.objects.filter(
                    business_id=business_id, member=request.user, is_active=True
                ).exists()

                if not is_member:
                    logger.error(
                        f"[USER: {user.id}] [UPDATE-DATASET] User not a member of business {business_id}"
                    )
                    return CustomResponse.error_response(
                        message="You do not have permission to update datasets for this business",
                        status=status.HTTP_403_FORBIDDEN,
                    )

            # Check if user has permission to update
            # Allow: 1) Business owner, 2) Partner role, 3) Uploader
            is_owner = business.owner_id == request.user.id

            is_partner = BusinessMember.objects.filter(
                business=business,
                member=request.user,
                role__group__name="partner",
                is_active=True,
            ).exists()

            is_uploader = (
                dataset.uploaded_by_id == request.user.id
                if hasattr(dataset, "uploaded_by_id") and dataset.uploaded_by_id
                else False
            )

            if not (is_owner or is_partner or is_uploader):
                logger.error(
                    f"[USER: {user.id}] [UPDATE-DATASET] User does not have permission to update dataset {dataset.id}"
                )
                return CustomResponse.error_response(
                    message="You do not have permission to update this dataset. Only the business owner, partners, or the person who uploaded it can update.",
                    status=status.HTTP_403_FORBIDDEN,
                )

            # Get update fields
            dataset_title = request.data.get("dataset_title")
            description = request.data.get("description")

            # Track what was updated
            updated_fields = []

            if dataset_title is not None:
                dataset.dataset_title = dataset_title
                updated_fields.append("title")

            if description is not None:
                dataset.description = description
                updated_fields.append("description")

            if not updated_fields:
                logger.warning(
                    f"[USER: {user.id}] [UPDATE-DATASET] No fields provided to update for dataset {dataset.id}"
                )
                return CustomResponse.error_response(
                    message="No fields provided to update",
                    error="Please provide dataset_title or description",
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Save changes
            dataset.save(update_fields=["dataset_title", "description", "updated_at"])

            logger.info(
                f"[USER: {user.id}] [UPDATE-DATASET] Successfully updated dataset {dataset.id} - Fields: {', '.join(updated_fields)}"
            )

            return CustomResponse.success_response(
                message=f"Dataset updated successfully. Updated fields: {', '.join(updated_fields)}",
                status=status.HTTP_200_OK,
            )

        except Dataset.DoesNotExist:
            logger.error(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [UPDATE-DATASET] Dataset not found"
            )
            return CustomResponse.error_response(
                message="Dataset not found",
                status=status.HTTP_404_NOT_FOUND,
            )
        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [UPDATE-DATASET] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to update dataset",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @action(detail=True, methods=["get"], url_path="json")
    def json_stream(self, request, pk=None, business_id=None):
        """
        Stream the full dataset as a JSON array.

        GET /api/business/<business_id>/datasets/{id}/json/
        """
        user = (
            request.user
            if request.user and request.user.is_authenticated
            else "Anonymous"
        )

        try:
            dataset = self.get_object()

            # Security: Verify User is member of the business
            from apps.business.models.business_member import BusinessMember

            is_member = BusinessMember.objects.filter(
                business_id=dataset.business_id, member=request.user, is_active=True
            ).exists()

            if not is_member:
                logger.error(
                    f"[USER: {user.id}] [DATASET-JSON] User not a member of business {dataset.business_id}"
                )
                return CustomResponse.error_response(
                    message="You do not have permission to access this dataset",
                    status=status.HTTP_403_FORBIDDEN,
                )

            # Generator for streaming response
            def event_stream():
                yield "["
                first = True
                # Use iterator to prevent loading all into memory
                records = (
                    DataRecord.objects.filter(dataset=dataset)
                    .order_by("row_index")
                    .values_list("data", flat=True)
                    .iterator(chunk_size=2000)
                )

                for record_data in records:
                    if not first:
                        yield ","
                    else:
                        first = False
                    # record_data is already a dict (JSON object), so dump it to string
                    yield json.dumps(record_data)
                yield "]"

            response = StreamingHttpResponse(
                event_stream(), content_type="application/json"
            )
            # Cache control headers - data doesn't change often once ingested
            response["Cache-Control"] = "private, max-age=3600"
            return response

        except Exception as e:
            logger.exception(
                f"[USER: {getattr(user, 'id', 'Anonymous')}] [DATASET-JSON] {str(e)}"
            )
            return CustomResponse.error_response(
                message="Failed to stream dataset",
                error=str(e),
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )
