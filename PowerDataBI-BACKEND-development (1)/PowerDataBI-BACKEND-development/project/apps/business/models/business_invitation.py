import uuid
from django.db import models
from django.utils import timezone
from datetime import timedelta
from apps.users.models import User
from .business import Business
from apps.users.models.group_profile import GroupProfile


class BusinessInvitation(models.Model):
    business = models.ForeignKey(
        Business, on_delete=models.CASCADE, related_name="invitations"
    )
    email = models.EmailField()
    role = models.ForeignKey(GroupProfile, on_delete=models.PROTECT)
    invited_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name="sent_invitations"
    )
    token = models.UUIDField(default=uuid.uuid4, editable=False, unique=True)
    is_used = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField()

    def save(self, *args, **kwargs):
        if not self.expires_at:
            self.expires_at = timezone.now() + timezone.timedelta(days=7)
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Invite: {self.email} → {self.business.business_name}"

    def is_valid(self):
        return not self.is_used and self.created_at >= timezone.now() - timedelta(
            days=7
        )

    @staticmethod
    def get_active_invitation(email, business):
        now = timezone.now()
        return BusinessInvitation.objects.filter(
            email=email, business=business, is_used=False, expires_at__gt=now
        ).first()

    @staticmethod
    def delete_expired(email, business):
        now = timezone.now()
        BusinessInvitation.objects.filter(
            email=email, business=business, is_used=False, expires_at__lte=now
        ).delete()

    @staticmethod
    def is_invitation_used(email, business):
        return BusinessInvitation.objects.filter(
            email=email, business=business, is_used=True
        ).exists()
