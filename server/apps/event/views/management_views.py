
from decimal import Decimal

from django.db import transaction
from django.db.models import Count, Sum, Q, Max
from django.shortcuts import get_object_or_404

from rest_framework import generics, filters, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.exceptions import ValidationError

from django_filters.rest_framework import DjangoFilterBackend

from apps.accounts.permissions import IsStaffUser

from ..models.event import Event
from ..models.ticketPackage import TicketPackage
from ..models.ticketOrder import TicketOrder
from ..models.ticket import Ticket

from ..serializers.management_serializers import (
    EventManagementSerializer,
    TicketPackageManagementSerializer,
    TicketOrderManagementListSerializer,
    TicketOrderManagementDetailSerializer,
    TicketManagementListSerializer,
    TicketManagementDetailSerializer,
)

from ..services.inventory_service import generate_event_tickets


# ============================================================
# MANAGEMENT PAGINATION
# ============================================================

class ManagementPagination(PageNumberPagination):

    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


# ============================================================
# COMMON MANAGEMENT PERMISSIONS
# ============================================================

class StaffManagementMixin:

    permission_classes = [
        IsAuthenticated,
        IsStaffUser,
    ]


# ============================================================
# EVENT MANAGEMENT LIST + CREATE
# ============================================================

class EventManagementListView(
    StaffManagementMixin,
    generics.ListCreateAPIView,
):

    serializer_class = EventManagementSerializer
    pagination_class = ManagementPagination

    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    filterset_fields = [
        "status",
        "currency",
    ]

    search_fields = [
        "title",
        "description",
        "location",
    ]

    ordering_fields = [
        "created_at",
        "updated_at",
        "start_date",
        "end_date",
        "ticket_price",
        "capacity",
        "title",
        "status",
    ]

    ordering = ["-created_at"]

    def get_queryset(self):
        return Event.objects.all()


# ============================================================
# EVENT MANAGEMENT DETAIL + UPDATE
# ============================================================

class EventManagementDetailView(
    StaffManagementMixin,
    generics.RetrieveUpdateAPIView,
):

    serializer_class = EventManagementSerializer

    lookup_field = "id"
    lookup_url_kwarg = "pk"

    def get_queryset(self):
        return Event.objects.all()

    def perform_update(self, serializer):

        with transaction.atomic():

            event = (
                Event.objects
                .select_for_update()
                .get(id=self.get_object().id)
            )

            new_capacity = serializer.validated_data.get(
                "capacity",
                event.capacity,
            )

            if (
                new_capacity != event.capacity
                and event.tickets.exists()
            ):
                raise ValidationError({
                    "capacity": (
                        "Capacity cannot change after "
                        "ticket inventory has been generated."
                    )
                })

            # Save against the locked event instance.
            serializer.instance = event
            serializer.save()


# ============================================================
# GENERATE EVENT TICKET INVENTORY
# ============================================================

class EventInventoryGenerateView(
    StaffManagementMixin,
    APIView,
):

    def post(self, request, pk):

        event = get_object_or_404(
            Event,
            id=pk,
        )

        if event.status != Event.Status.DRAFT:

            return Response(
                {
                    "success": False,
                    "message": (
                        "Ticket inventory can only be generated "
                        "for draft events."
                    ),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            generated_count = generate_event_tickets(event.id)

            event.refresh_from_db()

            return Response(
                {
                    "success": True,
                    "message": "Ticket inventory generated.",
                    "event_id": str(event.id),
                    "capacity": event.capacity,
                    "generated_tickets": generated_count,
                },
                status=status.HTTP_201_CREATED,
            )

        except ValueError as exc:

            return Response(
                {
                    "success": False,
                    "message": str(exc),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )


# ============================================================
# TICKET PACKAGE MANAGEMENT LIST + CREATE
# ============================================================

class TicketPackageManagementListView(
    StaffManagementMixin,
    generics.ListCreateAPIView,
):

    serializer_class = TicketPackageManagementSerializer
    pagination_class = ManagementPagination

    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    filterset_fields = [
        "event",
        "is_active",
    ]

    search_fields = [
        "name",
        "event__title",
    ]

    ordering_fields = [
        "created_at",
        "quantity",
        "name",
    ]

    ordering = ["quantity"]

    def get_queryset(self):
        return TicketPackage.objects.select_related(
            "event"
        ).all()


# ============================================================
# TICKET PACKAGE MANAGEMENT DETAIL + UPDATE
# ============================================================

class TicketPackageManagementDetailView(
    StaffManagementMixin,
    generics.RetrieveUpdateAPIView,
):

    serializer_class = TicketPackageManagementSerializer

    lookup_field = "id"
    lookup_url_kwarg = "pk"

    def get_queryset(self):
        return TicketPackage.objects.select_related(
            "event"
        ).all()

    def perform_update(self, serializer):

        with transaction.atomic():

            package = (
                TicketPackage.objects
                .select_for_update()
                .get(id=self.get_object().id)
            )

            # Do not allow moving a package to another event.
            new_event = serializer.validated_data.get(
                "event",
                package.event,
            )

            if new_event.id != package.event_id:
                raise ValidationError({
                    "event": (
                        "A ticket package cannot be moved "
                        "to another event."
                    )
                })

            new_quantity = serializer.validated_data.get(
                "quantity",
                package.quantity,
            )

            # Once orders exist, package quantity is immutable.
            if (
                new_quantity != package.quantity
                and TicketOrder.objects.filter(
                    package=package
                ).exists()
            ):
                raise ValidationError({
                    "quantity": (
                        "Package quantity cannot change after "
                        "orders have been created."
                    )
                })

            serializer.instance = package
            serializer.save()


# ============================================================
# TICKET ORDER MANAGEMENT LIST
# ============================================================

class TicketOrderManagementListView(
    StaffManagementMixin,
    generics.ListAPIView,
):

    serializer_class = TicketOrderManagementListSerializer
    pagination_class = ManagementPagination

    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    filterset_fields = [
        "event",
        "status",
        "currency",
    ]

    search_fields = [
        "first_name",
        "last_name",
        "email",
        "phone_number",
        "reference",
        "chapa_tx_ref",
        "event__title",
    ]

    ordering_fields = [
        "created_at",
        "updated_at",
        "amount",
        "quantity",
        "status",
        "paid_at",
        "expires_at",
    ]

    ordering = ["-created_at"]

    def get_queryset(self):
        return TicketOrder.objects.select_related(
            "event",
            "package",
        ).all()


# ============================================================
# TICKET ORDER MANAGEMENT DETAIL
# ============================================================

class TicketOrderManagementDetailView(
    StaffManagementMixin,
    generics.RetrieveAPIView,
):

    serializer_class = TicketOrderManagementDetailSerializer

    lookup_field = "id"
    lookup_url_kwarg = "pk"

    def get_queryset(self):
        return TicketOrder.objects.select_related(
            "event",
            "package",
        ).prefetch_related(
            "tickets",
        ).all()


# ============================================================
# TICKET MANAGEMENT LIST
# ============================================================

class TicketManagementListView(
    StaffManagementMixin,
    generics.ListAPIView,
):

    serializer_class = TicketManagementListSerializer
    pagination_class = ManagementPagination

    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    filterset_fields = [
        "event",
        "status",
    ]

    search_fields = [
        "event__title",
        "order__reference",
    ]

    ordering_fields = [
        "ticket_number",
        "status",
        "created_at",
        "checked_in_at",
    ]

    ordering = [
        "event",
        "ticket_number",
    ]

    def get_queryset(self):
        return Ticket.objects.select_related(
            "event",
            "order",
        ).all()


# ============================================================
# TICKET MANAGEMENT DETAIL
# ============================================================

class TicketManagementDetailView(
    StaffManagementMixin,
    generics.RetrieveAPIView,
):

    serializer_class = TicketManagementDetailSerializer

    lookup_field = "id"
    lookup_url_kwarg = "pk"

    def get_queryset(self):
        return Ticket.objects.select_related(
            "event",
            "order",
        ).all()


# ============================================================
# EVENT-TO-TICKET DASHBOARD SUMMARY
# ============================================================

class EventManagementSummaryView(
    StaffManagementMixin,
    APIView,
):

    def get(self, request):

        events = Event.objects.all()
        orders = TicketOrder.objects.all()
        tickets = Ticket.objects.all()

        # ----------------------------------------------------
        # EVENT SUMMARY
        # ----------------------------------------------------

        event_summary = events.aggregate(

            total_events=Count("id"),

            published_events=Count(
                "id",
                filter=Q(
                    status=Event.Status.PUBLISHED
                ),
            ),

            draft_events=Count(
                "id",
                filter=Q(
                    status=Event.Status.DRAFT
                ),
            ),

            cancelled_events=Count(
                "id",
                filter=Q(
                    status=Event.Status.CANCELLED
                ),
            ),

            completed_events=Count(
                "id",
                filter=Q(
                    status=Event.Status.COMPLETED
                ),
            ),
        )

        # ----------------------------------------------------
        # ORDER SUMMARY
        # ----------------------------------------------------

        order_summary = orders.aggregate(

            total_orders=Count("id"),

            paid_orders=Count(
                "id",
                filter=Q(
                    status=TicketOrder.Status.PAID
                ),
            ),

            pending_orders=Count(
                "id",
                filter=Q(
                    status=TicketOrder.Status.PENDING
                ),
            ),

            failed_orders=Count(
                "id",
                filter=Q(
                    status=TicketOrder.Status.FAILED
                ),
            ),

            cancelled_orders=Count(
                "id",
                filter=Q(
                    status=TicketOrder.Status.CANCELLED
                ),
            ),

            expired_orders=Count(
                "id",
                filter=Q(
                    status=TicketOrder.Status.EXPIRED
                ),
            ),

            paid_amount=Sum(
                "amount",
                filter=Q(
                    status=TicketOrder.Status.PAID,
                    currency="ETB",
                ),
            ),

            pending_amount=Sum(
                "amount",
                filter=Q(
                    status=TicketOrder.Status.PENDING,
                    currency="ETB",
                ),
            ),

            last_order_at=Max("created_at"),
        )

        # ----------------------------------------------------
        # TICKET SUMMARY
        # ----------------------------------------------------

        ticket_summary = tickets.aggregate(

            total_tickets=Count("id"),

            available_tickets=Count(
                "id",
                filter=Q(
                    status=Ticket.Status.AVAILABLE
                ),
            ),

            reserved_tickets=Count(
                "id",
                filter=Q(
                    status=Ticket.Status.RESERVED
                ),
            ),

            sold_tickets=Count(
                "id",
                filter=Q(
                    status=Ticket.Status.SOLD
                ),
            ),

            used_tickets=Count(
                "id",
                filter=Q(
                    status=Ticket.Status.USED
                ),
            ),

            cancelled_tickets=Count(
                "id",
                filter=Q(
                    status=Ticket.Status.CANCELLED
                ),
            ),
        )

        zero = Decimal("0.00")

        return Response(
            {
                "events": event_summary,

                "orders": {
                    **order_summary,
                    "currency": "ETB",
                    "paid_amount": str(
                        order_summary["paid_amount"] or zero
                    ),
                    "pending_amount": str(
                        order_summary["pending_amount"] or zero
                    ),
                },

                "tickets": ticket_summary,
            },
            status=status.HTTP_200_OK,
        )
