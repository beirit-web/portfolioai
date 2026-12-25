"""Start a fresh idle period whenever someone logs in, also in the administration.

The service backend logs users out after a period without activity and measures
it from the user's last activity. Only its own login page reset that time, so
the first admin login after a break ended at once and only a second one worked.
"""

from django.apps import apps
from django.contrib.auth.signals import user_logged_in


def start_idle_period(sender, request, user, **kwargs):
    if not apps.is_installed("pages"):
        return  # Without the service backend (isolated tests) there is no idle logout.
    try:
        from pages.auth_session import initialize_authenticated_session
    except ImportError:
        return
    if request is not None and hasattr(request, "session"):
        initialize_authenticated_session(request, user, reset_activity=True)


def connect():
    user_logged_in.connect(start_idle_period, dispatch_uid="service_calendar.start_idle_period")
