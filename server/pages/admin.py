"""Admin for portfolio projects, contact messages and demo accounts."""
import re

from django.contrib import admin
from django.contrib.staticfiles import finders
from django.shortcuts import get_object_or_404
from django.templatetags.static import static
from django.core.exceptions import PermissionDenied
from django.urls import path, reverse
from django.utils import timezone
from django.utils.html import format_html

from service_calendar.brand_mail import PORTFOLIO_BRAND
from service_calendar.reply_mail import Reply, reply_view
from .models import ChatMessage, ContactReply, Profile, Project, ZweiFaktor
from .zweifaktor import ZweiFaktorAdmin

CONTACT_FIELD = re.compile(r"^(Name|Betreff): (.*)$", re.M)
LOGO = "images/beirit-web-logo-180.png"


def contact_parts(message):
    """Name, subject and text of a message stored by the contact form."""
    fields = dict(CONTACT_FIELD.findall(message.text))
    head, separator, text = message.text.partition("\n\n")
    return fields.get("Name", "").strip(), fields.get("Betreff", "").strip(), (text if separator else message.text).strip()


def portfolio_logo():
    location = finders.find(LOGO)
    return open(location, "rb").read() if location else None

@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = (
        "sort_order",
        "title",
        "category",
        "status",
        "published",
        "featured",
        "live_link",
        "github_link",
        "updated_at",
    )
    list_display_links = ("title",)
    list_editable = ("sort_order", "published", "featured")
    list_filter = ("published", "featured", "status", "category")
    search_fields = ("title", "slug", "short_description", "description", "technologies", "category")
    prepopulated_fields = {"slug": ("title",)}
    readonly_fields = ("image_preview", "created_at", "updated_at")

    class Media:
        # Gestaltung der Bildvorschau; die CSP erlaubt keine style-Attribute.
        css = {"all": ("css/admin-projekte.css",)}
    ordering = ("sort_order", "title")
    list_per_page = 50
    fieldsets = (
        ("Basis", {
            "fields": (
                "title",
                "slug",
                "short_description",
                "description",
                "category",
                "status",
                "status_label",
            )
        }),
        ("Darstellung", {
            "fields": ("image", "image_url", "image_alt", "image_preview", "technologies", "features")
        }),
        ("Projektbeschreibung", {
            "fields": ("situation", "implementation", "result")
        }),
        ("Links", {
            "fields": ("live_url", "github_url")
        }),
        ("Veröffentlichung", {
            "fields": ("published", "featured", "sort_order", "created_at", "updated_at")
        }),
    )

    @admin.display(description="Vorschau")
    def image_preview(self, obj):
        image_url = obj.preview_image_url if obj else ""
        if not image_url:
            return "Kein Bild"
        return format_html(
            '<img src="{}" alt="" class="projekt-vorschau" />',
            image_url,
        )

    @admin.display(description="Live")
    def live_link(self, obj):
        if not obj.live_url:
            return "-"
        return format_html('<a href="{}" target="_blank" rel="noopener noreferrer">öffnen</a>', obj.live_url)

    @admin.display(description="GitHub")
    def github_link(self, obj):
        if not obj.github_url:
            return "-"
        return format_html('<a href="{}" target="_blank" rel="noopener noreferrer">öffnen</a>', obj.github_url)


class ContactReplyInline(admin.TabularInline):
    model = ContactReply
    extra = 0
    can_delete = False
    fields = ("sent_at", "subject", "body", "sent_by")
    readonly_fields = fields
    verbose_name_plural = "Gesendete Antworten"

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(ChatMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = ("contact_email", "lang", "handled", "created_at", "reply_button")
    list_filter = ("handled", "lang")
    search_fields = ("contact_email", "text")
    readonly_fields = ("reply_button", "created_at", "privacy_consent_at", "privacy_consent_version")
    fields = ("reply_button", "user", "contact_email", "lang", "text", "handled", "created_at", "privacy_consent_at", "privacy_consent_version")
    inlines = (ContactReplyInline,)

    @admin.display(description="Antworten")
    def reply_button(self, obj):
        if not obj.pk or not obj.contact_email:
            return "-"
        return format_html('<a class="button" href="{}">Per E-Mail antworten</a>',
                           reverse(f"{self.admin_site.name}:pages_chatmessage_reply", args=[obj.pk]))

    def get_urls(self):
        reply = path("<int:object_id>/reply/", self.admin_site.admin_view(self.reply), name="pages_chatmessage_reply")
        return [reply, *super().get_urls()]

    def reply(self, request, object_id):
        message = get_object_or_404(ChatMessage, pk=object_id)
        if not self.has_change_permission(request, message):
            raise PermissionDenied
        name, subject, text = contact_parts(message)
        answer = Reply(
            recipient=message.contact_email, name=name, lang=message.lang,
            default_subject=f"Re: {subject}" if subject else "Ihre Nachricht an Beirit Web",
            brand=PORTFOLIO_BRAND, received=timezone.localtime(message.created_at).strftime("%d.%m.%Y"),
            quote_rows=[("Betreff", subject)] if subject else [], quote_text=text,
            logo=portfolio_logo, logo_preview_url=static(LOGO),
        )

        def save(reply_subject, body):
            ContactReply.objects.create(message=message, subject=reply_subject, body=body, sent_by=request.user)
            message.handled = True
            message.save(update_fields=["handled"])

        return reply_view(self, request, message, answer, previous=message.replies.all(), save=save, original=text)


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "last_activity_at")
    fields = ("user", "last_activity_at", "session_generation", "privacy_consent_at", "privacy_consent_version", "privacy_consent_source")
    readonly_fields = ("last_activity_at", "session_generation")


admin.site.register(ZweiFaktor, ZweiFaktorAdmin)
