from django.urls import path, include
from rest_framework.routers import DefaultRouter


from apps.users.views.group_profiles import GroupProfileViewSet

router = DefaultRouter()
router.register(r"role", GroupProfileViewSet, basename="role")


urlpatterns = []


urlpatterns += [
    path("", include(router.urls)),
]
