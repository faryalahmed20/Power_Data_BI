from rest_framework import serializers
from apps.users.models.user import User
from django.db import transaction
import pytz
import re


TIMEZONE_CHOICES = [(tz, tz) for tz in pytz.all_timezones]


class RegisterUserSerializer(serializers.Serializer):
    """
    Serializer for registering a new user.
    """

    # If we have PUT request, we don't want to make any field required
    # because we will get only those fields which are being updated.
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        # Check if context has request and it's a PUT request
        request = self.context.get("request", None)
        if request and request.method == "PUT":
            for field in self.fields.values():
                field.required = False

    username = serializers.CharField(max_length=150, required=True)
    email = serializers.EmailField(required=True)
    password = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )
    password2 = serializers.CharField(
        write_only=True, required=True, style={"input_type": "password"}
    )
    first_name = serializers.CharField(max_length=50, required=True)
    last_name = serializers.CharField(max_length=50, required=True)
    profile_image = serializers.ImageField(required=False)
    country = serializers.CharField(max_length=100, required=True)
    timezone = serializers.ChoiceField(
        choices=TIMEZONE_CHOICES,
        default="UTC",
    )

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("Username already registered.")
        return value

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("Email for user already registered.")
        return value

    def validate_timezone(self, value):
        if value not in dict(TIMEZONE_CHOICES):
            raise serializers.ValidationError("Invalid timezone selected.")
        return value

    def validate_password(self, value):
        # Minimum 8 characters
        # if len(value) < 8:
        #     raise serializers.ValidationError(
        #         "Password must be at least 8 characters long."
        #     )

        # # At least one uppercase letter
        # if not re.search(r"[A-Z]", value):
        #     raise serializers.ValidationError(
        #         "Password must include at least one uppercase letter."
        #     )

        # # At least one lowercase letter
        # if not re.search(r"[a-z]", value):
        #     raise serializers.ValidationError(
        #         "Password must include at least one lowercase letter."
        #     )

        #     # At least one digit
        # if not re.search(r"\d", value):
        #     raise serializers.ValidationError(
        #         "Password must include at least one digit."
        #     )

        # # At least one special character
        # if not re.search(r"[!@#$%^&*(),.?\":{}|<>]", value):
        #     raise serializers.ValidationError(
        #         "Password must include at least one special character."
        #     )

        return value

    def validate(self, data):
        if data["password"] != data["password2"]:
            raise serializers.ValidationError(
                {"confirm_password": "New password and confirm password do not match."}
            )

        return data

    @transaction.atomic
    def create(self, validated_data):
        """
        Create a new user instance
        """
        user = User.objects.create_user(
            username=validated_data["username"],
            email=validated_data["email"],
            first_name=validated_data["first_name"],
            last_name=validated_data["last_name"],
            country=validated_data["country"],
            timezone=validated_data["timezone"],
        )
        user.set_password(validated_data["password"])
        # Profile image is optional
        if "profile_image" in validated_data:
            user.profile_image = validated_data.get("profile_image")

        user.save()

        return user

    @transaction.atomic
    def update(self, instance, validated_data):

        # Update profile image if provided
        profile_image = validated_data.pop("profile_image_url", None)
        if profile_image is not None:
            instance.profile_image = profile_image

        # Update other User fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        return instance
