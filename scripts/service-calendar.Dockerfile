# Build with the verified current service demo image supplied explicitly.
ARG SERVICE_BASE_IMAGE
FROM ${SERVICE_BASE_IMAGE}
COPY service-calendar.js service-calendar.css apply_service_calendar.py /tmp/calendar-demo/
COPY service_calendar/ /tmp/calendar-demo/service_calendar/
RUN python /tmp/calendar-demo/apply_service_calendar.py && rm -r /tmp/calendar-demo
RUN DJANGO_SETTINGS_MODULE=service_calendar.isolated_settings python -m django test service_calendar.checks --noinput
LABEL org.opencontainers.image.description="Private calendar management with public availability only"
