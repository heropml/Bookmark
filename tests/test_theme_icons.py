"""Check generated files without requiring an image library in the test environment."""
import struct
import sys
from pathlib import Path
from unittest import TestCase

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import preferences  # noqa: E402
import shortcut  # noqa: E402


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
