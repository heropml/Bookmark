# -*- coding: utf-8 -*-
"""The homepage's bookmark data: data/bookmarks.html, its backups, and the generated web/data.js."""
from __future__ import annotations

import hashlib
import json
import re
import threading
import uuid
from collections import Counter
from functools import lru_cache
from pathlib import Path

import bookmark_formats
import settings
from bookmark_formats import BookmarkSourceError, dedupe_items, parse_html, render_bookmarks_html


# Enough history to undo several imports without letting repeated syncs fill the disk.
BOOKMARK_BACKUP_LIMIT = 20


def log(message: str) -> None:
    """A closed pipe or incompatible console must never interrupt an import."""
    try:
        print(message)
    except (OSError, ValueError):
        pass


def parse_source(text: str) -> list[dict]:
    """Never publish an empty export or offer one as a restorable backup."""
    items = parse_html(text)
    if not items:
        raise BookmarkSourceError("未找到有效书签，请确认收藏夹或导出文件中有书签。")
    return items


def backup_files() -> list[Path]:
    """Snapshots this app wrote, newest first."""
    folder = settings.SRC.parent / ".bookmark-backups"
    return sorted((path for path in folder.glob("*.html") if re.fullmatch(r"[a-f0-9]{32}", path.stem)),
                  key=lambda path: path.stat().st_mtime_ns, reverse=True)


def backup_bookmarks() -> None:
    """Keep a private, exact copy before replacing the imported bookmark source."""
    if not settings.SRC.is_file():
        return
    content = settings.SRC.read_bytes()
    existing = backup_files()
    # Re-syncing unchanged bookmarks would otherwise stack identical snapshots.
    if existing and existing[0].read_bytes() == content:
        return
    folder = settings.SRC.parent / ".bookmark-backups"
    folder.mkdir(parents=True, exist_ok=True)
    snapshot = folder / (uuid.uuid4().hex + ".html")
    temporary = snapshot.with_suffix(".tmp")
    try:
        temporary.write_bytes(content)
        temporary.replace(snapshot)
        settings.stamp_snapshot(snapshot, existing)
    finally:
        temporary.unlink(missing_ok=True)
    for old in existing[BOOKMARK_BACKUP_LIMIT - 1:]:
        old.unlink(missing_ok=True)


# Snapshots are written once, so each is parsed once; entries leave with the snapshots they count.
_BACKUP_COUNTS: dict[tuple[str, int, int], int] = {}
_BACKUP_COUNTS_LOCK = threading.Lock()


def bookmark_backups(*, include_unavailable: bool = False) -> list[dict]:
    """List snapshots with the number of bookmarks restoring each one would show."""
    backups = []
    keys = set()
    for path in backup_files():
        stat = path.stat()
        key = (path.name, stat.st_mtime_ns, stat.st_size)
        keys.add(key)
        with _BACKUP_COUNTS_LOCK:
            count = _BACKUP_COUNTS.get(key)
        if count is None:
            try:
                count = len(dedupe_items(parse_source(path.read_text(encoding="utf-8")))[0])
            except ValueError:
                # Zero also caches unreadable snapshots. Neither can be installed.
                count = 0
            with _BACKUP_COUNTS_LOCK:
                _BACKUP_COUNTS[key] = count
        if count or include_unavailable:
            backups.append({"id": path.stem, "created": stat.st_mtime, "count": count})
    with _BACKUP_COUNTS_LOCK:
        for key in list(_BACKUP_COUNTS):
            if key not in keys:
                del _BACKUP_COUNTS[key]
    return backups


def replace_bookmark_source(text: str) -> None:
    tmp = settings.SRC.with_suffix(settings.SRC.suffix + ".tmp")
    try:
        tmp.write_text(text, encoding="utf-8", newline="\n")
        # Writing the same bookmarks again replaces nothing, so there is nothing to back up.
        if not (settings.SRC.is_file() and settings.SRC.read_bytes() == tmp.read_bytes()):
            backup_bookmarks()
        tmp.replace(settings.SRC)
    finally:
        tmp.unlink(missing_ok=True)


def restore_bookmarks(snapshot_id: str) -> list[dict]:
    if not re.fullmatch(r"[a-f0-9]{32}", snapshot_id):
        raise ValueError("invalid backup id")
    path = settings.SRC.parent / ".bookmark-backups" / (snapshot_id + ".html")
    return install_bookmarks(path.read_text(encoding="utf-8"))


def install_bookmarks(text: str) -> list[dict]:
    """Install a preview or backup. If publication fails, don't leave the next startup
    rebuilding a source the page reported as failed.
    """
    items = dedupe_items(parse_source(text))[0]
    previous = settings.SRC.read_bytes() if settings.SRC.is_file() else None
    replace_bookmark_source(text)
    try:
        stamp = build_stamp(settings.SRC)
        result = write_data(items, settings.SRC.name)
    except (ValueError, OSError):
        # Do not roll back a separate import that happened while data.js was being written.
        if settings.SRC.read_bytes() == text.encode("utf-8"):
            if previous is None:
                settings.SRC.unlink()
            else:
                settings.write_atomic(settings.SRC, previous)
        raise
    save_build_stamp(stamp)
    return result


def write_bookmarks_html(items: list[dict]) -> list[dict]:
    return install_bookmarks(render_bookmarks_html(items))


def replace_src(path: Path) -> list[dict]:
    try:
        return install_bookmarks(path.read_text(encoding="utf-8"))
    except ValueError as error:
        raise SystemExit(f"cannot import {path.name}: {error}") from error


def src_file() -> Path:
    return settings.SRC if settings.SRC.is_file() else settings.EXAMPLE_SRC


def build_stamp_file() -> Path:
    return settings.SRC.with_name(".data-build.json")


def build_stamp(path: Path) -> dict[str, object]:
    """What data.js was generated from: the source file and the code that read it."""
    stat = path.stat()
    try:
        # The page data is read by bookmark_formats and written here.
        script = max(Path(file).stat().st_mtime_ns for file in (bookmark_formats.__file__, __file__))
    except (OSError, TypeError):
        script = 0  # packaged builds have no script files; their version still changes
    return {"source": str(path.resolve()), "mtime_ns": stat.st_mtime_ns, "size": stat.st_size,
            "version": settings.APP_VERSION, "script": script}


def write_data(items: list[dict], source_name: str):
    data = ("window.BOOKMARKS = " + json.dumps(items, ensure_ascii=False) + ";\n").encode("utf-8")
    try:
        unchanged = settings.DATA_JS.read_bytes() == data
    except OSError:
        unchanged = False
    # Rewriting identical data would only change its ETag and make open pages download it again.
    if not unchanged:
        settings.write_atomic(settings.DATA_JS, data)
    groups = Counter(x["group"] for x in items)
    log(f"{'kept' if unchanged else 'wrote'} {settings.DATA_JS.name}: {len(items)} from {source_name}")
    for name, n in groups.most_common():
        log(f"  {n:3d}  {name}")
    return items


def save_build_stamp(stamp):
    try:
        settings.write_atomic(build_stamp_file(), json.dumps(stamp).encode("utf-8"))
    except OSError:
        pass  # only an optimisation: the next launch simply rebuilds


def build(*, allow_reimport: bool = False):
    path = src_file()
    if not path.is_file():
        if settings.DATA_JS.is_file():
            log(f"using existing {settings.DATA_JS.name}")
            return None
        raise SystemExit(f"not found: {settings.SRC.name}")
    stamp = build_stamp(path)
    try:
        items, dropped = dedupe_items(parse_source(path.read_text(encoding="utf-8")))
    except ValueError:
        # Only launcher reads may fall back. Never mark a damaged source as built.
        if not allow_reimport:
            raise
        if not settings.DATA_JS.is_file():
            settings.write_atomic(settings.DATA_JS, b"window.BOOKMARKS = [];\n")
        return None
    if dropped:
        log(f"skipped {dropped} duplicates from {path.name}")
    write_data(items, path.name)
    save_build_stamp(stamp)
    return items


def build_if_stale():
    """Launchers call this: rebuild only when the source or the reading code changed."""
    path = src_file()
    if path.is_file() and settings.DATA_JS.is_file():
        try:
            if json.loads(build_stamp_file().read_text(encoding="utf-8")) == build_stamp(path):
                return None
        except (OSError, ValueError):
            pass
    return build(allow_reimport=True)


def source_snapshot():
    """Bind the preview to the exact bytes compared, including damaged exports."""
    path = src_file()
    if not path.is_file():
        return None, None
    stamp = path.stat()
    raw = path.read_bytes()
    return (path, stamp.st_mtime_ns, len(raw), hashlib.sha256(raw).digest()), raw


def source_version():
    return source_snapshot()[0]


def source_items():
    # Per-link checks reuse the parsed list. Sync previews always compare fresh bytes.
    path = src_file()
    if not path.is_file():
        return []
    stat = path.stat()
    return _read_source((path, stat.st_mtime_ns, stat.st_size, stat.st_ino, stat.st_ctime_ns))


@lru_cache(maxsize=1)
def _read_source(version):
    return parse_source(version[0].read_text(encoding="utf-8"))


def bookmark_changes(text, *, snapshot=None):
    items, dropped = dedupe_items(parse_source(text))
    _read_source.cache_clear()
    _, previous_bytes = snapshot if snapshot is not None else source_snapshot()
    try:
        previous_items = parse_source(previous_bytes.decode("utf-8")) if previous_bytes is not None else []
        before = {item["href"]: item for item in dedupe_items(previous_items)[0]}
    except ValueError:
        # The old export cannot be compared. The incoming file still has to pass validation.
        return {"count": len(items), "dropped": dropped, "incoming": items}
    changes = {"added": [], "removed": [], "moved": [], "renamed": []}
    for item in items:
        previous = before.pop(item["href"], None)
        if not previous:
            changes["added"].append(item)
            continue
        if previous["path"] != item["path"]:
            changes["moved"].append({**item, "from": previous["path"]})
        if previous["title"] != item["title"]:
            changes["renamed"].append({**item, "oldTitle": previous["title"]})
    changes["removed"] = list(before.values())
    return {"count": len(items), "dropped": dropped, "changes": changes}
