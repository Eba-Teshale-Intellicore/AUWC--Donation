
from django.db import transaction

from ..models.event import Event
from ..models.ticket import Ticket


@transaction.atomic
def generate_event_tickets(event_id):
    """
    Generate one ticket record for every unit of event capacity.

    Only draft events can have inventory generated.
    Inventory can only be generated once.
    """

    event = (
        Event.objects
        .select_for_update()
        .get(id=event_id)
    )

    if event.status != Event.Status.DRAFT:
        raise ValueError(
            "Inventory can only be generated for draft events."
        )

    if event.capacity <= 0:
        raise ValueError(
            "Event capacity must be positive."
        )

    if event.tickets.exists():
        raise ValueError(
            "Ticket inventory has already been generated."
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
