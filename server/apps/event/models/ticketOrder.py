import uuid
from django.db import models
from django.db.models import Q
from .event import Event
from .ticketPackage import TicketPackage



class TicketOrder(models.Model):

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        PAID = "PAID", "Paid"
        FAILED = "FAILED", "Failed"
        CANCELLED = "CANCELLED", "Cancelled"
        EXPIRED = "EXPIRED", "Expired"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    reference = models.UUIDField(
        default=uuid.uuid4,
        unique=True,
        editable=False,
    )

    event = models.ForeignKey(
        Event,
        on_delete=models.PROTECT,
        related_name="ticket_orders",
    )

    package = models.ForeignKey(
        TicketPackage,
        on_delete=models.PROTECT,
        related_name="orders",
    )

    first_name = models.CharField(
        max_length=100,
    )

    last_name = models.CharField(
        max_length=100,
    )

    email = models.EmailField()

    phone_number = models.CharField(
        max_length=16,
    )

    # Purchase information (snapshots)
    quantity = models.PositiveIntegerField()

    unit_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    currency = models.CharField(
        max_length=3,
        default="ETB",
    )

    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.PENDING,
    )

    # Chapa payment information
    chapa_tx_ref = models.CharField(
        max_length=100,
        unique=True,
        null=True,
        blank=True,
    )

    checkout_url = models.URLField(
        max_length=500,
        blank=True,
        default="",
    )

    receipt_url = models.URLField(
        max_length=500,
        blank=True,
        default="",
    )

    payment_method = models.CharField(
        max_length=50,
        blank=True,
        default="",
    )

    chapa_charge = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
    )

    paid_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    # Reservation expiration
    expires_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    class Meta:
        db_table = "ticket_orders"

        ordering = ["-created_at"]

        constraints = [
            models.CheckConstraint(
                condition=Q(quantity__gt=0),
                name="ticket_order_quantity_positive",
            ),
            models.CheckConstraint(
                condition=Q(amount__gt=0),
                name="ticket_order_amount_positive",
            ),
            models.CheckConstraint(
                condition=Q(unit_price__gt=0),
                name="ticket_order_unit_price_positive",
            ),
        ]

    def __str__(self):
        return (
            f"{self.reference} - "
            f"{self.quantity} tickets - "
            f"{self.amount} {self.currency}"
        )
