import asyncio

import httpx
import pytest

from app import netsafe
from app.netsafe import FetchError, check_public_url, fetch_bytes


@pytest.mark.parametrize("url", [
    "http://127.0.0.1/",
    "http://127.1.2.3:8765/api/meta",
    "http://localhost:8765/",
    "http://sub.localhost/",
    "http://10.0.0.5/",
    "http://192.168.1.1/admin",
    "http://172.16.0.1/",
    "http://169.254.169.254/latest/meta-data/",
    "http://100.64.0.1/",
    "http://0.0.0.0/",
    "http://224.0.0.1/",
    "http://[::1]/",
    "http://[::]/",
    "http://[fe80::1]/",
    "http://[fc00::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[::ffff:10.0.0.1]/",
    "file:///C:/Windows/win.ini",
    "ftp://example.com/file.txt",
    "gopher://example.com/",
    "javascript:alert(1)",
    "http://user:pass@93.184.215.14/",
    "",
    "not a url",
])
def test_rejects_non_public(url):
    with pytest.raises(ValueError):
        check_public_url(url)


def test_public_ip_literal_allowed_and_normalized():
    assert check_public_url("  HTTP://93.184.215.14/a?b=1#frag ") == "http://93.184.215.14/a?b=1"
    assert check_public_url("https://[2606:4700::1111]/") == "https://[2606:4700::1111]/"


def test_hostname_resolving_to_private_is_rejected(monkeypatch):
    monkeypatch.setattr(netsafe, "_resolve", lambda host, port: ["93.184.215.14", "10.1.2.3"])
    with pytest.raises(ValueError):
        check_public_url("https://evil.example/")


def test_hostname_resolving_to_public_is_allowed(monkeypatch):
    monkeypatch.setattr(netsafe, "_resolve", lambda host, port: ["93.184.215.14"])
    assert check_public_url("https://Novel.Example/ch/1.html") == "https://novel.example/ch/1.html"


_REAL_ASYNC_CLIENT = httpx.AsyncClient


def _use_transport(monkeypatch, handler):
    real = _REAL_ASYNC_CLIENT

    def factory(*args, **kwargs):
        kwargs["transport"] = httpx.MockTransport(handler)
        return real(*args, **kwargs)

    monkeypatch.setattr(netsafe.httpx, "AsyncClient", factory)


def test_redirect_to_private_is_blocked(monkeypatch):
    def handler(request):
        return httpx.Response(302, headers={"location": "http://127.0.0.1/admin"})

    _use_transport(monkeypatch, handler)
    with pytest.raises(ValueError):
        asyncio.run(fetch_bytes("http://93.184.215.14/start"))


def test_redirects_followed_and_limited(monkeypatch):
    seen = []

    def handler(request):
        seen.append(str(request.url))
        n = int(request.url.path.strip("/") or 0)
        if n < 3:
            return httpx.Response(301, headers={"location": f"/{n + 1}"})
        return httpx.Response(200, content=b"done", headers={"content-type": "text/plain"})

    _use_transport(monkeypatch, handler)
    res = asyncio.run(fetch_bytes("http://93.184.215.14/0"))
    assert res.content == b"done" and res.url.endswith("/3") and len(seen) == 4

    def loop(request):
        return httpx.Response(302, headers={"location": "/again"})

    _use_transport(monkeypatch, loop)
    with pytest.raises(FetchError):
        asyncio.run(fetch_bytes("http://93.184.215.14/x"))


def test_size_cap(monkeypatch):
    _use_transport(monkeypatch, lambda request: httpx.Response(200, content=b"x" * 2048))
    with pytest.raises(FetchError):
        asyncio.run(fetch_bytes("http://93.184.215.14/big", max_bytes=1024))


def test_http_error_and_cloudflare_message(monkeypatch):
    body = b"<html><head><title>Just a moment...</title></head></html>"
    _use_transport(monkeypatch, lambda request: httpx.Response(403, content=body))
    with pytest.raises(FetchError, match="Cloudflare"):
        asyncio.run(fetch_bytes("http://93.184.215.14/"))


@pytest.mark.network
def test_example_com_allowed():
    assert check_public_url("https://example.com") == "https://example.com/"


# ---------------------------------------------------- Happy Eyeballs (CR r2 #3) + NAT64
import asyncio as _asyncio
import time as _time

import httpcore as _httpcore


class _FakeStream:
    def __init__(self, addr):
        self.addr = addr

    async def aclose(self):
        pass


def _fake_backend(behaviors, log):
    class Fake(_httpcore.AsyncNetworkBackend):
        async def connect_tcp(self, host, port, timeout=None, local_address=None, socket_options=None):
            log.append(host)
            kind = behaviors[host]
            if kind == "hang":
                await _asyncio.sleep(3600)
            if kind == "refuse":
                raise _httpcore.ConnectError("refused")
            return _FakeStream(host)

        async def connect_unix_socket(self, *a, **k):
            raise AssertionError

        async def sleep(self, seconds):
            await _asyncio.sleep(seconds)
    return Fake()


def _race(behaviors, addrs, **kw):
    log = []
    backend = netsafe._PinnedBackend(_fake_backend(behaviors, log), {("h.example", 443): addrs})
    t0 = _time.monotonic()
    try:
        res = _asyncio.run(backend.connect_tcp("h.example", 443, timeout=20.0))
    except Exception as exc:  # noqa: BLE001
        res = exc
    return res, _time.monotonic() - t0, log


def test_race_blackholed_first_address_falls_through_fast():
    res, dt, log = _race({"2606:4700::1111": "hang", "93.184.215.14": "ok"}, ["2606:4700::1111", "93.184.215.14"])
    assert isinstance(res, _FakeStream) and res.addr == "93.184.215.14"
    assert dt < 1.0 and log == ["2606:4700::1111", "93.184.215.14"]


def test_race_refused_first_is_immediate():
    res, dt, _ = _race({"93.184.215.14": "refuse", "93.184.215.15": "ok"}, ["93.184.215.14", "93.184.215.15"])
    assert res.addr == "93.184.215.15" and dt < netsafe._HE_DELAY


def test_race_all_bad_raises_connect_error_within_budget(monkeypatch):
    monkeypatch.setattr(netsafe, "_ATTEMPT_TIMEOUT", 0.5)
    res, dt, _ = _race({"2606:4700::1111": "hang", "93.184.215.14": "hang"}, ["2606:4700::1111", "93.184.215.14"])
    assert isinstance(res, _httpcore.ConnectTimeout) and dt < 2.0


def test_all_bad_via_fetch_bytes_is_fetcherror(monkeypatch):
    from httpcore._backends.auto import AutoBackend
    monkeypatch.setattr(netsafe, "_resolve", lambda h, p: ["93.184.215.14", "93.184.215.15"])
    monkeypatch.setattr(AutoBackend, "connect_tcp", lambda self, host, port, **k: _refuse())
    with pytest.raises(FetchError):
        _asyncio.run(fetch_bytes("http://x.example/", total_timeout=5))


async def _refuse():
    raise _httpcore.ConnectError("refused")


def test_interleave_v6_v4():
    assert netsafe._interleave(["1.1.1.1", "1.1.1.2", "2606::1", "2606::2"]) == ["2606::1", "1.1.1.1", "2606::2", "1.1.1.2"]


def test_nat64_allowed_only_with_public_embedded_ipv4():
    import ipaddress
    assert netsafe._ip_is_public(ipaddress.ip_address("64:ff9b::808:808"))      # 8.8.8.8
    assert not netsafe._ip_is_public(ipaddress.ip_address("64:ff9b::7f00:1"))   # 127.0.0.1
    assert not netsafe._ip_is_public(ipaddress.ip_address("64:ff9b::a00:1"))    # 10.0.0.1
