from django.db import models


class DashboardActivityTypeCategory(models.Model):
    """Categories for dashboard activity types"""

    category_name = models.CharField(max_length=100)
    code_name = models.CharField(max_length=50, null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "dashboard_activity_type_category"
        verbose_name = "Dashboard Activity Type Category"
        verbose_name_plural = "Dashboard Activity Type Categories"

    def __str__(self):
        return self.category_name
