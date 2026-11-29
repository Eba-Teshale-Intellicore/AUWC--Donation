from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import (
    TokenObtainPairSerializer,
)


class StaffTokenObtainPairSerializer(
    TokenObtainPairSerializer
):

    def validate(self, attrs):
        data = super().validate(attrs)

        if not self.user.is_staff:
            raise AuthenticationFailed(
                "You are not authorized to access the dashboard."
            )

        return data






# Perfect. We'll use Option B: all users with is_staff=True can access the dashboard, while ordinary users cannot.

# This means we don't need a complex role-based permission system yet. We can keep the authentication architecture simple and secure.
# 1. Define the access rules
# User type	is_staff	Dashboard access
# Superuser	True	Allowed
# Staff user	True	Allowed
# Ordinary user	False	Denied
# Anonymous visitor	—	Denied

# Your existing AdminTokenObtainPairSerializer already enforces the staff restriction.

# I recommend renaming it to StaffTokenObtainPairSerializer because it supports all staff members, not only administrators.
# 2. Update Django serializer
# apps/accounts/serializers.py
# from rest_framework.exceptions import AuthenticationFailedfrom rest_framework_simplejwt.serializers import (    TokenObtainPairSerializer,)class StaffTokenObtainPairSerializer(    TokenObtainPairSerializer):    def validate(self, attrs):        data = super().validate(attrs)        if not self.user.is_staff:            raise AuthenticationFailed(                "You are not authorized to access the dashboard."            )        return data



# 3. Update Django view
# apps/accounts/views.py
# from rest_framework_simplejwt.views import (    TokenObtainPairView,)from .serializers import StaffTokenObtainPairSerializerclass StaffTokenObtainPairView(TokenObtainPairView):    serializer_class = StaffTokenObtainPairSerializer



# 4. Update Django URLs
# apps/accounts/urls.py
# from django.urls import pathfrom rest_framework_simplejwt.views import (    TokenRefreshView,)from .views import StaffTokenObtainPairViewurlpatterns = [    path(        "token/",        StaffTokenObtainPairView.as_view(),        name="staff-token",    ),    path(        "token/refresh/",        TokenRefreshView.as_view(),        name="staff-token-refresh",    ),]



# Your frontend endpoint remains unchanged:
# const res = await api.post("/auth/token/", loginData);


# 5. Next: Build the authenticated-user endpoint
# We need an endpoint that tells Next.js who is currently authenticated.

# For example:

# GET /api/v1/auth/me/

# Expected response:
# {
#   "id": 1,
#   "username": "Eba",
#   "email": "example@email.com",
#   "is_staff": true
# }


# We should implement this with Django REST Framework's IsAuthenticated permission and verify that the user is still a staff member.
# 6. Our implementation roadmap
# 1. Selected
#    Staff authentication
   
#    All is_staff=True users can log in.
# 2. Authenticated-user API
   
#    Create /auth/me/.
# 3. Secure session
   
#    Implement HttpOnly cookies for JWT authentication.
# 4. Protected dashboard
   
#    Only authenticated staff users can access it.
# 5. Logout and refresh
   
#    Handle session expiration and logout securely.
# Let's implement the next piece: /auth/me/. It will become the foundation for identifying the logged-in staff member throughout your dashboard.