from django.db import models
from apps.users.models.user import User
from apps.users.models.group_profile import GroupProfile


from django.core.exceptions import ValidationError


class BusinessMember(models.Model):
    """
    Junction table for User-Business many-to-many relationship
    Tracks user's role within a specific business
    """

    business = models.ForeignKey(
        "Business", on_delete=models.CASCADE, related_name="business_members"
    )
    member = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="business_memberships"
    )
    role = models.ForeignKey(
        GroupProfile, on_delete=models.PROTECT, related_name="business_role_assignments"
    )

    is_owner = models.BooleanField(
        default=False, help_text="Is this user the primary owner of the business?"
    )

    invited_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="invited_members",
    )
    invited_at = models.DateTimeField()
    joined_at = models.DateTimeField(auto_now_add=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "business_members"
        verbose_name = "Business Member"
        verbose_name_plural = "Business Members"
        unique_together = [
            ["business", "member", "role"]
        ]  # User can only have one role per business
        indexes = [
            models.Index(fields=["business", "member"]),
            models.Index(fields=["member"]),
            models.Index(fields=["role"]),
            models.Index(fields=["is_owner"]),
        ]

    def __str__(self):
        return f"{self.member.username} - {self.role.group.name} @ {self.business.business_name}"

    def clean(self):
        """Validation: Only one owner per business"""
        if self.is_owner:
            existing_owner = (
                BusinessMember.objects.filter(business=self.business, is_owner=True)
                .exclude(pk=self.pk)
                .exists()
            )

            if existing_owner:
                raise ValidationError("A business can only have one primary owner.")

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        """Delete associated business invitations when member is removed"""
        from apps.business.models.business_invitation import BusinessInvitation

        # Delete all invitations for this member's email in this business
        BusinessInvitation.objects.filter(
            email=self.member.email, business=self.business
        ).delete()

        super().delete(*args, **kwargs)
