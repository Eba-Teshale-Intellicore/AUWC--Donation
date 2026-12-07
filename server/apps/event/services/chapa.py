import logging
import requests

from urllib.parse import quote, urlparse

from django.conf import settings
from django.utils import timezone

from ..models.ticketOrder import TicketOrder

logger = logging.getLogger(__name__)

CHAPA_TIMEOUT = 30



class ChapaError(Exception):
    """Raised when a Chapa API request fails."""


# Keep your existing imports and functions.

def validate_checkout_url(value):
    if not isinstance(value, str) or not value:
        raise ChapaError(
            "Chapa did not return a valid checkout URL."
        )

    parsed = urlparse(value)

    if (
        parsed.scheme != "https"
        or parsed.hostname != "checkout.chapa.co"
        or parsed.username
        or parsed.password
    ):
        raise ChapaError(
            "Chapa returned an invalid checkout URL."
        )

    return value

def get_headers():
    secret_key = getattr(settings, "CHAPA_SECRET_KEY", None)

    if not secret_key:
        raise ChapaError("Chapa is not configured.")

    return {
        "Authorization": f"Bearer {secret_key}",
        "Content-Type": "application/json",
    }


def get_chapa_base_url():
    base_url = getattr(
        settings,
        "CHAPA_BASE_URL",
        "https://api.chapa.co",
    )

    return base_url.rstrip("/")


def initialize_payment(order: TicketOrder) -> dict:
    """
    Initialize a ticket payment with Chapa.
    """

    if order.status != TicketOrder.Status.PENDING:
        raise ChapaError("Order is not pending.")

    if not order.expires_at:
        raise ChapaError("Order has no reservation expiry.")

    if order.expires_at <= timezone.now():
        raise ChapaError("Ticket reservation has expired.")

    if order.checkout_url:
        return {
            "status": "success",
            "data": {
                "checkout_url": order.checkout_url,
            },
        }

    phone_number = order.phone_number or ""

    if phone_number.startswith("+251"):
        phone_number = "0" + phone_number[4:]

    callback_url = getattr(
        settings,
        "CHAPA_TICKET_CALLBACK_URL",
        "",
    )

    return_url = getattr(
        settings,
        "CHAPA_TICKET_RETURN_URL",
        "",
    )

    if not callback_url or not return_url:
        raise ChapaError(
            "Ticket payment URLs are not configured."
        )

    payload = {
        "amount": format(order.amount, "f"),
        "currency": order.currency,
        "email": order.email,
        "first_name": order.first_name,
        "last_name": order.last_name,
        "phone_number": phone_number,
        "tx_ref": str(order.reference),
        "callback_url": callback_url,
        "return_url": return_url,
        "customization": {
            "title": "Fellowship Fund Ticket",
            "description": "Event ticket payment",
        },
    }

    url = (
        f"{get_chapa_base_url()}"
        "/v1/transaction/initialize"
    )

    try:
        response = requests.post(
            url,
            json=payload,
            headers=get_headers(),
            timeout=(10, 30),
        )

    except requests.exceptions.Timeout as exc:
        logger.exception("Chapa initialization timed out")
        raise ChapaError(
            "Chapa payment initialization timed out."
        ) from exc

    except requests.exceptions.RequestException as exc:
        logger.exception("Chapa connection failed")
        raise ChapaError(
            "Unable to connect to Chapa."
        ) from exc

    try:
        result = response.json()
    except ValueError as exc:
        logger.error(
            "Chapa returned invalid JSON. HTTP status: %s",
            response.status_code,
        )
        raise ChapaError(
            "Chapa returned an invalid response."
        ) from exc

    if not response.ok:
        provider_message = (
            result.get("message")
            if isinstance(result, dict)
            else None
        )

        provider_errors = (
            result.get("errors")
            if isinstance(result, dict)
            else None
        )

        logger.error(
            "Chapa initialization rejected: "
            "HTTP=%s message=%s errors=%s",
            response.status_code,
            str(provider_message)[:500],
            str(provider_errors)[:1000],
        )

        raise ChapaError(
            f"Chapa rejected initialization "
            f"(HTTP {response.status_code})."
        )

    if not isinstance(result, dict):
        raise ChapaError(
            "Invalid response received from Chapa."
        )

    if result.get("status") != "success":
        raise ChapaError(
            result.get(
                "message",
                "Payment initialization failed.",
            )
        )

    data = result.get("data") or {}

    checkout_url = validate_checkout_url(
        data.get("checkout_url")
    )

    order.checkout_url = checkout_url

    order.save(
        update_fields=[
            "checkout_url",
            "updated_at",
        ]
    )

    return result

def verify_payment(tx_ref: str) -> dict:
    """
    Verify a transaction using the merchant reference.

    Never trust a frontend redirect as proof of payment.
    """

    if not tx_ref:
        raise ChapaError("Transaction reference is required.")

    safe_reference = quote(str(tx_ref), safe="")

    url = (
        f"{get_chapa_base_url()}"
        f"/v1/transaction/verify/{safe_reference}"
    )

    try:
        response = requests.get(
            url,
            headers=get_headers(),
            timeout=CHAPA_TIMEOUT,
        )

        response.raise_for_status()
        result = response.json()

    except requests.exceptions.Timeout as exc:
        raise ChapaError(
            "Chapa payment verification timed out."
        ) from exc

    except requests.exceptions.RequestException as exc:
        raise ChapaError(
            "Unable to verify payment with Chapa."
        ) from exc

    except ValueError as exc:
        raise ChapaError(
            "Chapa returned an invalid verification response."
        ) from exc

    if not isinstance(result, dict):
        raise ChapaError(
            "Invalid verification response from Chapa."
        )

    if result.get("status") != "success":
        raise ChapaError(
            result.get(
                "message",
                "Payment verification failed.",
            )
        )

    if not isinstance(result.get("data"), dict):
        raise ChapaError(
            "Chapa returned invalid transaction data."
        )

    return result
