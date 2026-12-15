from django.urls import path
from django.urls import include

urlpatterns = [
    path("auth/", include("apps.authentication.api.urls")),
    path("business/", include("apps.business.api.urls")),
    path("users/", include("apps.users.api.urls")),
    path("dataset/", include("apps.dataset.urls")),
]
