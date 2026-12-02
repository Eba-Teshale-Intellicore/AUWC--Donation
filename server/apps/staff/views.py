
from django.contrib.auth import get_user_model

from rest_framework.viewsets import ModelViewSet
from rest_framework.exceptions import PermissionDenied

from apps.accounts.permissions import IsStaffUser

from .permissions import IsSuperuser
from .serializers import (
    StaffMemberSerializer,
    StaffRegistrationSerializer,
    StaffUpdateSerializer,
)


User = get_user_model()


class StaffViewSet(ModelViewSet):
    """
    Staff management API.

    GET list/retrieve: authenticated staff.
    POST create: superuser.
    PUT/PATCH update: superuser.
    DELETE destroy: superuser.
    """

    def get_queryset(self):
        return User.objects.filter(
            is_staff=True,
            is_superuser=False,
        ).order_by("-date_joined")

    def get_permissions(self):
        if self.action in [
            "create",
            "update",
            "partial_update",
            "destroy",
        ]:
            permission_classes = [IsSuperuser]
        else:
            permission_classes = [IsStaffUser]

        return [
            permission()
            for permission in permission_classes
        ]

    def get_serializer_class(self):
        if self.action == "create":
            return StaffRegistrationSerializer

        if self.action in ["update", "partial_update"]:
            return StaffUpdateSerializer

        return StaffMemberSerializer

    def perform_destroy(self, instance):
        if instance.pk == self.request.user.pk:
            raise PermissionDenied(
                "You cannot delete your own account."
            )

        instance.delete()
