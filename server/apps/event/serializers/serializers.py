
from rest_framework import serializers
from ..models.event import Event
from ..models.ticketPackage import TicketPackage
from ..models.ticketOrder import TicketOrder
from ..models.ticket import Ticket


class EventSerializer(serializers.ModelSerializer):

    ticketPrice = serializers.DecimalField(
        source="ticket_price",
        max_digits=12,
        decimal_places=2,
        read_only=True,
    )

    startDate = serializers.DateTimeField(
        source="start_date",
        read_only=True,
    )

    endDate = serializers.DateTimeField(
        source="end_date",
        read_only=True,
    )

    salesStart = serializers.DateTimeField(
        source="sales_start",
        read_only=True,
    )

    salesEnd = serializers.DateTimeField(
        source="sales_end",
        read_only=True,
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

        read_only_fields = fields


class TicketPackageSerializer(serializers.ModelSerializer):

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

        read_only_fields = fields

class TicketOrderCreateSerializer(serializers.Serializer):

    package = serializers.PrimaryKeyRelatedField(
        queryset=TicketPackage.objects.filter(is_active=True),
    )

    ticketNumbers = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        allow_empty=False,
    )

    firstName = serializers.CharField(
        max_length=100,
    )

    lastName = serializers.CharField(
        max_length=100,
    )

    email = serializers.EmailField()

    phoneNumber = serializers.RegexField(
        regex=r"^(?:(?:09|07)[0-9]{8}|\+251[97][0-9]{8})$",
        error_messages={
            "invalid": "Enter a valid Ethiopian phone number."
        },
    )

    def validate(self, attrs):

        package = attrs["package"]
        ticket_numbers = attrs["ticketNumbers"]

        event_id = self.context.get("event_id")

        if package.event_id != event_id:
            raise serializers.ValidationError({
                "package": "This package does not belong to this event."
            })

        if len(ticket_numbers) != len(set(ticket_numbers)):
            raise serializers.ValidationError({
                "ticketNumbers": "Duplicate ticket numbers are not allowed."
            })

        if len(ticket_numbers) != package.quantity:
            raise serializers.ValidationError({
                "ticketNumbers": (
                    f"Select exactly {package.quantity} tickets."
                )
            })

        if package.quantity > package.event.capacity:
            raise serializers.ValidationError({
                "package": "Invalid ticket package quantity."
            })

        return attrs




class TicketOrderSerializer(serializers.ModelSerializer):

    firstName = serializers.CharField(
        source="first_name",
        read_only=True,
    )

    lastName = serializers.CharField(
        source="last_name",
        read_only=True,
    )

    ticketNumbers = serializers.SerializerMethodField()

    checkoutUrl = serializers.CharField(
        source="checkout_url",
        read_only=True,
    )

    expiresAt = serializers.DateTimeField(
        source="expires_at",
        read_only=True,
    )

    class Meta:
        model = TicketOrder

        fields = [
            "reference",
            "event",
            "package",
            "firstName",
            "lastName",
            "quantity",
            "amount",
            "currency",
            "status",
            "ticketNumbers",
            "checkoutUrl",
            "expiresAt",
            "paid_at",
            "created_at",
        ]

        read_only_fields = fields

    def get_ticketNumbers(self, obj):
        return list(
            obj.tickets.order_by("ticket_number")
            .values_list("ticket_number", flat=True)
        )



class TicketSerializer(serializers.ModelSerializer):

    ticketNumber = serializers.IntegerField(
        source="ticket_number",
        read_only=True,
    )

    class Meta:
        model = Ticket

        fields = [
            "ticketNumber",
            "status",
        ]

        read_only_fields = fields




# serializer = TicketOrderCreateSerializer(
#     data=request.data,
#     context={"event_id": event_id},
# )