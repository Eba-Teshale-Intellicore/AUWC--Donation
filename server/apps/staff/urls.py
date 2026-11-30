
from django.urls import path

from .views import StaffViewSet


staff_list = StaffViewSet.as_view({
    "get": "list",
    "post": "create",
})

staff_detail = StaffViewSet.as_view({
    "get": "retrieve",
    "put": "update",
    "patch": "partial_update",
    "delete": "destroy",
})


urlpatterns = [
    path(
        "",
        staff_list,
        name="staff-list",
    ),

    path(
        "<int:pk>/",
        staff_detail,
        name="staff-detail",
    ),
]
