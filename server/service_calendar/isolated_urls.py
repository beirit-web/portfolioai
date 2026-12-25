from django.contrib import admin
from django.urls import include, path
from .urls import request_patterns, sync_patterns
from .paths import safe_admin_path

urlpatterns = [
    path(safe_admin_path("demo%g-admin/"), admin.site.urls),
    path("api/calendar-availability/", include("service_calendar.urls")),
    path("api/calendar-request/", include(request_patterns)),
    path("api/calendar-sync/", include(sync_patterns)),
]
