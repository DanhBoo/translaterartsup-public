"""Chặn SSRF: chỉ cho phép URL http/https trỏ tới địa chỉ IP công khai.

`check_public_url` kiểm tra scheme + phân giải DNS rồi từ chối mọi IP loopback / private /
link-local / reserved / multicast / unspecified (kể cả IPv6 và IPv4-mapped IPv6).
`fetch_bytes` tải URL với redirect làm thủ công (tối đa 5 bước), kiểm lại từng bước,
giới hạn kích thước và tổng thời gian. novel.py và comic.py dùng chung hàm này.

Chống DNS rebinding: kết nối TCP đi qua `_PinnedBackend` (network backend của httpcore). Nó kết nối
đúng các IP đã kiểm ở `check_public_url_async` cho host đó, không phân giải lại; host chưa kiểm thì tự
phân giải + kiểm. TLS vẫn dùng SNI và kiểm chứng chỉ theo tên miền gốc (httpcore truyền origin host
vào `start_tls`), Host header giữ nguyên.
"""
from __future__ import annotations

import asyncio
import ipaddress
import re
import socket
from dataclasses import dataclass
from typing import Iterable
from urllib.parse import urljoin, urlsplit, urlunsplit

import httpcore
import httpx

BROWSER_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"
)
MAX_REDIRECTS = 5
DEFAULT_TIMEOUT = 20.0       # mỗi lần kết nối / đọc
TOTAL_TIMEOUT = 30.0         # hạn tổng một lần fetch (mọi bước redirect + đọc body)

_BLOCKED_HOSTNAMES = {"localhost", "localhost.localdomain", "ip6-localhost", "ip6-loopback"}

Pins = dict[tuple[str, int], list[str]]


class FetchError(Exception):
    """Lỗi tải trang / ảnh từ site bên ngoài (mạng, HTTP >= 400, quá lớn, bị chặn bot).

    main.py nên trả HTTP 502. URL không hợp lệ / bị chặn vì SSRF thì là ValueError (HTTP 400).
    """


class BlockedAddressError(ValueError):
    """Host phân giải ra IP không công khai (kể cả khi phát hiện lúc kết nối)."""


_NAT64 = ipaddress.ip_network("64:ff9b::/96")


def _ip_is_public(ip: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    if isinstance(ip, ipaddress.IPv6Address):
        mapped = ip.ipv4_mapped
        if mapped is not None:
            return _ip_is_public(mapped)
        if ip.sixtofour is not None and not _ip_is_public(ip.sixtofour):
            return False
        if ip in _NAT64 and _ip_is_public(ipaddress.IPv4Address(int(ip) & 0xFFFFFFFF)):
            return True  # NAT64 (RFC 6052) chỉ hợp lệ khi IPv4 nhúng ở 32 bit cuối là công khai
        if ip.teredo is not None and not _ip_is_public(ip.teredo[1]):
            return False
    if (ip.is_loopback or ip.is_private or ip.is_link_local or ip.is_reserved
            or ip.is_multicast or ip.is_unspecified):
        return False
    # is_global loại thêm 100.64.0.0/10 (CGNAT) và các dải đặc biệt khác.
    return ip.is_global


def _resolve(host: str, port: int) -> list[str]:
    """getaddrinfo đồng bộ (test monkeypatch hàm này). Code async gọi qua `_resolve_async`."""
    try:
        infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    except (socket.gaierror, UnicodeError, OSError) as exc:
        raise ValueError(f"Không phân giải được tên miền: {host}") from exc
    return [info[4][0] for info in infos]


async def _resolve_async(host: str, port: int) -> list[str]:
    # Giống loop.getaddrinfo (vốn cũng chạy getaddrinfo trong executor), nhưng giữ được monkeypatch `_resolve`.
    return await asyncio.get_running_loop().run_in_executor(None, _resolve, host, port)


_LEGACY_IPV4_RE = re.compile(r"(?:0x[0-9a-f]+|[0-9]+)(?:\.(?:0x[0-9a-f]+|[0-9]+)){0,3}", re.I)


def _legacy_ipv4(host: str) -> str | None:
    """Dạng IPv4 cũ mà resolver hiểu ("2130706433", "0x7f.1", "0177.0.0.1", "127.1") -> IP chuẩn.
    Xử lý tại chỗ: getaddrinfo trên Windows mất ~2.5 s cho các dạng này."""
    if not _LEGACY_IPV4_RE.fullmatch(host):
        return None
    try:
        return str(ipaddress.IPv4Address(socket.inet_aton(host)))
    except (OSError, ValueError):
        return None


@dataclass
class _Target:
    host: str
    port: int
    literal: str | None      # host là IP literal
    normalized: str


def _parse(url: str) -> _Target:
    if not isinstance(url, str) or not url.strip():
        raise ValueError("URL trống")
    url = url.strip()
    try:
        parts = urlsplit(url)
        port = parts.port
    except ValueError as exc:
        raise ValueError(f"URL không hợp lệ: {url}") from exc
    scheme = parts.scheme.lower()
    if scheme not in ("http", "https"):
        raise ValueError("Chỉ hỗ trợ URL http/https")
    if "@" in parts.netloc:
        raise ValueError("URL chứa thông tin đăng nhập không được hỗ trợ")
    host = (parts.hostname or "").rstrip(".").lower()
    if not host:
        raise ValueError("URL thiếu tên miền")
    if host in _BLOCKED_HOSTNAMES or host.endswith(".localhost"):
        raise ValueError("Không được truy cập địa chỉ nội bộ")
    if port is None:
        port = 443 if scheme == "https" else 80

    try:
        literal: str | None = str(ipaddress.ip_address(host))
    except ValueError:
        literal = _legacy_ipv4(host)
        if literal is None:
            try:
                host.encode("idna")
            except UnicodeError as exc:
                raise ValueError(f"Tên miền không hợp lệ: {host}") from exc

    host_part = f"[{host}]" if ":" in host else host
    netloc = host_part if parts.port is None else f"{host_part}:{parts.port}"
    return _Target(host, port, literal, urlunsplit((scheme, netloc, parts.path or "/", parts.query, "")))


def _verify_addrs(host: str, addrs: Iterable[str]) -> list[str]:
    addrs = list(addrs)
    if not addrs:
        raise ValueError(f"Không phân giải được tên miền: {host}")
    for addr in addrs:
        try:
            ip = ipaddress.ip_address(addr.split("%", 1)[0])
        except ValueError as exc:
            raise BlockedAddressError(f"Địa chỉ không hợp lệ: {addr}") from exc
        if not _ip_is_public(ip):
            raise BlockedAddressError("Không được truy cập địa chỉ nội bộ / private")
    return addrs


def check_public_url(url: str) -> str:
    """Trả URL đã chuẩn hoá (scheme/host chữ thường, bỏ #fragment).

    Raise ValueError nếu không phải http/https, thiếu host, hoặc host phân giải ra IP
    không công khai (bất kỳ IP nào trong kết quả DNS không công khai -> từ chối).
    Bản đồng bộ: DNS chặn luồng. Trong code async dùng `check_public_url_async`.
    """
    t = _parse(url)
    _verify_addrs(t.host, [t.literal] if t.literal else _resolve(t.host, t.port))
    return t.normalized


async def check_public_url_async(url: str, pins: Pins | None = None) -> str:
    """Như `check_public_url` nhưng phân giải DNS ngoài event loop.

    `pins` (nếu có) nhận {(host, port): [IP đã kiểm]} để `_PinnedBackend` kết nối đúng các IP này.
    """
    t = _parse(url)
    addrs = _verify_addrs(t.host, [t.literal] if t.literal else await _resolve_async(t.host, t.port))
    if pins is not None:
        pins[(t.host, t.port)] = addrs
    return t.normalized


# --------------------------------------------------------------------------- pinned connections
_HE_DELAY = 0.25             # RFC 8305: chờ bấy lâu rồi mới mở nỗ lực kết nối kế tiếp
_ATTEMPT_TIMEOUT = 10.0      # hạn kết nối riêng của mỗi IP (tổng vẫn bị TOTAL_TIMEOUT chặn)


def _interleave(addrs: list[str]) -> list[str]:
    """Xen kẽ IPv6 / IPv4 (IPv6 trước), giữ thứ tự gốc trong từng họ, bỏ trùng."""
    v6 = [a.split("%", 1)[0] for a in dict.fromkeys(addrs) if ":" in a]
    v4 = [a for a in dict.fromkeys(addrs) if ":" not in a]
    out: list[str] = []
    for i in range(max(len(v6), len(v4))):
        out += v6[i:i + 1] + v4[i:i + 1]
    return out


class _PinnedBackend(httpcore.AsyncNetworkBackend):
    """Network backend chỉ mở TCP tới IP công khai đã kiểm; httpcore không tự phân giải lại tên miền."""

    def __init__(self, inner: httpcore.AsyncNetworkBackend, pins: Pins):
        self._inner = inner
        self._pins = pins

    async def connect_tcp(self, host: str, port: int, timeout: float | None = None,
                          local_address: str | None = None,
                          socket_options: Iterable | None = None) -> httpcore.AsyncNetworkStream:
        name = host.strip("[]").rstrip(".").lower()
        addrs = self._pins.get((name, port))
        if addrs is None:
            try:
                literal: str | None = str(ipaddress.ip_address(name))
            except ValueError:
                literal = None
            addrs = _verify_addrs(name, [literal] if literal else await _resolve_async(name, port))
            self._pins[(name, port)] = addrs
        return await self._race(addrs, port, timeout, local_address, socket_options)

    async def _race(self, addrs: list[str], port: int, timeout: float | None, local_address: str | None,
                    socket_options: Iterable | None) -> httpcore.AsyncNetworkStream:
        """Happy Eyeballs (RFC 8305) trên các IP đã kiểm: xen kẽ IPv6/IPv4, mở thêm một nỗ lực sau
        `_HE_DELAY` nếu chưa nối được (hoặc ngay khi nỗ lực trước thất bại); nỗ lực đầu tiên thành công
        thắng, các nỗ lực còn lại bị huỷ. Mỗi nỗ lực có hạn riêng `_ATTEMPT_TIMEOUT`."""
        attempt_timeout = _ATTEMPT_TIMEOUT if timeout is None else min(timeout, _ATTEMPT_TIMEOUT)
        pending_addrs = _interleave(addrs)

        async def attempt(addr: str) -> httpcore.AsyncNetworkStream:
            try:
                return await asyncio.wait_for(
                    self._inner.connect_tcp(addr, port, timeout=attempt_timeout, local_address=local_address,
                                            socket_options=socket_options), attempt_timeout)
            except asyncio.TimeoutError as exc:
                raise httpcore.ConnectTimeout(f"quá {attempt_timeout:g} s: {addr}") from exc

        tasks: set[asyncio.Task] = set()
        last: Exception | None = None
        winner: httpcore.AsyncNetworkStream | None = None
        try:
            while winner is None and (pending_addrs or tasks):
                if pending_addrs:
                    tasks.add(asyncio.ensure_future(attempt(pending_addrs.pop(0))))
                done, tasks = await asyncio.wait(tasks, timeout=_HE_DELAY if pending_addrs else None,
                                                 return_when=asyncio.FIRST_COMPLETED)
                for task in done:
                    exc = task.exception()
                    if exc is None:
                        if winner is None:
                            winner = task.result()
                        else:
                            await task.result().aclose()
                    elif isinstance(exc, (httpcore.ConnectError, httpcore.ConnectTimeout)):
                        last = exc
                    else:
                        raise exc
        finally:
            for task in tasks:
                task.cancel()
            if tasks:
                await asyncio.gather(*tasks, return_exceptions=True)
        if winner is not None:
            return winner
        assert last is not None
        raise last

    async def connect_unix_socket(self, path: str, timeout: float | None = None,
                                  socket_options: Iterable | None = None) -> httpcore.AsyncNetworkStream:
        raise BlockedAddressError("Không hỗ trợ unix socket")

    async def sleep(self, seconds: float) -> None:
        await self._inner.sleep(seconds)


def pinned_transport(pins: Pins) -> httpx.AsyncHTTPTransport:
    """AsyncHTTPTransport mà mọi kết nối TCP đi qua `_PinnedBackend(pins)`."""
    transport = httpx.AsyncHTTPTransport(retries=0)
    pool = getattr(transport, "_pool", None)
    inner = getattr(pool, "_network_backend", None)
    if inner is None:  # httpx/httpcore đổi cấu trúc nội bộ -> không chạy khi thiếu lớp bảo vệ
        raise RuntimeError("httpx/httpcore không hỗ trợ network backend tuỳ biến — cần ghim phiên bản")
    pool._network_backend = _PinnedBackend(inner, pins)
    return transport


@dataclass
class FetchResult:
    content: bytes
    headers: httpx.Headers
    url: str            # URL cuối cùng sau redirect
    status: int


def browser_headers(accept: str = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                    accept_language: str = "zh-CN,zh;q=0.9,ja;q=0.8,en-US;q=0.7,en;q=0.6,vi;q=0.5",
                    referer: str | None = None) -> dict[str, str]:
    headers = {
        "User-Agent": BROWSER_UA,
        "Accept": accept,
        "Accept-Language": accept_language,
    }
    if referer:
        headers["Referer"] = referer
    return headers


async def fetch_bytes(url: str, headers: dict[str, str] | None = None, max_bytes: int = 5 * 1024 * 1024,
                      timeout: float = DEFAULT_TIMEOUT, max_redirects: int = MAX_REDIRECTS,
                      total_timeout: float | None = TOTAL_TIMEOUT) -> FetchResult:
    """GET với redirect thủ công, kiểm `check_public_url_async` ở mỗi bước, cắt khi vượt `max_bytes`.

    Kết nối ghim vào IP đã kiểm (chống DNS rebinding). `total_timeout`: hạn tổng cho cả lần fetch.
    ValueError: URL bị chặn. FetchError: lỗi mạng, HTTP >= 400, quá nhiều redirect, quá lớn, quá giờ.
    """
    pins: Pins = {}
    current = await check_public_url_async(url, pins)
    coro = _fetch(current, dict(headers or browser_headers()), max_bytes, timeout, max_redirects, pins)
    if not total_timeout:
        return await coro
    try:
        return await asyncio.wait_for(coro, total_timeout)
    except asyncio.TimeoutError as exc:
        raise FetchError(f"Quá thời gian tải (> {total_timeout:g} s): {current}") from exc


async def _fetch(current: str, headers: dict[str, str], max_bytes: int, timeout: float, max_redirects: int,
                 pins: Pins) -> FetchResult:
    async with httpx.AsyncClient(follow_redirects=False, timeout=timeout, trust_env=False,
                                 transport=pinned_transport(pins)) as client:
        for _hop in range(max_redirects + 1):
            try:
                async with client.stream("GET", current, headers=headers) as resp:
                    if resp.status_code in (301, 302, 303, 307, 308) and "location" in resp.headers:
                        nxt = urljoin(current, resp.headers["location"])
                        current = await check_public_url_async(nxt, pins)
                        continue
                    declared = resp.headers.get("content-length")
                    if declared and declared.isdigit() and int(declared) > max_bytes:
                        raise FetchError(f"Nội dung quá lớn (> {max_bytes // (1024 * 1024)} MB)")
                    buf = bytearray()
                    async for chunk in resp.aiter_bytes():
                        buf.extend(chunk)
                        if len(buf) > max_bytes:
                            raise FetchError(f"Nội dung quá lớn (> {max_bytes // (1024 * 1024)} MB)")
                    content = bytes(buf)
                    if resp.status_code >= 400:
                        raise FetchError(_http_error_message(resp.status_code, content))
                    return FetchResult(content, resp.headers, current, resp.status_code)
            except httpx.TimeoutException as exc:
                raise FetchError(f"Hết thời gian chờ khi tải {current}") from exc
            except httpx.HTTPError as exc:
                raise FetchError(f"Lỗi mạng khi tải {current}: {exc.__class__.__name__}") from exc
    raise FetchError(f"Quá nhiều chuyển hướng (> {max_redirects})")


def _http_error_message(status: int, content: bytes) -> str:
    head = content[:20000].lower()
    if (b"just a moment" in head or b"cf-chl" in head or b"challenge-platform" in head
            or b"cf_chl_opt" in head):
        return f"Site chặn bot bằng Cloudflare (HTTP {status}) — không tải tự động được"
    return f"Site trả lỗi HTTP {status}"
