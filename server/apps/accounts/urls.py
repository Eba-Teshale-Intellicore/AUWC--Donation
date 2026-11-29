from django.urls import path

from .views import (
    csrf_token,
    StaffTokenObtainPairView,
    CurrentUserView,
    StaffTokenRefreshView,
    StaffLogoutView,
)


urlpatterns = [

    path(
        "csrf/",
        csrf_token,
        name="csrf-token",
    ),

    path(
        "token/",
        StaffTokenObtainPairView.as_view(),
        name="staff-token",
    ),

    path(
        "me/",
        CurrentUserView.as_view(),
        name="current-user",
    ),

    path(
        "token/refresh/",
        StaffTokenRefreshView.as_view(),
        name="staff-token-refresh",
    ),

    path(
        "logout/",
        StaffLogoutView.as_view(),
        name="staff-logout",
    ),

]