import os

from django.core.exceptions import ImproperlyConfigured
from .base import *

# =========================================================
# PRODUCTION
# =========================================================

DEBUG = False

if not ALLOWED_HOSTS:
    raise ImproperlyConfigured(
        "ALLOWED_HOSTS must be configured in production."
    )

if "*" in ALLOWED_HOSTS:
    raise ImproperlyConfigured(
        "Wildcard ALLOWED_HOSTS is not allowed."
    )

for host in ALLOWED_HOSTS:

    if (
        "://" in host
        or "/" in host
        or host.lower() in ("localhost", "127.0.0.1")
    ):
        raise ImproperlyConfigured(
            f"Invalid production ALLOWED_HOSTS entry: {host}"
        )

# =========================================================
# DATABASE
# =========================================================

DATABASES["default"]["CONN_MAX_AGE"] = int(
    os.getenv("DB_CONN_MAX_AGE", "60")
)

EMAIL_BACKEND = (
    "django.core.mail.backends.smtp.EmailBackend"
)

# =========================================================
# FRONTEND VALIDATION
# =========================================================

if not FRONTEND_URL.startswith("https://"):
    raise ImproperlyConfigured(
        "Production FRONTEND_URL must use HTTPS."
    )

if not CORS_ALLOWED_ORIGINS:
    raise ImproperlyConfigured(
        "CORS_ALLOWED_ORIGINS must be configured."
    )

if not CSRF_TRUSTED_ORIGINS:
    raise ImproperlyConfigured(
        "CSRF_TRUSTED_ORIGINS must be configured."
    )

for origin in CORS_ALLOWED_ORIGINS + CSRF_TRUSTED_ORIGINS:

    if not origin.startswith("https://"):
        raise ImproperlyConfigured(
            f"Production origins must use HTTPS: {origin}"
        )

# SECURITY HEADERS

SECURE_SSL_REDIRECT = True

SECURE_PROXY_SSL_HEADER = (
    "HTTP_X_FORWARDED_PROTO",
    "https",
)

SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True

SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True

if DEBUG:
    raise ImproperlyConfigured(
        "Production settings require DEBUG=False."
    )

if not SECRET_KEY:
    raise ImproperlyConfigured(
        "Production SECRET_KEY must be configured."
    )

if not DATABASE_URL:
    raise ImproperlyConfigured(
        "Production DATABASE_URL must be configured."
    )

if not CHAPA_SECRET_KEY:
    raise ImproperlyConfigured(
        "Production CHAPA_SECRET_KEY must be configured."
    )


# =========================================================
# AUTHENTICATION COOKIES
# =========================================================

AUTH_COOKIE_SECURE = True
AUTH_COOKIE_SAMESITE = "Lax"
AUTH_COOKIE_DOMAIN = None

CSRF_COOKIE_SECURE = True
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_HTTPONLY = False

CORS_ALLOW_CREDENTIALS = True


# =========================================================
# PRODUCTION LOGGING
# =========================================================

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "verbose": {
            "format": (
                "{asctime} {levelname} {name} "
                "{message}"
            ),
            "style": "{",
        },
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "verbose",
        },
    },
    "loggers": {
        "django.request": {
            "handlers": ["console"],
            "level": "ERROR",
            "propagate": False,
        },
        "django": {
            "handlers": ["console"],
            "level": "ERROR",
            "propagate": False,
        },
    },
}
