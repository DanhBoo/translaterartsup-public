// Đo chi phí extension thật trong Chrome debug riêng (9333). Dùng để so trước / sau tối ưu.
//   node extension/test/measure.mjs load <url>            -> thời gian nạp / chạy mỗi file extension khi trang tải (trace)
//   node extension/test/measure.mjs tap <url> [--ocr=ko]  -> bấm nút, đo tới khi có khung dịch đầu tiên trong khung nhìn
import { openTarget, sleep } from './cdp.mjs';

const PORT = 9333;
const EXT_ID = process.env.EXT_ID || 'foljbdnkgnmcamgpmhonjkekakjifmlc';
const [mode, url] = process.argv.slice(2);
const opt = Object.fromEntries(process.argv.slice(3).filter((a) => a.startsWith('--')).map((a) => a.replace(/^--/, '').split('=')));

const pop = await openTarget(PORT, `chrome-extension://${EXT_ID}/popup.html`);
await pop.send('Runtime.enable');
await sleep(600);
await pop.eval(`chrome.storage.sync.set({ backendUrl: 'http://127.0.0.1:8765', engine: 'microsoft', ocrLang: ${JSON.stringify(opt.ocr || 'auto')}, tapMode: 'page', imageMode: true, textMode: false, autoMode: false, webTranslate: ${opt.auto !== undefined}, disabledSites: [], excludeSites: [] }).then(() => true)`);

const p = await openTarget(PORT, 'about:blank');
await p.send('Page.enable'); await p.send('Runtime.enable');
const contexts = [];
p.on((m) => { if (m.method === 'Runtime.executionContextCreated') contexts.push(m.params.context); });
await p.send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 850, deviceScaleFactor: 1, mobile: false });
await fetch(`http://127.0.0.1:${PORT}/json/activate/${p.id}`);

if (mode === 'load') {
  const events = [];
  p.on((m) => { if (m.method === 'Tracing.dataCollected') events.push(...m.params.value); });
  const done = new Promise((r) => p.on((m) => { if (m.method === 'Tracing.tracingComplete') r(); }));
  await p.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'v8', 'v8.execute', 'disabled-by-default-devtools.timeline'] } });
  await p.send('Page.navigate', { url });
  await sleep(6000);
  await p.send('Tracing.end');
  await done;
  const per = {};
  const add = (f, k, d) => { per[f] = per[f] || {}; per[f][k] = (per[f][k] || 0) + d; };
  for (const e of events) {
    const d = e.args && e.args.data;
    const u = d && (d.url || d.fileName || d.scriptName);
    if (!u || !u.startsWith('chrome-extension://')) continue;
    if (!['EvaluateScript', 'v8.compile', 'v8.compileModule', 'FunctionCall', 'v8.callFunction'].includes(e.name)) continue;
    if (e.ph !== 'X' || !e.dur) continue;
    add(u.split('/').pop(), e.name, e.dur / 1000);
  }
  console.log(JSON.stringify(Object.fromEntries(Object.entries(per).map(([f, o]) => [f, Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +v.toFixed(2)]))])), null, 1));
  const tot = Object.values(per).reduce((a, o) => a + (o.EvaluateScript || 0) + (o.FunctionCall || 0), 0);
  console.log('Tổng EvaluateScript + FunctionCall của extension (ms):', tot.toFixed(2));
} else {
  await p.send('Page.navigate', { url });
  await sleep(+(opt.wait || 6000));
  const iso = () => contexts.filter((c) => c.auxData && c.auxData.type === 'isolated' && /chrome-extension:\/\//.test(c.origin || '')).pop();
  const evalIso = async (expr) => {
    const c = iso();
    if (!c) throw new Error('chưa có content script');
    const r = await p.send('Runtime.evaluate', { expression: expr, contextId: c.id, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const [bx, by] = await evalIso(`(() => { const r = globalThis.__tasInternal.btn.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  const FIRST = `(() => { const I = globalThis.__tasInternal; const L = I.shadow.querySelector('.pm-layer'); if (!L) return 0; let n = 0; for (const b of L.querySelectorAll('.box')) { const r = b.getBoundingClientRect(); if (r.width && r.bottom > 0 && r.top < innerHeight) n++; } return n; })()`;
  const t0 = Date.now();
  await p.mouse('mouseMoved', bx, by, 0); await p.mouse('mousePressed', bx, by); await sleep(60); await p.mouse('mouseReleased', bx, by, 0);
  let first = -1;
  let layerAt = -1;
  while (Date.now() - t0 < 60000) {
    await sleep(100);
    if (layerAt < 0 && await evalIso(`!!globalThis.__tasInternal.shadow.querySelector('.pm-layer')`)) layerAt = Date.now() - t0;
    const n = await evalIso(FIRST);
    if (n > 0) { first = Date.now() - t0; break; }
  }
  console.log(JSON.stringify({ layerAtMs: layerAt, firstOverlayInViewMs: first }));
  await p.shot(`e:/translaterartsup/docs/qc/screens/measure-${opt.name || 'x'}.png`);
  await evalIso(`globalThis.__tasInternal.pm.active ? (globalThis.__tasInternal.pm.stop(), true) : false`);
}
await p.close(); await pop.close();
process.exit(0);
