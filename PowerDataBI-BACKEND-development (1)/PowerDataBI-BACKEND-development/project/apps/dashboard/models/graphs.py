from django.db import models
from apps.dashboard.models.dashboard import Dashboard
from apps.users.models.user import User
from apps.common.models.time_stamped_model import TimeStampedModel


class Graphs(TimeStampedModel):
    """Visual data representations (charts, plots)"""

    title = models.CharField(max_length=255)
    description = models.TextField(null=True, blank=True)
    agent_response = models.JSONField(null=True, blank=True)
    vega_spec = models.JSONField(null=True, blank=True)  # Vega-Lite JSON specification
    graph_type = models.CharField(max_length=100, null=True, blank=True)

    # User query that generated this visualization
    query = models.TextField(null=True, blank=True)

    # Async processing status
    status = models.CharField(
        max_length=50,
        default="pending",
        choices=[
            ("pending", "Pending"),
            ("analyzing", "Analyzing Data"),
            ("generating", "Generating Visualization"),
            ("processing", "Processing"),  # kept for edit flow
            ("completed", "Completed"),
            ("failed", "Failed"),
        ],
    )
    task_id = models.CharField(max_length=255, null=True, blank=True)  # Celery task ID
    error_message = models.TextField(null=True, blank=True)

    # Processing metadata
    processing_started_at = models.DateTimeField(null=True, blank=True)
    processing_completed_at = models.DateTimeField(null=True, blank=True)
    processing_duration = models.FloatField(null=True, blank=True)  # seconds

    layout_config = models.JSONField(
        null=True,
        blank=True,
        default=dict,
        help_text="Layout configuration for react-grid-layout (x, y, w, h per breakpoint)",
    )

    dashboard = models.ForeignKey(
        Dashboard, on_delete=models.CASCADE, related_name="graphs"
    )
    created_by = models.ForeignKey(
        User, on_delete=models.PROTECT, related_name="created_graphs"
    )
    updated_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        related_name="updated_graphs",
        null=True,
        blank=True,
    )

    timezone = None

    class Meta:
        db_table = "graphs"
        verbose_name = "Graph"
        verbose_name_plural = "Graphs"
        indexes = [
            models.Index(fields=["dashboard"]),
            models.Index(fields=["graph_type"]),
            models.Index(fields=["status"]),
            models.Index(fields=["task_id"]),
            models.Index(fields=["created_by"]),
            models.Index(fields=["updated_by"]),
        ]

    def __str__(self):
        return self.title
