from django.urls import path

from .views.views import (
    DonationCreateView,
    DonationVerifyView,
    ChapaCallbackView,
)

from .views.management_views import (
    DonationManagementListView,
    DonationManagementDetailView,
    DonationManagementSummaryView,
)

app_name = "donations"

urlpatterns = [
    path(
        "",
        DonationCreateView.as_view(),
        name="donation-create",
    ),
    path(
        "verify/",
        DonationVerifyView.as_view(),
        name="donation-verify",
    ),
    path(
        "chapa/callback/",
        ChapaCallbackView.as_view(),
        name="chapa-callback",
    ),

    path(
        "manage/summary/",
        DonationManagementSummaryView.as_view(),
        name="donation-management-summary",
    ),
    path(
        "manage/",
        DonationManagementListView.as_view(),
        name="donation-management-list",
    ),
    path(
        "manage/<uuid:pk>/",
        DonationManagementDetailView.as_view(),
        name="donation-management-detail",
    ),
]