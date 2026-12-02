from decimal import Decimal

from django.db.models import Count, Sum, Q, Max

from rest_framework import generics, filters
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from django_filters.rest_framework import DjangoFilterBackend

from apps.accounts.permissions import IsStaffUser

from ..models import Donation
from ..filters import DonationManagementFilter
from ..serializers.management_serializers import (
    DonationManagementListSerializer,
    DonationManagementDetailSerializer,
)


# ==========================================
# DONATION MANAGEMENT PAGINATION
# ==========================================

class DonationManagementPagination(PageNumberPagination):

    page_size = 20

    page_size_query_param = "page_size"

    max_page_size = 100


# ==========================================
# DONATION MANAGEMENT LIST
# ==========================================

class DonationManagementListView(generics.ListAPIView):

    serializer_class = DonationManagementListSerializer

    permission_classes = [
        IsAuthenticated,
        IsStaffUser,
    ]

    pagination_class = DonationManagementPagination

    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    filterset_class = DonationManagementFilter

    # Search by donor information.
    search_fields = [
        "first_name",
        "last_name",
        "email",
        "phone_number",
        "reference",
        "chapa_tx_ref",
    ]

    # Fields available for sorting.
    ordering_fields = [
        "created_at",
        "updated_at",
        "amount",
        "first_name",
        "last_name",
        "status",
    ]

    ordering = [
        "-created_at",
    ]

    def get_queryset(self):

        return Donation.objects.all()


# ==========================================
# DONATION MANAGEMENT DETAIL
# ==========================================

class DonationManagementDetailView(
    generics.RetrieveAPIView
):

    serializer_class = DonationManagementDetailSerializer

    permission_classes = [
        IsAuthenticated,
        IsStaffUser,
    ]

    lookup_field = "id"

    lookup_url_kwarg = "pk"

    def get_queryset(self):

        return Donation.objects.all()


# ==========================================
# DONATION DASHBOARD SUMMARY
# ==========================================

class DonationManagementSummaryView(APIView):

    permission_classes = [
        IsAuthenticated,
        IsStaffUser,
    ]

    def get(self, request):

        donations = Donation.objects.all()

        summary = donations.aggregate(

            # Total donation records.
            total_donations=Count("id"),

            # Donation counts by status.
            paid_donations=Count(
                "id",
                filter=Q(
                    status=Donation.Status.PAID
                ),
            ),

            pending_donations=Count(
                "id",
                filter=Q(
                    status=Donation.Status.PENDING
                ),
            ),

            failed_donations=Count(
                "id",
                filter=Q(
                    status=Donation.Status.FAILED
                ),
            ),

            cancelled_donations=Count(
                "id",
                filter=Q(
                    status=Donation.Status.CANCELLED
                ),
            ),

            # Amounts by payment status.
            paid_amount=Sum(
                "amount",
                filter=Q(
                    status=Donation.Status.PAID,
                    currency="ETB",
                ),
            ),

            pending_amount=Sum(
                "amount",
                filter=Q(
                    status=Donation.Status.PENDING,
                    currency="ETB",
                ),
            ),

            failed_amount=Sum(
                "amount",
                filter=Q(
                    status=Donation.Status.FAILED,
                    currency="ETB",
                ),
            ),

            cancelled_amount=Sum(
                "amount",
                filter=Q(
                    status=Donation.Status.CANCELLED,
                    currency="ETB",
                ),
            ),

            # Latest donation timestamp.
            last_donation_at=Max("created_at"),
        )

        # Convert empty sums to zero.
        zero = Decimal("0.00")

        response_data = {
            "total_donations": summary["total_donations"],

            "paid_donations": summary["paid_donations"],

            "pending_donations": summary["pending_donations"],

            "failed_donations": summary["failed_donations"],

            "cancelled_donations": summary["cancelled_donations"],

            "currency": "ETB",

            "paid_amount": str(
                summary["paid_amount"] or zero
            ),

            "pending_amount": str(
                summary["pending_amount"] or zero
            ),

            "failed_amount": str(
                summary["failed_amount"] or zero
            ),

            "cancelled_amount": str(
                summary["cancelled_amount"] or zero
            ),

            "last_donation_at": summary["last_donation_at"],
        }

        return Response(response_data)