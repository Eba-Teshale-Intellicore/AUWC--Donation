import uuid
from django.db import models
from django.db.models import Q
from django.core.exceptions import ValidationError

from .event import Event


class TicketPackage(models.Model):

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    event = models.ForeignKey(
        Event,
        on_delete=models.CASCADE,
        related_name="ticket_packages",
    )

    name = models.CharField(
        max_length=100,
    )

    quantity = models.PositiveIntegerField()

    is_active = models.BooleanField(
        default=True,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    class Meta:
        db_table = "ticket_packages"

        ordering = ["quantity"]

        constraints = [
            models.UniqueConstraint(
                fields=["event", "quantity"],
                name="unique_ticket_package_per_event",
            ),
            models.CheckConstraint(
                condition=Q(quantity__gt=0),
                name="ticket_package_quantity_positive",
            ),
        ]

    @property
    def total_price(self):
        return self.event.ticket_price * self.quantity

    def __str__(self):
        return (
            f"{self.name} - "
            f"{self.quantity} tickets - "
            f"{self.total_price} {self.event.currency}"
        )
