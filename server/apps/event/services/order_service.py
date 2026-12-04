
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from ..models.event import Event
from ..models.ticket import Ticket
from ..models.ticketOrder import TicketOrder
from ..models.ticketPackage import TicketPackage


@transaction.atomic
def reserve_tickets(
    *,
    event_id,
    package_id,
    ticket_numbers,
    first_name,
    last_name,
    email,
    phone_number,
):

    # 1. Get event
    event = Event.objects.get(id=event_id)

    # 2. Get package
    package = TicketPackage.objects.get(
        id=package_id,
        event=event,
        is_active=True,
    )

    # 3. Validate selected ticket numbers
    numbers = sorted(set(ticket_numbers))

    if len(numbers) != len(ticket_numbers):
        raise ValueError(
            "Duplicate ticket numbers are not allowed."
        )

    if len(numbers) != package.quantity:
        raise ValueError(
            f"Select exactly {package.quantity} tickets."
        )

    # 4. Lock selected ticket records
    tickets = list(
        Ticket.objects
        .select_for_update()
        .filter(
            event=event,
            ticket_number__in=numbers,
        )
        .order_by("ticket_number")
    )

    if len(tickets) != package.quantity:
        raise ValueError(
            "One or more ticket numbers do not exist."
        )

    # 5. Check availability
    if any(
        ticket.status != Ticket.Status.AVAILABLE
        for ticket in tickets
    ):
        raise ValueError(
            "One or more selected tickets are unavailable."
        )

    # 6. Calculate amount on backend
    unit_price = event.ticket_price

    total_amount = unit_price * package.quantity

    # 7. Create order
    order = TicketOrder.objects.create(
        event=event,
        package=package,
        first_name=first_name,
        last_name=last_name,
        email=email,
        phone_number=phone_number,
        quantity=package.quantity,
        unit_price=unit_price,
        amount=total_amount,
        currency=event.currency,
        status=TicketOrder.Status.PENDING,
        expires_at=timezone.now() + timedelta(
            minutes=15
        ),
    )

    # 8. Reserve selected tickets
    for ticket in tickets:
        ticket.status = Ticket.Status.RESERVED
        ticket.order = order

    Ticket.objects.bulk_update(
        tickets,
        ["status", "order"],
    )

    return order
