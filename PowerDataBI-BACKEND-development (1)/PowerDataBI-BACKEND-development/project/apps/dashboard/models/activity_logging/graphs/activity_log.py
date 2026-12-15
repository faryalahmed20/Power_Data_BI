from django.db import models
from apps.dashboard.models.graphs import Graphs
from apps.users.models.user import User
from apps.dashboard.models.activity_logging.graphs.activity_type import (
    GraphsActivityType,
)


class GraphsActivityLog(models.Model):
    """Log of all graphs activities"""

    user_ip_address = models.CharField(max_length=64, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    graph = models.ForeignKey(
        Graphs, on_delete=models.CASCADE, related_name="activity_logs"
    )
    user = models.ForeignKey(
        User, on_delete=models.PROTECT, related_name="graphs_activities"
    )
    activity_type = models.ForeignKey(
        GraphsActivityType, on_delete=models.PROTECT, related_name="graphs_logs"
    )

    class Meta:
        db_table = "graphs_activity_log"
        verbose_name = "Graphs Activity Log"
        verbose_name_plural = "Graphs Activity Logs"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["graph", "-created_at"]),
            models.Index(fields=["user"]),
            models.Index(fields=["activity_type"]),
        ]

    def __str__(self):
        return f"{self.activity_type.activity_name} on {self.graph.graphs_name}"
