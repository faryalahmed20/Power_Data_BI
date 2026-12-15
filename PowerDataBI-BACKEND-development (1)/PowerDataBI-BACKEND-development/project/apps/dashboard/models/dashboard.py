from django.db import models
from apps.users.models.user import User
from apps.business.models.business import Business
from apps.dashboard.models.visual_themes import VisualTheme
from apps.common.models.time_stamped_model import TimeStampedModel


class Dashboard(TimeStampedModel):
    """Interactive visual dashboards"""

    VISIBILITY_CHOICES = [
        ("PUBLIC", "Public"),
        ("PRIVATE", "Private"),
        ("SHARED", "Shared"),
    ]

    title = models.CharField(max_length=256)
    description = models.TextField(null=True, blank=True)
    context_summary = models.TextField(null=True, blank=True)
    visibility = models.CharField(
        max_length=10, choices=VISIBILITY_CHOICES, default="PRIVATE"
    )

    business = models.ForeignKey(
        Business, on_delete=models.CASCADE, related_name="dashboards"
    )
    last_modified_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="modified_dashboards",
    )
    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_dashboards",
    )
    theme = models.ForeignKey(
        VisualTheme,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="dashboards",
    )

    timezone = None

    class Meta:
        db_table = "dashboards"
        verbose_name = "Dashboard"
        verbose_name_plural = "Dashboards"
        indexes = [
            models.Index(fields=["business"]),
            models.Index(fields=["visibility"]),
            models.Index(fields=["-created_at"]),
        ]

    def __str__(self):
        return self.title
