from django.db import models
from apps.common.models.time_stamped_model import TimeStampedModel


class TrendAnalyzerQuestion(TimeStampedModel):
    """Stores trend analyzer questions and answers for dashboards"""

    dashboard = models.ForeignKey(
        "dashboard.Dashboard", on_delete=models.CASCADE, related_name="trend_questions"
    )
    dataset = models.ForeignKey(
        "dataset.Dataset", on_delete=models.CASCADE, related_name="trend_questions"
    )
    question = models.TextField()
    answer_json = models.JSONField(null=True, blank=True)
    featured = models.BooleanField(
        default=False,
        help_text="Include this Q&A in executive summary"
    )

    class Meta:
        db_table = "trend_analyzer_questions"
        verbose_name = "Trend Analyzer Question"
        verbose_name_plural = "Trend Analyzer Questions"
        indexes = [
            models.Index(fields=["dashboard", "dataset"]),
            models.Index(fields=["featured"]),
            models.Index(fields=["-created_at"]),
        ]
        ordering = ["-created_at"]

    def __str__(self):
        featured_text = " [Featured]" if self.featured else ""
        return f"{self.question[:50]}...{featured_text}"
