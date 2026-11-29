
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import (
    TokenObtainPairSerializer,
)


class StaffTokenObtainPairSerializer(
    TokenObtainPairSerializer
):

    def validate(self, attrs):

        data = super().validate(attrs)

        if not self.user.is_active or not self.user.is_staff:

            raise AuthenticationFailed(
                "You are not authorized to access the dashboard."
            )

        return data
