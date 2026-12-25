import importlib
from types import SimpleNamespace

from django.apps import apps
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.contrib.contenttypes.models import ContentType
from django.db import connection
from django.test import TestCase, override_settings

from .. import models
from ..models import UserProfile


@override_settings(AUTH_PASSWORD_VALIDATORS=[])
class BillingRemovedTests(TestCase):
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

    def test_premium_tariffs_and_subscriptions_are_gone(self):
        self.assertFalse(hasattr(models, "Plan"))
        self.assertFalse(hasattr(models, "Subscription"))
        self.assertNotIn("premium_status", {field.name for field in UserProfile._meta.get_fields()})
        self.assertNotIn("is_premium", {field.name for field in models.Scene._meta.get_fields()})

    def test_migration_turns_premium_learners_into_learners(self):
        migration = importlib.import_module("lessons.migrations.0018_remove_premium")
        user = get_user_model().objects.create_user(username="former-premium", password="strong-pass-123")
        UserProfile.objects.create(user=user, role="premium")
        content_type = ContentType.objects.get_for_model(UserProfile)
        Permission.objects.create(codename="manage_premium_status", name="Old premium permission", content_type=content_type)

        migration.forwards(apps, SimpleNamespace(connection=connection))
        migration.forwards(apps, SimpleNamespace(connection=connection))

        self.assertEqual(UserProfile.objects.get(user=user).role, "learner")
        self.assertFalse(Permission.objects.filter(codename="manage_premium_status").exists())
