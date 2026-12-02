from rest_framework.permissions import BasePermission


class IsSuperuser(BasePermission):
    """
    Allow access only to authenticated, active superusers.
    """

    message = "Only active superusers can manage staff accounts."

    def has_permission(self, request, view):
        user = request.user

        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.is_staff
            and user.is_superuser
        )