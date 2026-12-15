from rest_framework import serializers
from apps.users.models.user import User
import re
from django.contrib.auth.tokens import PasswordResetTokenGenerator

from django.utils.encoding import smart_str, DjangoUnicodeDecodeError
from django.utils.http import urlsafe_base64_decode


class UserPasswordResetSerializer(serializers.Serializer):
    password = serializers.CharField(
        max_length=255, style={"input_type": "password"}, write_only=True
    )
    password2 = serializers.CharField(
        max_length=255, style={"input_type": "password"}, write_only=True
    )

    class Meta:
        fields = ["password", "password2"]

    def validate_password(self, value):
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

    def validate(self, attrs):
        try:
            password = attrs.get("password")
            password2 = attrs.get("password2")

            uid = self.context.get("uid")
            token = self.context.get("token")

            # converting the UID getting from frontend to user ID
            id = smart_str(urlsafe_base64_decode(uid))
            user = User.objects.get(id=id)

            # Validating the token sent by frontend
            if not PasswordResetTokenGenerator().check_token(user, token):
                raise serializers.ValidationError("Token is not Valid or Expired")

            if password != password2:
                raise serializers.ValidationError(
                    "Password and Confirm Password doesn't match"
                )

            # saving the new password
            user.set_password(password)
            user.save()
            return attrs

        except DjangoUnicodeDecodeError as identifier:
            #  if a token is changed then raise error
            PasswordResetTokenGenerator().check_token(user, token)
            raise serializers.ValidationError("Token is not Valid or Expired")
