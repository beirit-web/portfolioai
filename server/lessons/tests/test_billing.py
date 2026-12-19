from datetime import timedelta
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings
from django.utils import timezone

from ..security import validate_private_upload
from ..models import Category, Feedback, Plan, QuizAnswer, QuizQuestion, Scene, SceneLine, Subscription, UserProfile, Vocabulary, WritingExercise

@override_settings(AUTH_PASSWORD_VALIDATORS=[])
class PremiumBillingTests(TestCase):
    def test_seeded_plans_exist(self):
        self.assertTrue(Plan.objects.filter(code="free", is_premium=False).exists())
        self.assertTrue(Plan.objects.filter(code="premium", is_premium=True).exists())

    def test_active_subscription_grants_premium_access(self):
        user = get_user_model().objects.create_user(username="subscriber", password="strong-pass-123")
        profile = UserProfile.objects.create(user=user)
        plan = Plan.objects.get(code="premium")
        Subscription.objects.create(
            user=user,
            plan=plan,
            status="active",
            current_period_start=timezone.now(),
            current_period_end=timezone.now() + timedelta(days=30),
        )

        self.assertTrue(profile.has_premium_access)

    def test_premium_route_requires_active_access(self):
        user = get_user_model().objects.create_user(username="freeuser", password="strong-pass-123")
        self.client.post(
            "/deutschlive/api/auth/login/",
            data={"username": user.username, "password": "strong-pass-123"},
            content_type="application/json",
        )

        denied = self.client.get("/deutschlive/api/premium/feature-preview/")
        self.assertEqual(denied.status_code, 402)

        plan = Plan.objects.get(code="premium")
        Subscription.objects.create(
            user=user,
            plan=plan,
            status="active",
            current_period_end=timezone.now() + timedelta(days=30),
        )
        allowed = self.client.get("/deutschlive/api/premium/feature-preview/")
        self.assertEqual(allowed.status_code, 200)

    def test_billing_endpoints_are_removed(self):
        user = get_user_model().objects.create_user(username="billinguser", password="strong-pass-123")
        self.client.post(
            "/deutschlive/api/auth/login/",
            data={"username": user.username, "password": "strong-pass-123"},
            content_type="application/json",
        )
        self.assertEqual(self.client.get("/deutschlive/api/billing/status/").status_code, 404)
        checkout = self.client.post(
            "/deutschlive/api/billing/checkout/", data={"planCode": "premium"}, content_type="application/json",
        )
        self.assertEqual(checkout.status_code, 404)
        self.assertFalse(Subscription.objects.filter(user=user).exists())

    def test_subscriptions_store_no_payment_provider_data(self):
        field_names = {field.name for field in Subscription._meta.get_fields()}
        self.assertFalse(field_names & {"provider", "provider_subscription_id"})
        self.assertFalse({field.name for field in Plan._meta.get_fields()} & {"stripe_price_id", "paypal_plan_id"})
