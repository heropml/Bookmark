# -*- coding: utf-8 -*-
"""Create the Bookmark shortcuts and update their icon."""
from __future__ import annotations

import os
import struct
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

ROOT = Path(os.environ.get("BOOKMARK_ROOT", Path(__file__).resolve().parent.parent))
ICON_DIR = ROOT / "assets" / "icons"
WINDOWS_DIR = ROOT / "launchers" / "windows"
LNK = ROOT / ("\u4e66\u7b7e" + ".lnk")
LAUNCH = WINDOWS_DIR / "start.bat"
HIDDEN_LAUNCH = WINDOWS_DIR / "start.vbs"
MANAGE = ROOT / "scripts" / "manage.py"
DOCK_LOCK = threading.Lock()
SKINS = (
    "aurora", "cyber", "ember", "paper", "nebula", "prism", "obsidian", "abyss",
    "snow", "sakura", "celadon", "shuimo", "daiqing", "zhusha", "yemo",
)


def icon_path(skin: str = "aurora") -> Path:
    if skin not in SKINS:
        skin = "aurora"
    path = ICON_DIR / ("icon-%s.ico" % skin)
    return path if path.is_file() else ICON_DIR / "bookmark.ico"


def icon_preview(icon: Path, size: int) -> bytes | None:
    """Read just the embedded PNG. Older ICOs without this frame use the full icon."""
    with icon.open("rb") as stream:
        header = stream.read(6)
        if len(header) != 6 or header[:4] != b"\0\0\1\0":
            return None
        count = int.from_bytes(header[4:], "little")
        if not 1 <= count <= 32:
            return None
        entries = stream.read(16 * count)
        if len(entries) != 16 * count:
            return None
        for w, h, length, offset in struct.iter_unpack("<BB6xII", entries):
            if (w or 256) == (h or 256) == size and 24 <= length <= 1024 * 1024:
                stream.seek(offset)
                data = stream.read(length)
                if (len(data) == length and data.startswith(b"\x89PNG\r\n\x1a\n")
                        and struct.unpack_from(">II", data, 16) == (size, size)):
                    return data
    return None


def set_dock_icon(skin: str) -> None:
    """Publish the resolved skin for the packaged app's Dock tile, even while unpinned."""
    import settings

    if skin not in SKINS:
        raise ValueError("Unknown skin")
    path = settings.DATA_DIR / ".dock-skin"
    data = skin.encode("ascii")
    with DOCK_LOCK:
        if path.is_file() and path.read_bytes() == data:
            return
        settings.write_atomic(path, data)
        subprocess.run(["/usr/bin/notifyutil", "-p", "local.bookmark.homepage.dock-skin"],
                       timeout=3, check=True)


def shortcut_files() -> list[Path]:
    desk = Path.home() / "Desktop" / LNK.name
    return [LNK, desk] if desk.parent.is_dir() else [LNK]


def taskbar_files() -> list[Path]:
    """Windows keeps separate copies of pins from the desktop and Start menu."""
    appdata = os.environ.get("APPDATA")
    if not appdata:
        return []
    folder = Path(appdata) / "Microsoft/Internet Explorer/Quick Launch/User Pinned/TaskBar"
    names = (LNK.name, "打开书签.lnk", "Open bookmarks.lnk")
    return [folder / name for name in names if (folder / name).is_file()]


def shortcut_state() -> tuple:
    """Changes whenever a shortcut is written, recreated or removed, by this app or anything else."""
    state = []
    for path in shortcut_files() + taskbar_files():
        try:
            stat = path.stat()
            state.append((str(path), stat.st_mtime_ns, stat.st_size))
        except OSError:
            state.append((str(path), None, None))
    return tuple(state)


def notify_taskbar(paths: list[Path]) -> None:
    """Refresh changed pins together. Windows 11 can keep stale taskbar artwork after UPDATEITEM."""
    import ctypes

    notify = ctypes.WinDLL("shell32").SHChangeNotify
    notify.argtypes = (ctypes.c_long, ctypes.c_uint, ctypes.c_wchar_p, ctypes.c_void_p)
    notify.restype = None
    # SHCNE_UPDATEITEM, SHCNF_PATHW | SHCNF_FLUSHNOWAIT
    for path in paths:
        notify(0x2000, 0x0005 | 0x2000, str(path), None)
    # SHCNE_ASSOCCHANGED with SHCNF_FLUSH invalidates the Shell icon cache.
    # Only send it once, and only when a pinned icon actually changed.
    notify(0x08000000, 0x1000, None, None)


def write_lnk(icon: Path) -> None:
    target, arguments = launch_command()
    targets = shortcut_files()
    lines = ['Set w = CreateObject("WScript.Shell")']
    for dest in targets:
        lines += [
            'Set s = w.CreateShortcut("%s")' % _vbs_str(dest),
            's.TargetPath = "%s"' % _vbs_str(target),
            's.Arguments = "%s"' % _vbs_str(arguments),
            's.WorkingDirectory = "%s"' % _vbs_str(ROOT),
            's.IconLocation = "%s"' % _vbs_str(str(icon) + ",0"),
            "s.WindowStyle = 1",
            "s.Save",
        ]
    pins = taskbar_files()
    if pins:
        # An installer link can still point directly to pythonw after the desktop
        # link switches to start.vbs. Never retarget or create a taskbar pin.
        pythonw = ROOT / "runtime" / "python" / "pythonw.exe"
        commands = [(target, arguments), (pythonw, '-X utf8 "%s"' % MANAGE)]
        lines += [
            'Set fs = CreateObject("Scripting.FileSystemObject")',
            'newIcon = "%s"' % _vbs_str(str(icon) + ",0"),
        ]
        for index, pin in enumerate(pins):
            lines += [
                'p = "%s"' % _vbs_str(pin),
                'If fs.FileExists(p) Then',
                '  Set s = w.CreateShortcut(p)',
                '  matches = False',
            ]
            for exe, args in commands:
                lines.append(
                    '  If StrComp(s.TargetPath, "%s", 1) = 0 And '
                    'StrComp(s.Arguments, "%s", 1) = 0 Then matches = True'
                    % (_vbs_str(exe), _vbs_str(args))
                )
            lines += [
                '  If matches And StrComp(s.IconLocation, newIcon, 1) <> 0 Then',
                '    s.IconLocation = newIcon',
                '    s.Save',
                '    WScript.Echo %d' % index,
                '  End If',
                'End If',
            ]
    vbs = tempfile.NamedTemporaryFile("wb", suffix=".vbs", delete=False)
    try:
        vbs.write(b"\xff\xfe" + "\r\n".join(lines).encode("utf-16-le"))
        vbs.close()
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        result = subprocess.run(
            [r"C:\Windows\System32\cscript.exe", "//nologo", vbs.name],
            creationflags=flags,
            capture_output=True,
            text=True,
            errors="replace",
            timeout=10,
        )
        if result.returncode:
            raise RuntimeError((result.stdout + result.stderr).strip())
        changed = [pins[int(index)] for index in result.stdout.splitlines() if index.isdecimal()]
        if changed:
            notify_taskbar(changed)
    finally:
        os.unlink(vbs.name)


def launch_command() -> tuple[Path, str]:
    if HIDDEN_LAUNCH.is_file():
        wscript = Path(r"C:\Windows\System32\wscript.exe")
        return wscript, '//nologo "%s"' % HIDDEN_LAUNCH
    pythonw = Path(sys.executable).with_name("pythonw.exe")
    if pythonw.is_file() and MANAGE.is_file():
        return pythonw, '-X utf8 "%s"' % MANAGE
    if not LAUNCH.is_file():
        raise SystemExit("missing start.bat")
    return LAUNCH, ""


def set_icon(skin: str) -> Path:
    icon = icon_path(skin)
    if not icon.is_file():
        raise SystemExit("missing " + icon.name)
    write_lnk(icon)
    return icon


def main() -> None:
    print(set_icon("aurora"))


def _vbs_str(path: Path | str) -> str:
    return str(path).replace('"', '""')


if __name__ == "__main__":
    main()
