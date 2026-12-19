"""Regression checks for keeping private files out of portfolio commits."""

import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
import unittest

from check_portfolio_data import ROOT, check_local_env, check_public_files, content_findings, sample_env_findings


class PublicEnvSampleTests(unittest.TestCase):
    def setUp(self):
        self.directory = TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.path = Path(self.directory.name) / ".env"

    def write_samples(self, text):
        self.path.write_text(text)
        self.path.with_name(".env.example").write_text(text)

    def test_matching_fake_samples_are_allowed(self):
        text = "SECRET_KEY=fake-local-secret\nMAIL_CLIENT_SECRET=\nCONTACT_EMAIL=demo@example.invalid\n"
        self.write_samples(text)
        self.assertEqual(sample_env_findings(self.path, text), [])

    def test_missing_template_is_rejected(self):
        text = "SECRET_KEY=fake-local-secret\n"
        self.path.write_text(text)
        self.assertTrue(sample_env_findings(self.path, text))

    def test_empty_env_without_template_is_rejected(self):
        self.path.write_text("")
        self.assertTrue(sample_env_findings(self.path, ""))

    def test_changed_env_is_rejected_even_with_fake_values(self):
        self.write_samples("SECRET_KEY=fake-original\n")
        text = "SECRET_KEY=fake-changed\n"
        self.path.write_text(text)
        self.assertTrue(sample_env_findings(self.path, text))

    def test_credential_is_rejected_when_both_files_match(self):
        text = "MAIL_CLIENT_SECRET=unmarked-private-value\n"
        self.write_samples(text)
        for path in (self.path, self.path.with_name(".env.example")):
            with self.subTest(path=path.name):
                self.assertTrue(sample_env_findings(path, text))

    def test_non_example_contact_is_rejected(self):
        text = "CONTACT_EMAIL=someone@company.invalid\n"
        self.write_samples(text)
        self.assertTrue(sample_env_findings(self.path, text))


class RepositoryProtectionTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.git_env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
        self.git("init", "--quiet")
        shutil.copyfile(ROOT / ".gitignore", self.root / ".gitignore")

    def git(self, *args):
        return subprocess.run(["git", *args], cwd=self.root, env=self.git_env,
                              capture_output=True, check=True)

    def write(self, name, data):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(data)
        return path

    def test_git_ignores_sensitive_paths_but_keeps_public_samples(self):
        private = [
            "server/cache.db", "server/cache.sqlite", "server/db.sqlite3-journal",
            "server/cache.db-wal", "server/cache.sqlite-shm", "server/backups/export.json",
            "server/db_backups/pending.partial", "server/private/contacts.csv",
            "server/client-data/export.csv", ".ssh/id_ed25519", "id_ed25519.pub",
            ".npmrc", ".pypirc", ".netrc", "credentials.json", "server/backup.zip",
            "server/backup.tar", "server/backup.tgz", "server/backup.7z",
            "frontend/test-results/state.json", "frontend/playwright-report/index.html",
            "frontend/playwright/.auth/user.json", ".git-archive/config",
            "venv/pyvenv.cfg", "server/.env.local", "server/.env.production", "server/.env.original",
        ]
        for name in private:
            with self.subTest(path=name):
                self.git("check-ignore", "--no-index", name)
                self.assertEqual(content_findings(name, b"binary\0data"), ["private runtime file"])
        for name in ["server/.env.example", "server/config/settings.py", "server/assets/images/eugen.png", "LICENSE"]:
            with self.subTest(public=name):
                result = subprocess.run(["git", "check-ignore", "--no-index", name], cwd=self.root,
                                        env=self.git_env, capture_output=True)
                self.assertEqual(result.returncode, 1)
                self.assertEqual(content_findings(name, b""), [])

    def test_index_rejects_secret_even_after_worktree_is_cleaned(self):
        token = "ghp_" + "A" * 36
        path = self.write("settings.txt", token)
        self.git("add", "settings.txt")
        path.write_text("fictional example")
        self.assertEqual(check_public_files(self.root)[0], [])
        failures, _ = check_public_files(self.root, staged=True)
        self.assertEqual(failures, [("settings.txt", "access token")])
        self.assertNotIn(token, repr(failures))

    def test_force_added_binary_is_rejected_even_when_deleted_locally(self):
        path = self.write("server/private/archive.db", "binary\0data")
        self.git("add", "-f", "server/private/archive.db")
        path.unlink()
        self.assertEqual(check_public_files(self.root, staged=True)[0],
                         [("server/private/archive.db", "private runtime file")])

    def test_index_compares_env_with_index_template(self):
        self.write(".env", "SECRET_KEY=fake-first\n")
        self.write(".env.example", "SECRET_KEY=fake-second\n")
        self.git("add", "-f", ".env", ".env.example")
        self.write(".env.example", "SECRET_KEY=fake-first\n")
        self.assertEqual(check_public_files(self.root)[0], [])
        self.assertTrue(check_public_files(self.root, staged=True)[0])
        self.git("add", ".env.example")
        self.assertEqual(check_public_files(self.root, staged=True)[0], [])

    def test_ignored_local_and_archived_env_values_are_checked(self):
        self.write("server/.env.local", "SECRET_KEY=fake-local\n")
        self.write("runtime/env-archive/.env", "SECRET_KEY=fake-archived\n")
        path = self.write("runtime/env-archive/.env.orig", "API_KEY=unmarked-private-value\n")
        self.assertEqual(check_public_files(self.root)[0], [])
        failures, count = check_local_env(self.root)
        self.assertEqual(count, 3)
        self.assertEqual(len(failures), 1)
        self.assertEqual(failures[0][0], "runtime/env-archive/.env.orig")
        path.write_text("API_KEY=\n")
        self.assertEqual(check_local_env(self.root)[0], [])

    def test_symlinks_are_rejected_without_reading_target(self):
        self.write("public.txt", "fake value")
        (self.root / "linked.txt").symlink_to("public.txt")
        self.git("add", "linked.txt")
        self.assertIn(("linked.txt", "unsupported link or submodule"), check_public_files(self.root)[0])
        self.assertIn(("linked.txt", "unsupported link or submodule"), check_public_files(self.root, staged=True)[0])

    def test_additional_token_and_key_formats_are_redacted(self):
        for prefix in ["AIza", "whsec_", "gho_", "github_pat_"]:
            with self.subTest(prefix=prefix):
                self.assertEqual(content_findings("settings.txt", (prefix + "A" * 36).encode()), ["access token"])
        key = "-----BEGIN " + "ENCRYPTED PRIVATE KEY-----"
        self.assertEqual(content_findings("settings.txt", key.encode()), ["private key"])

    def test_personal_contacts_are_blocked_but_third_party_notices_are_preserved(self):
        email = "person" + "@" + "mail-provider.com"
        for path in ["frontend/contact.jsx", "server/assets/app.js", "README.md"]:
            with self.subTest(path=path):
                findings = content_findings(path, email.encode())
                self.assertEqual(findings, ["nonfictional email address outside a license notice"])
                self.assertNotIn(email, repr(findings))
        for path in ["LICENSE", "docs/licenses/vendor.txt", "server/assets/vendor-LICENSE.txt"]:
            self.assertEqual(content_findings(path, email.encode()), [])
        for text in ["kontakt@example.com", "demo@company.invalid", "git@github.com:beirit-web/portfolioai.git"]:
            self.assertEqual(content_findings("README.md", text.encode()), [])
        # A decorator after an escaped tab in bundled Python source is no address; a real one after it still is.
        self.assertEqual(content_findings("vendor/core.js", b'"\\n\\t@title.setter\\n"'), [])
        self.assertEqual(
            content_findings("vendor/core.js", b'"\\t' + email.encode() + b'"'),
            ["nonfictional email address outside a license notice"],
        )

    def test_pre_commit_hook_checks_index_and_ignored_env(self):
        for name in ["scripts/check_portfolio_data.py", "scripts/git-hooks/pre-commit"]:
            destination = self.root / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(ROOT / name, destination)
        self.git("config", "core.hooksPath", "scripts/git-hooks")
        self.write("public.txt", "fake example")
        self.git("add", "public.txt")
        self.git("hook", "run", "pre-commit")
        self.write("public.txt", "AIza" + "A" * 36)
        self.git("add", "public.txt")
        self.write("public.txt", "fake example")
        with self.assertRaises(subprocess.CalledProcessError):
            self.git("hook", "run", "pre-commit")
        self.git("add", "public.txt")
        self.write("server/.env.local", "API_KEY=unmarked-private-value\n")
        with self.assertRaises(subprocess.CalledProcessError):
            self.git("hook", "run", "pre-commit")


if __name__ == "__main__":
    unittest.main()
