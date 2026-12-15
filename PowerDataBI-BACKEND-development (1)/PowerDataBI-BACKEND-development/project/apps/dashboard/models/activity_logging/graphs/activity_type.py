from django.db import models
from apps.dashboard.models.activity_logging.graphs.activity_type_category import (
    GraphsActivityTypeCategory,
)


class GraphsActivityType(models.Model):
    """Types of graphs activities"""

    activity_name = models.CharField(max_length=100)
    code_name = models.CharField(max_length=50, null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    activity_category = models.ForeignKey(
        GraphsActivityTypeCategory,
        on_delete=models.PROTECT,
        related_name="activity_types",
    )

    class Meta:
        db_table = "graphs_activity_type"
        verbose_name = "Graphs Activity Type"
        verbose_name_plural = "Graphs Activity Types"
        indexes = [
            models.Index(fields=["activity_category"]),
        ]

    def __str__(self):
        return self.activity_name
