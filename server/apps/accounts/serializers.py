
import uuid

from django.db import transaction
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from .models import ActiveStaffSession


class StaffTokenObtainPairSerializer(TokenObtainPairSerializer):

    @transaction.atomic
    def validate(self, attrs):

        # Authenticate the user and generate the initial token pair.
        data = super().validate(attrs)

        # Only active staff members may access the dashboard.
        if not self.user.is_active or not self.user.is_staff:
            raise AuthenticationFailed(
                "You are not authorized to access the dashboard."
            )

        # Generate a unique ID for this login session.
        session_id = uuid.uuid4()

        # Replace the previous active session for this staff member.
        ActiveStaffSession.objects.update_or_create(
            user=self.user,
            defaults={
                "session_id": session_id,
            },
        )

        # Attach the session ID to the refresh and access tokens.
        refresh = RefreshToken(data["refresh"])
        refresh["sid"] = str(session_id)

        access = refresh.access_token

        # Return the updated tokens.
        data["refresh"] = str(refresh)
        data["access"] = str(access)

        return data
