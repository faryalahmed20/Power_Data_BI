from django.db import models
from apps.dashboard.models.dashboard import Dashboard
from apps.users.models.user import User
from apps.dashboard.models.activity_logging.dashboard.activity_type import (
    DashboardActivityType,
)


class DashboardActivityLog(models.Model):
    """Log of all dashboard activities"""

    user_ip_address = models.CharField(max_length=64, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    dashboard = models.ForeignKey(
        Dashboard, on_delete=models.CASCADE, related_name="activity_logs"
    )
    user = models.ForeignKey(
        User, on_delete=models.PROTECT, related_name="dashboard_activities"
    )
    activity_type = models.ForeignKey(
        DashboardActivityType, on_delete=models.PROTECT, related_name="dashboard_logs"
    )

    class Meta:
        db_table = "dashboard_activity_log"
        verbose_name = "Dashboard Activity Log"
        verbose_name_plural = "Dashboard Activity Logs"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["dashboard", "-created_at"]),
            models.Index(fields=["user"]),
            models.Index(fields=["activity_type"]),
        ]

    def __str__(self):
        return f"{self.activity_type.activity_name} on {self.dashboard.title}"
