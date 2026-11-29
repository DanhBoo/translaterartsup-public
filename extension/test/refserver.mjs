// Máy chủ ảnh giả "chống hotlink" cho test thật: node extension/test/refserver.mjs [cổng=8792]
// - /assets/*  chỉ trả ảnh nếu Referer bắt đầu bằng REFERER_OK (mặc định http://127.0.0.1:8790/), nếu không 403.
// - /blocked/* chỉ cho thẻ <img> của trang (Sec-Fetch-Dest: image), tải bằng fetch thì 403 (thử đường chụp khung nhìn dự phòng).
// - Ghi log từng request: Referer + thời điểm (đọc qua GET /__log).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const port = Number(process.argv[2] || 8792);
const OK = process.env.REFERER_OK || 'http://127.0.0.1:8790/';
const root = path.dirname(fileURLToPath(import.meta.url));
const log = [];
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/__log') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(log)); return; }
  const ref = req.headers.referer || '';
  const entry = { t: Date.now(), path: u.pathname, referer: ref, dest: req.headers['sec-fetch-dest'] || '' };
  log.push(entry);
  const dest = req.headers['sec-fetch-dest'] || '';
  // /blocked/: trình duyệt hiển thị ảnh bình thường (dest=image) nhưng tải kiểu fetch (dest=empty) thì 403 — như site chặn công cụ tải.
  const blockedFetch = u.pathname.startsWith('/blocked/') && dest !== 'image';
  if (blockedFetch || !ref.startsWith(OK)) { entry.status = 403; res.statusCode = 403; res.end('forbidden'); return; }
  const file = path.join(root, u.pathname.replace(/^\/blocked/, '').replace(/\.\./g, ''));
  if (!fs.existsSync(file)) { entry.status = 404; res.statusCode = 404; res.end('nf'); return; }
  entry.status = 200;
  res.setHeader('content-type', 'image/png');
  res.setHeader('access-control-allow-origin', '*');
  fs.createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log('refserver on ' + port));
