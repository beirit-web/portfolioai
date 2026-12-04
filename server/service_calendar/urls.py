from django.urls import path
from .views import availability

urlpatterns = [path("", availability, name="calendar_availability")]
