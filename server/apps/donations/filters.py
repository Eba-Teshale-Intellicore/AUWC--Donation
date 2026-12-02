import django_filters

from .models import Donation


class DonationManagementFilter(django_filters.FilterSet):

    # Filter by payment status.
    status = django_filters.ChoiceFilter(
        choices=Donation.Status.choices,
    )

    # Filter by currency.
    currency = django_filters.CharFilter(
        field_name="currency",
        lookup_expr="iexact",
    )

    # Filter by donation amount.
    amount_min = django_filters.NumberFilter(
        field_name="amount",
        lookup_expr="gte",
    )

    amount_max = django_filters.NumberFilter(
        field_name="amount",
        lookup_expr="lte",
    )

    # Filter by creation date/time.
    created_after = django_filters.IsoDateTimeFilter(
        field_name="created_at",
        lookup_expr="gte",
    )

    created_before = django_filters.IsoDateTimeFilter(
        field_name="created_at",
        lookup_expr="lte",
    )

    # Find an exact donation reference.
    reference = django_filters.UUIDFilter(
        field_name="reference",
    )

    class Meta:
        model = Donation

        fields = [
            "status",
            "currency",
            "amount_min",
            "amount_max",
            "created_after",
            "created_before",
            "reference",
        ]