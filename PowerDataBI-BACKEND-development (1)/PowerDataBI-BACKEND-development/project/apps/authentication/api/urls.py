from django.urls import path


from apps.authentication.views.login import (
    UserLoginAPIView,
)

from apps.authentication.views.send_reset_password_email import (
    SendResetPasswordEmail,
)

from apps.authentication.views.reset_password import (
    PasswordResetView,
)

from apps.authentication.views.logout import (
    LogoutAPIView,
)

from apps.authentication.views.change_password import (
    ChangePasswordAPIView,
)
from apps.authentication.views.google_auth import (
    GoogleAuthView,
)

from apps.authentication.views.registration import UserRegistrationAPIView

urlpatterns = [
    path("register/", UserRegistrationAPIView.as_view(), name="user-registration"),
    path("login/", UserLoginAPIView.as_view(), name="user-login"),
    path("google-auth/", GoogleAuthView.as_view(), name="google-auth"),
    path("logout/", LogoutAPIView.as_view(), name="logout"),
    path("change-password/", ChangePasswordAPIView.as_view(), name="change-password"),
    path(
        "send-reset-password-email/",
        SendResetPasswordEmail.as_view(),
        name="send-reset-password-email",
    ),
    path(
        "reset-password/<uid>/<token>/",
        PasswordResetView.as_view(),
        name="password-reset-confirm",
    ),
]
