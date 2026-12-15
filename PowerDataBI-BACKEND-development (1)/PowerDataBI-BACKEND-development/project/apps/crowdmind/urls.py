from django.urls import path

from .views import CrowdMindAnalyzeView

urlpatterns = [
    path("analyze/", CrowdMindAnalyzeView.as_view(), name="crowdmind-analyze"),
]
