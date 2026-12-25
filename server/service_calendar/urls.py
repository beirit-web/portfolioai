from django.urls import path
from .sync import sync_appointments
from .views import availability, submit_request

urlpatterns = [path("", availability, name="calendar_availability")]
# Deployed behind service_preparation.middleware; mounted directly in isolated tests.
request_patterns = [path("", submit_request, name="calendar_request")]
sync_patterns = [path("", sync_appointments, name="calendar_sync")]
