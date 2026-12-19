"""Check that the deployment stops in time; no test contacts GitHub or Fly."""

from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import deploy

SETTINGS = {
    "beirit-digital": {"url": "https://portfolio.example.test"},
    "coachingservice": {"url": "https://service.example.test", "base_image": "registry.example.test/app@sha256:0"},
}


class DeployTests(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.directory = Path(temporary.name)
        (self.directory / "deploy.json").write_text(json.dumps(SETTINGS))
        for app in SETTINGS:
            (self.directory / f"{app}.json").write_text(json.dumps({"app": app}))

    def main(self, *arguments):
        self.output = StringIO()
        with redirect_stdout(self.output), redirect_stderr(self.output):
            return deploy.main([*arguments, "--config", str(self.directory)])

    def test_other_apps_are_rejected(self):
        with self.assertRaises(SystemExit):
            self.main("another-app", "--yes")

    @patch("deploy.deploy")
    @patch("deploy.wait_for_ci")
    @patch("deploy.pushed_commit", return_value="a" * 40)
    def test_without_yes_only_the_plan_is_shown(self, _commit, wait, deployed):
        self.assertEqual(self.main("beirit-digital"), 0)
        wait.assert_not_called()
        deployed.assert_not_called()

    @patch("deploy.deploy")
    @patch("deploy.run", return_value="")
    @patch("deploy.wait_for_ci", side_effect=deploy.DeployError("GitHub ist nicht grün"))
    @patch("deploy.pushed_commit", return_value="a" * 40)
    def test_red_checks_stop_before_any_deployment(self, _commit, _wait, _run, deployed):
        self.assertEqual(self.main("beirit-digital", "coachingservice", "--yes"), 1)
        deployed.assert_not_called()
        self.assertIn("nicht grün", self.output.getvalue())

    def test_only_a_successful_run_counts_as_green(self):
        for conclusion in ("failure", "cancelled", "skipped"):
            runs = json.dumps([{"status": "completed", "conclusion": conclusion, "url": "https://example.test"}])
            with patch("deploy.run", return_value=runs), self.assertRaises(deploy.DeployError):
                deploy.wait_for_ci("a" * 40)
        waiting = json.dumps([{"status": "in_progress", "conclusion": "", "url": ""}])
        green = json.dumps([{"status": "completed", "conclusion": "success", "url": ""}])
        with patch("deploy.run", side_effect=["[]", waiting, green]) as run, patch("deploy.time.sleep"):
            deploy.wait_for_ci("a" * 40)
        self.assertEqual(run.call_count, 3)

    def test_unpushed_commits_and_other_repositories_are_rejected(self):
        for answers in (["git@example.test:other.git"], [deploy.REMOTE, "", "a" * 40, "b" * 40]):
            with patch("deploy.run", side_effect=answers), self.assertRaises(deploy.DeployError):
                deploy.pushed_commit("HEAD")

    def test_a_configuration_of_another_app_is_rejected(self):
        (self.directory / "coachingservice.json").write_text('{"app": "beirit-digital"}')
        with self.assertRaises(deploy.DeployError):
            deploy.read_settings(self.directory, ["coachingservice"])

    @patch("deploy.subprocess.run")
    def test_without_a_backup_nothing_is_deployed(self, process):
        for answers in (["[]"], ['[{"id": "example", "attached_machine_id": "1"}]', deploy.DeployError("Snapshot")]):
            with patch("deploy.run", side_effect=answers):
                problems = deploy.deploy("beirit-digital", self.directory, None, SETTINGS, None, self.directory / "log")
            self.assertEqual(len(problems), 1)
        process.assert_not_called()

    def test_verification_reports_errors_and_old_files(self):
        path, name = next(iter(deploy.APPS["beirit-digital"]["files"].items()))
        (self.directory / name).parent.mkdir(parents=True)
        (self.directory / name).write_bytes(b"new")

        def answer(url):
            return (500, b"") if url.endswith("/kontakt") else (200, b"old")

        with patch("deploy.fetch", side_effect=answer), patch("deploy.time.sleep"):
            problems = deploy.verify("beirit-digital", "https://example.test", self.directory)
        self.assertEqual(problems, ["beirit-digital/kontakt: Antwort 500",
                                    f"beirit-digital{path}: Inhalt ist nicht der neue Stand"])
        with patch("deploy.fetch", return_value=(200, b"new")):
            self.assertEqual(deploy.verify("beirit-digital", "https://example.test", self.directory), [])


if __name__ == "__main__":
    unittest.main()
