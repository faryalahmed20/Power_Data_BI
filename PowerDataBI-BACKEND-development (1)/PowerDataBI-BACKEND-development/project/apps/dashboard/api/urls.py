from django.urls import path, include
from rest_framework.routers import DefaultRouter, SimpleRouter
from apps.dashboard.views.dashboard import DashboardViewSet
from apps.dashboard.views.graphs import GraphsViewSet

router = DefaultRouter()
router.register(r"", DashboardViewSet, basename="dashboard")

# Nested router for graphs under a specific dashboard
graphs_router = SimpleRouter()
graphs_router.register(r"graphs", GraphsViewSet, basename="dashboard-graphs")

urlpatterns = [
    path("<int:dashboard_id>/", include(graphs_router.urls)),
] + router.urls
