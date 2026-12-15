from django.db import models, transaction
from apps.users.models.user import User
from apps.users.models.group_profile import GroupProfile
from django.contrib.auth.models import Group
from .industry import Industry
from .business_member import BusinessMember
from apps.common.models.utils import Status
from django.utils import timezone
import os
import time


def business_logo_upload_path(instance, filename):
    """
    Upload path: business_id/logo_timestamp.ext
    """

    business_id = instance.id
    timestamp = int(time.time())
    ext = filename.split(".")[-1]
    filename = f"logo_{timestamp}.{ext}"

    return os.path.join("Businesses", str(business_id), filename)


class Business(models.Model):
    """Represents organizations using the platform"""

    business_name = models.CharField(max_length=256)
    context_summary = models.TextField(null=True, blank=True)
    industry_type = models.ForeignKey(
        Industry, on_delete=models.PROTECT, related_name="businesses"
    )
    logo = models.ImageField(upload_to=business_logo_upload_path, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(null=True, blank=True, auto_now=True)

    owner = models.ForeignKey(
        User,
        on_delete=models.PROTECT,
        related_name="owned_businesses",
        help_text="Primary owner of this business",
    )

    # Many-to-many with users through BusinessMember
    members = models.ManyToManyField(
        User,
        through="BusinessMember",
        through_fields=("business", "member"),
        related_name="businesses",
        help_text="All users associated with this business",
    )

    class Meta:
        db_table = "business"
        verbose_name = "Business"
        verbose_name_plural = "Businesses"
        indexes = [
            models.Index(fields=["business_name"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["owner", "business_name"], name="unique_business_and_owner"
            )
        ]

    def __str__(self):
        return self.business_name

    def save(self, *args, **kwargs):
        """Override save to auto-create owner membership"""

        # Delete old logo file from storage if it is being replaced
        if self.pk:
            try:
                old_instance = Business.objects.get(pk=self.pk)
                if (
                    old_instance.logo
                    and old_instance.logo != self.logo
                    and os.path.isfile(old_instance.logo.path)
                ):
                    os.remove(old_instance.logo.path)
            except Business.DoesNotExist:
                pass

        # Transaction added so that the business and role assignment creates in a single go
        with transaction.atomic():

            is_new = self.pk is None
            super().save(*args, **kwargs)

            if is_new:

                # Get or create Owner group
                owner_role, created = Group.objects.get_or_create(name="owner")

                # Create GroupProfile if it doesn't exist
                owner_profile, created = GroupProfile.objects.get_or_create(
                    group=owner_role,
                    status=Status.ACTIVE,
                    defaults={"description": "Business owner with full access"},
                )
                BusinessMember.objects.get_or_create(
                    business=self,
                    member=self.owner,
                    defaults={
                        "role": owner_profile,
                        "is_owner": True,
                        "joined_at": timezone.now(),
                        "invited_by": self.owner,
                        "invited_at": timezone.now(),
                    },
                )
