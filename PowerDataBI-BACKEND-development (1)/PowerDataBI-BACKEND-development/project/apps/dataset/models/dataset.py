from django.db import models
from apps.users.models.user import User
from apps.dashboard.models.dashboard import Dashboard
from apps.business.models.business import Business
from apps.common.models.time_stamped_model import TimeStampedModel


class Dataset(TimeStampedModel):
    """Uploaded or linked data sources"""

    file_name = models.CharField(max_length=256)
    file_type = models.CharField(max_length=10)  # CSV, XLSX, JSON, etc.
    storage_path = models.CharField(max_length=256)
    source_type = models.CharField(max_length=50, null=True, blank=True)
    metadata = models.JSONField(null=True, blank=True)
    data = models.JSONField(null=True, blank=True)
    is_preprocessed = models.BooleanField(default=False)

    # Ingestion tracking fields
    ingestion_status = models.CharField(
        max_length=50,
        default="pending",
        choices=[
            ("pending", "Pending"),
            ("analyzing", "Analyzing Structure"),
            ("extracting", "Extracting Data"),
            ("enriching", "Enriching Metadata"),
            ("completed", "Completed"),
            ("failed", "Failed"),
        ],
    )
    ingestion_error = models.TextField(null=True, blank=True)
    ingestion_started_at = models.DateTimeField(null=True, blank=True)
    ingestion_completed_at = models.DateTimeField(null=True, blank=True)

    description = models.TextField(null=True, blank=True)
    dataset_title = models.CharField(max_length=256, null=True, blank=True)

    suggested_queries = models.JSONField(null=True, blank=True, default=list)
    suggested_dashboard_queries = models.JSONField(null=True, blank=True, default=list)

    timezone = None

    dashboard = models.ManyToManyField(Dashboard, related_name="datasets")
    business = models.ForeignKey(
        Business, on_delete=models.CASCADE, related_name="datasets"
    )

    uploaded_by = models.ForeignKey(
        User, on_delete=models.PROTECT, related_name="uploaded_datasets"
    )

    class Meta:
        db_table = "dataset"
        verbose_name = "Dataset"
        verbose_name_plural = "Datasets"
        indexes = [
            models.Index(fields=["file_type"]),
            models.Index(fields=["is_preprocessed"]),
            models.Index(fields=["created_at"]),
            models.Index(fields=["updated_at"]),
        ]

    def __str__(self):
        return f"{self.file_name} ({self.file_type})"
