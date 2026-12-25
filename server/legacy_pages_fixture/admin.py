from django.contrib import admin

from .models import ChatMessage, ChatReply, UnavailableDay


@admin.register(ChatMessage)
class ChatMessageAdmin(admin.ModelAdmin):
    # Shaped like the service image's admin: a fieldset and its own list columns.
    list_display = ("created_at", "contact_email", "handled")
    readonly_fields = ("created_at",)
    fieldsets = (("Nachricht", {"fields": ("created_at", "handled", "lang", "user", "contact_email", "client_hash", "text")}),)


@admin.register(UnavailableDay)
class UnavailableDayAdmin(admin.ModelAdmin):
    list_display = ("date", "note")


@admin.register(ChatReply)
class ChatReplyAdmin(admin.ModelAdmin):
    list_display = ("created_at", "delivered")
