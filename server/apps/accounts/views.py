from django.shortcuts import render
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
)
# Create your views here.

from .serializers import StaffTokenObtainPairSerializer

class StaffTokenObtainPairView(TokenObtainPairView):

    serializer_class = StaffTokenObtainPairSerializer