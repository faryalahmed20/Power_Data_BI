from django.db import models
from apps.dashboard.models.activity_logging.dashboard.activity_type_category import (
    DashboardActivityTypeCategory,
)


class DashboardActivityType(models.Model):
    """Types of dashboard activities"""

    activity_name = models.CharField(max_length=100)
    code_name = models.CharField(max_length=50, null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    activity_category = models.ForeignKey(
        DashboardActivityTypeCategory,
        on_delete=models.PROTECT,
        related_name="activity_types",
    )

    class Meta:
        db_table = "dashboard_activity_type"
        verbose_name = "Dashboard Activity Type"
        verbose_name_plural = "Dashboard Activity Types"
        indexes = [
            models.Index(fields=["activity_category"]),
        ]

    def __str__(self):
        return self.activity_name
