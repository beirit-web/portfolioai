"""Views of the DeutschLive API, grouped by topic."""

from .account import (
    change_password,
    confirm_email,
    confirm_password_reset,
    csrf,
    delete_account,
    export_user_data,
    login_view,
    logout_view,
    me,
    register,
    request_password_reset,
    resend_email_confirmation,
    update_settings,
)
from .content import page_content, scenes, topics
from .feedback import security_admin_summary, submit_feedback
from .practice import (
    adaptive_scene_preview,
    ai_streaming_status,
    bot_reply,
    premium_feature_preview,
    realtime_status,
    writing_exercises,
)
from .progress import clear_learning_progress, dashboard, save_progress, save_vocabulary
from .quiz import save_quiz_attempt, topic_detail

__all__ = [
    "adaptive_scene_preview",
    "ai_streaming_status",
    "bot_reply",
    "change_password",
    "clear_learning_progress",
    "confirm_email",
    "confirm_password_reset",
    "csrf",
    "dashboard",
    "delete_account",
    "export_user_data",
    "login_view",
    "logout_view",
    "me",
    "page_content",
    "premium_feature_preview",
    "realtime_status",
    "register",
    "request_password_reset",
    "resend_email_confirmation",
    "save_progress",
    "save_quiz_attempt",
    "save_vocabulary",
    "scenes",
    "security_admin_summary",
    "submit_feedback",
    "topic_detail",
    "topics",
    "update_settings",
    "writing_exercises",
]
