import os
import subprocess
import sys
import time
import json
import threading
import tempfile
import shutil
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest import TestCase
from unittest.mock import Mock, patch
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = Path(__file__).resolve().parents[1] / "scripts"
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))  # the scripts import each other by name

import manage  # noqa: E402
import server as bookmark_server  # noqa: E402
import settings  # noqa: E402
import updates  # noqa: E402


class RestartTests(TestCase):
    def test_windows_stamp_tracks_backend_content_and_skips_incomplete_copies(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(sys, "platform", "win32"):
            target = Path(folder)
            for script in SCRIPTS.glob("*.py"):
                shutil.copy2(script, target)
            with patch.object(settings, "SCRIPTS", target):
                original = settings.backend_stamp()
                self.assertTrue(original)
                script = target / "weather.py"
                script.touch()
                self.assertEqual(settings.backend_stamp(), original)
                script.write_bytes(script.read_bytes() + b"\n# new weather code\n")
                self.assertNotEqual(settings.backend_stamp(), original)
                script.unlink()
                self.assertIsNone(settings.backend_stamp())

    def test_windows_launcher_waits_for_same_installation_backend_and_page(self):
        old = {"version": manage.APP_VERSION, "installation": settings.installation_id(),
               "instance": "old", "can_restart": True, "bundle": "previous"}
        new = dict(old, instance="new", bundle="updated")
        with (patch.object(sys, "platform", "win32"), patch.object(settings, "backend_stamp", return_value="updated"),
              patch("http.client.HTTPConnection") as client, patch.object(manage.time, "sleep"),
              patch.object(manage, "page_ok", side_effect=[False, True]) as ready):
            response = client.return_value.getresponse.return_value
            response.status = 200
            response.read.side_effect = [json.dumps(item) for item in (
                old, {"ok": True}, {}, dict(new, installation="other"), dict(new, bundle="previous"), new, new)]
            manage.refresh_service(8767)
            self.assertEqual(ready.call_count, 2)
            calls = client.return_value.request.call_args_list
            self.assertEqual([call.args for call in calls if call.args[0] == "POST"],
                             [("POST", "/__bookmarks/restart")])

    def test_parallel_launch_waits_for_active_restart_and_times_out_without_another_post(self):
        service = {"version": manage.APP_VERSION, "installation": settings.installation_id(),
                   "instance": "old", "restarting": True, "can_restart": True, "bundle": "current"}
        with (patch.object(settings, "backend_stamp", return_value="current"),
              patch("http.client.HTTPConnection") as client, patch.object(manage.time, "sleep"),
              patch.object(manage.time, "monotonic", side_effect=[0, 1, 20])):
            response = client.return_value.getresponse.return_value
            response.status = 200
            response.read.return_value = json.dumps(service)
            with self.assertRaisesRegex(SystemExit, "重启超时"):
                manage.refresh_service(8767)
            self.assertEqual([call.args[0] for call in client.return_value.request.call_args_list], ["GET", "GET"])

    def test_restart_waits_for_active_sync_and_preference_writes(self):
        for lock in (bookmark_server.BOOKMARK_SYNC_LOCK, bookmark_server.preferences.LOCK):
            server = Mock()
            started = threading.Event()
            with patch.object(time, "sleep", side_effect=lambda _, signal=started: signal.set()):
                with lock:
                    worker = threading.Thread(target=bookmark_server.restart_after_update, args=(server,))
                    worker.start()
                    self.assertTrue(started.wait(2))
                    server.shutdown.assert_not_called()
                worker.join(timeout=2)
                server.shutdown.assert_called_once()

    def test_installed_version_reads_disk_without_executing_it(self):
        with patch.object(Path, "read_text", return_value='APP_VERSION = "v9.0.0"\nraise RuntimeError()'):
            self.assertEqual(updates.installed_version(), "v9.0.0")
        with patch.object(Path, "read_text", return_value="not a version"):
            with self.assertRaises(updates.UpdateError):
                updates.installed_version()

    def test_listener_is_closed_before_replacing_only_this_service(self):
        order = []
        server = Mock(restarting=True, installing=False)
        server.serve_forever.side_effect = lambda: order.append("serve")
        server.server_close.side_effect = lambda: order.append("close")
        with patch.object(sys, "platform", "darwin"), patch.object(bookmark_server, "BookmarkServer", return_value=server), patch.object(os, "execv", side_effect=lambda *args: order.append("exec")) as execute:
            bookmark_server.serve(8799)
        self.assertEqual(order, ["serve", "close", "exec"])
        # The replacement runs the real launcher script, wherever the service code lives.
        execute.assert_called_once_with(sys.executable, [
            sys.executable, "-X", "utf8", str(Path(manage.__file__).resolve()), "--serve", "8799",
        ])

    def test_windows_closes_listener_then_starts_hidden_replacement(self):
        order = []
        server = Mock(restarting=True, installing=False)
        server.server_close.side_effect = lambda: order.append("close")
        with patch.object(sys, "platform", "win32"), patch.object(bookmark_server, "BookmarkServer", return_value=server), patch.object(bookmark_server, "start_hidden_server", side_effect=lambda port: order.append(port)), patch.object(os, "execv") as execute:
            bookmark_server.serve(8799)
        self.assertEqual(order, ["close", 8799])
        execute.assert_not_called()

    def test_windows_spawn_keeps_space_paths_in_one_argument_and_hides_console(self):
        with patch.object(sys, "platform", "win32"), patch.object(settings, "MANAGE_SCRIPT", Path("D:/Bookmark demo/scripts/manage.py")), patch.object(subprocess, "Popen") as spawn, patch.object(subprocess, "CREATE_NO_WINDOW", 0x08000000, create=True):
            bookmark_server.start_hidden_server(8799)
        self.assertEqual(spawn.call_args.args[0][-3:], [str(Path("D:/Bookmark demo/scripts/manage.py")), "--serve", "8799"])
        self.assertEqual(spawn.call_args.kwargs["creationflags"], 0x08000000)

    def test_worker_only_stops_loop_and_does_not_replace_during_interpreter_exit(self):
        server = Mock()
        with patch.object(time, "sleep"), patch.object(os, "execv") as execute:
            bookmark_server.restart_after_update(server)
        server.shutdown.assert_called_once()
        server.server_close.assert_not_called()
        execute.assert_not_called()

    def test_duplicate_restart_requests_schedule_one_replacement(self):
        server = bookmark_server.BookmarkServer(("127.0.0.1", 0), bookmark_server.Handler)
        self.addCleanup(server.server_close)
        with patch.object(threading, "Thread") as worker:
            server.schedule_restart()
            server.schedule_restart()
        self.assertTrue(server.restarting)
        worker.assert_called_once_with(target=bookmark_server.restart_after_update, args=(server,), daemon=False)
        worker.return_value.start.assert_called_once()

    def test_simultaneous_clients_cannot_start_multiple_replacements(self):
        server = bookmark_server.BookmarkServer(("127.0.0.1", 0), bookmark_server.Handler)
        self.addCleanup(server.server_close)
        started = threading.Event()
        with patch.object(bookmark_server, "restart_after_update", side_effect=lambda _: started.set()) as restart:
            with ThreadPoolExecutor(max_workers=8) as clients:
                list(clients.map(lambda _: server.schedule_restart(), range(20)))
            self.assertTrue(started.wait(2))
            restart.assert_called_once_with(server)


class RestartHTTPTests(TestCase):
    def setUp(self):
        self.server = bookmark_server.BookmarkServer(("127.0.0.1", 0), bookmark_server.Handler)
        self.worker = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.worker.start()
        self.base = f"http://127.0.0.1:{self.server.server_port}"
        self.restart = patch.object(self.server, "schedule_restart")
        self.schedule = self.restart.start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.worker.join(timeout=2)
        self.restart.stop()

    def read_json(self, path):
        with urlopen(self.base + path, timeout=2) as response:
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            return json.load(response)

    def test_page_update_check_restarts_stale_backend_even_with_local_changes(self):
        with patch.object(updates, "installed_version", return_value="v9.0.0"), patch.object(updates, "repository_update_status") as git:
            result = self.read_json("/__update")
        self.assertTrue(result["restarting"])
        self.assertEqual(result["instance"], self.server.instance)
        self.assertEqual(result["version"], manage.APP_VERSION)
        self.schedule.assert_called_once()
        git.assert_not_called()

    def test_same_version_keeps_normal_update_check_without_restart(self):
        status = {"available": False, "version": manage.APP_VERSION}
        with patch.object(updates, "installed_version", return_value=manage.APP_VERSION), patch.object(updates, "repository_update_status", return_value=status):
            self.assertEqual(self.read_json("/__update"), status)
        self.schedule.assert_not_called()

    def test_changed_windows_backend_triggers_restart_on_refresh_even_at_same_version(self):
        self.server.bundle_stamp = "previous"
        with (patch.object(settings, "backend_stamp", return_value="updated"),
              patch.object(updates, "installed_version", return_value=manage.APP_VERSION)):
            self.assertTrue(self.read_json("/__update")["restarting"])
        self.schedule.assert_called_once()

    def test_service_readiness_has_instance_without_changing_legacy_health_response(self):
        result = self.read_json("/__service")
        self.assertEqual(result, {
            "version": manage.APP_VERSION, "instance": self.server.instance,
            "installation": settings.installation_id(),
            "can_restart": sys.platform in ("win32", "darwin"),
            **({"bundle": settings.backend_stamp()} if sys.platform == "win32" else {}),
        })
        with urlopen(self.base + "/__health", timeout=2) as response:
            self.assertEqual(response.read(), settings.HEALTH_RESPONSE)
        self.schedule.assert_not_called()

    def test_multiple_pages_share_one_healthy_service(self):
        with patch.object(updates, "installed_version", return_value=manage.APP_VERSION), patch.object(updates, "repository_update_status", return_value={"available": False}):
            def visit(_):
                self.read_json("/__update")
                return self.read_json("/__service")["instance"]
            with ThreadPoolExecutor(max_workers=6) as clients:
                instances = list(clients.map(visit, range(6)))
        self.assertEqual(set(instances), {self.server.instance})
        self.schedule.assert_not_called()

    def test_version_probe_error_does_not_restart(self):
        from urllib.error import HTTPError
        with patch.object(updates, "installed_version", side_effect=OSError("unreadable")):
            with self.assertRaises(HTTPError) as caught:
                self.read_json("/__update")
        with caught.exception as response:
            self.assertEqual(response.code, 503)
        self.schedule.assert_not_called()

    def test_certificate_error_is_exposed_without_restarting_service(self):
        from urllib.error import HTTPError
        with patch.object(updates, "repository_update_status", side_effect=updates.UpdateError("Gitee：证书验证失败", "certificate_error")):
            with self.assertRaises(HTTPError) as caught:
                self.read_json("/__update")
        self.assertEqual(caught.exception.code, 503)
        with caught.exception as response:
            result = json.load(response)
        self.assertEqual(result["error"], "certificate_error")
        self.assertIn("证书验证失败", result["reason"])
        self.schedule.assert_not_called()
