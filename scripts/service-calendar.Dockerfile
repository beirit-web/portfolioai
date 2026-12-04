# Build with the verified current service demo image supplied explicitly.
ARG SERVICE_BASE_IMAGE
FROM ${SERVICE_BASE_IMAGE}
COPY service-calendar.js service-calendar.css apply_service_calendar.py /tmp/calendar-demo/
RUN python /tmp/calendar-demo/apply_service_calendar.py && rm -r /tmp/calendar-demo
LABEL org.opencontainers.image.description="Restore the fictional, interactive service calendar"
