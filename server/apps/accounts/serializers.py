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


# Let's build the complete staff authentication system for your Django + Next.js donation platform.

# Our requirements are:

# - All users with `is_staff=True` can log in.
# - Ordinary users cannot log in to the dashboard.
# - JWT tokens are stored in **HttpOnly cookies**, not `localStorage`.
# - The dashboard verifies the authenticated user.
# - Staff users can log out.
# - Expired access tokens can be refreshed.
# - Protected Django APIs reject unauthenticated users.

# We'll implement this in stages, with the exact files and code.

# # **Stage 1 — Django backend**

# Your backend structure will look like this:

# ```
# server/
# ├── apps/
# │   └── accounts/
# │       ├── __init__.py
# │       ├── authentication.py    # NEW
# │       ├── permissions.py       # NEW
# │       ├── serializers.py
# │       ├── views.py
# │       ├── urls.py
# │       └── ...
# ├── config/
# │   ├── settings.py
# │   └── urls.py
# └── manage.py
# ```

# ## **1. Configure Django settings**

# Open `config/settings.py`.

# ### **A. Add the token blacklist application**

# Add this to your `THIRD_PARTY_APPS`:

# ```
# THIRD_PARTY_APPS = [    "rest_framework",    "corsheaders",    "rest_framework_simplejwt.token_blacklist",]
# ```

# This allows us to revoke refresh tokens during logout.

# ### **B. Configure authentication**

# Add or update your REST Framework configuration:

# ```
# REST_FRAMEWORK = {    "DEFAULT_AUTHENTICATION_CLASSES": [        "apps.accounts.authentication.CookieJWTAuthentication",    ],    "DEFAULT_PERMISSION_CLASSES": [        "rest_framework.permissions.AllowAny",    ],}
# ```

# We will explicitly protect the dashboard endpoints with permissions. Your public donation endpoints can remain public.

# ### **C. Configure cookies and CORS**

# Add:

# ```
# # Authentication cookie configurationAUTH_ACCESS_COOKIE = "access_token"AUTH_REFRESH_COOKIE = "refresh_token"AUTH_COOKIE_DOMAIN = os.getenv("AUTH_COOKIE_DOMAIN") or NoneAUTH_COOKIE_SECURE = not DEBUGAUTH_COOKIE_SAMESITE = "Lax"CSRF_COOKIE_SECURE = not DEBUGCSRF_COOKIE_SAMESITE = "Lax"CSRF_COOKIE_HTTPONLY = False# Frontend requests must include cookiesCORS_ALLOW_CREDENTIALS = True
# ```

# Keep your existing `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` configurations.

# For local development, your frontend origin should include:

# ```
# http://localhost:3000
# ```

# If you use `127.0.0.1:3000` instead, configure that exact origin too. Use the same hostname consistently between frontend and backend.

# For production, configure HTTPS and an appropriate shared cookie domain if your frontend and backend use different subdomains.

# ## **2. Create the staff permission class**

# Create `apps/accounts/permissions.py`:

# ```
# from rest_framework.permissions import BasePermissionclass IsStaffUser(BasePermission):    """    Allow access only to authenticated, active staff users.    """    message = "You are not authorized to access this resource."    def has_permission(self, request, view):        user = request.user        return (            user            and user.is_authenticated            and user.is_active            and user.is_staff        )
# ```

# This is important: authentication tells Django who the user is; authorization determines whether that user can access a resource.

# ## **3. Create cookie-based JWT authentication**

# Create `apps/accounts/authentication.py`:

# ```
# from django.conf import settingsfrom django.middleware.csrf import CsrfViewMiddlewarefrom rest_framework.exceptions import PermissionDeniedfrom rest_framework_simplejwt.authentication import JWTAuthenticationdef enforce_csrf(request):    """    Enforce Django CSRF validation for cookie-authenticated requests.    """    django_request = request._request    check = CsrfViewMiddleware(lambda request: None)    check.process_request(django_request)    reason = check.process_view(        django_request,        None,        (),        {},    )    if reason:        raise PermissionDenied(            f"CSRF Failed: {reason}"        )class CookieJWTAuthentication(JWTAuthentication):    """    Authenticate using an HttpOnly access-token cookie.    Bearer-token authentication is retained as a fallback
# ```

# **Why do we need CSRF protection?**

# HttpOnly cookies are automatically sent by browsers. That is convenient, but it creates a risk of cross-site request forgery.

# We therefore require a valid CSRF token for requests that change server data.

# ## **4. Update your serializers**

# Open `apps/accounts/serializers.py`:

# ```
# from rest_framework.exceptions import AuthenticationFailedfrom rest_framework_simplejwt.serializers import (    TokenObtainPairSerializer,)class StaffTokenObtainPairSerializer(    TokenObtainPairSerializer):    def validate(self, attrs):        data = super().validate(attrs)        if not self.user.is_active or not self.user.is_staff:            raise AuthenticationFailed(                "You are not authorized to access the dashboard."            )        return data
# ```

# This ensures only active staff accounts receive tokens.

# ## **5. Build the authentication views**

# Replace the relevant content in `apps/accounts/views.py` with:

# ```
# from django.conf import settings# CSRF ENDPOINT# --------------------------------------------------@ensure_csrf_cookie@api_view(["GET"])@authentication_classes([])@permission_classes([AllowAny])def csrf_token(request):    token = get_token(request._request)    return Response({        "detail": "CSRF token initialized.",        "csrfToken": token,    })# --------------------------------------------------# STAFF LOGIN# --------------------------------------------------class StaffTokenObtainPairView(TokenObtainPairView):    serializer_class = StaffTokenObtainPairSerializer    authentication_classes = []    permission_classes = [AllowAny]    def post(self, request, *args, **kwargs):        enforce_csrf(request)        response = super().post(            request,            *args,            **kwargs,        )        if response.status_code == status.HTTP_200_OK:            access_token = response.data.get("access")            refresh_token = response.data.get("refresh")            if not access_token or not refresh_token:                return Response(                    {"detail": "Authentication failed."},                    status=status.HTTP_401_UNAUTHORIZED,                )            set_auth_cookies(                response,                access_token,                refresh_token,            )            # Do not expose JWT tokens in the response body            response.data = {                "detail": "Login successful."            }        return response# --------------------------------------------------# CURRENT AUTHENTICATED USER# --------------------------------------------------
# ```

# A few important implementation details:

# - The login endpoint sets both cookies and removes the JWT values from the JSON response.
# - The refresh endpoint checks that the user is still active and a staff member.
# - The logout endpoint blacklists the refresh token.
# - The current-user endpoint verifies the user's identity and staff status.

# The refresh implementation above assumes the default SimpleJWT `user_id` claim and default `id` user field, which match the standard configuration.

# ## **6. Update accounts URLs**

# Replace `apps/accounts/urls.py`:

# ```
# from django.urls import path    StaffTokenObtainPairView,    CurrentUserView,    StaffTokenRefreshView,    StaffLogoutView,)urlpatterns = [    path(        "csrf/",        csrf_token,        name="csrf-token",    ),    path(        "token/",        StaffTokenObtainPairView.as_view(),        name="staff-token",    ),    path(        "me/",        CurrentUserView.as_view(),        name="current-user",    ),    path(        "token/refresh/",        StaffTokenRefreshView.as_view(),        name="staff-token-refresh",    ),    path(        "logout/",        StaffLogoutView.as_view(),        name="staff-logout",    ),]
# ```

# Your main `config/urls.py` does not need to change.

# ## **7. Run migrations**

# Because we added the SimpleJWT blacklist application, run:

# ```
# python manage.py migrate
# ```

# Then verify:

# ```
# python manage.py check
# ```

# Expected:

# ```
# System check identified no issues (0 silenced).
# ```

# # **Stage 2 — Next.js frontend**

# Now we need to change the frontend because Django no longer returns JWT tokens in the response body. It sets them as HttpOnly cookies instead.

# ## **8. Update Axios configuration**

# Open `src/lib/axios.ts`:

# ```
# import axios from "axios";

# const rawBaseURL =
#   process.env.NEXT_PUBLIC_API_BASE_URL ??
#   "http://127.0.0.1:8000/api/v1";

# const baseURL = rawBaseURL.replace(/\/+$/, "");

# const api = axios.create({
#   baseURL,

#   headers: {
#     Accept: "application/json",
#     "Content-Type": "application/json",
#   },

#   timeout: 15000,

#   // Send cookies with cross-origin requests
#   withCredentials: true,

#   // Send the CSRF cookie as the X-CSRFToken header
#   withXSRFToken: true,
#   xsrfCookieName: "csrftoken",
#   xsrfHeaderName: "X-CSRFToken",
# });

# export default api;
# ```

# **What changed?**

# | Configuration     | Purpose                         |
# | ----------------- | ------------------------------- |
# | `withCredentials` | Sends authentication cookies    |
# | `withXSRFToken`   | Enables CSRF header handling    |
# | `xsrfCookieName`  | Identifies Django's CSRF cookie |
# | `xsrfHeaderName`  | Header Django checks for CSRF   |

# This assumes your installed Axios version supports `withXSRFToken` (Axios 1.6+).

# ## **9. Update your Login component**

# You no longer need to extract `accessToken` and `refreshToken` from `res.data`.

# Replace your current `handleSubmit` with:

# ```
# const handleSubmit = async (
#   e: React.FormEvent<HTMLFormElement>
# ) => {
#   e.preventDefault();

#   const result = loginSchema.safeParse({
#     username,
#     password,
#   });

#   if (!result.success) {
#     const fieldErrors: Partial<
#       Record<keyof LoginData, string>
#     > = {};

#     result.error.issues.forEach((issue) => {
#       const field = issue.path[0] as keyof LoginData;

#       if (!fieldErrors[field]) {
#         fieldErrors[field] = issue.message;
#       }
#     });

#     setError(fieldErrors);
#     return;
#   }

#   setError({});
#   setIsSubmitting(true);

#   try {
#     // 1. Initialize CSRF cookie
#     await api.get("/auth/csrf/");

#     // 2. Authenticate staff user
#     await api.post("/auth/token/", result.data);

#     // 3. Verify the authenticated session
#     const userResponse = await api.get("/auth/me/");

#     if (!userResponse.data.is_staff) {
#       throw new Error("Staff access is required.");
#     }

#     // 4. Successful login
#     toast.success("Login successful!");

#     // 5. Navigate to dashboard
#     router.replace("/dashboard");

#   } catch (error) {
#     console.error("Login error:", error);

#     if (axios.isAxiosError(error)) {
#       const message =
#         error.response?.data?.detail ??
#         error.response?.data?.message ??
#         "Unable to connect to the login server.";

#       toast.error(message);

#     } else if (error instanceof Error) {
#       toast.error(error.message);

#     } else {
#       toast.error("An unexpected error occurred.");
#     }

#   } finally {
#     setIsSubmitting(false);
#   }
# };
# ```

# Also update the password schema:

# ```
# password: z.string().min(1, "Password is required"),
# ```

# Your existing form UI can remain. Keep the corrected username and password error paragraphs.

# ## **10. Create the protected dashboard page**

# Create:

# `src/app/dashboard/page.tsx`

# ```
# "use client";

# import { useEffect, useState } from "react";
# import { useRouter } from "next/navigation";
# import axios from "axios";

# import api from "@/lib/axios";

# interface StaffUser {
#   id: number;
#   username: string;
#   email: string;
#   is_staff: boolean;
# }

# export default function Dashboard() {
#   const router = useRouter();

#   const [user, setUser] = useState<StaffUser | null>(null);
#   const [isLoading, setIsLoading] = useState(true);

#   useEffect(() => {
#     let active = true;

#     const checkAuthentication = async () => {
#       try {
#         // 1. Check current authenticated user
#         const response = await api.get("/auth/me/");

#         if (!active) return;

#         setUser(response.data);

#       } catch (error) {

#         if (!axios.isAxiosError(error)) {
#           if (active) {
#             router.replace("/login");
#           }
#           return;
#         }

#         // 2. Try refreshing an expired access token
#         if (error.response?.status === 401) {

#           try {
#             await api.post("/auth/token/refresh/");

#             // 3. Verify the new access token
#             const response = await api.get("/auth/me/");

#             if (!active) return;

#             setUser(response.data);

#           } catch {
#             if (active) {
#               router.replace("/login");
#             }
#           }

#         } else {
#           if (active) {
#             router.replace("/login");
#           }
#         }

#       } finally {
#         if (active) {
#           setIsLoading(false);
#         }
#       }
#     };

#     checkAuthentication();

#     return () => {
#       active = false;
#     };
#   }, [router]);

#   if (isLoading) {
#     return (
#       <main className="flex min-h-screen items-center justify-center">
#         <p>Verifying authentication...</p>
#       </main>
#     );
#   }

#   if (!user) {
#     return null;
#   }

#   return (
#     <main className="min-h-screen bg-zinc-100 p-8 dark:bg-black">

#       <div className="mx-auto max-w-5xl">

#         <h1 className="text-3xl font-black">
#           Dashboard
#         </h1>

#         <div className="mt-8 rounded-xl border border-amber-600 p-6">

#           <h2 className="text-xl font-bold">
#             Welcome, {user.username}!
#           </h2>

#           <p className="mt-3 text-zinc-600 dark:text-zinc-300">
#             You are successfully authenticated.
#           </p>

#           <div className="mt-5 space-y-2">

#             <p>
#               <strong>User ID:</strong> {user.id}
#             </p>

#             <p>
#               <strong>Email:</strong> {user.email || "Not provided"}
#             </p>

#             <p>
#               <strong>Staff access:</strong>{" "}
#               {user.is_staff ? "Enabled" : "Disabled"}
#             </p>

#           </div>

#         </div>

#       </div>

#     </main>
#   );
# }
# ```

# This page:

# 1. Checks whether the user has a valid access token.
# 2. Requests a new access token if the old one has expired.
# 3. Checks the user again.
# 4. Redirects unauthenticated users to `/login`.
# 5. Displays the authenticated staff member's information.

# This is a client-side navigation guard. The actual security boundary remains Django's permission checks on every protected API endpoint.

# ## **11. Create the logout button**

# Create:

# `src/components/auth/LogoutButton.tsx`

# ```
# "use client";

# import { useState } from "react";
# import { useRouter } from "next/navigation";
# import { toast } from "sonner";

# import api from "@/lib/axios";

# export default function LogoutButton() {
#   const router = useRouter();

#   const [isLoading, setIsLoading] = useState(false);

#   const handleLogout = async () => {
#     setIsLoading(true);

#     try {
#       // Ensure CSRF cookie is available
#       await api.get("/auth/csrf/");

#       // Logout from Django
#       await api.post("/auth/logout/");

#       toast.success("Logged out successfully.");

#       router.replace("/login");

#     } catch (error) {
#       console.error("Logout error:", error);

#       toast.error("Unable to complete logout.");

#     } finally {
#       setIsLoading(false);
#     }
#   };

#   return (
#     <button
#       type="button"
#       onClick={handleLogout}
#       disabled={isLoading}
#       className="rounded-lg bg-red-700 px-5 py-3 font-bold text-white transition hover:bg-red-800 disabled:opacity-50"
#     >
#       {isLoading ? "Logging out..." : "Logout"}
#     </button>
#   );
# }
# ```

# You can now import it into your dashboard:

# ```
# import LogoutButton from "@/components/auth/LogoutButton";
# ```

# Then render it:

# ```
# <LogoutButton />
# ```

# # **Stage 3 — Test the complete authentication system**

# ## **12. Check your Django configuration**

# Make sure `CorsMiddleware` is placed before `CommonMiddleware` in `MIDDLEWARE`:

# ```
# MIDDLEWARE = [    "django.middleware.security.SecurityMiddleware",    "corsheaders.middleware.CorsMiddleware",    "django.contrib.sessions.middleware.SessionMiddleware",    "django.middleware.common.CommonMiddleware",    "django.middleware.csrf.CsrfViewMiddleware",    "django.contrib.auth.middleware.AuthenticationMiddleware",    "django.contrib.messages.middleware.MessageMiddleware",    "django.middleware.clickjacking.XFrameOptionsMiddleware",]
# ```

# Check your local environment configuration:

# ```
# DEBUG=True

# ALLOWED_HOSTS=localhost,127.0.0.1

# CORS_ALLOWED_ORIGINS=http://127.0.0.1:3000

# CSRF_TRUSTED_ORIGINS=http://127.0.0.1:3000

# NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000/api/v1
# ```

# **Important:** Open your frontend at `http://127.0.0.1:3000`, not `http://localhost:3000`, when using this configuration. The frontend and API should use the same hostname so the browser can share the CSRF cookie correctly.

# For production, use HTTPS, secure cookies, and appropriately configured CORS, CSRF trusted origins, and cookie domains.

# ## **13. Start your backend**

# Run:

# ```
# python manage.py migrate
# ```

# Then:

# ```
# python manage.py check
# ```

# Start Django:

# ```
# python manage.py runserver
# ```

# Start Next.js in another terminal:

# ```
# npm run dev
# ```

# ## **14. Test the endpoints**

# Here is the testing sequence I recommend in Postman.

# | Step | Method | Endpoint                      | Expected result         |
# | ---- | ------ | ----------------------------- | ----------------------- |
# | 1    | GET    | `/api/v1/auth/csrf/`          | CSRF cookie initialized |
# | 2    | POST   | `/api/v1/auth/token/`         | Staff login successful  |
# | 3    | GET    | `/api/v1/auth/me/`            | Staff profile returned  |
# | 4    | POST   | `/api/v1/auth/token/refresh/` | New access cookie       |
# | 5    | POST   | `/api/v1/auth/logout/`        | Session ended           |
# | 6    | GET    | `/api/v1/auth/me/`            | 401 Unauthorized        |

# For Postman, preserve cookies between requests and send the CSRF token in the `X-CSRFToken` header for POST requests. You can use the `csrfToken` returned by the CSRF endpoint.

# Test three different cases:

# **Authentication test cases**

# **Superuser**

# Should succeed

# A superuser has `is_staff=True`.

# **Regular staff**

# Should succeed

# A user with `is_staff=True` and `is_superuser=False`.

# **Ordinary user**

# Should fail

# A user with `is_staff=False`.

# ## **15. One important security reminder**

# Your default REST Framework permission is currently `AllowAny`, so it is important to explicitly protect any dashboard-related API views:

# ```
# from rest_framework.permissions import IsAuthenticatedfrom apps.accounts.permissions import IsStaffUserpermission_classes = [    IsAuthenticated,    IsStaffUser,]
# ```

# Apply this to every endpoint that exposes or changes private dashboard information. Your public donation creation endpoint can remain public if that is intentional.

# Also, your TypeScript user interface should accommodate either integer or UUID user IDs:

# ```
# interface StaffUser {
#   id: number | string;
#   username: string;
#   email: string;
#   is_staff: boolean;
# }
# ```

# # **Final architecture**

# **Next.js Frontend**

# Login · Dashboard · Logout

# **Django Authentication**

# JWT · HttpOnly Cookies · CSRF · Refresh

# **Staff Authorization**

# IsAuthenticated + IsStaffUser

# **PostgreSQL**

# Users · Donations · Transactions

# **Our next milestone:** Once this implementation passes the tests, we can build the actual donation dashboard with authenticated donation statistics, donation records, payment status, and administrative controls.

# Start with the Django changes and run `python manage.py check`. Share any error output you encounter so we can correct it before moving to the next stage.