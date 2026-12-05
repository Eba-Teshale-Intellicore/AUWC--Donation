
from decimal import Decimal

from rest_framework import serializers

from ..models.event import Event
from ..models.ticketPackage import TicketPackage
from ..models.ticketOrder import TicketOrder
from ..models.ticket import Ticket


# ============================================================
# EVENT MANAGEMENT SERIALIZER
# ============================================================

class EventManagementSerializer(serializers.ModelSerializer):

    ticketPrice = serializers.DecimalField(
        source="ticket_price",
        max_digits=12,
        decimal_places=2,
        min_value=Decimal("0.01"),
    )

    startDate = serializers.DateTimeField(
        source="start_date",
    )

    endDate = serializers.DateTimeField(
        source="end_date",
    )

    salesStart = serializers.DateTimeField(
        source="sales_start",
    )

    salesEnd = serializers.DateTimeField(
        source="sales_end",
    )

    class Meta:
        model = Event

        fields = [
            "id",
            "title",
            "description",
            "location",
            "ticketPrice",
            "currency",
            "capacity",
            "startDate",
            "endDate",
            "salesStart",
            "salesEnd",
            "status",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]

    def validate_currency(self, value):
        if value != "ETB":
            raise serializers.ValidationError(
                "Only ETB currency is supported."
            )

        return value

    def validate_capacity(self, value):
        if value < 1:
            raise serializers.ValidationError(
                "Event capacity must be at least 1."
            )

        return value

    def validate(self, attrs):
        instance = self.instance

        start_date = attrs.get(
            "start_date",
            instance.start_date if instance else None,
        )

        end_date = attrs.get(
            "end_date",
            instance.end_date if instance else None,
        )

        sales_start = attrs.get(
            "sales_start",
            instance.sales_start if instance else None,
        )

        sales_end = attrs.get(
            "sales_end",
            instance.sales_end if instance else None,
        )

        if start_date and end_date and end_date <= start_date:
            raise serializers.ValidationError({
                "endDate": "Event end date must be after its start date."
            })

        if sales_start and sales_end and sales_end <= sales_start:
            raise serializers.ValidationError({
                "salesEnd": "Sales end must be after sales start."
            })

        if sales_start and start_date and sales_start >= start_date:
            raise serializers.ValidationError({
                "salesStart": "Ticket sales must start before the event."
            })

        if sales_end and start_date and sales_end > start_date:
            raise serializers.ValidationError({
                "salesEnd": "Ticket sales must end before the event starts."
            })

        return attrs


# ============================================================
# TICKET PACKAGE MANAGEMENT SERIALIZER
# ============================================================

class TicketPackageManagementSerializer(serializers.ModelSerializer):

    totalPrice = serializers.DecimalField(
        source="total_price",
        max_digits=12,
        decimal_places=2,
        read_only=True,
    )

    class Meta:
        model = TicketPackage

        fields = [
            "id",
            "event",
            "name",
            "quantity",
            "totalPrice",
            "is_active",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "totalPrice",
            "created_at",
        ]

    def validate_quantity(self, value):
        if value < 1:
            raise serializers.ValidationError(
                "Package quantity must be at least 1."
            )

        return value

    def validate(self, attrs):
        event = attrs.get(
            "event",
            self.instance.event if self.instance else None,
        )

        quantity = attrs.get(
            "quantity",
            self.instance.quantity if self.instance else None,
        )

        if event and quantity is not None:
            if quantity > event.capacity:
                raise serializers.ValidationError({
                    "quantity": (
                        "Package quantity cannot exceed event capacity."
                    )
                })

        return attrs


# ============================================================
# TICKET ORDER MANAGEMENT LIST SERIALIZER
# ============================================================

class TicketOrderManagementListSerializer(serializers.ModelSerializer):

    firstName = serializers.CharField(
        source="first_name",
        read_only=True,
    )

    lastName = serializers.CharField(
        source="last_name",
        read_only=True,
    )

    phoneNumber = serializers.CharField(
        source="phone_number",
        read_only=True,
    )

    eventTitle = serializers.CharField(
        source="event.title",
        read_only=True,
    )

    packageName = serializers.CharField(
        source="package.name",
        read_only=True,
    )

    class Meta:
        model = TicketOrder

        fields = [
            "id",
            "reference",
            "event",
            "eventTitle",
            "package",
            "packageName",
            "firstName",
            "lastName",
            "email",
            "phoneNumber",
            "quantity",
            "unit_price",
            "amount",
            "currency",
            "status",
            "paid_at",
            "expires_at",
            "created_at",
            "updated_at",
        ]

        read_only_fields = fields


# ============================================================
# TICKET ORDER MANAGEMENT DETAIL SERIALIZER
# ============================================================

class TicketOrderManagementDetailSerializer(
    TicketOrderManagementListSerializer
):

    ticketNumbers = serializers.SerializerMethodField()

    class Meta(TicketOrderManagementListSerializer.Meta):

        fields = (
            TicketOrderManagementListSerializer.Meta.fields
            + [
                "ticketNumbers",
                "chapa_tx_ref",
                "checkout_url",
                "receipt_url",
                "payment_method",
                "chapa_charge",
            ]
        )

        read_only_fields = fields

    def get_ticketNumbers(self, obj):
        return list(
            obj.tickets.order_by("ticket_number")
            .values_list("ticket_number", flat=True)
        )


# ============================================================
# TICKET MANAGEMENT LIST SERIALIZER
# ============================================================

class TicketManagementListSerializer(serializers.ModelSerializer):

    ticketNumber = serializers.IntegerField(
        source="ticket_number",
        read_only=True,
    )

    eventTitle = serializers.CharField(
        source="event.title",
        read_only=True,
    )

    orderReference = serializers.UUIDField(
        source="order.reference",
        read_only=True,
        allow_null=True,
    )

    checkedInAt = serializers.DateTimeField(
        source="checked_in_at",
        read_only=True,
        allow_null=True,
    )

    class Meta:
        model = Ticket

        fields = [
            "id",
            "event",
            "eventTitle",
            "ticketNumber",
            "status",
            "orderReference",
            "checkedInAt",
            "created_at",
        ]

        read_only_fields = fields


# ============================================================
# TICKET MANAGEMENT DETAIL SERIALIZER
# ============================================================

class TicketManagementDetailSerializer(
    TicketManagementListSerializer
):

    class Meta(TicketManagementListSerializer.Meta):

        fields = (
            TicketManagementListSerializer.Meta.fields
            + []
        )

        read_only_fields = fields
