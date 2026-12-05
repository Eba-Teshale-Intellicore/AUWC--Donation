
import uuid

from django.db import models
from django.db.models import Q


class Ticket(models.Model):

    class Status(models.TextChoices):
        AVAILABLE = "AVAILABLE", "Available"
        RESERVED = "RESERVED", "Reserved"
        SOLD = "SOLD", "Sold"
        USED = "USED", "Used"
        CANCELLED = "CANCELLED", "Cancelled"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    ticket_code = models.UUIDField(
        default=uuid.uuid4,
        unique=True,
        editable=False,
    )

    event = models.ForeignKey(
        "event.Event",
        on_delete=models.PROTECT,
        related_name="tickets",
    )

    ticket_number = models.PositiveIntegerField()

    order = models.ForeignKey(
        "event.TicketOrder",
        on_delete=models.PROTECT,
        related_name="tickets",
        null=True,
        blank=True,
    )

    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.AVAILABLE,
    )

    checked_in_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    class Meta:
        db_table = "tickets"

        ordering = ["ticket_number"]

        constraints = [
            models.UniqueConstraint(
                fields=["event", "ticket_number"],
                name="unique_ticket_number_per_event",
            ),

            models.CheckConstraint(
                condition=Q(ticket_number__gt=0),
                name="ticket_number_positive",
            ),
            models.CheckConstraint(
                condition=(
                    Q(
                        status="AVAILABLE",
                        order__isnull=True,
                    )
                    | Q(
                        status__in=[
                            "RESERVED",
                            "SOLD",
                            "USED",
                        ],
                        order__isnull=False,
                    )
                    | Q(status="CANCELLED")
                ),
                name="ticket_order_status_consistency",
            ),
        ]

        indexes = [
            models.Index(
                fields=["event", "status"],
                name="ticket_event_status_idx",
            ),
        ]

    def __str__(self):
        return (
            f"{self.event_id} - "
            f"Ticket #{self.ticket_number}"
        )
