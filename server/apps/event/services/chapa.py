
import requests

from django.conf import settings
from django.utils import timezone
from urllib.parse import quote

from ..models.ticketOrder import TicketOrder
from urllib.parse import quote, urlparse
import logging
import requests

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

    The merchant reference is order.reference.
    Chapa's returned transaction reference is stored separately
    after successful verification.
    """

    if order.status != TicketOrder.Status.PENDING:
        raise ChapaError("Order is not pending.")

    if not order.expires_at:
        raise ChapaError("Order has no reservation expiry.")

    if order.expires_at <= timezone.now():
        raise ChapaError("Ticket reservation has expired.")

    # Reuse an existing checkout URL rather than creating
    # another payment initialization unnecessarily.
    if order.checkout_url:
        return {
            "status": "success",
            "data": {
                "checkout_url": order.checkout_url,
            },
        }

    phone_number = order.phone_number

    if phone_number.startswith("+251"):
        phone_number = "0" + phone_number[4:]

    tx_ref = str(order.reference)

    callback_url = getattr(
        settings,
        "CHAPA_TICKET_CALLBACK_URL",
        None,
    )

    return_url = getattr(
        settings,
        "CHAPA_TICKET_RETURN_URL",
        None,
    )

    if not callback_url or not return_url:
        raise ChapaError(
            "Ticket payment callback or return URL is not configured."
        )

    payload = {
        "amount": format(order.amount, "f"),
        "currency": order.currency,
        "email": order.email,
        "first_name": order.first_name,
        "last_name": order.last_name,
        "phone_number": phone_number,
        "tx_ref": tx_ref,
        "callback_url": callback_url,
        "return_url": return_url,
        "customization": {
            "title": "Fellowship Fund Ticket",
            "description": "Event ticket payment",
        },
    }

    url = f"{get_chapa_base_url()}/v1/transaction/initialize"

    # try:
    #     response = requests.post(
    #         url,
    #         json=payload,
    #         headers=get_headers(),
    #         timeout=CHAPA_TIMEOUT,
    #     )

    #     response.raise_for_status()
    #     result = response.json()

    # except requests.exceptions.Timeout as exc:
    #     raise ChapaError(
    #         "Chapa payment initialization timed out."
    #     ) from exc

    # except requests.exceptions.RequestException as exc:
    #     raise ChapaError(
    #         "Unable to connect to Chapa."
    #     ) from exc

    # except ValueError as exc:
    #     raise ChapaError(
    #         "Chapa returned an invalid JSON response."
    #     ) from exc

    try:
        response = requests.post(
            url,
            json=payload,
            headers=get_headers(),
            timeout=(10, 30),
        )

        response.raise_for_status()
        result = response.json()

    except requests.exceptions.Timeout as exc:
        logger.exception("Chapa connection timed out")

        raise ChapaError(
            "Chapa connection timed out."
        ) from exc

    except requests.exceptions.SSLError as exc:
        logger.exception("Chapa SSL connection failed")

        raise ChapaError(
            "Chapa SSL connection failed."
        ) from exc

    except requests.exceptions.ProxyError as exc:
        logger.exception("Chapa proxy connection failed")

        raise ChapaError(
            "Chapa proxy connection failed."
        ) from exc

    except requests.exceptions.ConnectionError as exc:
        logger.exception("Chapa network connection failed")

        raise ChapaError(
            "Chapa network connection failed."
        ) from exc

    except requests.exceptions.HTTPError as exc:
        logger.exception("Chapa returned an HTTP error")

        status_code = (
            exc.response.status_code
            if exc.response is not None
            else "Unknown"
        )

        raise ChapaError(
            f"Chapa HTTP error: {status_code}"
        ) from exc

    except requests.exceptions.RequestException as exc:
        logger.exception("Unexpected Chapa request error")

        raise ChapaError(
            "Unexpected Chapa request error."
        ) from exc

    except ValueError as exc:
        logger.exception("Invalid Chapa JSON response")

        raise ChapaError(
            "Chapa returned invalid JSON."
        ) from exc
    if not isinstance(result, dict):
        raise ChapaError("Invalid response received from Chapa.")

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

    # Persist the checkout URL.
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
