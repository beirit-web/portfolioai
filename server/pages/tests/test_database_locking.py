from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from django.conf import settings
from django.db import OperationalError
from django.db.utils import ConnectionHandler
from django.test import SimpleTestCase


class DatabaseLockingTests(SimpleTestCase):
    # Only guards the alias name; the test opens its own temporary database.
    databases = {"default"}

    def test_write_after_read_survives_a_simultaneous_request(self):
        """Deleting an account failed when the page reported activity meanwhile."""
        with TemporaryDirectory() as directory:
            database = {
                "ENGINE": settings.DATABASES["default"]["ENGINE"],
                "NAME": Path(directory) / "locking.sqlite3",
                "OPTIONS": settings.DATABASES["default"]["OPTIONS"],
            }
            first = ConnectionHandler({"default": database})["default"]
            problems = []

            def report_activity():
                other = ConnectionHandler({"default": database})["default"]
                try:
                    with other.cursor() as cursor:
                        cursor.execute("INSERT INTO example VALUES (2)")
                except OperationalError as error:
                    problems.append(error)
                finally:
                    other.close()

            activity = Thread(target=report_activity)
            try:
                with first.cursor() as cursor:
                    cursor.execute("CREATE TABLE example (id INTEGER)")
                    cursor.execute("INSERT INTO example VALUES (1)")
                    # What transaction.atomic() does; it only accepts configured databases.
                    first.set_autocommit(False, force_begin_transaction_with_broken_autocommit=True)
                    cursor.execute("SELECT id FROM example").fetchall()
                    activity.start()
                    activity.join(0.5)
                    cursor.execute("DELETE FROM example WHERE id = 1")
                    first.commit()
                    first.set_autocommit(True)
                    activity.join()
                    self.assertEqual(problems, [])
                    self.assertEqual(cursor.execute("SELECT id FROM example").fetchall(), [(2,)])
            finally:
                first.close()
