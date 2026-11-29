"""Cache bản dịch trong SQLite (data/cache.sqlite). Thread-safe, xoá file lúc nào cũng được.

`get` / `set` đồng bộ (nhanh: một connection, WAL). Trong code async có thể dùng `aget` / `aset`
(chạy trong thread pool) để một lần ghi đĩa chậm không chặn event loop.
"""

from __future__ import annotations

import hashlib
import logging
import sqlite3
import threading
import time
from pathlib import Path

from app import config

log = logging.getLogger(__name__)

DB_PATH: Path = config.CACHE_PATH  # test có thể monkeypatch
ENABLED: bool = True
BUSY_TIMEOUT = 2.0

_lock = threading.Lock()
_conn: sqlite3.Connection | None = None
_conn_path: Path | None = None


def _connect() -> sqlite3.Connection:
    global _conn, _conn_path
    if _conn is not None and _conn_path == DB_PATH:
        return _conn
    if _conn is not None:
        try:
            _conn.close()
        except sqlite3.Error:
            pass
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    # timeout ngắn: khoá chỉ tranh chấp khi có tiến trình khác (vd 2 server) cùng file.
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False, timeout=BUSY_TIMEOUT)
    try:
        conn.execute("PRAGMA journal_mode=WAL")
    except sqlite3.Error:
        pass
    conn.execute(
        "CREATE TABLE IF NOT EXISTS cache (k TEXT PRIMARY KEY, v TEXT NOT NULL, ts INTEGER NOT NULL)"
    )
    conn.commit()
    _conn, _conn_path = conn, DB_PATH
    return conn


def make_key(*parts: str) -> str:
    h = hashlib.sha256()
    for p in parts:
        h.update(str(p).encode("utf-8"))
        h.update(b"\x1f")
    return h.hexdigest()


def get(key: str) -> str | None:
    if not ENABLED:
        return None
    with _lock:
        try:
            row = _connect().execute("SELECT v FROM cache WHERE k = ?", (key,)).fetchone()
        except sqlite3.Error as e:
            log.warning("cache get lỗi: %s", e)
            return None
    return row[0] if row else None


def set(key: str, value: str) -> None:  # noqa: A001 - tên theo interface
    if not ENABLED:
        return
    with _lock:
        try:
            conn = _connect()
            conn.execute(
                "INSERT OR REPLACE INTO cache (k, v, ts) VALUES (?, ?, ?)",
                (key, value, int(time.time())),
            )
            conn.commit()
        except sqlite3.Error as e:
            log.warning("cache set lỗi: %s", e)


def close() -> None:
    """Đóng kết nối (dùng trong test / khi tắt app)."""
    global _conn, _conn_path
    with _lock:
        if _conn is not None:
            try:
                _conn.close()
            except sqlite3.Error:
                pass
        _conn, _conn_path = None, None
