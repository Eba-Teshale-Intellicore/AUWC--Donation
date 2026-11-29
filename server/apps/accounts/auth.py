from django.conf import settings
from django.middleware.csrf import CsrfViewMiddleware

from rest_framework.authentication import CSRFCheck
from rest_framework.exceptions import PermissionDenied
from rest_framework_simplejwt.authentication import JWTAuthentication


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
    Authenticate using an HttpOnly access-token cookie.

    Bearer-token authentication is retained as a fallback
    for clients that explicitly use Authorization headers.
    """

    def authenticate(self, request):

        raw_token = request.COOKIES.get(
            settings.AUTH_ACCESS_COOKIE
        )

        if raw_token is None:
            return super().authenticate(request)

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

        return (
            self.get_user(validated_token),
            validated_token,
        )
