from django.urls import path

from .views import ForecastView, RFMView

urlpatterns = [
    path("rfm/", RFMView.as_view()),
    path("forecast/", ForecastView.as_view()),
]
