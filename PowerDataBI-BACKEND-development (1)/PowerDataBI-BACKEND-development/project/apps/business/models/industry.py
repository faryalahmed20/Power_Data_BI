from django.db import models
from apps.common.models.time_stamped_model import TimeStampedModel


class Industry(TimeStampedModel):
    industry_name = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True, null=True)
    timezone = None

    def __str__(self):
        return self.industry_name
