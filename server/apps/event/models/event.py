
import uuid

from django.db import models
from django.db.models import Q


class Event(models.Model):

    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        PUBLISHED = "PUBLISHED", "Published"
        CANCELLED = "CANCELLED", "Cancelled"
        COMPLETED = "COMPLETED", "Completed"

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    title = models.CharField(max_length=200)

    description = models.TextField(
        blank=True,
        default="",
    )

    location = models.CharField(
        max_length=255,
    )

    # Ticket configuration
    ticket_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=200,
    )

    currency = models.CharField(
        max_length=3,
        default="ETB",
    )

    capacity = models.PositiveIntegerField(
        default=1000,
    )

    # Event dates
    start_date = models.DateTimeField()

    end_date = models.DateTimeField()

    sales_start = models.DateTimeField()

    sales_end = models.DateTimeField()

    status = models.CharField(
        max_length=15,
        choices=Status.choices,
        default=Status.DRAFT,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    class Meta:
        db_table = "events"
        ordering = ["-created_at"]

        constraints = [
            models.CheckConstraint(
                condition=Q(ticket_price__gt=0),
                name="event_ticket_price_positive",
            ),
            models.CheckConstraint(
                condition=Q(capacity__gt=0),
                name="event_capacity_positive",
            ),
            models.CheckConstraint(
                condition=Q(end_date__gt=models.F("start_date")),
                name="event_end_after_start",
            ),
            models.CheckConstraint(
                condition=Q(sales_end__gt=models.F("sales_start")),
                name="event_sales_end_after_start",
            ),
        ]

    def __str__(self):
        return self.title
