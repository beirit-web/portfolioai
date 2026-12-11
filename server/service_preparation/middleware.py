"""Integrate the public pages without changing the existing admin or database."""

from pathlib import Path
import os

from django.http import HttpResponse

from .site import PreparationSite


class PreparationMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response
        self.site = PreparationSite(Path(__file__).parent / "public")

    def __call__(self, request):
        result = self.site.response(request.path_info, request.method, request.META.get("QUERY_STRING", ""),
            origin=os.environ.get("SERVICE_PREPARATION_ORIGIN") or request.build_absolute_uri("/"))
        if result is None:
            return self.get_response(request)
        status, headers, body = result
        return HttpResponse(body, status=status, headers=headers)
