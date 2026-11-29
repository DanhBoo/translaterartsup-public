"""Mở trình duyệt ngay khi server nhận kết nối (thay cho `timeout 3` cố định của run.bat).

    python scripts/open_when_ready.py <port>
"""
import socket
import sys
import time
import webbrowser

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
deadline = time.time() + 60
while time.time() < deadline:
    try:
        socket.create_connection(("127.0.0.1", port), timeout=0.3).close()
        break
    except OSError:
        time.sleep(0.1)
else:
    sys.exit(1)
webbrowser.open(f"http://127.0.0.1:{port}/")
