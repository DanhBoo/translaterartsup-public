// Mở Chrome RIÊNG (profile .chrome-debug-profile, cổng 9333, có cửa sổ) + nạp extension qua CDP.
// Không đụng Chrome thường của bạn. Chạy: debug-chrome.bat [URL]
// Extension nạp qua Extensions.loadUnpacked KHÔNG được nhớ giữa các lần mở -> script này nạp lại mỗi lần.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = process.env.DEBUG_PORT || '9333';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const profile = path.join(root, '.chrome-debug-profile');
const extDir = path.join(root, 'extension');
const url = process.argv[2] || 'about:blank';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const base = `http://127.0.0.1:${PORT}`;

async function version() {
  try { return await (await fetch(`${base}/json/version`, { signal: AbortSignal.timeout(1500) })).json(); } catch { return null; }
}

let v = await version();
if (!v) {
  const child = spawn(CHROME, [
    `--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`, '--enable-unsafe-extension-debugging',
    '--no-first-run', '--no-default-browser-check', '--window-size=1200,900', 'about:blank',
  ], { detached: true, stdio: 'ignore' });
  child.unref();
  for (let i = 0; i < 40 && !v; i++) { await sleep(500); v = await version(); }
  if (!v) { console.error('Chrome không mở được cổng ' + PORT); process.exit(1); }
} else console.log('Chrome debug đã chạy sẵn, dùng lại.');

function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let n = 0; const pend = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
  const ready = new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  return { async send(method, params = {}) { await ready; const id = ++n; ws.send(JSON.stringify({ id, method, params })); return new Promise((r) => pend.set(id, r)); }, close: () => ws.close() };
}

const b = cdp(v.webSocketDebuggerUrl);
const r = await b.send('Extensions.loadUnpacked', { path: extDir });
if (r.error) console.log('LOAD_ERROR=' + JSON.stringify(r.error)); else console.log('EXT_ID=' + r.result.id);
b.close();
if (url !== 'about:blank') await fetch(`${base}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
console.log(`Chrome debug: ${base}  profile: ${profile}`);
