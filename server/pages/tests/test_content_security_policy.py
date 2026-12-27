from html.parser import HTMLParser

from django.http import HttpResponse
from django.test import RequestFactory, SimpleTestCase, TestCase, override_settings

from config.middleware import SecurityHeadersMiddleware


class ScriptParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.inline_scripts = []
        self.style_blocks = []
        self.style_attributes = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "style":
            self.style_blocks.append(attrs)
        if "style" in attrs:
            self.style_attributes.append(tag)
        if tag == "script" and "src" not in attrs and attrs.get("type", "") not in (
            "application/json", "application/ld+json",
        ):
            self.inline_scripts.append(attrs)


class ContentSecurityPolicyMiddlewareTests(SimpleTestCase):
    @override_settings(
        CONTENT_SECURITY_POLICY="default-src 'self'; script-src 'self' 'nonce-{nonce}'; object-src 'none'",
        CONTENT_SECURITY_POLICY_ENFORCE=True,
        CONTENT_SECURITY_POLICY_PYSCRIPT_PATHS=("/static/portfolio/trainer-max/",),
    )
    def test_only_the_python_demo_may_run_pyscript(self):
        middleware = SecurityHeadersMiddleware(lambda request: HttpResponse("ok"))

        def script_sources(path):
            policy = middleware(RequestFactory().get(path))["Content-Security-Policy"]
            return next(part.split()[1:] for part in policy.split(";") if part.split()[0] == "script-src")

        demo = script_sources("/static/portfolio/trainer-max/index.html")
        self.assertEqual(demo[0], "'self'")
        self.assertIn("'wasm-unsafe-eval'", demo)
        self.assertIn("'unsafe-eval'", demo)
        for path in ("/", "/vertragsgenerator/", "/static/portfolio/trainer-maximal/",
                     "/admin/", "/static/portfolio/trainer-max"):
            with self.subTest(path=path):
                self.assertNotIn("unsafe-eval", " ".join(script_sources(path)))
        other = middleware(RequestFactory().get("/static/portfolio/trainer-max/"))["Content-Security-Policy"]
        self.assertIn("default-src 'self'", other)
        self.assertIn("object-src 'none'", other)

    @override_settings(
        CONTENT_SECURITY_POLICY="style-src 'self' 'nonce-{nonce}'; script-src 'self' 'nonce-{nonce}'",
        CONTENT_SECURITY_POLICY_ENFORCE=True,
        CONTENT_SECURITY_POLICY_PYSCRIPT_PATHS=("/static/portfolio/trainer-max/",),
    )
    def test_styles_need_the_nonce_except_in_the_python_demo(self):
        middleware = SecurityHeadersMiddleware(lambda request: HttpResponse("ok"))

        def style_sources(path):
            request = RequestFactory().get(path)
            policy = middleware(request)["Content-Security-Policy"]
            return request, next(part.split()[1:] for part in policy.split(";") if part.split()[0] == "style-src")

        request, sources = style_sources("/")
        self.assertEqual(sources, ["'self'", f"'nonce-{request.csp_nonce}'"])
        # PyScript und die Trainer-Seiten setzen Styles als Attribut; neben einer Nonce gälte 'unsafe-inline' nicht.
        _request, sources = style_sources("/static/portfolio/trainer-max/index.html")
        self.assertEqual(sources, ["'self'", "'unsafe-inline'"])

    @override_settings(
        CONTENT_SECURITY_POLICY="script-src 'self' 'nonce-{nonce}'; object-src 'none'",
        CONTENT_SECURITY_POLICY_ENFORCE=True,
    )
    def test_nonce_exists_before_render_and_is_fresh_for_every_response(self):
        def render(request):
            return HttpResponse(f'<script nonce="{request.csp_nonce}">trusted()</script>')

        middleware = SecurityHeadersMiddleware(render)
        nonces = set()
        for _ in range(2):
            request = RequestFactory().get("/")
            response = middleware(request)
            self.assertRegex(request.csp_nonce, r"^[A-Za-z0-9_-]{32}$")
            self.assertIn(f"'nonce-{request.csp_nonce}'", response["Content-Security-Policy"])
            self.assertIn(request.csp_nonce.encode(), response.content)
            self.assertNotIn("Content-Security-Policy-Report-Only", response)
            nonces.add(request.csp_nonce)
        self.assertEqual(len(nonces), 2)

    @override_settings(
        CONTENT_SECURITY_POLICY="script-src 'nonce-{nonce}'",
        CONTENT_SECURITY_POLICY_ENFORCE=False,
    )
    def test_view_policy_is_preserved_without_authorizing_untrusted_html(self):
        def render(request):
            response = HttpResponse("<script>untrusted()</script>")
            response["Content-Security-Policy-Report-Only"] = (
                "script-src 'nonce-{nonce}'; img-src https://images.example.com"
            )
            return response

        request = RequestFactory().get("/")
        response = SecurityHeadersMiddleware(render)(request)
        self.assertEqual(response.content, b"<script>untrusted()</script>")
        policy = response["Content-Security-Policy-Report-Only"]
        self.assertIn("https://images.example.com", policy)
        self.assertIn(f"'nonce-{request.csp_nonce}'", policy)
        self.assertNotIn("Content-Security-Policy", response)

    @override_settings(
        CONTENT_SECURITY_POLICY=(
            "script-src 'self' 'nonce-{nonce}'; object-src 'none'; "
            "require-trusted-types-for 'script'; trusted-types beirit-snow beirit-shop"
        ),
        CONTENT_SECURITY_POLICY_ENFORCE=True,
        CONTENT_SECURITY_POLICY_PYSCRIPT_PATHS=("/static/portfolio/trainer-max/",),
        ADMIN_URL="verwaltung-beispiel/",
    )
    def test_trusted_types_apply_everywhere_except_admin_and_pyscript(self):
        middleware = SecurityHeadersMiddleware(lambda request: HttpResponse("ok"))
        for path in ("/", "/botanic/wetter/", "/shop/", "/admin/"):
            with self.subTest(path=path):
                policy = middleware(RequestFactory().get(path))["Content-Security-Policy"]
                self.assertIn("require-trusted-types-for 'script'", policy)
                self.assertIn("trusted-types beirit-snow beirit-shop", policy)
        # Der Django-Admin und PyScript setzen fremden HTML-Text ein; dort fehlen nur die Trusted-Types-Regeln.
        for path in ("/verwaltung-beispiel/", "/verwaltung-beispiel/login/", "/static/portfolio/trainer-max/index.html"):
            with self.subTest(path=path):
                policy = middleware(RequestFactory().get(path))["Content-Security-Policy"]
                self.assertNotIn("trusted-types", policy)
                self.assertIn("object-src 'none'", policy)
                self.assertIn("script-src 'self' 'nonce-", policy)


@override_settings(CONTENT_SECURITY_POLICY_ENFORCE=True, SECURE_SSL_REDIRECT=False)
class ContentSecurityPolicyTemplateTests(TestCase):
    def test_templates_authorize_inline_scripts_with_the_response_nonce(self):
        for target in (
            "/", "/kontakt/", "/ueber-mich/", "/projekte/", "/login/", "/register/",
            "/impressum/", "/datenschutz/", "/rechtliches/", "/vertragsgenerator/",
            "/botanic/?tab=plants", "/botanic/wetter/", "/shop/",
            "/projekte/online-shop/", "/weltfrauentag/", "/handbuch/", "/deutschlive/",
        ):
            with self.subTest(target=target):
                response = self.client.get(target, follow=True)
                self.assertEqual(response.status_code, 200)
                policy = response["Content-Security-Policy"]
                nonce = response.wsgi_request.csp_nonce
                self.assertIn(f"'nonce-{nonce}'", policy)
                self.assertIn("script-src-attr 'none'", policy)
                self.assertIn("require-trusted-types-for 'script'", policy)
                script_directive = next(part.strip() for part in policy.split(";") if part.strip().startswith("script-src "))
                self.assertNotIn("'unsafe-inline'", script_directive)
                self.assertNotIn("'unsafe-eval'", script_directive)
                parser = ScriptParser()
                parser.feed(response.content.decode())
                for attrs in parser.inline_scripts:
                    self.assertEqual(attrs.get("nonce"), nonce)
                self.assertIn(f"style-src 'self' 'nonce-{nonce}';", policy)
                for attrs in parser.style_blocks:
                    self.assertEqual(attrs.get("nonce"), nonce)
                self.assertEqual(parser.style_attributes, [])
                if target.startswith("/botanic/"):
                    self.assertIn("https://static.inaturalist.org", policy)

    def test_error_and_maintenance_pages_authorize_their_styles_with_the_nonce(self):
        pages = [("/gibt-es-nicht/", {}, 404), ("/", {"MAINTENANCE_MODE": True}, 503)]
        for target, extra, status in pages:
            with self.subTest(target=target), self.settings(**extra):
                response = self.client.get(target)
                self.assertEqual(response.status_code, status)
                nonce = response.wsgi_request.csp_nonce
                self.assertIn(f"style-src 'self' 'nonce-{nonce}';", response["Content-Security-Policy"])
                parser = ScriptParser()
                parser.feed(response.content.decode())
                self.assertTrue(parser.style_blocks)
                for attrs in parser.style_blocks:
                    self.assertEqual(attrs.get("nonce"), nonce)
                self.assertEqual(parser.style_attributes, [])

    def test_phone_screenshots_bring_their_aspect_ratio_as_a_class(self):
        # Früher ein style-Attribut; die Klasse braucht eine Regel im eingebetteten CSS der Seite.
        response = self.client.get("/projekte/online-shop/", follow=True)
        self.assertContains(response, "portfolio-project-gallery__figure--ratio-390-764")
        self.assertContains(response, "figure--ratio-390-764{--portfolio-preview-ratio:390 / 764}")

    def test_the_manual_loads_its_scripts_from_a_file(self):
        # Die statische Seite hat keine Nonce; ihre Skripte kommen deshalb aus assets/js.
        response = self.client.get("/handbuch/")
        self.assertContains(response, '<script src="/static/js/handbuch.js"></script>', html=False)
        parser = ScriptParser()
        parser.feed(response.content.decode())
        self.assertEqual(parser.inline_scripts, [])

    @override_settings(CONTACT_RATE_LIMIT_COUNT=0)
    def test_the_contact_rate_limit_page_authorizes_its_styles(self):
        response = self.client.post("/kontakt/", {"name": "Beispiel"})
        self.assertEqual(response.status_code, 429)
        self.assertContains(response, "Zu viele Anfragen", status_code=429)
        nonce = response.wsgi_request.csp_nonce
        parser = ScriptParser()
        parser.feed(response.content.decode())
        self.assertTrue(parser.style_blocks)
        for attrs in parser.style_blocks:
            self.assertEqual(attrs.get("nonce"), nonce)
