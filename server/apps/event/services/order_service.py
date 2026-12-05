
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from ..models.event import Event
from ..models.ticket import Ticket
from ..models.ticketOrder import TicketOrder
from ..models.ticketPackage import TicketPackage


RESERVATION_MINUTES = 15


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
    """
    Reserve available tickets and create a pending order.

    All ticket prices and totals are calculated by the backend.
    """

    now = timezone.now()

    # 1. Lock and validate the event.
    event = (
        Event.objects
        .select_for_update()
        .get(id=event_id)
    )

    if event.status != Event.Status.PUBLISHED:
        raise ValueError(
            "This event is not available."
        )

    if not event.sales_start or not event.sales_end:
        raise ValueError(
            "Event sales dates are not configured."
        )

    if not (event.sales_start <= now <= event.sales_end):
        raise ValueError(
            "Ticket sales are currently closed."
        )

    # 2. Lock and validate the package.
    package = (
        TicketPackage.objects
        .select_for_update()
        .get(
            id=package_id,
            event=event,
            is_active=True,
        )
    )

    if package.quantity <= 0:
        raise ValueError(
            "Invalid ticket package quantity."
        )

    if package.quantity > event.capacity:
        raise ValueError(
            "Package quantity exceeds event capacity."
        )

    # 3. Validate requested ticket numbers.
    numbers = list(ticket_numbers)

    if not numbers:
        raise ValueError(
            "Select your tickets."
        )

    if any(
        not isinstance(number, int)
        or isinstance(number, bool)
        or number <= 0
        for number in numbers
    ):
        raise ValueError(
            "Invalid ticket numbers."
        )

    if len(numbers) != len(set(numbers)):
        raise ValueError(
            "Duplicate ticket numbers are not allowed."
        )

    if len(numbers) != package.quantity:
        raise ValueError(
            f"Select exactly {package.quantity} tickets."
        )

    numbers.sort()

    # 4. Lock the selected ticket records.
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
            "Some selected ticket numbers do not exist."
        )

    # 5. Confirm that all selected tickets are available.
    if any(
        ticket.status != Ticket.Status.AVAILABLE
        or ticket.order_id is not None
        for ticket in tickets
    ):
        raise ValueError(
            "Some selected tickets are no longer available."
        )

    # 6. Calculate the price on the server.
    unit_price = event.ticket_price
    total_amount = unit_price * package.quantity

    if total_amount <= 0:
        raise ValueError(
            "Invalid ticket order amount."
        )

    # 7. Create the pending order.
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
        expires_at=now + timedelta(
            minutes=RESERVATION_MINUTES
        ),
    )

    # 8. Assign the tickets to this order.
    for ticket in tickets:
        ticket.status = Ticket.Status.RESERVED
        ticket.order = order

    Ticket.objects.bulk_update(
        tickets,
        ["status", "order"],
    )

    return order


@transaction.atomic
def expire_ticket_order(order_id):
    """
    Expire a pending order and release its reserved tickets.

    Payment settlement must use the same lock order:
    order first, then tickets.
    """

    order = (
        TicketOrder.objects
        .select_for_update()
        .get(id=order_id)
    )

    if order.status != TicketOrder.Status.PENDING:
        return False

    now = timezone.now()

    if not order.expires_at or order.expires_at > now:
        return False

    tickets = list(
        Ticket.objects
        .select_for_update()
        .filter(
            order=order,
            status=Ticket.Status.RESERVED,
        )
        .order_by("ticket_number")
    )

    for ticket in tickets:
        ticket.status = Ticket.Status.AVAILABLE
        ticket.order = None

    if tickets:
        Ticket.objects.bulk_update(
            tickets,
            ["status", "order"],
        )

    order.status = TicketOrder.Status.EXPIRED

    order.save(
        update_fields=[
            "status",
            "updated_at",
        ]
    )

    return True


def expire_due_orders(batch_size=500):
    """
    Process a batch of expired pending orders.

    This function must be called periodically by a scheduled
    job, worker, or management command.
    """

    now = timezone.now()

    expired_ids = list(
        TicketOrder.objects.filter(
            status=TicketOrder.Status.PENDING,
            expires_at__lte=now,
        )
        .order_by("expires_at")
        .values_list("id", flat=True)[:batch_size]
    )

    expired_count = 0

    for order_id in expired_ids:
        if expire_ticket_order(order_id):
            expired_count += 1

    return expired_count
