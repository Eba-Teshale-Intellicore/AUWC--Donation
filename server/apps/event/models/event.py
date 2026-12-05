
import uuid

from django.db import models
from django.db.models import Q
from django.core.exceptions import ValidationError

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
        blank=True,
        default="",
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
        db_table = "event"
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
            models.CheckConstraint(
                condition=Q(
                    sales_end__lte=models.F("start_date")
                ),
                name="event_sales_end_before_start",
            ),
            # models.CheckConstraint(
            #     condition=Q(sales_start__lt=models.F("start_date")),
            #     name="event_sales_start_before_start",
            # ),
        ]
    def clean(self):
        super().clean()

        errors = {}

        if self.start_date and self.end_date:
            if self.end_date <= self.start_date:
                errors["end_date"] = (
                    "Event end date must be after start date."
                )

        if self.sales_start and self.sales_end:
            if self.sales_end <= self.sales_start:
                errors["sales_end"] = (
                    "Sales end must be after sales start."
                )

        if self.sales_start and self.start_date:
            if self.sales_start >= self.start_date:
                errors["sales_start"] = (
                    "Sales must start before the event."
                )

        if self.sales_end and self.start_date:
            if self.sales_end > self.start_date:
                errors["sales_end"] = (
                    "Sales must end no later than the event start."
                )

        if errors:
            raise ValidationError(errors)

    def __str__(self):
        return self.title
