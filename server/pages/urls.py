from django.urls import path
from django.views.decorators.cache import never_cache
from django.views.generic import RedirectView

from lessons import views as lessons_views

from . import (
    contact_views, legal_views, portfolio_views, seo_views, session_views,
)
from .verification import AccountVerificationResendView
from .local_activation import example_mail
from .email_change import confirm_email_change
from .demo_views import language_services_demo

app_name = "pages"

urlpatterns = [
  path("favicon.ico", RedirectView.as_view(url="/static/images/beirit-web-favicon-mini.svg", permanent=True), name="favicon"),
  path("robots.txt", seo_views.robots_txt, name="robots_txt"),
  path(".well-known/security.txt", seo_views.security_txt, name="security_txt"),
  path("sitemap.xml", seo_views.sitemap_xml, name="sitemap_xml"),
  path("", portfolio_views.home, name="home"),
  path("demos/sprachdienstleistungen/", language_services_demo, name="language_services_demo"),
  path("vokabelbox/", portfolio_views.vokabelbox, name="vokabelbox"),
  path("vokabelbox", portfolio_views.vokabelbox, name="vokabelbox_no_slash"),
  path("leistungen", RedirectView.as_view(url="/kompetenzen", permanent=True), name="services_page_no_slash"),
  path("leistungen/", RedirectView.as_view(url="/kompetenzen", permanent=True), name="service_catalog"),
  path("kompetenzen", portfolio_views.home, name="skills_page_no_slash"),
  path("kompetenzen/", portfolio_views.home, name="skills_page"),
  path("referenzen", RedirectView.as_view(url="/#referenzen", permanent=False), name="references_redirect_no_slash"),
  path("referenzen/", RedirectView.as_view(url="/#referenzen", permanent=False), name="references_redirect"),
  path("referenzen/<slug:project_slug>", portfolio_views.home, name="reference_project_page_no_slash"),
  path("referenzen/<slug:project_slug>/", portfolio_views.home, name="reference_project_page"),
  path("projekte", portfolio_views.home, name="projects_page_no_slash"),
  path("projekte/", portfolio_views.home, name="projects_page"),
  path("projekte/<slug:project_slug>", portfolio_views.home, name="project_detail_page_no_slash"),
  path("projekte/<slug:project_slug>/", portfolio_views.home, name="project_detail_page"),
  path("preise", RedirectView.as_view(url="/projekte", permanent=True), name="pricing_page_no_slash"),
  path("preise/", RedirectView.as_view(url="/projekte", permanent=True), name="pricing_page"),
  path("zahlung", RedirectView.as_view(url="/projekte", permanent=False), name="payment_page_no_slash"),
  path("zahlung/", RedirectView.as_view(url="/projekte", permanent=False), name="payment_page"),
  path("zahlung/erfolg", RedirectView.as_view(url="/projekte", permanent=False), name="payment_success_page_no_slash"),
  path("zahlung/erfolg/", RedirectView.as_view(url="/projekte", permanent=False), name="payment_success_page"),
  path("zahlung/abbruch", RedirectView.as_view(url="/projekte", permanent=False), name="payment_cancel_page_no_slash"),
  path("zahlung/abbruch/", RedirectView.as_view(url="/projekte", permanent=False), name="payment_cancel_page"),
  path("ueber-mich", portfolio_views.home, name="about_page_no_slash"),
  path("ueber-mich/", portfolio_views.home, name="about_page"),
  path("kontakt", portfolio_views.home, name="contact_no_slash"),
  path("kontakt/", portfolio_views.home, name="contact"),
  path("faq", RedirectView.as_view(url="/kontakt", permanent=True), name="faq_page_no_slash"),
  path("faq/", RedirectView.as_view(url="/kontakt", permanent=True), name="faq_page"),
  path("login", RedirectView.as_view(pattern_name="pages:login", permanent=False, query_string=True), name="login_no_slash"),
  path("register", RedirectView.as_view(pattern_name="pages:register", permanent=False, query_string=True), name="register_no_slash"),
  path("weltfrauentag/", legal_views.womens_day, name="womens_day"),
  path("handbuch/", legal_views.manual, name="manual"),
  path("wetter", never_cache(portfolio_views.home), name="weather_no_slash"),
  path("wetter/", never_cache(portfolio_views.home), name="weather"),
  path("api/projects/", portfolio_views.projects_api, name="projects_api"),
  path("api/contact/", contact_views.contact_request_api, name="contact_request_api"),
  path("api/auth/login/", lessons_views.login_view, name="legacy_lessons_login"),
  path("api/feedback/", lessons_views.submit_feedback, name="legacy_lessons_feedback"),
  path("profil/", session_views.profile_page, name="profile"),
  path("account/email-change/<int:user_id>/<str:token>/", confirm_email_change, name="confirm_email_change"),
  path("rechtliches/", legal_views.legal, name="legal"),
  path("projektbedingungen", RedirectView.as_view(url="/projekte", permanent=True), name="project_terms"),
  path("projektbedingungen/", RedirectView.as_view(pattern_name="pages:project_terms", permanent=True), name="project_terms_slash_redirect"),
  path("lizenz/", RedirectView.as_view(pattern_name="pages:legal", permanent=True), name="license_redirect"),
  path("datenschutz/", legal_views.privacy, name="privacy"),
  path("impressum", legal_views.imprint, name="imprint"),
  path("impressum/", RedirectView.as_view(pattern_name="pages:imprint", permanent=True), name="imprint_slash_redirect"),
  path("dolmetscher/", RedirectView.as_view(url="/kompetenzen", permanent=True), name="interpreter_list"),
  path("register/", session_views.register, name="register"),
  path("examplemail", example_mail, name="example_mail"),
  path("examplemail/", example_mail, name="example_mail_slash"),
  path("email-bestaetigung/", AccountVerificationResendView.as_view(), name="verification_resend"),
  path("verify-email/<uidb64>/<token>/", session_views.verify_email, name="verify_email"),
  path("login/", session_views.login_view, name="login"),
  path("logout/", session_views.logout_view, name="logout"),
  path("api/session/status/", session_views.session_status_api, name="session_status"),
  path("api/session/activity/", session_views.session_activity_api, name="session_activity"),
  path("account/delete/", session_views.delete_account, name="delete_account"),
  path("spenden", legal_views.donate, name="donate_no_slash"),
  path("spenden/", legal_views.donate, name="donate"),
]
