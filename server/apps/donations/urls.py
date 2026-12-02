from django.urls import path

from .views.views import (
    DonationCreateView,
    DonationVerifyView,
    ChapaCallbackView,
)

app_name = "donations"

urlpatterns = [
  
    # Create donation and initialize Chapa payment
    path(
        "",
        DonationCreateView.as_view(),
        name="donation-create",
    ),

    # Verify donation payment
    path(
        "verify/",
        DonationVerifyView.as_view(),
        name="donation-verify",
    ),

    # Chapa payment callback
    path(
        "chapa/callback/",
        ChapaCallbackView.as_view(),
        name="chapa-callback", 
    ),
]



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

    # ======================================
    # PUBLIC DONATION AND PAYMENT ENDPOINTS
    # ======================================
    # Create donation and initialize Chapa payment
    path(
        "",
        DonationCreateView.as_view(),
        name="donation-create",
    ),
    # Verify donation payment
    path(
        "verify/",
        DonationVerifyView.as_view(),
        name="donation-verify",
    ),
    # Chapa payment callback
    path(
        "chapa/callback/",
        ChapaCallbackView.as_view(),
        name="chapa-callback",
    ),


    # ======================================
    # STAFF DONATION MANAGEMENT ENDPOINTS
    # ======================================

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