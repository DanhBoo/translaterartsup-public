#!/bin/sh
# wrapper: nạp lại extension (đánh thức service worker) rồi chạy live-drive
cd "$(dirname "$0")/.." && node tools/debug-chrome.mjs >/dev/null && node tools/live-drive.mjs "$@"
