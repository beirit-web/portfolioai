# Overlay only the explicitly supplied, verified service image.
ARG SERVICE_BASE_IMAGE
FROM ${SERVICE_BASE_IMAGE}
# Gleiche Versionen wie server/requirements.lock (ein Test prüft das); das Basis-Image
# bringt ältere Pakete mit bekannten Sicherheitslücken mit.
ARG DJANGO_VERSION=5.2.20
ARG PILLOW_VERSION=13.0.0
ARG SQLPARSE_VERSION=0.6.1
USER root
RUN pip install --no-cache-dir "Django==${DJANGO_VERSION}" "pillow==${PILLOW_VERSION}" \
        "sqlparse==${SQLPARSE_VERSION}" \
    && pip check
COPY service_preparation/ /code/service_preparation/
COPY service_calendar/ /code/service_calendar/
COPY public/ /code/service_preparation/public/
COPY apply_service_preparation.py verify_service_image.py /tmp/
# verify_service_image.py liest die Liste der entfernten Reste aus dem Installer.
RUN python /tmp/apply_service_preparation.py \
    && chmod -R a+rX /code/service_preparation /code/service_calendar \
    && python -m unittest service_preparation.tests \
    && python /tmp/verify_service_image.py "${DJANGO_VERSION}" \
    && rm /tmp/apply_service_preparation.py /tmp/verify_service_image.py
LABEL org.opencontainers.image.description="Bilingual language-services preparation pages; existing administration preserved"
