
from django.shortcuts import get_object_or_404

from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from ..models.event import Event
from ..models.ticket import Ticket
from ..models.ticketOrder import TicketOrder
from ..models.ticketPackage import TicketPackage

from ..serializers.serializers import (
    EventSerializer,
    TicketPackageSerializer,
    TicketOrderCreateSerializer,
    TicketSerializer,
)

from ..services.chapa import (
    ChapaError,
    initialize_payment,
)

from ..services.payment_service import (
    process_ticket_payment_verification,
)

from ..services.order_service import reserve_tickets


# ============================================================
# PUBLIC ORDER RESPONSE
# ============================================================

def public_order_response(order):
    """
    Return only information appropriate for a public response.

    Do not expose customer PII, ticket codes, or internal
    Chapa transaction information here.
    """
    return {
        "reference": str(order.reference),
        "status": order.status,
        "amount": str(order.amount),
        "currency": order.currency,
        "quantity": order.quantity,
        "expires_at": order.expires_at,
        "paid_at": order.paid_at,
    }


# ============================================================
# PUBLIC EVENT LIST
# ============================================================

class EventListView(generics.ListAPIView):

    serializer_class = EventSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        return Event.objects.filter(
            status=Event.Status.PUBLISHED
        ).order_by("-created_at")


# ============================================================
# PUBLIC EVENT DETAIL
# ============================================================

class EventDetailView(generics.RetrieveAPIView):

    serializer_class = EventSerializer
    permission_classes = [AllowAny]

    lookup_field = "id"
    lookup_url_kwarg = "pk"

    def get_queryset(self):
        return Event.objects.filter(
            status=Event.Status.PUBLISHED
        )


# ============================================================
# PUBLIC EVENT PACKAGES
# ============================================================

class EventPackageListView(generics.ListAPIView):

    serializer_class = TicketPackageSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        event = get_object_or_404(
            Event,
            id=self.kwargs["event_id"],
            status=Event.Status.PUBLISHED,
        )

        return TicketPackage.objects.filter(
            event=event,
            is_active=True,
        ).order_by("quantity")


# ============================================================
# PUBLIC AVAILABLE TICKETS
# ============================================================

class AvailableTicketListView(generics.ListAPIView):

    serializer_class = TicketSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        event = get_object_or_404(
            Event,
            id=self.kwargs["event_id"],
            status=Event.Status.PUBLISHED,
        )

        return Ticket.objects.filter(
            event=event,
            status=Ticket.Status.AVAILABLE,
        ).order_by("ticket_number")


# ============================================================
# CREATE TICKET ORDER + INITIALIZE CHAPA
# ============================================================

class TicketOrderCreateView(APIView):

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request, event_id):

        event = get_object_or_404(
            Event,
            id=event_id,
            status=Event.Status.PUBLISHED,
        )

        serializer = TicketOrderCreateSerializer(
            data=request.data,
            context={
                "event_id": event.id,
            },
        )

        serializer.is_valid(raise_exception=True)

        validated = serializer.validated_data
        package = validated["package"]

        # 1. Reserve tickets and create the pending order.
        try:
            order = reserve_tickets(
                event_id=event.id,
                package_id=package.id,
                ticket_numbers=validated["ticketNumbers"],
                first_name=validated["firstName"],
                last_name=validated["lastName"],
                email=validated["email"],
                phone_number=validated["phoneNumber"],
            )

        except (
            ValueError,
            TicketPackage.DoesNotExist,
        ) as exc:

            return Response(
                {
                    "success": False,
                    "message": str(exc),
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # 2. Initialize Chapa payment.
        try:
            initialize_payment(order)

            order.refresh_from_db()

            return Response(
                {
                    "success": True,
                    "message": (
                        "Tickets reserved successfully. "
                        "Complete your payment."
                    ),
                    "order": public_order_response(order),
                    "checkout_url": order.checkout_url,
                },
                status=status.HTTP_201_CREATED,
            )

        except ChapaError:

            # Keep the reservation pending.
            # A timeout does not prove that Chapa failed
            # to initialize the transaction.

            order.refresh_from_db()

            return Response(
                {
                    "success": False,
                    "message": (
                        "Payment initialization could not be confirmed. "
                        "Your reservation remains pending temporarily."
                    ),
                    "reference": str(order.reference),
                    "status": order.status,
                    "expires_at": order.expires_at,
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )


# ============================================================
# VERIFY TICKET PAYMENT
# ============================================================

class TicketOrderVerifyView(APIView):

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request, reference):

        order = get_object_or_404(
            TicketOrder,
            reference=reference,
        )

        # Continue with your existing verification logic.

        # Idempotent response for an already paid order.
        if order.status == TicketOrder.Status.PAID:

            return Response(
                {
                    "success": True,
                    "message": "Payment already verified.",
                    "order": public_order_response(order),
                },
                status=status.HTTP_200_OK,
            )

        try:
            order = process_ticket_payment_verification(order)

            return Response(
                {
                    "success": (
                        order.status == TicketOrder.Status.PAID
                    ),
                    "message": "Payment verification completed.",
                    "order": public_order_response(order),
                },
                status=status.HTTP_200_OK,
            )

        except ChapaError:

            order.refresh_from_db()

            return Response(
                {
                    "success": False,
                    "message": (
                        "Unable to confirm payment or ticket reservation."
                    ),
                    "status": order.status,
                },
                status=status.HTTP_409_CONFLICT,
            )


# ============================================================
# CHAPA TICKET PAYMENT CALLBACK
# ============================================================

class TicketChapaCallbackView(APIView):

    authentication_classes = []
    permission_classes = [AllowAny]

    def get_reference(self, request):

        return (
            request.query_params.get("trx_ref")
            or request.query_params.get("tx_ref")
            or request.data.get("trx_ref")
            or request.data.get("tx_ref")
        )

    def process_callback(self, request):

        reference = self.get_reference(request)

        if not reference:
            return Response(
                {
                    "success": False,
                    "message": "Transaction reference is missing.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        order = get_object_or_404(
            TicketOrder,
            reference=reference,
        )

        try:
            order = process_ticket_payment_verification(order)

            return Response(
                {
                    "success": (
                        order.status == TicketOrder.Status.PAID
                    ),
                    "message": "Ticket payment callback processed.",
                    "reference": str(order.reference),
                    "status": order.status,
                },
                status=status.HTTP_200_OK,
            )

        except ChapaError:

            order.refresh_from_db()

            return Response(
                {
                    "success": False,
                    "message": (
                        "Payment callback could not be confirmed."
                    ),
                    "status": order.status,
                },
                status=status.HTTP_409_CONFLICT,
            )

    def get(self, request):
        return self.process_callback(request)

    def post(self, request):
        return self.process_callback(request)
