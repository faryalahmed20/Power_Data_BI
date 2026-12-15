from rest_framework import serializers
import re


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate_current_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate_new_password(self, value):
        # Minimum 8 characters
        if len(value) < 8:
            raise serializers.ValidationError(
                "Password must be at least 8 characters long."
            )

        # At least one uppercase letter
        if not re.search(r"[A-Z]", value):
            raise serializers.ValidationError(
                "Password must include at least one uppercase letter."
            )

        # At least one lowercase letter
        if not re.search(r"[a-z]", value):
            raise serializers.ValidationError(
                "Password must include at least one lowercase letter."
            )

            # At least one digit
        if not re.search(r"\d", value):
            raise serializers.ValidationError(
                "Password must include at least one digit."
            )

        # At least one special character
        if not re.search(r"[!@#$%^&*(),.?\":{}|<>]", value):
            raise serializers.ValidationError(
                "Password must include at least one special character."
            )

        return value

    def validate(self, data):
        if data["new_password"] != data["confirm_password"]:
            raise serializers.ValidationError(
                {"confirm_password": "New password and confirm password do not match."}
            )

        if data["current_password"] == data["new_password"]:
            raise serializers.ValidationError(
                {
                    "new_password": "New password cannot be the same as the current password."
                }
            )

        return data
