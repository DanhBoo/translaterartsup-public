// CDP tối giản (WebSocket có sẵn trong Node 24). Chrome chạy với profile tạm riêng, cổng 9340. KHÔNG đụng profile thật.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

export const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
export const PORT = Number(process.env.TAS_PORT || 9340);

export async function launch(profileDir, extra = []) {
  fs.mkdirSync(profileDir, { recursive: true });
  const p = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profileDir}`, '--no-first-run',
    '--no-default-browser-check', '--disable-extensions', '--window-size=500,900', 'about:blank', ...extra], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) return p; } catch (e) { /* chờ */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Chrome không lên');
}

export async function newTab(url = 'about:blank') {
  const r = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  return r.json();
}

export class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl); this.id = 0; this.cb = new Map(); this.ev = [];
    this.open = new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; });
    this.ws.onmessage = (m) => this._msg(JSON.parse(m.data));
  }
  _msg(m) {
    if (m.id && this.cb.has(m.id)) { const { res, rej } = this.cb.get(m.id); this.cb.delete(m.id); if (m.error) rej(new Error(JSON.stringify(m.error))); else res(m.result); return; }
    if (m.method) for (const f of this.ev) f(m);
  }
  on(f) { this.ev.push(f); }
  send(method, params = {}) { return new Promise((res, rej) => { const id = ++this.id; this.cb.set(id, { res, rej }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async eval(expr, awaitPromise = true, contextId = undefined) {
    const r = await this.send('Runtime.evaluate', Object.assign({ expression: expr, awaitPromise, returnByValue: true }, contextId ? { contextId } : {}));
    if (r.exceptionDetails) throw new Error('eval: ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || JSON.stringify(r.exceptionDetails)));
    return r.result.value;
  }
  async shot(file) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  }
  close() { try { this.ws.close(); } catch (e) { /* bỏ */ } }
}

/** Gắn binding __gmFetch: nhận yêu cầu từ shim, tải bằng Node (không CORS), trả lại qua window.__gmResp. */
export function attachGmBinding(cdp, log = () => {}) {
  cdp.on(async (m) => {
    if (m.method !== 'Runtime.bindingCalled' || m.params.name !== '__gmFetch') return;
    const q = JSON.parse(m.params.payload);
    let payload;
    try {
      const headers = Object.assign({ 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1' }, q.headers || {});
      const r = await fetch(q.url, { method: q.method, headers, body: q.data, redirect: 'follow' });
      const buf = Buffer.from(await r.arrayBuffer());
      const hdr = [...r.headers.entries()].map(([k, v]) => `${k}: ${v}`).join('\r\n');
      payload = { status: r.status, headers: hdr, url: r.url, type: r.headers.get('content-type') || '' };
      if (q.rt) payload.b64 = buf.toString('base64'); else payload.text = buf.toString('utf8');
      log(`gm ${q.method} ${q.url.slice(0, 90)} -> ${r.status} ${buf.length}B`);
    } catch (e) { payload = { error: String((e && e.message) || e) }; log('gm ERR ' + q.url.slice(0, 80) + ' ' + payload.error); }
    cdp.send('Runtime.evaluate', { expression: `window.__gmResp(${q.id}, ${JSON.stringify(payload)})`, contextId: m.params.executionContextId }).catch(() => {});
  });
}

export function staticServer(port, routes, headersFor = () => ({})) {
  const mime = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.js': 'text/javascript', '.jpg': 'image/jpeg' };
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    for (const [prefix, dir] of routes) {
      if (u.startsWith(prefix)) {
        const f = path.join(dir, u.slice(prefix.length) || 'index.html');
        if (fs.existsSync(f) && fs.statSync(f).isFile()) { res.writeHead(200, Object.assign({ 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' }, headersFor(u))); fs.createReadStream(f).pipe(res); return; }
      }
    }
    res.writeHead(404); res.end('nf');
  });
  return new Promise((r) => srv.listen(port, '127.0.0.1', () => r(srv)));
}
