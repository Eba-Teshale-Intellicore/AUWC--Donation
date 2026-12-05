
from django.urls import path

from .views.views import (
    EventListView,
    EventDetailView,
    EventPackageListView,
    AvailableTicketListView,
    TicketOrderCreateView,
    TicketOrderVerifyView,
    TicketChapaCallbackView,
)

from .views.management_views import (
    EventManagementListView,
    EventManagementDetailView,
    EventInventoryGenerateView,
    TicketPackageManagementListView,
    TicketPackageManagementDetailView,
    TicketOrderManagementListView,
    TicketOrderManagementDetailView,
    TicketManagementListView,
    TicketManagementDetailView,
    EventManagementSummaryView,
)


urlpatterns = [
    # ==================================================
    # PUBLIC EVENT ENDPOINTS
    # ==================================================

    path(
        "",
        EventListView.as_view(),
        name="event-list",
    ),

    path(
        "<uuid:pk>/",
        EventDetailView.as_view(),
        name="event-detail",
    ),

    path(
        "<uuid:event_id>/packages/",
        EventPackageListView.as_view(),
        name="event-packages",
    ),

    path(
        "<uuid:event_id>/tickets/available/",
        AvailableTicketListView.as_view(),
        name="available-tickets",
    ),

    # ==================================================
    # PUBLIC TICKET ORDER & PAYMENT
    # ==================================================

    path(
        "ticket-orders/",
        TicketOrderCreateView.as_view(),
        name="ticket-order-create",
    ),

    path(
        "ticket-orders/<uuid:reference>/verify/",
        TicketOrderVerifyView.as_view(),
        name="ticket-order-verify",
    ),

    # Chapa ticket payment callback
    path(
        "ticket-orders/callback/",
        TicketChapaCallbackView.as_view(),
        name="ticket-chapa-callback",
    ),

    # ==================================================
    # STAFF EVENT MANAGEMENT
    # ==================================================

    path(
        "management/events/",
        EventManagementListView.as_view(),
        name="management-event-list",
    ),

    path(
        "management/events/<uuid:pk>/",
        EventManagementDetailView.as_view(),
        name="management-event-detail",
    ),

    path(
        "management/events/<uuid:event_id>/generate-inventory/",
        EventInventoryGenerateView.as_view(),
        name="management-event-generate-inventory",
    ),

    # ==================================================
    # STAFF TICKET PACKAGE MANAGEMENT
    # ==================================================

    path(
        "management/packages/",
        TicketPackageManagementListView.as_view(),
        name="management-package-list",
    ),

    path(
        "management/packages/<uuid:pk>/",
        TicketPackageManagementDetailView.as_view(),
        name="management-package-detail",
    ),

    # ==================================================
    # STAFF TICKET ORDER MANAGEMENT
    # ==================================================

    path(
        "management/orders/",
        TicketOrderManagementListView.as_view(),
        name="management-order-list",
    ),

    path(
        "management/orders/<uuid:pk>/",
        TicketOrderManagementDetailView.as_view(),
        name="management-order-detail",
    ),

    # ==================================================
    # STAFF TICKET MANAGEMENT
    # ==================================================

    path(
        "management/tickets/",
        TicketManagementListView.as_view(),
        name="management-ticket-list",
    ),

    path(
        "management/tickets/<uuid:pk>/",
        TicketManagementDetailView.as_view(),
        name="management-ticket-detail",
    ),

    # ==================================================
    # STAFF DASHBOARD SUMMARY
    # ==================================================

    path(
        "management/summary/",
        EventManagementSummaryView.as_view(),
        name="management-event-summary",
    ),
]
