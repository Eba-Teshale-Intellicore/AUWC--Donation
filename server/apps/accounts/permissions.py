
from rest_framework.permissions import BasePermission


class IsStaffUser(BasePermission):
    """
    Allow access only to authenticated,
    active staff users.
    """

    message = "You are not authorized to access this resource."

    def has_permission(self, request, view):

        user = request.user

        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.is_staff
        )
