from django.db import models
from apps.dashboard.models.dashboard import Dashboard
from apps.users.models.user import User
from apps.dashboard.models.graphs import Graphs


class DashboardPromptHistory(models.Model):
    """Record of AI prompts used to create/enhance dashboards"""

    prompt_text = models.TextField()
    executed_at = models.DateTimeField(auto_now_add=True)

    dashboard = models.ForeignKey(
        Dashboard, on_delete=models.CASCADE, related_name="prompt_history"
    )
    user = models.ForeignKey(
        User, on_delete=models.PROTECT, related_name="dashboard_prompts"
    )
    response_graph = models.ForeignKey(
        Graphs,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="originating_prompts",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "dashboard_prompts_history"
        verbose_name = "Dashboard Prompt History"
        verbose_name_plural = "Dashboard Prompt Histories"
        ordering = ["-executed_at"]
        indexes = [
            models.Index(fields=["dashboard", "-executed_at"]),
            models.Index(fields=["user"]),
        ]

    def __str__(self):
        return f"Prompt by {self.user.get_full_name} at {self.executed_at}"
