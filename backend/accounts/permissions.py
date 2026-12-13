from rest_framework.permissions import BasePermission


class IsAdminRole(BasePermission):
    """Allow access exclusively to authenticated SRC Admin users."""

    message = 'Admin privileges are required to perform this action.'

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_active
            and getattr(request.user, 'role', None) == 'ADMIN'
        )


class IsStudentRole(BasePermission):
    """Allow access exclusively to active Student users who have completed initial password change."""

    message = 'Student account access is required.'

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated and user.is_active and getattr(user, 'role', None) == 'STUDENT'):
            return False
        if getattr(user, 'must_change_password', False):
            self.message = 'You must change your default password before accessing the Student Portal.'
            return False
        return True
