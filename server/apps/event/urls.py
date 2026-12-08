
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


    path(
        "<uuid:event_id>/ticket-orders/",
        TicketOrderCreateView.as_view(),
        name="ticket-order-create",
    ),

    path(
        "ticket-orders/<uuid:reference>/verify/",
        TicketOrderVerifyView.as_view(),
        name="ticket-order-verify",
    ),

    path(
        "ticket-orders/callback/",
        TicketChapaCallbackView.as_view(),
        name="ticket-chapa-callback",
    ),


    path(
        "manage/",
        EventManagementListView.as_view(),
        name="management-event-list",
    ),

    path(
        "manage/<uuid:pk>/",
        EventManagementDetailView.as_view(),
        name="management-event-detail",
    ),

    path(
        "manage/<uuid:event_id>/generate-inventory/",
        EventInventoryGenerateView.as_view(),
        name="management-event-generate-inventory",
    ),


    path(
        "manage/packages/",
        TicketPackageManagementListView.as_view(),
        name="management-package-list",
    ),

    path(
        "manage/packages/<uuid:pk>/",
        TicketPackageManagementDetailView.as_view(),
        name="management-package-detail",
    ),



    path(
        "manage/orders/",
        TicketOrderManagementListView.as_view(),
        name="management-order-list",
    ),

    path(
        "manage/orders/<uuid:pk>/",
        TicketOrderManagementDetailView.as_view(),
        name="management-order-detail",
    ),



    path(
        "manage/tickets/",
        TicketManagementListView.as_view(),
        name="management-ticket-list",
    ),

    path(
        "manage/tickets/<uuid:pk>/",
        TicketManagementDetailView.as_view(),
        name="management-ticket-detail",
    ),


    path(
        "manage/summary/",
        EventManagementSummaryView.as_view(),
        name="management-event-summary",
    ),
]
