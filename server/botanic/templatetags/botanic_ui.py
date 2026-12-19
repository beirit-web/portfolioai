from django import template
from django.templatetags.static import static
from django.utils.html import escape, format_html
from django.utils.safestring import mark_safe

from botanic.i18n import page_text

register = template.Library()


@register.simple_tag
def botanic_icon(name):
    return format_html('<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href="{}#{}"></use></svg>',
                       static("botanic/icons.svg"), name)


@register.simple_tag(takes_context=True)
def t(context, source, count=None, **values):
    """Text in the page language; pages that set none stay German.

    Template literals count as safe, so the text is escaped explicitly ("&").
    Values such as plant names are escaped on their own and then put in place.
    """
    markers = {name: f"\0{index}\0" for index, name in enumerate(values)}
    text = escape(page_text(source, context.get("page_language", "de"), count=count, **markers))
    for name, marker in markers.items():
        text = text.replace(marker, escape(values[name]))
    return mark_safe(text)
