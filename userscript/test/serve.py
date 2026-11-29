"""Máy chủ tĩnh có CORS cho test: python serve.py <cổng> <thư mục gốc>  (mặc định 8790 = thư mục userscript)."""
import http.server
import os
import sys


class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8790
    root = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    os.chdir(root)
    http.server.ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()
