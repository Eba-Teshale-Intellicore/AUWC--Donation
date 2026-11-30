import uuid

from django.conf import settings

from rest_framework.authentication import CSRFCheck
from rest_framework.exceptions import (
    AuthenticationFailed,
    PermissionDenied,
)
from rest_framework_simplejwt.authentication import JWTAuthentication

from .models import ActiveStaffSession


def enforce_csrf(request):
    """
    Enforce Django CSRF validation for cookie-authenticated requests.
    """

    django_request = request._request

    check = CSRFCheck(lambda request: None)
    check.process_request(django_request)

    reason = check.process_view(
        django_request,
        None,
        (),
        {},
    )

    if reason:
        raise PermissionDenied(
            f"CSRF Failed: {reason}"
        )


class CookieJWTAuthentication(JWTAuthentication):
    """
    Authenticate using an HttpOnly access-token cookie
    or a Bearer token.

    Every authenticated token must belong to the
    currently active staff session.
    """

    def validate_active_session(self, user, validated_token):
        """
        Reject tokens that do not match the current
        database session for this staff member.
        """

        session_id = validated_token.get("sid")

        if not session_id:
            raise AuthenticationFailed(
                "Invalid session. Please log in again."
            )

        try:
            session_id = uuid.UUID(str(session_id))
        except (ValueError, TypeError, AttributeError):
            raise AuthenticationFailed(
                "Invalid session. Please log in again."
            )

        active_session_exists = (
            ActiveStaffSession.objects.filter(
                user=user,
                session_id=session_id,
            ).exists()
        )

        if not active_session_exists:
            raise AuthenticationFailed(
                "Your session is no longer active. "
                "Please log in again."
            )

    def authenticate(self, request):

        raw_token = request.COOKIES.get(
            settings.AUTH_ACCESS_COOKIE
        )

        # Cookie authentication
        if raw_token is not None:

        # Enforce CSRF for unsafe HTTP methods.
            if request.method not in (
                "GET",
                "HEAD",
                "OPTIONS",
                "TRACE",
            ):
                enforce_csrf(request)

            validated_token = self.get_validated_token(
                raw_token
            )

            user = self.get_user(validated_token)

        # Bearer-token authentication fallback
        else:

            result = super().authenticate(request)

            if result is None:
                return None

            user, validated_token = result

        # Enforce the single-active-session policy.
        self.validate_active_session(
            user,
            validated_token,
        )

        return user, validated_token
