"""In "<sha1 của requirements.txt> <port>" cho run.bat (chạy từ thư mục gốc dự án)."""
import hashlib
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root))
digest = hashlib.sha1((root / "requirements.txt").read_bytes()).hexdigest()
try:
    from app.config import settings
    port = settings.port
except Exception:
    port = 8765
print(digest, port)
