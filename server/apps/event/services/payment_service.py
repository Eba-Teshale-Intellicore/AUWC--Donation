
from decimal import Decimal, InvalidOperation

from django.db import transaction
from django.utils import timezone

from ..models.ticket import Ticket
from ..models.ticketOrder import TicketOrder

from .chapa import ChapaError, verify_payment


def parse_decimal(value, field_name):
    try:
        result = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        raise ChapaError(
            f"Invalid {field_name} returned by Chapa."
        )

    if not result.is_finite():
        raise ChapaError(
            f"Invalid {field_name} returned by Chapa."
        )

    return result


def process_ticket_payment_verification(order):
    """
    Verify payment with Chapa and atomically settle the order.

    Chapa verification occurs outside the database transaction.
    The order and ticket rows are locked before settlement.
    """

    if order.status == TicketOrder.Status.PAID:
        return order

    if order.status != TicketOrder.Status.PENDING:
        raise ChapaError(
            "This ticket order is no longer pending."
        )

    # 1. Verify with Chapa.
    result = verify_payment(str(order.reference))
    payment_data = result.get("data")

    if not isinstance(payment_data, dict):
        raise ChapaError(
            "Invalid transaction data returned by Chapa."
        )

    # 2. Verify merchant reference.
    if str(payment_data.get("tx_ref", "")) != str(order.reference):
        raise ChapaError(
            "Transaction reference does not match."
        )

    # 3. Verify amount.
    verified_amount = parse_decimal(
        payment_data.get("amount"),
        "payment amount",
    )

    if verified_amount != order.amount:
        raise ChapaError(
            "Payment amount does not match."
        )

    # 4. Verify currency.
    if payment_data.get("currency") != order.currency:
        raise ChapaError(
            "Payment currency does not match."
        )

    # 5. Verify payment status.
    payment_status = str(
        payment_data.get("status", "")
    ).lower()

    if payment_status != "success":
        return order

    # 6. Validate Chapa transaction reference.
    chapa_reference = payment_data.get("reference")

    if not chapa_reference:
        raise ChapaError(
            "Chapa transaction reference is missing."
        )

    chapa_reference = str(chapa_reference)

    # 7. Validate optional charge.
    charge_value = payment_data.get("charge")

    verified_charge = (
        parse_decimal(charge_value, "Chapa charge")
        if charge_value is not None
        else None
    )

    if verified_charge is not None and verified_charge < 0:
        raise ChapaError("Invalid Chapa charge.")

    # 8. Lock order and tickets before settlement.
    with transaction.atomic():

        locked_order = (
            TicketOrder.objects
            .select_for_update()
            .get(id=order.id)
        )

        # Another request may have completed payment.
        if locked_order.status == TicketOrder.Status.PAID:
            return locked_order

        if locked_order.status != TicketOrder.Status.PENDING:
            raise ChapaError(
                "The order is no longer eligible for payment completion."
            )

        # A successful payment after reservation expiry needs
        # a separate reconciliation process.
        if (
            not locked_order.expires_at
            or locked_order.expires_at <= timezone.now()
        ):
            raise ChapaError(
                "Payment succeeded, but the reservation expired. "
                "Manual payment reconciliation is required."
            )

        locked_tickets = list(
            Ticket.objects
            .select_for_update()
            .filter(order=locked_order)
            .order_by("ticket_number")
        )

        # 9. Confirm the complete reservation.
        if len(locked_tickets) != locked_order.quantity:
            raise ChapaError(
                "Ticket reservation could not be confirmed. "
                "Manual reconciliation is required."
            )

        if any(
            ticket.status != Ticket.Status.RESERVED
            or ticket.order_id != locked_order.id
            or ticket.event_id != locked_order.event_id
            for ticket in locked_tickets
        ):
            raise ChapaError(
                "Ticket reservation is no longer valid. "
                "Manual reconciliation is required."
            )

        # 10. Mark tickets as sold.
        for ticket in locked_tickets:
            ticket.status = Ticket.Status.SOLD

        Ticket.objects.bulk_update(
            locked_tickets,
            ["status"],
        )

        # 11. Mark order as paid.
        locked_order.status = TicketOrder.Status.PAID
        locked_order.chapa_tx_ref = chapa_reference
        locked_order.payment_method = (
            payment_data.get("method") or ""
        )
        locked_order.chapa_charge = verified_charge

        if not locked_order.paid_at:
            locked_order.paid_at = timezone.now()

        # Do not invent a receipt URL.
        # Save one only when a documented receipt URL is returned.
        receipt_url = payment_data.get("receipt_url")

        if receipt_url:
            locked_order.receipt_url = receipt_url

        update_fields = [
            "status",
            "chapa_tx_ref",
            "payment_method",
            "chapa_charge",
            "paid_at",
            "updated_at",
        ]

        if receipt_url:
            update_fields.append("receipt_url")

        locked_order.save(update_fields=update_fields)

        return locked_order
