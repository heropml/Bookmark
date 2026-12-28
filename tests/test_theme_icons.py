"""Check generated files without requiring an image library in the test environment."""
import os
import struct
import subprocess
import sys
import tempfile
from pathlib import Path
from unittest import TestCase, skipUnless
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import preferences  # noqa: E402
import shortcut  # noqa: E402


class TaskbarIconTests(TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name).resolve()
        # Windows Script Host can depend on the system ANSI code page.
        self.link = root / "Bookmark.lnk"
        self.enterContext(patch.object(shortcut, "LNK", self.link))
        self.folder = root / "Microsoft/Internet Explorer/Quick Launch/User Pinned/TaskBar"
        self.folder.mkdir(parents=True)
        self.pin = self.folder / self.link.name
        # Keep the real process environment (including empty Git config values) intact.
        self.enterContext(patch.object(shortcut.os, "environ", {**os.environ, "APPDATA": str(root)}))
        self.enterContext(patch.object(shortcut, "shortcut_files", return_value=[self.link]))

    def test_pinning_replacing_and_unpinning_invalidate_the_cached_icon(self):
        initial = shortcut.shortcut_state()
        self.pin.write_bytes(b"pin")
        pinned = shortcut.shortcut_state()
        self.assertNotEqual(initial, pinned)
        self.pin.write_bytes(b"new pin")
        self.assertNotEqual(pinned, shortcut.shortcut_state())
        self.pin.unlink()
        self.assertEqual(initial, shortcut.shortcut_state())

    @skipUnless(sys.platform == "win32", "uses Windows Script Host")
    def test_only_matching_pins_change_and_receive_shell_notifications(self):
        # A Windows runner can have cscript.exe but no enabled VBScript engine.
        # Check the host independently of the shortcut code, including silent exit 0.
        probe = self.link.with_name("probe.vbs")
        probe.write_text('WScript.Echo "VBScript ready"\r\n', encoding="utf-16")
        host = subprocess.run([r"C:\Windows\System32\cscript.exe", "//nologo", str(probe)],
                              capture_output=True, timeout=10)
        if b"VBScript ready" not in host.stdout:
            self.skipTest(f"VBScript unavailable (CScript exit {host.returncode})")

        old, new = shortcut.icon_path("daiqing"), shortcut.icon_path("celadon")
        target, _ = shortcut.launch_command()
        with patch.object(shortcut, "launch_command", return_value=(target, '//nologo "D:\\other\\start.vbs"')):
            shortcut.write_lnk(new)
        other = self.folder / "Open bookmarks.lnk"
        original = self.link.read_bytes()
        other.write_bytes(original)
        with patch.object(shortcut, "notify_taskbar") as notify:
            shortcut.write_lnk(old)
            notify.assert_not_called()
        self.assertFalse(self.pin.exists())
        self.pin.write_bytes(self.link.read_bytes())
        self.assertEqual(other.read_bytes(), original)
        installer = other
        direct = (ROOT / "runtime/python/pythonw.exe", f'-X utf8 "{shortcut.MANAGE}"')
        with patch.object(shortcut, "launch_command", return_value=direct):
            shortcut.write_lnk(old)
        installer.write_bytes(self.link.read_bytes())
        with patch.object(shortcut, "notify_taskbar") as notify:
            shortcut.write_lnk(new)
            notify.assert_called_once_with([self.pin, installer])
            notify.reset_mock()
            shortcut.write_lnk(new)
            notify.assert_not_called()
        for pin in (self.pin, installer):
            self.assertIn(new.name.encode("utf-16-le"), pin.read_bytes())
        self.assertIn(str(shortcut.MANAGE).encode("utf-16-le"), installer.read_bytes())


class ThemeIconTests(TestCase):
    def check_png(self, data, size):
        self.assertEqual(data[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual(struct.unpack_from(">II", data, 16), (size, size))
        self.assertEqual(data[25], 6, "RGBA with transparent corners")

    def test_every_skin_has_matching_browser_windows_and_retina_assets(self):
        self.assertEqual(set(shortcut.SKINS), set(preferences.CHOICES["skin"].split()) - {"auto"})
        folder = ROOT / "assets/icons"
        mac = ROOT / "launchers/macos"
        self.assertEqual((folder / "bookmark.ico").read_bytes(), (folder / "icon-aurora.ico").read_bytes())
        retina = {b"icp4": 16, b"ic11": 32, b"icp5": 32, b"ic12": 64, b"ic07": 128,
                  b"ic13": 256, b"ic08": 256, b"ic14": 512, b"ic09": 512, b"ic10": 1024}
        for skin in shortcut.SKINS:
            with self.subTest(skin=skin):
                ico = (folder / f"icon-{skin}.ico").read_bytes()
                self.assertEqual(struct.unpack_from("<HHH", ico), (0, 1, 7))
                frames = {}
                for i in range(7):
                    width, height, length, offset = struct.unpack_from("<BB6xII", ico, 6 + 16 * i)
                    self.assertEqual(width, height)
                    frames[width or 256] = ico[offset:offset + length]
                    self.check_png(frames[width or 256], width or 256)
                self.assertEqual(set(frames), {16, 24, 32, 48, 64, 128, 256})
                for size in (128, 256):
                    self.assertEqual(shortcut.icon_preview(folder / f"icon-{skin}.ico", size), frames[size])
                path = "Bookmark.app/Contents/Resources/AppIcon.icns" if skin == "aurora" else f"DockIcons/{skin}.icns"
                data = (mac / path).read_bytes()
                self.assertEqual(struct.unpack_from(">4sI", data), (b"icns", len(data)))
                offset = 8
                seen = set()
                while offset < len(data):
                    tag, length = struct.unpack_from(">4sI", data, offset)
                    self.assertGreater(length, 8)
                    size = retina[tag]
                    png = data[offset + 8:offset + length]
                    self.check_png(png, size)
                    if size in frames:
                        self.assertEqual(png, frames[size])
                    offset += length
                    seen.add(tag)
                self.assertEqual(offset, len(data))
                self.assertEqual(seen, set(retina))
