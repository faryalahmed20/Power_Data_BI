from rest_framework import serializers
from django.utils import timezone

# MODEL IMPORTS
from apps.business.models.business_member import BusinessMember
from apps.business.models.business import Business
from apps.users.models.user import User
from apps.users.models.group_profile import GroupProfile


class CreateBusinessMemberSerializer(serializers.ModelSerializer):

    class Meta:
        model = BusinessMember
        fields = [
            "business",
            "member",
            "role",
            "invited_by",
            "invited_at",
            "joined_at",
        ]

    def validate_business(self, value):

        if not Business.objects.filter(pk=value.id).exists():
            raise serializers.ValidationError("Business doesnot exists")

        return value

    def validate_member(self, value):

        if not User.objects.filter(pk=value.id).exists():
            raise serializers.ValidationError("User doesnot exists")

        return value

    def validate_role(self, value):

        if not GroupProfile.objects.filter(group=value.group).exists():
            raise serializers.ValidationError("Role doesnot exists")

        return value

    def create(self, validated_data):
        instance, _ = BusinessMember.objects.update_or_create(
            business=validated_data["business"],
            member=validated_data["member"],
            defaults={
                "role": validated_data[
                    "role"
                ],  # if user already exists in that business then override the existing role
                "invited_by": validated_data["invited_by"],
                "invited_at": validated_data["invited_at"],
            },
        )

        return instance


class ListBusinessMemberSerializer(serializers.ModelSerializer):
    member_full_name = serializers.SerializerMethodField()
    # member_username = serializers.SerializerMethodField()
    role_name = serializers.SerializerMethodField()
    joined_at = serializers.DateTimeField(format="%b %d, %Y %I:%M %p")

    class Meta:
        model = BusinessMember
        fields = [
            "id",
            "member_full_name",
            # "member_username",
            "role_name",
            "joined_at",
            "is_active",
        ]

    def get_member_full_name(self, obj):
        return obj.member.get_full_name() if obj.member else None

    def get_role_name(self, obj):
        return obj.role.group.name if obj.role and obj.role.group else None

    # def get_member_username(self, obj):
    #     return obj.member.username if obj.member else None


class DetailBusinessMemberSerializer(serializers.ModelSerializer):
    member_full_name = serializers.SerializerMethodField()
    member_email = serializers.SerializerMethodField()
    role_name = serializers.SerializerMethodField()
    joined_at = serializers.DateTimeField(format="%b %d, %Y %I:%M %p")
    member_profile_image = serializers.SerializerMethodField()

    class Meta:
        model = BusinessMember
        fields = [
            "id",
            "member_full_name",
            "member_email",
            "member_profile_image",
            "role_name",
            "joined_at",
            "is_active",
        ]

    def get_member_full_name(self, obj):
        return obj.member.get_full_name() if obj.member else None

    def get_role_name(self, obj):
        return obj.role.group.name if obj.role and obj.role.group else None

    def get_member_email(self, obj):
        return obj.member.email if obj.member else None

    def get_member_profile_image(self, obj):
        try:
            return (
                obj.member.profile_image.url
                if obj.member and obj.member.profile_image
                else None
            )
        except ValueError:
            return None
