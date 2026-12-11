# Overlay only the explicitly supplied, verified service image.
ARG SERVICE_BASE_IMAGE
FROM ${SERVICE_BASE_IMAGE}
USER root
COPY service_preparation/ /code/service_preparation/
COPY public/ /code/service_preparation/public/
COPY apply_service_preparation.py /tmp/apply_service_preparation.py
RUN python /tmp/apply_service_preparation.py \
    && rm /tmp/apply_service_preparation.py \
    && chmod -R a+rX /code/service_preparation \
    && python -m unittest service_preparation.tests
LABEL org.opencontainers.image.description="Bilingual language-services preparation pages; existing administration preserved"
