from rest_framework import serializers
from apps.users.models.user import User
from django.contrib.auth.tokens import PasswordResetTokenGenerator
import os

from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from apps.common.utils.send_email import send_template_email


class SendResetPasswordEmailSerializer(serializers.ModelSerializer):
    email = serializers.EmailField()

    class Meta:
        model = User
        fields = ["email"]

    def validate(self, attrs):
        email = attrs.get("email")

        if not User.objects.filter(email=email).exists():
            raise serializers.ValidationError("Email not registered")

        user = User.objects.get(email=email)
        uid = urlsafe_base64_encode(force_bytes(user.id))
        token = PasswordResetTokenGenerator().make_token(user)
        link = (
            os.getenv("FRONTEND_URL", default="http://localhost:5173/")
            + "reset/"
            + uid
            + "/"
            + token
        )
        # http://localhost:5173/reset/MTk/dsiahoiasjhsajosaijdoi
        send_template_email(
            subject="Reset Your Password",
            template_name="emails/reset_password.html",
            context={
                "link": link,
                "name": user.first_name + " " + user.last_name,
                "email": user.email,
            },
            recipient_list=[user.email],
            text_content="Reset Your Password",
        )
        return attrs
