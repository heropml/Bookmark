import os
import plistlib
import subprocess
import sys
import tempfile
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = Path(__file__).resolve().parents[1] / "scripts"
if str(SCRIPTS) not in sys.path:
    sys.path.insert(0, str(SCRIPTS))  # the scripts import each other by name

import manage  # noqa: E402
import bookmark_formats  # noqa: E402
import bookmark_store  # noqa: E402
import browser_sync  # noqa: E402
import settings  # noqa: E402
import updates  # noqa: E402


class GitOutputTests(TestCase):
    def test_windows_git_commands_do_not_create_console_windows(self):
        result = subprocess.CompletedProcess([], 0, "main\n", "")
        with patch.object(sys, "platform", "win32"), patch.object(
            subprocess, "CREATE_NO_WINDOW", 0x08000000, create=True
        ), patch.object(subprocess, "run", return_value=result) as run:
            self.assertEqual(updates.git_output("branch", "--show-current"), "main")
        self.assertEqual(run.call_args.args[0], ["git", "branch", "--show-current"])
        self.assertEqual(run.call_args.kwargs["creationflags"], 0x08000000)
        self.assertEqual(run.call_args.kwargs["timeout"], updates.GIT_TIMEOUT_SECONDS)
        self.assertEqual(run.call_args.kwargs["stdout"], subprocess.PIPE)
        self.assertEqual(run.call_args.kwargs["stderr"], subprocess.PIPE)
        self.assertEqual(run.call_args.kwargs["env"]["GIT_TERMINAL_PROMPT"], "0")
        self.assertEqual(run.call_args.kwargs["env"]["GCM_INTERACTIVE"], "Never")

    def test_non_windows_git_commands_do_not_use_windows_flags(self):
        for platform in ("darwin", "linux"):
            with self.subTest(platform=platform), patch.object(sys, "platform", platform), patch.object(
                subprocess, "run", return_value=subprocess.CompletedProcess([], 0, "main\n", "")
            ) as run:
                self.assertEqual(updates.git_output("branch", "--show-current"), "main")
                self.assertEqual(run.call_args.kwargs.get("creationflags", 0), 0)

    def test_git_failures_and_timeouts_keep_existing_errors(self):
        with patch.object(subprocess, "run", return_value=subprocess.CompletedProcess([], 1, "", "failed")):
            with self.assertRaisesRegex(updates.UpdateError, "无法检查更新"):
                updates.git_output("status")
        with patch.object(subprocess, "run", side_effect=subprocess.TimeoutExpired("git", 15)):
            with self.assertRaisesRegex(updates.UpdateError, "无法连接更新服务"):
                updates.git_output("status")


class UpdateStatusTests(TestCase):
    def test_reports_fast_forward_update(self):
        with patch.object(updates, "git_output", side_effect=[
            "main", "", "", "remote111", "current000", "current000"
        ]):
            status = updates.repository_update_status()
        self.assertEqual(status, {
            "available": True,
            "can_update": True,
            "current": "current",
            "remote": "remote1",
            "target": "remote111",
            "source": "Gitee",
            "version": manage.APP_VERSION,
        })

    def test_declines_update_when_tracked_changes_exist(self):
        with patch.object(updates, "git_output", side_effect=["main", " M web/js/app.js"]):
            status = updates.repository_update_status()
        self.assertFalse(status["available"])
        self.assertFalse(status["can_update"])
        self.assertEqual(status["reason"], "存在未提交的本地代码修改")
        self.assertEqual(status["version"], manage.APP_VERSION)

    def test_updates_with_fast_forward_only(self):
        with patch.object(updates, "repository_update_status", return_value={
            "available": True, "can_update": True, "current": "old1234", "remote": "new5678",
            "target": "new5678full", "source": "Gitee"
        }), patch.object(updates, "git_output", side_effect=["", "new5678"] ) as git:
            result = updates.update_repository()
        self.assertEqual(result, {"ok": True, "updated": True, "previous": "old1234", "current": "new5678", "source": "Gitee"})
        git.assert_any_call("merge", "--ff-only", "new5678full")


class BookmarkDataTests(TestCase):
    def test_hosts_never_keep_credentials(self):
        self.assertEqual(bookmark_formats.host_of("http://admin:secret@192.168.1.1:8080/login"), "192.168.1.1:8080")
        self.assertEqual(bookmark_formats.host_of("https://user@www.example.com/"), "example.com")
        self.assertEqual(bookmark_formats.host_of("https://www.example.com/a@b"), "example.com")

    def test_toolbar_folder_is_not_a_category_in_any_language(self):
        template = (
            "<DL><p>\n"
            '    <DT><H3 ADD_DATE="1" PERSONAL_TOOLBAR_FOLDER="true">{}</H3>\n'
            "    <DL><p>\n"
            '        <DT><A HREF="https://a.example/">A</A>\n'
            "        <DT><H3>工作</H3>\n"
            "        <DL><p>\n"
            '            <DT><A HREF="https://b.example/">B</A>\n'
            "        </DL><p>\n"
            "    </DL><p>\n"
            '    <DT><H3>其他收藏</H3>\n'
            "    <DL><p>\n"
            '        <DT><A HREF="https://c.example/">C</A>\n'
            "    </DL><p>\n"
            "</DL><p>\n"
        )
        for toolbar in ("书签栏", "收藏夹栏", "Bookmarks bar", "Favorites bar"):
            with self.subTest(toolbar=toolbar):
                items = bookmark_formats.parse_html(template.format(toolbar))
                self.assertEqual([(item["title"], item["path"], item["group"]) for item in items], [
                    ("A", "其他", "其他"), ("B", "工作", "工作"), ("C", "其他收藏", "其他收藏"),
                ])

    def test_folder_named_like_the_chinese_toolbar_is_still_skipped_without_the_marker(self):
        items = bookmark_formats.parse_html('<DL><p>\n<DT><H3>书签栏</H3>\n<DL><p>\n<DT><A HREF="https://a.example/">A</A>\n</DL><p>\n</DL><p>\n')
        self.assertEqual(items[0]["path"], "其他")

    def test_page_data_only_carries_fields_the_page_reads(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(settings, "DATA_JS", Path(folder) / "data.js"):
            item = {"title": "A", "href": "https://a.example/", "path": "工作", "group": "工作", "host": "a.example"}
            bookmark_store.write_data([item], "test")
            written = (Path(folder) / "data.js").read_text(encoding="utf-8")
        self.assertEqual(written, 'window.BOOKMARKS = [{"title": "A", "href": "https://a.example/", '
                                  '"path": "工作", "group": "工作", "host": "a.example"}];\n')


class BookmarkParserTests(TestCase):
    def paths(self, text):
        return [(item["title"], item["path"]) for item in bookmark_formats.parse_html(text)]

    def test_exports_on_one_line_or_with_other_attribute_orders_are_read(self):
        one_line = ('<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><p><DT><H3>开发</H3><DL><p>'
                    '<DT><A HREF="https://a.example/">A</A><DT><A HREF="https://b.example/">B &amp; C</A>'
                    '</DL><p><DT><A HREF="https://c.example/">D</A></DL><p>')
        self.assertEqual(self.paths(one_line), [("A", "开发"), ("B & C", "开发"), ("D", "其他")])
        self.assertEqual(self.paths('<DL><p>\n<DT><a add_date="1" href=\'https://x.example/\'>X</a>\n</DL>'),
                         [("X", "其他")])
        split = '<DL><p>\n<DT><H3 ADD_DATE="1"\n   LAST_MODIFIED="2">工作\n</H3>\n<DL><p>\n<DT><A\n HREF="https://w.example/">W</A>\n</DL><p>\n</DL>'
        self.assertEqual(self.paths(split), [("W", "工作")])

    def test_unclosed_links_empty_folders_and_links_without_address(self):
        text = ('<DL><DT><H3>空文件夹</H3><DT><A HREF="https://e.example">E</A>'
                '<DT><H3>F</H3><DL><DT><A HREF="https://f.example">F1<DT><A>无地址</A><DT><A HREF="  ">空白</A></DL></DL>')
        self.assertEqual(self.paths(text), [("E", "其他"), ("F1", "F")])

    def test_description_after_an_unclosed_link_is_not_part_of_its_title(self):
        text = '<DL><p>\n<DT><A HREF="https://a.example/">A\n<DD>说明\n<DT><A HREF="https://b.example/">B</A>\n</DL>'
        self.assertEqual(self.paths(text), [("A", "其他"), ("B", "其他")])

    def test_duplicates_are_skipped_in_page_data_without_rewriting_the_source(self):
        items = bookmark_formats.parse_html('<DL><DT><A HREF="https://www.Example.com/a/">A</A><DT><H3>X</H3><DL>'
                                  '<DT><A HREF="https://example.com/a">dup</A><DT><A HREF="https://example.com/b">B</A></DL></DL>')
        kept, dropped = bookmark_formats.dedupe_items(items)
        self.assertEqual(([item["title"] for item in kept], dropped), (["A", "B"], 1))


class BookmarkCommandTests(TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.source = self.root / "data/bookmarks.html"
        self.data = self.root / "web/data.js"
        self.source.parent.mkdir()
        self.data.parent.mkdir()
        self.source.write_bytes(b'<a href="https://old.example/">Old</a>')
        self.data.write_bytes(b"previous page")

    def check_failure(self, *args, message):
        before = self.source.read_bytes(), self.data.read_bytes()
        env = dict(os.environ, BOOKMARK_ROOT=str(self.root), LOCALAPPDATA=str(self.root),
                   USERPROFILE=str(self.root), HOME=str(self.root), PYTHONIOENCODING="utf-8")
        result = subprocess.run([sys.executable, "-B", "-X", "utf8", str(SCRIPTS / "manage.py"), *args],
                                env=env, capture_output=True, encoding="utf-8", timeout=15)
        self.assertEqual(result.returncode, 1, result.stderr)
        self.assertEqual(len(result.stderr.splitlines()), 1, result.stderr)
        self.assertIn(message, result.stderr)
        self.assertNotIn("Traceback", result.stdout + result.stderr)
        self.assertEqual((self.source.read_bytes(), self.data.read_bytes()), before)
        self.assertFalse((self.source.parent / ".data-build.json").exists())

    def test_empty_browser_sync_exits_with_one_line_and_keeps_bookmarks(self):
        for name, folder in (("Chrome", "Google/Chrome/User Data"), ("Edge", "Microsoft/Edge/User Data")):
            if name == "Chrome" and sys.platform == "darwin":
                folder = "Library/Application Support/Google/Chrome"
            profile = self.root / folder / "Default"
            profile.mkdir(parents=True)
            (profile / "Bookmarks").write_bytes(b'{"roots":{"bookmark_bar":{"children":[]}}}')
            with self.subTest(browser=name):
                self.check_failure("--sync-" + name.lower(), "Default", "--build",
                                   message=f"同步 {name} 书签失败，未找到有效书签")
        safari = self.root / "Library/Safari/Bookmarks.plist"
        safari.parent.mkdir(parents=True)
        safari.write_bytes(plistlib.dumps({"Children": []}))
        self.check_failure("--sync-safari", "--build", message="同步 Safari 书签失败，未找到有效书签")

    def test_strict_build_reports_empty_encoding_and_url_errors_without_tracebacks(self):
        for content, reason in ((b"", "未找到有效书签"), (b"\xff", "书签文件编码无效"),
                                (b'<a href="http://[bad">old</a>', "书签文件格式或网址有误")):
            with self.subTest(reason=reason):
                self.source.write_bytes(content)
                self.check_failure("--build", message="生成书签数据失败，" + reason)

    def test_bad_urls_in_native_browser_files_do_not_print_tracebacks(self):
        for name, folder in (("Chrome", "Google/Chrome/User Data"), ("Edge", "Microsoft/Edge/User Data")):
            if name == "Chrome" and sys.platform == "darwin":
                folder = "Library/Application Support/Google/Chrome"
            profile = self.root / folder / "Default"
            profile.mkdir(parents=True)
            bookmarks = profile / "Bookmarks"
            bookmarks.write_bytes(b'{"roots":{"bookmark_bar":{"children":[{"type":"url","url":"http://[bad"}]}}}')
            self.check_failure("--sync-" + name.lower(), "Default", "--build", message="网址有误")
            bookmarks.write_bytes(b'{"roots":')
            self.check_failure("--sync-" + name.lower(), "Default", "--build", message="文件格式有误")
        safari = self.root / "Library/Safari/Bookmarks.plist"
        safari.parent.mkdir(parents=True)
        safari.write_bytes(plistlib.dumps({"Children": [{"URLString": "http://[bad"}]}))
        self.check_failure("--sync-safari", "--build", message="网址有误")


class BuildTests(TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.source = self.root / "bookmarks.html"
        self.data = self.root / "data.js"
        for name, value in (("SRC", self.source), ("EXAMPLE_SRC", self.root / "example.html"), ("DATA_JS", self.data)):
            patcher = patch.object(settings, name, value)
            patcher.start()
            self.addCleanup(patcher.stop)
        self.source.write_text(bookmark_formats.render_bookmarks_html([
            {"title": "A", "href": "https://a.example/", "path": "工作", "group": "工作", "host": "a.example"},
            {"title": "A again", "href": "https://a.example", "path": "其他", "group": "其他", "host": "a.example"},
        ]), encoding="utf-8")
        self.before = self.source.read_bytes()

    def test_build_skips_duplicates_but_keeps_the_source_file_exact(self):
        self.assertEqual([item["title"] for item in bookmark_store.build()], ["A"])
        self.assertEqual(self.source.read_bytes(), self.before)

    def test_launch_rebuilds_only_when_source_or_code_changed(self):
        bookmark_store.build()
        with patch.object(bookmark_store, "build", wraps=bookmark_store.build) as build:
            bookmark_store.build_if_stale()
            build.assert_not_called()
            stat = self.source.stat()
            os.utime(self.source, ns=(stat.st_atime_ns, stat.st_mtime_ns + 1_000_000))
            bookmark_store.build_if_stale()
            self.assertEqual(build.call_count, 1, "书签源变化后重新生成")
            bookmark_store.build_if_stale()
            self.assertEqual(build.call_count, 1)
            with patch.object(settings, "APP_VERSION", "v99.0.0"):
                bookmark_store.build_if_stale()
            self.assertEqual(build.call_count, 2, "程序版本变化后重新生成")
            self.data.unlink()
            bookmark_store.build_if_stale()
            self.assertEqual(build.call_count, 3, "缺少 data.js 时重新生成")

    def test_launch_with_invalid_utf8_still_allows_reimport_without_overwriting_files(self):
        self.source.write_bytes(b"\xff")
        bookmark_store.build_if_stale()
        self.assertEqual(self.data.read_bytes(), b"window.BOOKMARKS = [];\n")
        self.data.write_bytes(b"window.BOOKMARKS = [{\"title\": \"last good\"}];")
        previous = self.data.read_bytes()
        bookmark_store.build_if_stale()
        self.assertEqual(self.data.read_bytes(), previous)
        self.assertEqual(self.source.read_bytes(), b"\xff")
        self.assertFalse(bookmark_store.build_stamp_file().exists())
        with self.assertRaises(UnicodeDecodeError):
            bookmark_store.build()
        self.source.write_bytes(self.before)
        bookmark_store.build_if_stale()
        self.assertIn(b"a.example", self.data.read_bytes())

    def test_empty_truncated_and_invalid_url_sources_keep_last_good_page(self):
        bookmark_store.build()
        page, stamp = self.data.read_bytes(), bookmark_store.build_stamp_file().read_bytes()
        for damaged in (b"", b"<dl><dt>", b'<a href="http://[bad">old</a>'):
            with self.subTest(damaged=damaged):
                self.source.write_bytes(damaged)
                bookmark_store.build_if_stale()
                self.assertEqual(self.data.read_bytes(), page)
                self.assertEqual(self.source.read_bytes(), damaged)
                self.assertEqual(bookmark_store.build_stamp_file().read_bytes(), stamp)
                with self.assertRaises(ValueError):
                    bookmark_store.build()
                result = bookmark_store.bookmark_changes('<a href="https://new.example/">New</a>')
                self.assertEqual([item["title"] for item in result["incoming"]], ["New"])

    def test_mac_source_launcher_uses_recoverable_build_and_prints_only_url(self):
        from io import StringIO
        launcher = (ROOT / "launchers/macos/Bookmark.app/Contents/MacOS/Bookmark").read_text(encoding="utf-8")
        self.assertIn("--url --prepare", launcher)
        self.assertNotIn("--build", launcher)
        url = "http://127.0.0.1:8765/index.html"
        for source in (self.before, b"", b"\xff"):
            self.source.write_bytes(source)
            output = StringIO()
            with (patch.object(sys, "argv", ["manage.py", "--url", "--prepare"]), patch.object(manage, "local_url", return_value=url),
                  patch("sys.stdout", output), patch("sys.stderr", new=StringIO())):
                manage.main()
            self.assertEqual(output.getvalue(), url + "\n")
            self.assertIn(b"a.example", self.data.read_bytes())

    def test_launch_does_not_swallow_publication_errors(self):
        with patch.object(bookmark_store, "write_data", side_effect=ValueError("publish")):
            with self.assertRaisesRegex(ValueError, "publish"):
                bookmark_store.build_if_stale()

    def test_launch_rebuilds_when_the_code_that_reads_bookmarks_changes(self):
        code = {}
        for module in (bookmark_formats, bookmark_store):
            code[module.__name__] = self.root / f"{module.__name__}.py"
            code[module.__name__].write_text("", encoding="utf-8")
            patcher = patch.object(module, "__file__", str(code[module.__name__]))
            patcher.start()
            self.addCleanup(patcher.stop)
        bookmark_store.build()
        later = max(path.stat().st_mtime_ns for path in code.values())
        with patch.object(bookmark_store, "build", wraps=bookmark_store.build) as build:
            bookmark_store.build_if_stale()
            build.assert_not_called()
            for count, (name, path) in enumerate(code.items(), 1):
                later += 1_000_000_000
                os.utime(path, ns=(later, later))
                bookmark_store.build_if_stale()
                self.assertEqual(build.call_count, count, f"{name} 修改后重新生成")

    def test_unchanged_page_data_keeps_its_timestamp(self):
        bookmark_store.build()
        os.utime(self.data, ns=(1_000_000_000, 1_000_000_000))
        bookmark_store.build()
        self.assertEqual(self.data.stat().st_mtime_ns, 1_000_000_000, "内容不变时不改写，浏览器缓存仍有效")
        self.source.write_text(bookmark_formats.render_bookmarks_html([
            {"title": "B", "href": "https://b.example/", "path": "工作", "group": "工作", "host": "b.example"},
        ]), encoding="utf-8")
        bookmark_store.build()
        self.assertIn('"title": "B"', self.data.read_text(encoding="utf-8"))
        self.assertEqual(list(self.root.glob(".data.js.*.tmp")), [])

    def test_html_without_bookmarks_never_replaces_the_current_page(self):
        bookmark_store.build()
        page = self.data.read_bytes()
        empty = self.root / "export.html"
        for text in ("<html><body>not a bookmark export</body></html>", ""):
            with self.subTest(text=text):
                empty.write_text(text, encoding="utf-8")
                with self.assertRaises(SystemExit):
                    bookmark_store.replace_src(empty)
                self.assertEqual(self.source.read_bytes(), self.before)
                self.assertEqual(self.data.read_bytes(), page)
        self.assertFalse((self.root / ".bookmark-backups").exists())

    def test_backup_counts_match_restore_and_are_read_once(self):
        bookmark_store.build()
        self.source.write_text(
            '<DL><DT><A HREF="https://c.example/">C</A><DT><A HREF="https://c.example">dup</A>'
            '<DT><A HREF="">空</A></DL>\n', encoding="utf-8")
        bookmark_store.replace_bookmark_source(self.source.read_text(encoding="utf-8") + "\n")
        backup = bookmark_store.backup_files()[0]
        self.assertEqual(bookmark_store.bookmark_backups()[0]["count"], len(bookmark_store.restore_bookmarks(backup.stem)))
        counted = bookmark_store.bookmark_backups()  # restoring took a snapshot of its own
        with patch.object(Path, "read_text", side_effect=AssertionError("cached")):
            self.assertEqual(bookmark_store.bookmark_backups(), counted)
        backup.unlink()
        bookmark_store.bookmark_backups()
        self.assertFalse(any(key[0] == backup.name for key in bookmark_store._BACKUP_COUNTS))


class PickerTests(TestCase):
    def test_macos_uses_the_native_picker_from_any_thread(self):
        result = subprocess.CompletedProcess([], 0, "/Users/me/Downloads/bookmarks.html\n", "")
        with patch.object(sys, "platform", "darwin"), patch.object(subprocess, "run", return_value=result) as run:
            self.assertEqual(browser_sync.pick_html(), Path("/Users/me/Downloads/bookmarks.html"))
        self.assertEqual(run.call_args.args[0][0], "osascript")
        cancelled = subprocess.CompletedProcess([], 1, "", "")
        with patch.object(sys, "platform", "darwin"), patch.object(subprocess, "run", return_value=cancelled):
            self.assertIsNone(browser_sync.pick_html())

    def test_missing_tkinter_is_a_reported_sync_failure(self):
        with patch.object(sys, "platform", "win32"), patch.dict("sys.modules", {"tkinter": None}):
            with self.assertRaises(SystemExit):
                browser_sync.pick_html()
