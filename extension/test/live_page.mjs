// Thử chế độ cả trang trên trang thật trong Chrome debug riêng (9333).
//   node extension/test/live_page.mjs <url> <tên> [--wait=ms] [--speed=px/s] [--secs=N] [--ocr=ko]
// Mở tab, bấm (tas:trigger) bật chế độ, cuộn đều, ghi tiến độ + ảnh màn hình docs/qc/screens/page-live-<tên>-*.png.
import { openTarget, sleep } from './cdp.mjs';

const PORT = 9333;
const EXT_ID = 'foljbdnkgnmcamgpmhonjkekakjifmlc';
const [url, name] = process.argv.slice(2);
const opt = Object.fromEntries(process.argv.slice(4).map((a) => a.replace(/^--/, '').split('=')));
const shot = (s) => `e:/translaterartsup/docs/qc/screens/page-live-${name}-${s}.png`;

const pop = await openTarget(PORT, `chrome-extension://${EXT_ID}/popup.html`);
await pop.send('Runtime.enable');
await sleep(800);
await pop.eval(`chrome.storage.sync.set({ backendUrl: 'http://127.0.0.1:8765', engine: 'microsoft', ocrLang: ${JSON.stringify(opt.ocr || 'auto')}, tapMode: 'page', imageMode: true, textMode: false, disabledSites: [] }).then(() => true)`);

const p = await openTarget(PORT, 'about:blank');
await p.send('Page.enable'); await p.send('Runtime.enable');
const contexts = [];
p.on((m) => { if (m.method === 'Runtime.executionContextCreated') contexts.push(m.params.context); });
await p.send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 850, deviceScaleFactor: 1, mobile: false });
await p.send('Page.navigate', { url });
await sleep(+(opt.wait || 7000));
await fetch(`http://127.0.0.1:${PORT}/json/activate/${p.id}`);
const iso = () => contexts.filter((c) => c.auxData && c.auxData.type === 'isolated' && /chrome-extension:\/\//.test(c.origin || '')).pop();
const evalIso = async (expr) => {
  const c = iso();
  if (!c) throw new Error('chưa có content script (tải lại extension + F5?)');
  const r = await p.send('Runtime.evaluate', { expression: expr, contextId: c.id, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
console.log('title:', await p.eval('document.title'), '| imgs:', await p.eval('document.images.length'), '| scrollH:', await p.eval('document.documentElement.scrollHeight'));
await p.shot(shot('0before'));
const [bx, by] = await evalIso(`(() => { const r = globalThis.__tasInternal.btn.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
const t0 = Date.now();
await p.mouse('mouseMoved', bx, by, 0); await p.mouse('mousePressed', bx, by); await sleep(60); await p.mouse('mouseReleased', bx, by, 0);
const STAT = `(() => { const I = globalThis.__tasInternal; const rows = []; for (const [el, it] of I.pm.items) rows.push({ k: it.kind, st: it.status, b: it.boxes.length, cap: it.cap, err: it.err, top: Math.round(el.getBoundingClientRect().top), h: Math.round(el.getBoundingClientRect().height), src: (it.src || '').slice(-40) });
  return { active: I.pm.active, core: I.shadow.querySelector('.core').textContent, rows }; })()`;
const speed = +(opt.speed || 400);
const secs = +(opt.secs || 60);
const doneAt = new Map();
const stuck = {};
let y = 0; let last = Date.now(); let shots = 0;
for (let i = 0; Date.now() - t0 < secs * 1000; i++) {
  await sleep(250);
  const st = await evalIso(STAT);
  st.rows.forEach((r, idx) => { if (r.st === 'done' && !doneAt.has(idx)) doneAt.set(idx, Date.now() - t0); });
  if (Date.now() - t0 > 3000) {
    y += speed * ((Date.now() - last) / 1000);
    await p.eval(`window.scrollTo(0, ${Math.round(y)}); true`);
    st.rows.forEach((r, idx) => { if (r.top < 800 && r.top + r.h > 0 && r.st !== 'done' && r.st !== 'error') stuck[idx] = (stuck[idx] || 0) + 1; });
  }
  last = Date.now();
  if (i % 24 === 23 && shots < 4) { shots++; await p.shot(shot(`s${shots}`)); }
}
const fin = await evalIso(STAT);
console.log('active:', fin.active, '| nút:', fin.core, '| ảnh:', fin.rows.length, '| scroll tới', Math.round(y), 'px');
const byState = {}; fin.rows.forEach((r) => { byState[r.st] = (byState[r.st] || 0) + 1; });
console.log('trạng thái:', JSON.stringify(byState), '| có khung:', fin.rows.filter((r) => r.b > 0).length, '| tổng khung:', fin.rows.reduce((a, r) => a + r.b, 0), '| qua chụp dự phòng:', fin.rows.filter((r) => r.cap).length);
console.log('lỗi:', JSON.stringify(fin.rows.filter((r) => r.st === 'error').map((r) => r.err).slice(0, 3)));
console.log('xong lúc (ms):', JSON.stringify([...doneAt.entries()].slice(0, 40)));
console.log('mẫu 250ms ảnh đang hiện mà chưa xong:', JSON.stringify(stuck));
await p.shot(shot('end'));
await p.eval('window.scrollTo(0, 0); true');
if (opt.keep === undefined) { await p.mouse('mouseMoved', bx, by, 0); await p.mouse('mousePressed', bx, by); await sleep(60); await p.mouse('mouseReleased', bx, by, 0); await sleep(300); console.log('tắt ->', await evalIso('globalThis.__tasInternal.pm.active')); }
await p.close(); await pop.close();
await sleep(200);
process.exit(0);
