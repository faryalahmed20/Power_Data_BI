from django.urls import path, include
from rest_framework.routers import DefaultRouter


from apps.business.views.business import BusinessAPIView
from apps.business.views.industry import IndustryViewSet
from apps.business.views.business_invitation import BusinessInvitationAPI
from apps.business.views.business_member import BusinessMemberViewsetAPIView

router = DefaultRouter()
router.register(r"industry", IndustryViewSet, basename="industry")


urlpatterns = [
    path(
        "<int:business_id>/dataset/",
        include("apps.dataset.urls"),
    ),
    path(
        "<int:business_id>/dashboard/",
        include("apps.dashboard.api.urls"),
    ),
    path(
        "<int:business_id>/member/<int:id>/",
        BusinessMemberViewsetAPIView.as_view(),
        name="business-member",
    ),
    path(
        "<int:business_id>/member/",
        BusinessMemberViewsetAPIView.as_view(),
        name="business-member",
    ),
    path(
        "<int:business_id>/invitation/<int:pk>/",
        BusinessInvitationAPI.as_view({"get": "retrieve"}),
        name="business-invitation-detail",
    ),
    path(
        "<int:business_id>/invitation/send/",
        BusinessInvitationAPI.as_view({"post": "send_invitation"}),
        name="business-invitation-send",
    ),
    path(
        "<int:business_id>/invitation/",
        BusinessInvitationAPI.as_view({"get": "list"}),
        name="business-invitation-list",
    ),
    path(
        "invitation/validate/",
        BusinessInvitationAPI.as_view({"get": "check_invitation"}),
        name="business-invitation-validate",
    ),
    path("<int:business_id>/", BusinessAPIView.as_view(), name="business"),
    path("", BusinessAPIView.as_view(), name="business"),  # /api/business/
]


urlpatterns += [
    path("", include(router.urls)),
]
