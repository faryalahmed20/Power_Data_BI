from rest_framework import serializers
from apps.business.models.business_invitation import BusinessInvitation
from apps.users.models.group_profile import GroupProfile
import re


class ListBusinessInvitationSerializer(serializers.ModelSerializer):
    """Serializer for listing business invitations"""

    invited_by = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()

    class Meta:
        model = BusinessInvitation
        fields = ["id", "email", "role", "invited_by", "is_used"]

    def get_invited_by(self, obj):

        return obj.invited_by.get_full_name() if obj.invited_by else None

    def get_role(self, obj):
        return obj.role.group.name if obj.role else None


class SendBusinessInvitationSerializer(serializers.Serializer):
    """Serializer for sending a single business invitation via API"""

    email = serializers.EmailField(required=True)
    role_id = serializers.IntegerField(required=True)

    def validate_email(self, value):
        """Validate email format"""
        email_regex = r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$"
        if not re.match(email_regex, value):
            raise serializers.ValidationError("Invalid email format.")
        return value.lower()

    def validate_role_id(self, value):
        """Validate that the role exists and is active"""
        try:
            role = GroupProfile.objects.get(pk=value)
            from apps.common.models.utils import Status

            if role.status != Status.ACTIVE:
                raise serializers.ValidationError("Selected role is not active.")
            return role
        except GroupProfile.DoesNotExist:
            raise serializers.ValidationError("Role does not exist.")

    def validate(self, data):
        """Validate business invitation constraints"""

        # business may be provided via serializer context by the view
        business = data.get("business") or self.context.get("business")
        email = data.get("email")
        role = data.get("role_id")

        if not business or not email or not role:
            raise serializers.ValidationError("Business, email, and role are required.")

        if BusinessInvitation.is_invitation_used(email, business):
            raise serializers.ValidationError(
                "This invitation has already been used.",
            )

        # Check if an active invitation already exists for this email and business
        active_invitation = BusinessInvitation.get_active_invitation(email, business)
        if active_invitation:
            raise serializers.ValidationError(
                f"An active invitation already exists for {email} in this business."
            )

        # Check if the user already  in the business
        from apps.users.models.user import User

        try:
            user = User.objects.get(email=email)
            from apps.business.models.business_member import BusinessMember

            existing_member = BusinessMember.objects.filter(
                business=business, member=user
            ).exists()
            if existing_member:
                raise serializers.ValidationError(
                    f"User with email {email} already in this business."
                )
        except User.DoesNotExist:
            pass  # User doesn't exist yet, invitation will be for new user

        return data


class DetailBusinessInvitationSerializer(serializers.ModelSerializer):
    """Serializer for listing business invitations"""

    invited_by = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()
    expires_at = serializers.DateTimeField(format="%b %d, %Y %I:%M %p")
    created_at = serializers.DateTimeField(format="%b %d, %Y %I:%M %p")
    is_valid = serializers.SerializerMethodField()

    class Meta:
        model = BusinessInvitation
        fields = [
            "id",
            "email",
            "role",
            "invited_by",
            "is_used",
            "expires_at",
            "created_at",
            "is_valid",
        ]

    def get_invited_by(self, obj):

        return obj.invited_by.get_full_name() if obj.invited_by else None

    def get_role(self, obj):
        return obj.role.group.name if obj.role else None

    def get_is_valid(self, obj):
        return obj.is_valid() if obj else None

    def get_sent_at(self, obj):
        return obj.created_at if obj else None
