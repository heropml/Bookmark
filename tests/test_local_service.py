import sys
import http.client
import json
import os
import tempfile
import threading
import time
from pathlib import Path
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import Mock, patch


ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = Path(__file__).resolve().parents[1] / "scripts"
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))  # the scripts import each other by name

import manage  # noqa: E402
import server as bookmark_server  # noqa: E402
import settings  # noqa: E402
import site_icons  # noqa: E402
import updates  # noqa: E402
import weather  # noqa: E402


class ServiceTestCase(TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.web = Path(folder.name) / "web"
        (self.web / "js").mkdir(parents=True)
        (self.web / "index.html").write_text("<html>书签</html>", encoding="utf-8")
        (self.web / "data.js").write_text('window.BOOKMARKS = [{"title": "private"}];', encoding="utf-8")
        (self.web / "js/app.js").write_text("render();", encoding="utf-8")
        self.window_state = Path(folder.name) / "window-state.json"
        for name, value in (("WEB_ROOT", self.web), ("WINDOW_STATE", self.window_state)):
            patcher = patch.object(settings, name, value)
            patcher.start()
            self.addCleanup(patcher.stop)
        self.server = bookmark_server.BookmarkServer(("127.0.0.1", 0), bookmark_server.Handler)
        worker = threading.Thread(target=self.server.serve_forever, daemon=True)
        worker.start()
        self.addCleanup(worker.join, 2)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        self.port = self.server.server_port
        self.page = f"http://127.0.0.1:{self.port}"

    def request(self, method, path, headers=None, body=None):
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=3)
        try:
            connection.request(method, path, body=body, headers={"Host": f"127.0.0.1:{self.port}", **(headers or {})})
            response = connection.getresponse()
            return response.status, dict(response.getheaders()), response.read()
        finally:
            connection.close()


class RequestOriginTests(ServiceTestCase):
    def test_other_host_names_cannot_read_private_bookmarks(self):
        # A rebinding attacker's page sends its own name as Host while reaching 127.0.0.1.
        for method in ("GET", "HEAD"):
            with self.subTest(method=method):
                status, _, body = self.request(method, "/data.js", {"Host": f"attacker.example:{self.port}"})
                self.assertEqual(status, 403)
                self.assertNotIn(b"private", body)
        for host in (f"127.0.0.1:{self.port}", f"localhost:{self.port}"):
            with self.subTest(host=host):
                status, _, body = self.request("GET", "/data.js", {"Host": host})
                self.assertEqual(status, 200)
                self.assertIn(b"private", body)

    def test_window_size_is_saved_only_from_this_page(self):
        body = json.dumps({"width": 800, "height": 600})
        for origin in ("https://evil.example", "null", None):
            with self.subTest(origin=origin):
                headers = {"Content-Type": "text/plain"} if origin is None else {"Origin": origin, "Content-Type": "text/plain"}
                status, _, _ = self.request("POST", "/__window_state", headers, body)
                self.assertEqual(status, 403)
        self.assertFalse(self.window_state.exists())
        status, _, _ = self.request("POST", "/__window_state", {"Origin": self.page, "Content-Type": "application/json"}, body)
        self.assertEqual(status, 204)
        self.assertEqual(json.loads(self.window_state.read_text(encoding="utf-8")), {"width": 800, "height": 600, "maximized": False})


class StaticRevalidationTests(ServiceTestCase):
    def test_unchanged_files_answer_not_modified(self):
        for path in ("/js/app.js", "/index.html", "/"):
            with self.subTest(path=path):
                status, headers, body = self.request("GET", path)
                self.assertEqual(status, 200)
                self.assertEqual(headers["Cache-Control"], "no-cache")
                self.assertTrue(body)
                status, headers, body = self.request("GET", path, {"If-None-Match": headers["ETag"]})
                self.assertEqual(status, 304)
                self.assertEqual(body, b"")

    def test_rewritten_file_is_sent_again_even_with_an_older_timestamp(self):
        script = self.web / "js/app.js"
        _, headers, _ = self.request("GET", "/js/app.js")
        stat = script.stat()
        # Installers can restore older timestamps; same size, so only the ETag notices the change.
        script.write_text("update();", encoding="utf-8")
        os.utime(script, ns=(stat.st_atime_ns, stat.st_mtime_ns - 5_000_000_000))
        status, headers, body = self.request("GET", "/js/app.js", {"If-None-Match": headers["ETag"]})
        self.assertEqual(status, 200)
        self.assertEqual(body, b"update();")

    def test_restart_capability_matches_supported_platform(self):
        for platform in ("darwin", "win32", "linux"):
            with self.subTest(platform=platform), patch.object(sys, "platform", platform):
                status, _, body = self.request("GET", "/__service")
                self.assertEqual(status, 200)
                self.assertEqual(json.loads(body)["can_restart"], platform in ("win32", "darwin"))

    def test_service_replies_stay_uncached(self):
        status, headers, _ = self.request("GET", "/__service")
        self.assertEqual(status, 200)
        self.assertEqual(headers["Cache-Control"], "no-store")
        self.assertNotIn("ETag", headers)


class UpdateCheckCacheTests(ServiceTestCase):
    def setUp(self):
        super().setUp()
        for name, kwargs in (("installed_version", {"return_value": manage.APP_VERSION}),
                             ("repository_update_status", {"return_value": {"available": False, "version": manage.APP_VERSION}})):
            patcher = patch.object(updates, name, **kwargs)
            mock = patcher.start()
            self.addCleanup(patcher.stop)
        self.check = mock

    def check_update(self, query="", headers=None):
        status, _, body = self.request("GET", "/__update" + query, headers)
        return status, json.loads(body)

    def test_pages_opened_together_share_one_check(self):
        for _ in range(3):
            self.assertEqual(self.check_update(), (200, {"available": False, "version": manage.APP_VERSION}))
        self.check.assert_called_once_with()
        with patch.object(updates, "UPDATE_CACHE_SECONDS", 0):
            self.check_update()
        self.assertEqual(self.check.call_count, 2)

    def test_only_this_page_can_ask_to_check_again(self):
        self.check_update()
        self.check_update("?refresh=1", {"Sec-Fetch-Site": "cross-site"})
        self.assertEqual(self.check.call_count, 1)
        self.check_update("?refresh=1", {"Sec-Fetch-Site": "same-origin"})
        self.assertEqual(self.check.call_count, 2)

    def test_failed_check_is_repeated_after_a_short_pause(self):
        self.check.side_effect = updates.UpdateError("Gitee：证书验证失败", "certificate_error")
        for _ in range(2):
            status, result = self.check_update()
            self.assertEqual(status, 503)
            self.assertEqual(result["error"], "certificate_error")
        self.check.assert_called_once_with()
        with patch.object(updates, "UPDATE_RETRY_SECONDS", 0):
            self.check_update()
        self.assertEqual(self.check.call_count, 2)

    def test_an_upgrade_attempt_makes_the_previous_check_stale(self):
        self.check_update()
        with patch.object(updates, "update_repository", return_value={"ok": True, "updated": False}):
            status, _, _ = self.request("POST", "/__update", {"Origin": self.page})
        self.assertEqual(status, 200)
        self.check_update()
        self.assertEqual(self.check.call_count, 2)


class CrossSiteTests(ServiceTestCase):
    def test_every_reply_forbids_embedding_by_other_sites(self):
        # <script src="http://127.0.0.1:8765/data.js"> on another site would otherwise read bookmarks.
        for path in ("/data.js", "/index.html", "/js/app.js", "/__service", "/missing.js"):
            with self.subTest(path=path):
                _, headers, _ = self.request("GET", path)
                self.assertEqual(headers["Cross-Origin-Resource-Policy"], "same-origin")

    def test_other_sites_cannot_fetch_or_embed_but_may_link_to_the_page(self):
        for site in ("cross-site", "same-site"):
            for path in ("/data.js", "/__service", "/__bookmarks/backups"):
                with self.subTest(site=site, path=path):
                    status, _, body = self.request("GET", path, {"Sec-Fetch-Site": site, "Sec-Fetch-Mode": "no-cors"})
                    self.assertEqual(status, 403)
                    self.assertNotIn(b"private", body)
            status, _, _ = self.request("HEAD", "/data.js", {"Sec-Fetch-Site": site, "Sec-Fetch-Mode": "no-cors"})
            self.assertEqual(status, 403)
        status, _, _ = self.request("GET", "/index.html", {"Sec-Fetch-Site": "cross-site", "Sec-Fetch-Mode": "navigate"})
        self.assertEqual(status, 200)
        for site in ("same-origin", "none"):
            status, _, body = self.request("GET", "/data.js", {"Sec-Fetch-Site": site})
            self.assertEqual(status, 200)
            self.assertIn(b"private", body)


class AssetCacheTests(ServiceTestCase):
    def setUp(self):
        super().setUp()
        (self.web / "css").mkdir()
        (self.web / "css/base.css").write_text("body{}", encoding="utf-8")
        (self.web / "index.html").write_text(
            '<html><link rel="stylesheet" href="css/base.css" /><script defer src="js/app.js"></script>'
            '<script src="js/missing.js"></script><img src="https://example.com/a.png"></html>', encoding="utf-8")

    def test_page_names_each_asset_by_its_current_version(self):
        status, headers, body = self.request("GET", "/")
        page = body.decode("utf-8")
        self.assertEqual(status, 200)
        self.assertEqual(headers["Cache-Control"], "no-cache")
        self.assertEqual(int(headers["Content-Length"]), len(body))
        stamp = settings.file_stamp(self.web / "js/app.js")
        self.assertIn(f'src="js/app.js?v={stamp}"', page)
        self.assertIn('href="css/base.css?v=', page)
        self.assertIn('src="js/missing.js"', page, "不存在的文件保持原地址")
        self.assertIn('src="https://example.com/a.png"', page)
        status, _, body = self.request("GET", "/", {"If-None-Match": headers["ETag"]})
        self.assertEqual((status, body), (304, b""))

    def test_stamped_assets_are_cached_for_good_and_changes_get_new_addresses(self):
        _, _, body = self.request("GET", "/index.html")
        stamp = settings.file_stamp(self.web / "js/app.js")
        status, headers, _ = self.request("GET", f"/js/app.js?v={stamp}")
        self.assertEqual(status, 200)
        self.assertEqual(headers["Cache-Control"], bookmark_server.IMMUTABLE_CACHE)
        for query in ("", "?v=old", "?v=" + stamp + "x"):
            with self.subTest(query=query):
                _, headers, _ = self.request("GET", "/js/app.js" + query)
                self.assertEqual(headers["Cache-Control"], "no-cache")
        _, before, _ = self.request("GET", "/index.html")
        (self.web / "js/app.js").write_text("changed();", encoding="utf-8")
        status, after, body = self.request("GET", "/index.html", {"If-None-Match": before["ETag"]})
        self.assertEqual(status, 200, "资源变化后页面也必须重新下载")
        self.assertIn(f'js/app.js?v={settings.file_stamp(self.web / "js/app.js")}', body.decode("utf-8"))

    def test_one_connection_serves_a_whole_page_load(self):
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=3)
        self.addCleanup(connection.close)
        for path in ("/index.html", "/css/base.css", "/js/app.js", "/data.js", "/__service"):
            with self.subTest(path=path):
                connection.request("GET", path, headers={"Host": f"127.0.0.1:{self.port}"})
                response = connection.getresponse()
                response.read()
                self.assertEqual(response.status, 200)
                self.assertFalse(response.will_close, "静态文件和接口应保持连接")

    def test_posts_close_their_connection(self):
        status, headers, _ = self.request("POST", "/__window_state", {"Origin": "https://evil.example"}, "x" * 50)
        self.assertEqual(status, 403)
        self.assertEqual(headers.get("Connection"), "close")


class FaviconTests(ServiceTestCase):
    def test_replacing_a_theme_icon_changes_its_url_version_and_page_etag(self):
        (self.web / "index.html").write_text("<html><!-- bookmark-preferences --></html>")
        icon = self.web / "icon-celadon.ico"
        icon.write_bytes(b"old")
        with patch("shortcut.ICON_DIR", self.web), patch.object(bookmark_server.preferences, "load", return_value={}):
            _, headers, page = self.request("GET", "/")
            self.assertIn(f'"celadon": "{settings.file_stamp(icon)}"'.encode(), page)
            icon.write_bytes(b"new artwork")
            status, _, updated = self.request("GET", "/", {"If-None-Match": headers["ETag"]})
            self.assertEqual(status, 200)
            self.assertIn(f'"celadon": "{settings.file_stamp(icon)}"'.encode(), updated)
            self.assertNotEqual(page, updated)

    def test_favicon_is_revalidated_instead_of_resent(self):
        icon = self.web / "icon.ico"
        icon.write_bytes(b"\0" * 2048)
        icons = SimpleNamespace(icon_path=lambda skin: icon)
        with patch.dict("sys.modules", {"shortcut": icons}):
            status, headers, body = self.request("GET", "/__favicon?skin=aurora")
            self.assertEqual((status, len(body)), (200, 2048))
            self.assertEqual(headers["Cache-Control"], "no-cache")
            status, _, body = self.request("GET", "/__favicon?skin=aurora", {"If-None-Match": headers["ETag"]})
        self.assertEqual((status, body), (304, b""))

    def test_preview_cache_tracks_both_size_and_icon_version(self):
        icon = ROOT / "assets/icons/icon-aurora.ico"
        url = "/__favicon?skin=aurora&v=" + settings.file_stamp(icon)
        with patch("shortcut.ICON_DIR", icon.parent):
            status, headers, original = self.request("GET", url)
            self.assertEqual((status, original), (200, icon.read_bytes()))
            self.assertEqual(headers["Cache-Control"], bookmark_server.IMMUTABLE_CACHE)
            for size in (128, 256):
                preview = f"{url}&preview={size}"
                status, headers, body = self.request("GET", preview, {"If-None-Match": headers["ETag"]})
                self.assertEqual((status, headers["Content-Type"]), (200, "image/png"))
                self.assertEqual(body[16:24], size.to_bytes(4, "big") * 2)
                self.assertLess(len(body), len(original))
                self.assertEqual(headers["Cache-Control"], bookmark_server.IMMUTABLE_CACHE)
                status, cached, body = self.request("GET", preview, {"If-None-Match": headers["ETag"]})
                self.assertEqual((status, cached["ETag"], body), (304, headers["ETag"], b""))
            _, stale, _ = self.request("GET", "/__favicon?skin=aurora&preview=128&v=old")
            self.assertEqual(stale["Cache-Control"], "no-cache")

    def test_legacy_icon_without_a_preview_frame_falls_back_to_ico(self):
        (self.web / "icon-aurora.ico").write_bytes(b"legacy")
        with patch("shortcut.ICON_DIR", self.web):
            status, headers, data = self.request("GET", "/__favicon?skin=aurora&preview=128")
        self.assertEqual((status, headers["Content-Type"], data), (200, "image/x-icon", b"legacy"))


class WeatherCacheTests(ServiceTestCase):
    def setUp(self):
        super().setUp()
        weather.WEATHER_CACHE.clear()
        self.addCleanup(weather.WEATHER_CACHE.clear)

    def test_tabs_opened_together_share_one_upstream_lookup(self):
        with patch.object(weather, "weather_from_uapis", return_value=(21.5, 0, "晴")) as upstream:
            for _ in range(3):
                status, headers, body = self.request("GET", "/__weather?city=%E6%9D%AD%E5%B7%9E")
                self.assertEqual(status, 200)
                self.assertEqual(json.loads(body)["current"], {"temperature_2m": 21.5, "weather_code": 0})
                self.assertEqual(headers["X-Weather-Source"], "uapis")
            self.assertEqual(upstream.call_count, 1)
            self.request("GET", "/__weather?city=%E5%AE%81%E6%B3%A2")
            self.assertEqual(upstream.call_count, 2, "不同城市各自查询")
            with patch.object(weather, "WEATHER_CACHE_SECONDS", 0):
                self.request("GET", "/__weather?city=%E6%9D%AD%E5%B7%9E")
            self.assertEqual(upstream.call_count, 3, "过期后重新查询")

    def test_failures_are_not_cached(self):
        with patch.object(weather, "weather_from_uapis", side_effect=OSError), \
                patch.object(weather, "weather_from_open_meteo", side_effect=OSError) as fallback:
            for _ in range(2):
                status, _, _ = self.request("GET", "/__weather?city=x")
                self.assertEqual(status, 502)
        self.assertEqual(fallback.call_count, 2)


class ShortcutIconTests(ServiceTestCase):
    def test_dock_only_publishes_valid_changes_from_the_packaged_homepage(self):
        with (patch.object(sys, "platform", "darwin"), patch.object(settings, "PACKAGED_APP", True),
              patch.object(settings, "DATA_DIR", self.web.parent), patch("shortcut.subprocess.run") as notify):
            path = settings.DATA_DIR / ".dock-skin"
            page = {"Origin": self.page}
            self.assertEqual(self.request("POST", "/__icon?skin=cyber", {"Origin": "https://evil.example"})[0], 403)
            self.assertEqual(self.request("POST", "/__icon?skin=../unknown", page)[0], 400)
            self.assertFalse(path.exists())
            for skin in ("cyber", "cyber", "snow"):
                self.assertEqual(self.request("POST", f"/__icon?skin={skin}", page)[0], 204)
                self.assertEqual(path.read_text(), skin)
            self.assertEqual(notify.call_count, 2)

    def icons(self, changed, state):
        def set_icon(skin):
            changed.append(skin)
            state[0] += 1
        return SimpleNamespace(set_icon=set_icon, shortcut_state=lambda: state[0])

    def test_repeating_the_same_skin_does_not_rewrite_the_shortcut(self):
        changed = []
        page = {"Origin": self.page}
        with patch.object(sys, "platform", "win32"), \
                patch.dict("sys.modules", {"shortcut": self.icons(changed, [0])}):
            for skin in ("cyber", "cyber", "snow", "snow", "cyber"):
                status, _, _ = self.request("POST", f"/__icon?skin={skin}", page)
                self.assertEqual(status, 204)
        self.assertEqual(changed, ["cyber", "snow", "cyber"])

    def test_shortcut_recreated_elsewhere_gets_the_icon_again(self):
        changed, state = [], [0]
        page = {"Origin": self.page}
        with patch.object(sys, "platform", "win32"), \
                patch.dict("sys.modules", {"shortcut": self.icons(changed, state)}):
            self.request("POST", "/__icon?skin=cyber", page)
            state[0] += 1  # e.g. the installer wrote a fresh shortcut with the default icon
            self.request("POST", "/__icon?skin=cyber", page)
        self.assertEqual(changed, ["cyber", "cyber"])


PNG = b"\x89PNG\r\n\x1a\n" + b"icon"


class SiteIconTests(ServiceTestCase):
    def setUp(self):
        super().setUp()
        self.icons = self.web.parent / "site-icons"
        for name, value in (("SITE_ICON_DIR", self.icons), ("SITE_ICON_PAUSED_UNTIL", 0.0), ("SITE_ICON_FAILURES", 0)):
            patcher = patch.object(site_icons, name, value)
            patcher.start()
            self.addCleanup(patcher.stop)
        self.addCleanup(self.finish_lookups)

    def get(self, host, headers=None):
        return self.request("GET", f"/__siteicon?host={host}", headers)

    def finish_lookups(self):
        for lookup in list(site_icons.SITE_ICON_PENDING.values()):
            lookup.join(3)

    def test_icon_is_fetched_once_then_served_from_disk(self):
        with patch.object(site_icons, "fetch_site_icon", return_value=PNG) as fetch:
            status, headers, body = self.get("github.com")
            again, _, _ = self.get("github.com")
        self.assertEqual((status, again, body), (200, 200, PNG))
        self.assertEqual(headers["Content-Type"], "image/png")
        self.assertEqual(headers["X-Content-Type-Options"], "nosniff")
        self.assertIn("max-age", headers["Cache-Control"])
        fetch.assert_called_once_with("github.com")
        with patch.object(site_icons, "fetch_site_icon", side_effect=OSError("offline")):
            status, _, body = self.get("github.com")
            self.assertEqual((status, body), (200, PNG), "cached icons show offline")
            self.assertEqual(self.get("github.com", {"If-None-Match": headers["ETag"]})[0], 304)

    def test_clearing_cache_resumes_paused_icon_fetches_immediately(self):
        site_icons.SITE_ICON_FAILURES = 2
        site_icons.SITE_ICON_PAUSED_UNTIL = time.monotonic() + 600
        site_icons.manage_cache()
        self.assertEqual(site_icons.SITE_ICON_FAILURES, 2)
        self.assertGreater(site_icons.SITE_ICON_PAUSED_UNTIL, time.monotonic())
        site_icons.manage_cache(clear=True)
        self.assertEqual(site_icons.SITE_ICON_FAILURES, 0)
        self.assertEqual(site_icons.SITE_ICON_PAUSED_UNTIL, 0.0)
        with patch.object(site_icons, "fetch_site_icon", return_value=PNG) as fetch:
            self.assertEqual(self.get("github.com")[2], PNG)
            fetch.assert_called_once_with("github.com")

    def test_sites_without_icons_keep_their_letter_and_are_not_asked_again_soon(self):
        with patch.object(site_icons, "fetch_site_icon", return_value=None) as fetch:
            self.assertEqual(self.get("no-icon.example")[0], 404)
            self.assertEqual(self.get("no-icon.example")[0], 404)
        fetch.assert_called_once()

    def test_one_slow_site_does_not_pause_the_others(self):
        with patch.object(site_icons, "fetch_site_icon", side_effect=OSError("timed out")):
            self.assertEqual(self.get("slow.example")[0], 502)
        with patch.object(site_icons, "fetch_site_icon", return_value=PNG):
            self.assertEqual(self.get("other.example")[0], 200)

    def test_unreachable_services_are_left_alone_for_a_while(self):
        with patch.object(site_icons, "fetch_site_icon", side_effect=OSError("offline")):
            for host in ("a.example", "b.example", "example.com"):
                self.assertEqual(self.get(host)[0], 502)
        with patch.object(site_icons, "fetch_site_icon", return_value=PNG) as fetch:
            # Blocked networks must not make every later card wait for timeouts again.
            self.assertEqual(self.get("example.com")[0], 502)
            self.assertEqual(self.get("other.example")[0], 502)
            fetch.assert_not_called()
            site_icons.SITE_ICON_PAUSED_UNTIL = 0.0  # the pause is over
            self.assertEqual(self.get("example.com")[0], 200)

    def test_slow_lookup_keeps_the_letter_now_and_shows_the_icon_next_time(self):
        def slow(host):
            time.sleep(0.5)
            return PNG

        with patch.object(site_icons, "SITE_ICON_WAIT_SECONDS", 0.05), \
                patch.object(site_icons, "fetch_site_icon", side_effect=slow) as fetch:
            started = time.monotonic()
            status, _, _ = self.get("example.com")
            self.assertEqual(status, 502)
            self.assertLess(time.monotonic() - started, 0.4, "the connection is not held for the lookup")
            self.assertEqual(self.get("example.com")[0], 502)
            self.finish_lookups()
            self.assertEqual(self.get("example.com")[2], PNG)
        fetch.assert_called_once()

    def test_queued_lookup_stops_when_services_pause_and_can_retry_later(self):
        queued = threading.Event()
        released = threading.Event()
        waiters = threading.BoundedSemaphore(1)
        waiters.acquire()

        def wait_for_slot():
            queued.set()
            released.wait(3)

        with patch.object(site_icons, "SITE_ICON_WAITERS", waiters), \
                patch.object(site_icons, "SITE_ICON_FETCHES") as slots, \
                patch("urllib.request.urlopen", side_effect=OSError("offline")) as urlopen:
            slots.__enter__.side_effect = wait_for_slot
            try:
                self.assertEqual(self.get("queued.example")[0], 502)
                self.assertTrue(queued.wait(1), "the lookup is waiting for an upstream slot")
                paused_until = time.monotonic() + site_icons.SITE_ICON_PAUSE_SECONDS
                site_icons.SITE_ICON_PAUSED_UNTIL = paused_until
            finally:
                released.set()
                self.finish_lookups()
            urlopen.assert_not_called()
            self.assertFalse(site_icons.SITE_ICON_PENDING)
            self.assertEqual(site_icons.SITE_ICON_FAILURES, 0, "a cancelled lookup is not another network failure")
            self.assertEqual(site_icons.SITE_ICON_PAUSED_UNTIL, paused_until)
            self.assertFalse(self.icons.exists(), "a pause must not cache a missing icon")

        site_icons.SITE_ICON_PAUSED_UNTIL = 0.0
        with patch.object(site_icons, "fetch_site_icon", return_value=PNG) as fetch:
            self.assertEqual(self.get("queued.example")[0], 200)
        fetch.assert_called_once_with("queued.example")

    def test_pause_also_stops_a_lookup_before_its_fallback_source(self):
        from urllib.error import URLError

        def pause(request, timeout):
            site_icons.SITE_ICON_PAUSED_UNTIL = time.monotonic() + site_icons.SITE_ICON_PAUSE_SECONDS
            raise URLError("offline")

        with patch("urllib.request.urlopen", side_effect=pause) as urlopen:
            with self.assertRaises(OSError):
                site_icons.fetch_site_icon("example.com")
        self.assertEqual(urlopen.call_count, 1, "the fallback must respect the pause too")

    def test_only_a_few_requests_wait_so_other_requests_are_not_held_up(self):
        def slow(host):
            time.sleep(0.5)
            return PNG

        waiters = threading.BoundedSemaphore(1)
        waiters.acquire()  # another icon request is already waiting
        with patch.object(site_icons, "SITE_ICON_WAITERS", waiters), patch.object(site_icons, "SITE_ICON_WAIT_SECONDS", 5), \
                patch.object(site_icons, "fetch_site_icon", side_effect=slow):
            started = time.monotonic()
            self.assertEqual(self.get("example.com")[0], 502)
            self.assertLess(time.monotonic() - started, 0.4)
            self.finish_lookups()
            self.assertEqual(self.get("example.com")[0], 200)

    def test_stale_icon_is_refreshed_and_kept_when_the_refresh_fails(self):
        with patch.object(site_icons, "fetch_site_icon", return_value=PNG):
            self.get("example.com")
        icon = next(self.icons.iterdir())
        os.utime(icon, (1, 1))
        newer = PNG + b"2"
        with patch.object(site_icons, "fetch_site_icon", return_value=newer):
            self.assertEqual(self.get("example.com")[2], PNG, "the old icon shows while refreshing")
            self.finish_lookups()
            self.assertEqual(self.get("example.com")[2], newer)
        os.utime(icon, (1, 1))
        with patch.object(site_icons, "fetch_site_icon", return_value=None):
            self.assertEqual(self.get("example.com")[2], newer)
            self.finish_lookups()
        self.assertEqual(self.get("example.com")[2], newer)
        os.utime(icon, (1, 1))
        with patch.object(site_icons, "fetch_site_icon", side_effect=OSError("offline")):
            self.assertEqual(self.get("example.com")[2], newer, "offline keeps the old icon")

    def test_local_addresses_and_odd_names_never_reach_icon_services(self):
        with patch.object(site_icons, "fetch_site_icon") as fetch:
            for host in ("192.168.1.1", "10.0.0.2:8080", "%5B%3A%3A1%5D", "nas.local", "router", "",
                         "a%2Fb.example", "x.example%20y", "printer.lan"):
                with self.subTest(host=host):
                    self.assertEqual(self.get(host)[0], 404)
        fetch.assert_not_called()

    def test_international_and_port_hosts_are_normalized(self):
        self.assertEqual(site_icons.site_icon_host("例子.测试"), "xn--fsqu00a.xn--0zwm56d")
        self.assertEqual(site_icons.site_icon_host("Example.COM:8443"), "example.com:8443")
        self.assertEqual(site_icons.site_icon_host("example.com."), "example.com")

    def test_only_raster_images_are_kept(self):
        self.assertIsNone(site_icons.site_icon_type(b"<svg onload='alert(1)'/>"))
        self.assertIsNone(site_icons.site_icon_type(b"<!doctype html>"))
        self.assertEqual(site_icons.site_icon_type(b"\x00\x00\x01\x00rest"), "image/x-icon")

    def test_fetch_tries_the_second_service_and_tells_no_icon_from_offline(self):
        from urllib.error import HTTPError, URLError

        def missing(request, timeout):
            raise HTTPError(request.full_url, 404, "Not Found", {}, None)

        with patch("urllib.request.urlopen", side_effect=missing):
            self.assertIsNone(site_icons.fetch_site_icon("example.com"))
        with patch("urllib.request.urlopen", side_effect=URLError("offline")):
            with self.assertRaises(OSError):
                site_icons.fetch_site_icon("example.com")

        class Response:
            def __init__(self, data):
                self.data = data
            def __enter__(self):
                return self
            def __exit__(self, *exc):
                return False
            def read(self, limit):
                return self.data[:limit]

        answers = iter([Response(b"<svg/>"), Response(PNG)])
        with patch("urllib.request.urlopen", side_effect=lambda request, timeout: next(answers)) as urlopen:
            self.assertEqual(site_icons.fetch_site_icon("example.com"), PNG)
        self.assertIn("duckduckgo", urlopen.call_args.args[0].full_url)


class StartupTests(TestCase):
    def test_starting_the_service_does_not_wait_for_reverse_dns(self):
        # Reverse DNS for 127.0.0.1 can take many seconds; the service must listen without it.
        with patch("socket.getfqdn", side_effect=AssertionError("reverse DNS lookup")):
            server = bookmark_server.BookmarkServer(("127.0.0.1", 0), bookmark_server.Handler)
        self.addCleanup(server.server_close)
        self.assertEqual(server.server_name, "127.0.0.1")
        self.assertEqual(server.server_port, server.server_address[1])
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        self.addCleanup(worker.join, 2)
        self.addCleanup(server.shutdown)
        connection = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=3)
        self.addCleanup(connection.close)
        connection.request("GET", "/__service", headers={"Host": f"127.0.0.1:{server.server_port}"})
        self.assertEqual(connection.getresponse().status, 200)


class LibraryToolsTests(ServiceTestCase):
    def post(self, action, data):
        headers = {"Origin": self.page, "X-Bookmark-Sync": "1", "Content-Type": "application/json"}
        status, _, body = self.request("POST", "/__bookmarks/" + action, headers, json.dumps(data))
        return status, json.loads(body)

    def test_import_only_installs_the_reviewed_snapshot_once(self):
        store = bookmark_server.bookmark_store
        sync = bookmark_server.browser_sync
        old = '<DL><DT><A HREF="https://a.example/">A</A><DT><A HREF="https://b.example/">B</A></DL>'
        new = ('<DL><DT><H3>开发</H3><DL><DT><A HREF="https://a.example/">A</A>'
               '<DT><A HREF="https://c.example/">C</A><DT><A HREF="https://c.example/">C</A></DL></DL>')
        source = self.web.parent / "bookmarks.html"
        source.write_text(old, encoding="utf-8")
        with (patch.object(settings, "SRC", source), patch.object(sync, "supported_sync_browsers", return_value=["html"]),
              patch.object(sync, "preview_source", return_value=new) as read, patch.object(store, "backup_bookmarks"),
              patch.object(settings, "DATA_JS", self.web / "data.js")):
            status, result = self.post("preview", {"browser": "html"})
            self.assertEqual(status, 200)
            self.assertEqual(result["dropped"], 1)
            self.assertEqual([len(result["changes"][key]) for key in ("added", "removed", "moved")], [1, 1, 1])
            self.assertEqual(source.read_text(encoding="utf-8"), old)
            request = {"browser": "html", "confirmed": True, "token": result["token"]}
            self.assertEqual(self.post("sync", {**request, "token": "expired"})[0], 409)
            self.assertEqual(self.post("sync", request)[0], 200)
            self.assertEqual(self.post("sync", request)[0], 409)
            self.assertEqual(source.read_text(encoding="utf-8"), new)
            self.assertEqual(len(self.post("tools", {"action": "duplicates"})[1]["extra"]), 1)
            read.assert_called_once()

    def test_preview_detects_same_size_replacement_with_preserved_timestamp(self):
        store, sync = bookmark_server.bookmark_store, bookmark_server.browser_sync
        source = self.web.parent / "bookmarks.html"
        def export(name):
            return f'<a href="https://example.org/{name}">{name}</a>'
        with (patch.object(settings, "SRC", source), patch.object(settings, "DATA_JS", self.web / "data.js"),
              patch.object(sync, "supported_sync_browsers", return_value=["html"]),
              patch.object(sync, "preview_source", return_value=export("C"))):
            source.write_text(export("A"), encoding="utf-8")
            stamp = source.stat()
            self.assertEqual(store.source_items()[0]["title"], "A")
            _, first = self.post("preview", {"browser": "html"})
            source.write_text(export("B"), encoding="utf-8")
            os.utime(source, ns=(stamp.st_atime_ns, stamp.st_mtime_ns))
            request = {"browser": "html", "confirmed": True, "token": first["token"]}
            self.assertEqual(self.post("sync", request)[0], 409)
            self.assertEqual(source.read_text(encoding="utf-8"), export("B"))
            _, second = self.post("preview", {"browser": "html"})
            self.assertEqual(second["changes"]["removed"][0]["title"], "B")
            self.assertEqual(store.source_items()[0]["title"], "B")
            self.assertEqual(self.post("sync", {**request, "token": second["token"]})[0], 200)

    def test_preview_with_corrupt_source_preserves_bytes_and_other_backups(self):
        store = bookmark_server.bookmark_store
        sync = bookmark_server.browser_sync
        source = self.web.parent / "bookmarks.html"
        data = self.web / "data.js"
        new = '<a href="https://new.example/">New</a>' * 2
        with (patch.object(settings, "SRC", source), patch.object(settings, "DATA_JS", data),
              patch.object(sync, "supported_sync_browsers", return_value=["html"]),
              patch.object(sync, "preview_source", return_value=new) as read):
            source.write_bytes(b'<a href="https://old.example/">Old</a>')
            store.backup_bookmarks()
            source.write_bytes(b"\xff")
            status, result = self.post("preview", {"browser": "html"})
            self.assertEqual(status, 200)
            self.assertEqual([item["title"] for item in result["incoming"]], ["New"])
            self.assertEqual(result["dropped"], 1)
            self.assertEqual(source.read_bytes(), b"\xff")
            self.assertIn(b"private", data.read_bytes())
            self.assertEqual(len(store.backup_files()), 1)
            request = {"browser": "html", "confirmed": True, "token": result["token"]}
            source.write_bytes(b"\xfe\xff")
            self.assertEqual(self.post("sync", request)[0], 409)
            read.return_value = "<html></html>"
            self.assertEqual(self.post("preview", {"browser": "html"})[0], 422)
            read.return_value = new
            request["token"] = self.post("preview", {"browser": "html"})[1]["token"]
            self.assertEqual(self.post("sync", request)[0], 200)
            self.assertEqual(source.read_text(encoding="utf-8"), new)
            self.assertEqual(data.read_bytes().count(b"new.example/"), 1)
            self.assertIn(b"\xfe\xff", [path.read_bytes() for path in store.backup_files()])
            self.assertEqual([backup["count"] for backup in store.bookmark_backups()], [1])

    def test_broken_log_pipe_does_not_turn_successful_sync_into_a_network_error(self):
        sync = bookmark_server.browser_sync
        source = self.web.parent / "bookmarks.html"
        source.write_bytes(b'<a href="https://old.example/">Old</a>')
        with (patch.object(settings, "SRC", source), patch.object(settings, "DATA_JS", self.web / "data.js"),
              patch.object(sync, "supported_sync_browsers", return_value=["html"]),
              patch.object(sync, "preview_source", return_value='<a href="https://new.example/">New</a>')):
            _, result = self.post("preview", {"browser": "html"})
            with patch.object(sys.stdout, "write", side_effect=BrokenPipeError):
                status, _ = self.post("sync", {"browser": "html", "confirmed": True, "token": result["token"]})
            self.assertEqual(status, 200)
            self.assertIn(b"new.example", source.read_bytes())
            self.assertIn(b"new.example", settings.DATA_JS.read_bytes())

    def test_link_check_requires_same_origin_and_saved_bookmark(self):
        href = "https://example.org/"
        with (patch.object(bookmark_server.bookmark_store, "source_items", return_value=[{"href": href}]),
              patch.object(site_icons, "check_bookmark", return_value="正常") as check):
            self.assertEqual(self.request("POST", "/__bookmarks/tools")[0], 403)
            self.assertEqual(self.post("tools", {"action": "check", "href": href + "other"})[0], 400)
            check.assert_not_called()
            self.assertEqual(self.post("tools", {"action": "check", "href": href})[1]["status"], "正常")
            check.assert_called_once_with(href)

    def test_icon_cleanup_preserves_unrelated_files(self):
        with patch.object(site_icons, "SITE_ICON_DIR", self.web):
            for suffix in ("", ".miss"):
                (self.web / ("a" * 40 + suffix)).write_bytes(b"test")
            self.assertEqual(site_icons.manage_cache(), {"count": 1, "bytes": 4, "misses": 1})
            self.assertEqual(site_icons.cache_revision(), "")
            _, result = self.post("tools", {"action": "clear"})
            self.assertTrue(result["iconRevision"])
            self.assertEqual(result["iconRevision"], site_icons.cache_revision())
            self.assertEqual(site_icons.manage_cache()["count"], 0)
            self.assertTrue((self.web / "index.html").is_file())


class LinkStatusTests(TestCase):
    def test_ipv6_literal_keeps_all_hextets_and_uses_the_scheme_port(self):
        host = "2606:4700:4700::1111"
        for scheme, port, cls in (("http", 80, http.client.HTTPConnection), ("https", 443, http.client.HTTPSConnection)):
            for suffix in ("", f":{port}"):
                with (self.subTest(scheme=scheme, suffix=suffix),
                      patch.object(site_icons.socket, "getaddrinfo", return_value=[(0, 0, 0, "", (host, port))]) as resolve,
                      patch.object(cls, "request") as request,
                      patch.object(cls, "getresponse", return_value=SimpleNamespace(status=200))):
                    self.assertEqual(site_icons.check_bookmark(f"{scheme}://[{host}]{suffix}/docs"), "正常")
                    resolve.assert_called_once_with(host, port, type=site_icons.socket.SOCK_STREAM)
                    request.assert_called_once_with("HEAD", "/docs", headers={"Connection": "close"})

    def test_check_falls_back_to_next_validated_ip_without_repeating_head(self):
        ips = ["2606:4700:4700::1111", "1.1.1.1"]
        addresses = [(0, 0, 0, "", (ip, 80)) for ip in ips]
        sock = Mock()
        with (patch.object(site_icons.socket, "getaddrinfo", return_value=addresses),
              patch.object(site_icons.socket, "create_connection", side_effect=[OSError(), sock]) as connect,
              patch.object(http.client.HTTPConnection, "getresponse", return_value=SimpleNamespace(status=200))):
            self.assertEqual(site_icons.check_bookmark("http://example.org/"), "正常")
            self.assertEqual([call.args[0] for call in connect.call_args_list], [(ip, 80) for ip in ips])
            self.assertLessEqual(connect.call_args_list[0].args[1], 3)
            sock.settimeout.assert_called_once_with(6)
            sock.sendall.assert_called_once()
            self.assertIn(b"HEAD / HTTP/1.1\r\nHost: example.org\r\n", sock.sendall.call_args.args[0])

    def test_check_requires_all_ips_public_and_reports_exhausted_addresses(self):
        addresses = [(0, 0, 0, "", (ip, 80)) for ip in ("1.1.1.1", "8.8.8.8", "127.0.0.1")]
        with (patch.object(site_icons.socket, "getaddrinfo", return_value=addresses),
              patch.object(site_icons.socket, "create_connection", side_effect=OSError) as connect):
            self.assertEqual(site_icons.check_bookmark("http://example.org/"), "已跳过")
            connect.assert_not_called()
            addresses.pop()
            self.assertEqual(site_icons.check_bookmark("http://example.org/"), "连接失败")
            self.assertEqual(connect.call_count, 2)

    def test_check_skips_internal_and_unsupported_addresses(self):
        with patch.object(site_icons.socket, "getaddrinfo", return_value=[(0, 0, 0, "", ("127.0.0.1", 80))]), \
                patch.object(site_icons.socket, "create_connection") as connect:
            for href in ("file:///a", "http://localhost/", "https://name:pass@example.org", "http://example.org:123/"):
                self.assertEqual(site_icons.check_bookmark(href), "已跳过")
            connect.assert_not_called()

    def test_check_sends_only_head_and_does_not_follow_redirects(self):
        with patch.object(site_icons.socket, "getaddrinfo", return_value=[(0, 0, 0, "", ("8.8.8.8", 443))]), \
                patch.object(http.client.HTTPSConnection, "request") as request, \
                patch.object(http.client.HTTPSConnection, "getresponse", return_value=SimpleNamespace(status=302)):
            self.assertEqual(site_icons.check_bookmark("https://example.org/a?b=c#anchor"), "重定向 302")
            request.assert_called_once_with("HEAD", "/a?b=c", headers={"Connection": "close"})
