from django.urls import path

from rest_framework_simplejwt.views import (
    TokenRefreshView,
)

from .views import StaffTokenObtainPairView


urlpatterns = [
    path(
        "token/",
        StaffTokenObtainPairView.as_view(),
        name="staff-token",
    ),

    path(
        "token/refresh/",
        TokenRefreshView.as_view(),
        name="staff-token-refresh",
    ),
]