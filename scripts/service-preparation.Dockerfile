# Overlay only the explicitly supplied, verified service image.
ARG SERVICE_BASE_IMAGE
FROM ${SERVICE_BASE_IMAGE}
# Keep in step with server/requirements.lock; the base image ships Django 4.2.
ARG DJANGO_VERSION=5.2.19
USER root
RUN pip install --no-cache-dir "Django==${DJANGO_VERSION}" && pip check
COPY service_preparation/ /code/service_preparation/
COPY service_calendar/ /code/service_calendar/
COPY public/ /code/service_preparation/public/
COPY apply_service_preparation.py verify_service_image.py /tmp/
RUN python /tmp/apply_service_preparation.py \
    && rm /tmp/apply_service_preparation.py \
    && chmod -R a+rX /code/service_preparation /code/service_calendar \
    && python -m unittest service_preparation.tests \
    && python /tmp/verify_service_image.py "${DJANGO_VERSION}" \
    && rm /tmp/verify_service_image.py
LABEL org.opencontainers.image.description="Bilingual language-services preparation pages; existing administration preserved"
