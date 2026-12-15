from django.db import models


class ExecutiveSummary(models.Model):
    """Executive summary for a dashboard"""

    dashboard = models.OneToOneField(
        "Dashboard",
        on_delete=models.CASCADE,
        related_name="executive_summary",
    )
    # inputs on which summary is based
    ai_analysis = models.JSONField(null=True, blank=True)
    causal_analysis = models.JSONField(null=True, blank=True)
    trends_analysis = models.JSONField(null=True, blank=True)

    summary_text = models.JSONField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "executive_summaries"
        verbose_name = "Executive Summary"
        verbose_name_plural = "Executive Summaries"
