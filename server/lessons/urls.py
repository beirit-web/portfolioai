from django.urls import path

from . import views


urlpatterns = [
    path("auth/csrf/", views.csrf),
    path("auth/me/", views.me),
    path("auth/register/", views.register),
    path("auth/login/", views.login_view),
    path("auth/logout/", views.logout_view),
    path("auth/password-reset/", views.request_password_reset),
    path("auth/password-reset/confirm/", views.confirm_password_reset),
    path("auth/email/confirm/", views.confirm_email),
    path("auth/email/resend/", views.resend_email_confirmation),
    path("auth/change-password/", views.change_password),
    path("auth/delete-account/", views.delete_account),
    path("auth/export/", views.export_user_data),
    path("dashboard/", views.dashboard),
    path("dashboard/clear-progress/", views.clear_learning_progress),
    path("quiz-attempts/", views.save_quiz_attempt),
    path("progress/", views.save_progress),
    path("vocabulary/", views.save_vocabulary),
    path("writing/exercises/", views.writing_exercises),
    path("settings/", views.update_settings),
    path("feedback/", views.submit_feedback),
    path("topics/", views.topics),
    path("topics/<slug:topic_id>/", views.topic_detail),
    path("page/", views.page_content),
]
