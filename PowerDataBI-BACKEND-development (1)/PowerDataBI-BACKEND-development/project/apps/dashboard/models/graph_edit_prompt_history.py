from django.db import models
from apps.dashboard.models.graphs import Graphs
from apps.users.models.user import User


class GraphEditPromptHistory(models.Model):
    """Record of prompts used to modify graphs"""

    prompt_text = models.TextField()
    old_visualization = models.JSONField(null=True, blank=True)
    new_visualization = models.JSONField(null=True, blank=True)
    executed_at = models.DateTimeField(auto_now_add=True)

    # NL4DV Conversation tracking
    dialog_id = models.CharField(
        max_length=50, null=True, blank=True, help_text="NL4DV conversation dialog ID"
    )
    query_id = models.CharField(
        max_length=50, null=True, blank=True, help_text="NL4DV query ID within dialog"
    )
    nl4dv_response = models.JSONField(
        null=True,
        blank=True,
        help_text="Complete NL4DV output for conversation reconstruction",
    )

    # Edit status tracking
    edit_status = models.CharField(
        max_length=20,
        default="pending",
        choices=[
            ("pending", "Pending"),
            ("processing", "Processing"),
            ("completed", "Completed"),
            ("failed", "Failed"),
        ],
        help_text="Status of the edit operation",
    )
    error_message = models.TextField(
        null=True, blank=True, help_text="Error message if edit failed"
    )

    graph = models.ForeignKey(
        Graphs,
        on_delete=models.SET_NULL,
        related_name="edit_history",
        null=True,
        blank=True,
    )
    user = models.ForeignKey(
        User, on_delete=models.PROTECT, related_name="graph_edit_prompts"
    )

    class Meta:
        db_table = "graphs_edit_prompt_history"
        verbose_name = "Graph Edit Prompt History"
        verbose_name_plural = "Graph Edit Prompt Histories"
        ordering = ["-executed_at"]
        indexes = [
            models.Index(fields=["graph", "dialog_id", "query_id"]),
            models.Index(fields=["graph", "-executed_at"]),
            models.Index(fields=["user"]),
            models.Index(fields=["edit_status"]),
        ]

    def __str__(self):
        graph_title = self.graph.title if self.graph else "deleted graph"
        user_name = self.user.get_full_name() if self.user else "unknown user"
        return f"Edit to {graph_title} by {user_name}"
