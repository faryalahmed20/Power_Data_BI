from django.contrib.auth.models import Group
from django.db import models
from apps.common.models.utils import Status


class GroupProfile(models.Model):
    group = models.OneToOneField(
        Group, on_delete=models.CASCADE, related_name="profile"
    )
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.ACTIVE
    )
    description = models.TextField(blank=True, null=True)

    def __str__(self):
        return self.group.name
