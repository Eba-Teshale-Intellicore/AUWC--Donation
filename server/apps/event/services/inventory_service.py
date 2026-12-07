
from django.db import transaction

from ..models.event import Event
from ..models.ticket import Ticket


@transaction.atomic
def generate_event_tickets(event_id):
    """
    Generate one ticket record for every unit of event capacity.

    Inventory can be generated for DRAFT or PUBLISHED events,
    but only once and only when no orders exist.
    """

    event = (
        Event.objects
        .select_for_update()
        .get(id=event_id)
    )

    allowed_statuses = {
        Event.Status.DRAFT,
        Event.Status.PUBLISHED,
    }

    if event.status not in allowed_statuses:
        raise ValueError(
            "Inventory can only be generated for draft or published events."
        )

    if event.capacity <= 0:
        raise ValueError(
            "Event capacity must be positive."
        )

    if event.tickets.exists():
        raise ValueError(
            "Ticket inventory has already been generated."
        )

    if event.ticket_orders.exists():
        raise ValueError(
            "Cannot generate inventory because event orders already exist."
        )

    tickets = [
        Ticket(
            event=event,
            ticket_number=number,
        )
        for number in range(1, event.capacity + 1)
    ]

    Ticket.objects.bulk_create(
        tickets,
        batch_size=1000,
    )

    return len(tickets)
