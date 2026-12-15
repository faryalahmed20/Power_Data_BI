from django.db import models
from apps.common.models.time_stamped_model import TimeStampedModel


class CausalAnalysisResult(TimeStampedModel):
    """Stores causal analysis results for dashboards"""

    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("processing", "Processing"),
        ("success", "Success"),
        ("failed", "Failed"),
    ]

    dashboard = models.ForeignKey(
        "dashboard.Dashboard",
        on_delete=models.CASCADE,
        related_name="causal_analysis_results",
    )
    dataset = models.ForeignKey(
        "dataset.Dataset",
        on_delete=models.CASCADE,
        related_name="causal_analysis_results",
    )
    column = models.ForeignKey(
        "dataset.ColumnMetadata",
        on_delete=models.CASCADE,
        related_name="causal_analysis_results",
        null=True,
        blank=True,
        help_text="The column for which causal analysis was performed",
    )
    result_json = models.JSONField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="pending")
    input_hash = models.CharField(
        max_length=64,
        help_text="Hash of input parameters (filters, outcome column, etc.)",
    )
    error_message = models.TextField(null=True, blank=True)
    computed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "causal_analysis_results"
        verbose_name = "Causal Analysis Result"
        verbose_name_plural = "Causal Analysis Results"
        indexes = [
            models.Index(fields=["dashboard", "dataset"]),
            models.Index(fields=["status"]),
            models.Index(fields=["input_hash"]),
            models.Index(fields=["-computed_at"]),
        ]
        # Ensure only one successful result per dashboard-dataset-input combination
        unique_together = [["dashboard", "dataset", "input_hash"]]

    def __str__(self):
        return f"Causal Analysis for {self.dashboard.title} - {self.dataset.file_name} ({self.status})"
