from django.db import models


class VisualTheme(models.Model):
    """Design templates for dashboards"""

    theme_name = models.CharField(max_length=100)
    config = models.JSONField(null=True, blank=True)

    class Meta:
        db_table = "visual_themes"
        verbose_name = "Visual Theme"
        verbose_name_plural = "Visual Themes"

    def __str__(self):
        return self.theme_name
