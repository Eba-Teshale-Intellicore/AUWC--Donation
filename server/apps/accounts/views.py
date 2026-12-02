import uuid
from .models import ActiveStaffSession
from django.shortcuts import render
from django.conf import settings
from django.contrib.auth import get_user_model
from django.middleware.csrf import get_token
from django.views.decorators.csrf import ensure_csrf_cookie

from rest_framework import status
from rest_framework.decorators import (
    api_view,
    authentication_classes,
    permission_classes,
)
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from rest_framework_simplejwt.views import TokenObtainPairView
# Create your views here.

from .auth import enforce_csrf
from .permissions import IsStaffUser
from .serializers import StaffTokenObtainPairSerializer
from rest_framework.exceptions import AuthenticationFailed

User = get_user_model()

# --------------------------------------------------
# COOKIE HELPERS
# --------------------------------------------------

def set_auth_cookies(response, access_token, refresh_token=None):

    access_lifetime = settings.SIMPLE_JWT[
        "ACCESS_TOKEN_LIFETIME"
    ]

    response.set_cookie(
        key=settings.AUTH_ACCESS_COOKIE,
        value=access_token,
        max_age=int(access_lifetime.total_seconds()),
        httponly=True,
        secure=settings.AUTH_COOKIE_SECURE,
        samesite=settings.AUTH_COOKIE_SAMESITE,
        domain=settings.AUTH_COOKIE_DOMAIN,
        path="/",
    )

    if refresh_token:

        refresh_lifetime = settings.SIMPLE_JWT[
            "REFRESH_TOKEN_LIFETIME"
        ]

        response.set_cookie(
            key=settings.AUTH_REFRESH_COOKIE,
            value=refresh_token,
            max_age=int(refresh_lifetime.total_seconds()),
            httponly=True,
            secure=settings.AUTH_COOKIE_SECURE,
            samesite=settings.AUTH_COOKIE_SAMESITE,
            domain=settings.AUTH_COOKIE_DOMAIN,
            path="/api/v1/auth/",
        )


def clear_auth_cookies(response):

    response.delete_cookie(
        settings.AUTH_ACCESS_COOKIE,
        path="/",
        domain=settings.AUTH_COOKIE_DOMAIN,
        samesite=settings.AUTH_COOKIE_SAMESITE,
    )

    response.delete_cookie(
        settings.AUTH_REFRESH_COOKIE,
        path="/api/v1/auth/",
        domain=settings.AUTH_COOKIE_DOMAIN,
        samesite=settings.AUTH_COOKIE_SAMESITE,
    )


def has_active_staff_session(refresh, user):
    """
    Check whether a refresh token belongs to the
    staff member's currently active database session.
    """

    session_id = refresh.get("sid")

    if not session_id:
        return False

    try:
        session_id = uuid.UUID(str(session_id))
    except (ValueError, TypeError, AttributeError):
        return False

    return ActiveStaffSession.objects.filter(
        user=user,
        session_id=session_id,
    ).exists()

# --------------------------------------------------
# CSRF ENDPOINT
# --------------------------------------------------

@ensure_csrf_cookie
@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def csrf_token(request):

    token = get_token(request._request)

    return Response({
        "detail": "CSRF token initialized.",
        "csrfToken": token,
    })


# --------------------------------------------------
# STAFF LOGIN
# --------------------------------------------------

class StaffTokenObtainPairView(TokenObtainPairView):

    serializer_class = StaffTokenObtainPairSerializer

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):

        enforce_csrf(request)

        response = super().post(
            request,
            *args,
            **kwargs,
        )

        if response.status_code == status.HTTP_200_OK:

            access_token = response.data.get("access")
            refresh_token = response.data.get("refresh")

            if not access_token or not refresh_token:
                return Response(
                    {"detail": "Authentication failed."},
                    status=status.HTTP_401_UNAUTHORIZED,
                )

            set_auth_cookies(
                response,
                access_token,
                refresh_token,
            )

            # Do not expose JWT tokens in the response body
            response.data = {
                "detail": "Login successful."
            }

        return response


# --------------------------------------------------
# CURRENT AUTHENTICATED USER
# --------------------------------------------------

class CurrentUserView(APIView):
    permission_classes = [
        IsAuthenticated,
        IsStaffUser,
    ]

    def get(self, request):
        user = request.user

        return Response({
            "id": user.pk,
            "username": user.get_username(),
            "email": user.email,
            "is_staff": user.is_staff,
            "is_superuser": user.is_superuser,
        })


# --------------------------------------------------
# REFRESH ACCESS TOKEN
# --------------------------------------------------


class StaffTokenRefreshView(APIView):

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):

        enforce_csrf(request)

        raw_refresh = request.COOKIES.get(
            settings.AUTH_REFRESH_COOKIE
        )

        if not raw_refresh:
            response = Response(
                {"detail": "Refresh token not found."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
            clear_auth_cookies(response)
            return response

        try:
            refresh = RefreshToken(raw_refresh)

            user_id = refresh["user_id"]

            user = User.objects.get(
                pk=user_id,
                is_active=True,
                is_staff=True,
            )

            # Reject refresh tokens from previous logins.
            if not has_active_staff_session(refresh, user):
                raise AuthenticationFailed(
                    "Your session is no longer active. "
                    "Please log in again."
                )

            access_token = str(refresh.access_token)

            response = Response({
                "detail": "Session refreshed."
            })

            set_auth_cookies(
                response,
                access_token,
            )

            return response

        except (
            TokenError,
            User.DoesNotExist,
            KeyError,
            AuthenticationFailed,
        ):

            response = Response(
                {
                    "detail": (
                        "Your session has expired or is no "
                        "longer active. Please log in again."
                    )
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

            clear_auth_cookies(response)

            return response



# --------------------------------------------------
# STAFF LOGOUT
# --------------------------------------------------

class StaffLogoutView(APIView):

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):

        enforce_csrf(request)

        raw_refresh = request.COOKIES.get(
            settings.AUTH_REFRESH_COOKIE
        )

        response = Response({
            "detail": "Logout successful."
        })

        if raw_refresh:

            try:
                refresh = RefreshToken(raw_refresh)

                user_id = refresh["user_id"]

                user = User.objects.get(
                    pk=user_id,
                    is_active=True,
                    is_staff=True,
                )

                # Invalidate only the session represented
                # by this refresh token.
                if has_active_staff_session(refresh, user):
                    ActiveStaffSession.objects.filter(
                        user=user,
                        session_id=uuid.UUID(
                            str(refresh["sid"])
                        ),
                    ).delete()

                # Blacklist this refresh token.
                refresh.blacklist()

            except (
                TokenError,
                User.DoesNotExist,
                KeyError,
                ValueError,
                TypeError,
            ):
                pass

        clear_auth_cookies(response)

        return response
