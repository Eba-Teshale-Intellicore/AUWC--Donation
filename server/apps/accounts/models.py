# Create your models here.

import uuid

from django.conf import settings
from django.db import models


class ActiveStaffSession(models.Model):
    """
    Stores the single currently active dashboard session
    for each staff user.
    """

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="active_staff_session",
    )

    session_id = models.UUIDField(
        default=uuid.uuid4,
        unique=True,
        editable=False,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    class Meta:
        db_table = "active_staff_sessions"
        verbose_name = "Active Staff Session"
        verbose_name_plural = "Active Staff Sessions"

    def __str__(self):
        return f"{self.user} - {self.session_id}"
