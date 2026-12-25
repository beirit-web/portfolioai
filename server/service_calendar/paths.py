import re


def safe_admin_path(value):
    """Keep Django URL reversal safe, including legacy paths containing %g."""
    path = re.sub(r"[^a-zA-Z0-9_/-]", "-", str(value).strip().strip("/"))
    return (path or "admin") + "/"
