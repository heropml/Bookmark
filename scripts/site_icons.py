# -*- coding: utf-8 -*-
"""Site icons for bookmark cards, fetched once per host and cached under data/.site-icons."""
from __future__ import annotations

import hashlib
import http.client
import ipaddress
import os
import re
import socket
import threading
import time
from pathlib import Path
from urllib.parse import quote, urlsplit

import settings

# Site icons are fetched once per host and kept here, so opening the page sends no bookmark
# domains to icon services and icons still show offline.
SITE_ICON_DIR = settings.DATA_DIR / ".site-icons"
SITE_ICON_SOURCES = (
    "https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL"
    "&url=https://{host}&size=64",
    "https://icons.duckduckgo.com/ip3/{host}.ico",
)
SITE_ICON_REFRESH_SECONDS = 30 * 24 * 3600
SITE_ICON_MISS_SECONDS = 7 * 24 * 3600  # a site without an icon is asked again after this
SITE_ICON_LIMIT = 256 * 1024
SITE_ICON_TIMEOUT = 8  # slow routes to the services take several seconds per icon
SITE_ICON_HOST_RE = re.compile(r"(?:[a-z0-9-]{1,63}\.)+[a-z0-9-]{1,63}(?::\d{1,5})?")
# Icon requests share the browser's few connections to this service with weather, update and sync
# requests, so none may hold one for long: a lookup still running after this many seconds goes on
# in the background, and the card keeps its letter until the next load.
SITE_ICON_WAIT_SECONDS = 2
# Only this many requests can wait for the full timeout. The rest get a short grace period.
SITE_ICON_WAITERS = threading.BoundedSemaphore(2)
# Where the icon services cannot be reached (blocked networks, offline), stop asking for a while
# instead of starting lookups that can only time out. One slow site is not a blocked network:
# only several lookups in a row that reach no service at all start the pause.
SITE_ICON_PAUSE_SECONDS = 10 * 60
SITE_ICON_FAILURES_TO_PAUSE = 3
SITE_ICON_FAILURES = 0
SITE_ICON_PAUSED_UNTIL = 0.0
# A first visit asks for many icons at once; a dozen upstream requests at a time is enough.
SITE_ICON_FETCHES = threading.BoundedSemaphore(12)
SITE_ICON_PENDING: dict[str, threading.Thread] = {}  # lookups in progress, one per host
SITE_ICON_LOCK = threading.Lock()


def site_icon_host(value: str) -> str | None:
    """The icon services' form of a bookmark host, or None for hosts they cannot know."""
    host, _, port = value.strip().lower().partition(":")
    host = host.rstrip(".")
    try:
        host = host.encode("idna").decode("ascii")
    except UnicodeError:
        return None
    try:
        ipaddress.ip_address(host)
        return None  # routers and other addresses only reachable from this network
    except ValueError:
        pass
    if host.endswith((".local", ".lan", ".home", ".internal", ".localhost")):
        return None
    host = host + (":" + port if port else "")
    return host if len(host) <= 260 and SITE_ICON_HOST_RE.fullmatch(host) else None


def site_icon_type(data: bytes) -> str | None:
    """Raster formats only: an SVG opened directly from this origin could run script."""
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\x00\x00\x01\x00"):
        return "image/x-icon"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def fetch_site_icon(host: str) -> bytes | None:
    """Ask each icon service in turn; None when they answer without an icon, OSError when unreachable."""
    from urllib.error import HTTPError
    from urllib.request import Request, urlopen

    answered = False
    for source in SITE_ICON_SOURCES:
        request = Request(source.format(host=host), headers={"User-Agent": "Bookmark/1.0"})
        with SITE_ICON_FETCHES:
            # A queued lookup (including a fallback) may get its slot after another host paused us.
            if time.monotonic() < SITE_ICON_PAUSED_UNTIL:
                raise OSError("icon services were unreachable a moment ago")
            try:
                with urlopen(request, timeout=SITE_ICON_TIMEOUT) as response:
                    data = response.read(SITE_ICON_LIMIT + 1)
            except HTTPError as error:
                error.close()
                # Both services answer 404 with a generic picture when a site has no icon.
                answered = answered or error.code == 404
                continue
            except (OSError, ValueError):
                continue
        answered = True
        if len(data) <= SITE_ICON_LIMIT and site_icon_type(data):
            return data
    if not answered:
        raise OSError("icon services unreachable")
    return None


def _recent(path: Path, seconds: float) -> bool:
    try:
        return time.time() - path.stat().st_mtime < seconds
    except OSError:
        return False


def _store_site_icon(host: str, key: str, icon: Path, miss: Path) -> None:
    """Look a host up and keep the answer; runs on its own thread."""
    global SITE_ICON_FAILURES, SITE_ICON_PAUSED_UNTIL
    try:
        try:
            data = fetch_site_icon(host)
        except OSError:
            with SITE_ICON_LOCK:
                # Cancelled queued lookups must not count as new failures or extend the pause.
                if time.monotonic() >= SITE_ICON_PAUSED_UNTIL:
                    SITE_ICON_FAILURES += 1
                    if SITE_ICON_FAILURES >= SITE_ICON_FAILURES_TO_PAUSE:
                        SITE_ICON_FAILURES = 0
                        SITE_ICON_PAUSED_UNTIL = time.monotonic() + SITE_ICON_PAUSE_SECONDS
            return
        with SITE_ICON_LOCK:
            SITE_ICON_FAILURES = 0
        SITE_ICON_DIR.mkdir(parents=True, exist_ok=True)
        if data is not None:
            settings.write_atomic(icon, data)
            miss.unlink(missing_ok=True)
        elif icon.is_file():
            os.utime(icon)  # keep the icon it had rather than drop to a letter
        else:
            miss.touch()
    except OSError:
        pass  # an unwritable cache only means asking again next time
    finally:
        with SITE_ICON_LOCK:
            SITE_ICON_PENDING.pop(key, None)


def site_icon(host: str) -> Path | None:
    """The cached icon for a host, looked up on first use; None when the site has none.

    Raises OSError when there is no icon to show yet: the services are unreachable, or the lookup
    is still running and will be ready on the next request.
    """
    key = hashlib.sha256(host.encode("ascii")).hexdigest()[:40]
    icon = SITE_ICON_DIR / key
    miss = SITE_ICON_DIR / (key + ".miss")
    if _recent(icon, SITE_ICON_REFRESH_SECONDS):
        return icon
    if _recent(miss, SITE_ICON_MISS_SECONDS):
        return None
    stale = icon if icon.is_file() else None
    if time.monotonic() < SITE_ICON_PAUSED_UNTIL:
        if stale:
            return stale
        raise OSError("icon services were unreachable a moment ago")
    # Cards for the same site share one lookup.
    with SITE_ICON_LOCK:
        lookup = SITE_ICON_PENDING.get(key)
        if lookup is None:
            lookup = threading.Thread(target=_store_site_icon, args=(host, key, icon, miss), daemon=True)
            SITE_ICON_PENDING[key] = lookup
            lookup.start()
    if stale:
        return stale  # refreshed in the background; the old icon shows meanwhile
    if SITE_ICON_WAITERS.acquire(blocking=False):
        try:
            lookup.join(SITE_ICON_WAIT_SECONDS)
        finally:
            SITE_ICON_WAITERS.release()
    else:
        # A burst of visible cards may finish writing their icons almost together. Give those
        # writes a brief chance to finish without tying up connections for a network timeout.
        lookup.join(min(0.025, SITE_ICON_WAIT_SECONDS))
    if _recent(icon, SITE_ICON_REFRESH_SECONDS):
        return icon
    if _recent(miss, SITE_ICON_MISS_SECONDS):
        return None
    raise OSError("icon not ready yet")


def cache_revision():
    """Browsers can keep a successful icon response for a day, even across service restarts."""
    try:
        return str((SITE_ICON_DIR / ".revision").stat().st_mtime_ns)
    except OSError:
        return ""


def manage_cache(clear=False):
    """Only touch files named by the icon cache, never other data in this directory."""
    global SITE_ICON_FAILURES, SITE_ICON_PAUSED_UNTIL
    count = size = misses = 0
    if SITE_ICON_DIR.is_dir():
        for path in SITE_ICON_DIR.iterdir():
            if not re.fullmatch(r"[0-9a-f]{40}(?:\.miss)?", path.name) or path.is_symlink():
                continue
            try:
                if clear:
                    path.unlink(missing_ok=True)
                elif path.suffix == ".miss":
                    misses += 1
                else:
                    size += path.stat().st_size
                    count += 1
            except FileNotFoundError:
                continue
    if clear:
        SITE_ICON_DIR.mkdir(parents=True, exist_ok=True)
        with SITE_ICON_LOCK:
            SITE_ICON_FAILURES = 0
            SITE_ICON_PAUSED_UNTIL = 0.0
            (SITE_ICON_DIR / ".revision").touch()
    return {"count": count, "bytes": size, "misses": misses}


def check_bookmark(href):
    """One credential-free HEAD to a saved public page. Never follow redirects or send cookies."""
    try:
        url = urlsplit(href)
        port = 443 if url.scheme == "https" else 80
        if (url.scheme not in ("https", "http") or not url.hostname or url.username is not None
                or url.port not in (None, port)
                or any(c in href for c in "\r\n\\\0")):
            return "已跳过"
        cls = http.client.HTTPSConnection if url.scheme == "https" else http.client.HTTPConnection
        # urlsplit removes IPv6 brackets. Passing None lets http.client split the final hextet off as a port.
        connection = cls(url.hostname.encode("idna").decode(), port, timeout=6)
        addresses = socket.getaddrinfo(connection.host, connection.port, type=socket.SOCK_STREAM)
        for address in addresses:
            ip = ipaddress.ip_address(address[4][0])
            if not ip.is_global or ip.is_multicast or ip.is_reserved or getattr(ip, "ipv4_mapped", None):
                return "已跳过"
        # Keep Host and TLS tied to the hostname, but dial only the validated IPs.
        # Share one connection budget so an unreachable IPv6 route leaves time for IPv4.
        ips = list(dict.fromkeys(address[4][0] for address in addresses))

        def connect(addr, timeout, source):
            deadline = time.monotonic() + timeout
            for index, ip in enumerate(ips):
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    break
                try:
                    sock = socket.create_connection((ip, addr[1]), remaining / (len(ips) - index), source)
                except OSError:
                    continue
                sock.settimeout(timeout)
                return sock
            raise OSError("No reachable address")

        connection._create_connection = connect
        target = quote(url.path or "/", safe="/%:@!$&'()*+,;=-._~")
        if url.query:
            target += "?" + quote(url.query, safe="/%:@!$&'()*+,;=-._~?")
        try:
            connection.request("HEAD", target, headers={"Connection": "close"})
            status = connection.getresponse().status
        finally:
            connection.close()
        if 200 <= status < 300:
            return "正常"
        if 300 <= status < 400:
            return f"重定向 {status}"
        if status in (404, 410):
            return f"疑似失效 {status}"
        return f"需核实 {status}"
    except (ValueError, IndexError, OSError, http.client.HTTPException):
        return "连接失败"
