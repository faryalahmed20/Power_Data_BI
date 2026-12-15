from django.db import models
import pytz


TIMEZONE_CHOICES = [(tz, tz) for tz in pytz.all_timezones]


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    timezone = models.CharField(max_length=100, choices=TIMEZONE_CHOICES, default="UTC")

    class Meta:
        abstract = True
