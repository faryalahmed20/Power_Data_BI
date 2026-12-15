from django.db import models
from apps.common.models.time_stamped_model import TimeStampedModel


class AIAnalysisResult(TimeStampedModel):
    """Stores AI analysis results for dashboards"""

    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("processing", "Processing"),
        ("success", "Success"),
        ("failed", "Failed"),
    ]

    dashboard = models.ForeignKey(
        "dashboard.Dashboard", on_delete=models.CASCADE, related_name="ai_analysis_results"
    )
    dataset = models.ForeignKey(
        "dataset.Dataset", on_delete=models.CASCADE, related_name="ai_analysis_results"
    )
    result_json = models.JSONField(null=True, blank=True)
    status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default="pending"
    )
    input_hash = models.CharField(
        max_length=64, help_text="Hash of input parameters (filters, date range, etc.)"
    )
    error_message = models.TextField(null=True, blank=True)
    computed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "ai_analysis_results"
        verbose_name = "AI Analysis Result"
        verbose_name_plural = "AI Analysis Results"
        indexes = [
            models.Index(fields=["dashboard", "dataset"]),
            models.Index(fields=["status"]),
            models.Index(fields=["input_hash"]),
            models.Index(fields=["-computed_at"]),
        ]
        # Ensure only one successful result per dashboard-dataset-input combination
        unique_together = [["dashboard", "dataset", "input_hash"]]

    def __str__(self):
        return f"AI Analysis for {self.dashboard.title} - {self.dataset.file_name} ({self.status})"
