// node run.mjs <firefox|webkit> <text|comic|ui> [url] [--secs N] [--name x] [--settings json]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(here, 'browsers');
const { firefox, webkit, devices } = await import('playwright');
const root = path.join(here, '..', '..');
const [engine, mode, url0] = process.argv.slice(2);
const flag = (k, d) => { const i = process.argv.indexOf('--' + k); return i >= 0 ? process.argv[i + 1] : d; };
const secs = Number(flag('secs', 300)); const name = flag('name', `${engine}-${mode}`);
const shotDir = path.join(root, 'docs', 'qc', 'screens'); fs.mkdirSync(shotDir, { recursive: true });
const script = fs.readFileSync(path.join(here, '..', 'translaterartsup.test.user.js'), 'utf8');
const shim = fs.readFileSync(path.join(here, 'gmshim.js'), 'utf8');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const settings = Object.assign({ excludeSites: [], excludeBuiltin: false, webTranslate: mode === 'text' }, JSON.parse(flag('settings', '{}')));
const preset = { settings: JSON.stringify(settings) };
const FF_UA = 'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0';
const type = engine === 'firefox' ? firefox : webkit;
const browser = await type.launch({ headless: true });
const ctxOpt = engine === 'webkit' ? { ...devices['iPhone 13'] } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: mode !== 'ui', userAgent: FF_UA };
const ctx = await browser.newContext(ctxOpt);
await ctx.exposeFunction('__gmFetch', async (s) => {
  const q = JSON.parse(s);
  try {
    const headers = Object.assign({ 'User-Agent': ctxOpt.userAgent || devices['iPhone 13'].userAgent }, q.headers || {});
    const r = await fetch(q.url, { method: q.method, headers, body: q.data, redirect: 'follow' });
    const buf = Buffer.from(await r.arrayBuffer());
    const p = { status: r.status, headers: [...r.headers.entries()].map(([k, v]) => `${k}: ${v}`).join('\r\n'), url: r.url, type: r.headers.get('content-type') || '' };
    if (q.rt) p.b64 = buf.toString('base64'); else p.text = buf.toString('utf8');
    return p;
  } catch (e) { return { error: String((e && e.message) || e) }; }
});
const variant = engine === 'firefox' ? 'violentmonkey' : 'userscripts';
await ctx.addInitScript(`window.__TAS_GMVARIANT__=${JSON.stringify(variant)};window.__TAS_PRESET__=${JSON.stringify(preset)};
(function(){const o=Element.prototype.attachShadow;window.__shadows=[];Element.prototype.attachShadow=function(i){const r=o.call(this,i);window.__shadows.push(r);return r;};
window.__errs=[];addEventListener('unhandledrejection',e=>window.__errs.push('unhandledrejection: '+(e.reason&&(e.reason.stack||e.reason.message)||e.reason)));
addEventListener('error',e=>window.__errs.push('error: '+e.message+' @'+e.filename+':'+e.lineno));})();\n${shim}\n`);
await ctx.addInitScript(script);
const page = await ctx.newPage();
const cons = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) || /TAS/.test(m.text())) cons.push(m.type() + ': ' + m.text().slice(0, 300)); });
page.on('pageerror', (e) => cons.push('pageerror: ' + String(e.message).slice(0, 300)));
const H = (expr) => page.evaluate(`(() => { const A = window.__TAS_HARNESS__.api; return (${expr}); })()`);
async function waitFor(expr, ms) { const t0 = Date.now(); for (;;) { let v = false; try { v = await H(expr); } catch (e) {} if (v) return Date.now() - t0; if (Date.now() - t0 > ms) throw new Error('timeout ' + expr); await sleep(500); } }
const out = { engine, mode, variant, ua: await page.evaluate('navigator.userAgent') };
const shot = (n) => page.screenshot({ path: path.join(shotDir, `compat-${name}-${n}.png`) }).catch((e) => log('shot fail', e.message));
async function tapFab() {
  const [x, y] = await H('(() => { const b = A.UI.el().fab.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()');
  try { await page.touchscreen.tap(x, y); out.tapVia = 'touch'; } catch (e) { out.tapVia = 'mouse (touch failed: ' + e.message.slice(0, 60) + ')'; await page.mouse.click(x, y); }
}
try {
  await page.goto(url0 || 'about:blank', { waitUntil: 'domcontentloaded', timeout: 60000 });
  try { await waitFor('!!A.UI.el().fab', 40000); out.fab = true; } catch (e) { out.fab = false; throw e; }
  out.features = await page.evaluate(`(async () => {
    const t = (f) => { try { return !!f(); } catch (e) { return 'ERR ' + e.message; } };
    const r = {};
    r.sab = typeof SharedArrayBuffer; r.crossOriginIsolated = self.crossOriginIsolated;
    r.wasm = t(() => typeof WebAssembly === 'object');
    r.wasmSimd = t(() => WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11])));
    r.wasmSharedMem = t(() => new WebAssembly.Memory({initial:1,maximum:1,shared:true}).buffer instanceof SharedArrayBuffer);
    r.offscreenCanvas = t(() => typeof OffscreenCanvas === 'function');
    r.createImageBitmap = t(() => typeof createImageBitmap === 'function');
    try { const c = document.createElement('canvas'); c.width = 20; c.height = 20; const b = await createImageBitmap(c, { resizeWidth: 10, resizeHeight: 10, resizeQuality: 'high' }); r.resizeOpts = b.width + 'x' + b.height; } catch (e) { r.resizeOpts = 'ERR ' + e.message; }
    r.structuredClone = t(() => typeof structuredClone === 'function');
    r.abortTimeout = t(() => typeof AbortSignal.timeout === 'function');
    r.arrayAt = t(() => [1].at(0) === 1);
    r.lookbehind = t(() => new RegExp('(?<=a)b').test('ab'));
    r.unicodeProp = t(() => new RegExp('\\\\p{Script=Han}', 'u').test('字'));
    r.cssInset = t(() => CSS.supports('inset', '0'));
    r.cssHas = t(() => CSS.supports('selector(:has(a))'));
    r.backdrop = t(() => CSS.supports('backdrop-filter', 'blur(1px)') || CSS.supports('-webkit-backdrop-filter', 'blur(1px)'));
    r.indexedDB = await new Promise((res) => { try { const q = indexedDB.open('probe'); q.onsuccess = () => { q.result.close(); res(true); }; q.onerror = () => res('ERR ' + q.error); } catch (e) { res('ERR ' + e.message); } });
    r.workerBlob = await new Promise((res) => { try { const w = new Worker(URL.createObjectURL(new Blob(['postMessage(1)']))); w.onmessage = () => res(true); w.onerror = (e) => res('ERR ' + e.message); setTimeout(() => res('timeout'), 4000); } catch (e) { res('ERR ' + e.message); } });
    r.hwConcurrency = navigator.hardwareConcurrency; r.perfMemory = !!performance.memory; r.coarse = matchMedia('(pointer: coarse)').matches; r.touch = 'ontouchstart' in window;
    return r; })()`);
  log('features', JSON.stringify(out.features));
  if (mode === 'text') {
    const SEL = 'document.querySelector("#mw-content-text").textContent';
    const SELI = 'document.querySelector("#mw-content-text").innerText';
    const beforeI = await page.evaluate(SELI);
    const norm = (s) => s.replace(/Jump up to: /g, '');
    const before = norm(await page.evaluate(SEL));
    const t0 = Date.now();
    await waitFor('A.TextTr.active && A.TextTr.count >= 8 && !A.TextTr.busy', secs * 1000);
    out.autoMs = Date.now() - t0;
    out.textCount = await H('A.TextTr.count');
    out.sample = await page.evaluate('(document.querySelector("#mw-content-text p:not(.mw-empty-elt)") || document.body).innerText.slice(0,300)');
    await page.evaluate('window.scrollTo(0,0)'); await shot('translated');
    await tapFab(); await sleep(1200);
    const after = norm(await page.evaluate(SEL));
    out.restoreExact = before === after;
    out.restoreExactInnerText = norm(beforeI) === norm(await page.evaluate(SELI));
    out.htmlAfter = await page.evaluate('document.querySelectorAll("[data-tas-orig],[data-tas]").length');
    if (!out.restoreExact) { let i = 0; while (i < before.length && before[i] === after[i]) i++; out.diffAt = [i, before.slice(i, i + 60), after.slice(i, i + 60)]; }
    out.active = await H('A.Ctl.active + "|" + A.TextTr.active');
  } else if (mode === 'comic') {
    const t0 = Date.now();
    await page.evaluate('window.scrollTo(0, 400)'); await sleep(1500);
    await tapFab();
    out.firstOverlayMs = null; out.progress = [];
    const deadline = Date.now() + secs * 1000;
    for (;;) {
      const c = await H('(() => { const it = [...A.Imgs.items.values()]; return { total: A.Imgs.counts().total, done: A.Imgs.counts().done, err: A.Imgs.counts().err, blocks: it.reduce((n, i) => n + i.all.filter((b) => b.tr).length, 0), mode: A.Ocr.mode }; })()').catch(() => null);
      if (c) {
        if (out.firstOverlayMs === null && c.blocks > 0) { out.firstOverlayMs = Date.now() - t0; await shot('first-overlay'); }
        if (out.progress.length === 0 || Date.now() - t0 - out.progress[out.progress.length - 1].t > 30000) out.progress.push({ t: Date.now() - t0, ...c });
        out.last = c;
        if (c.total >= 1 && c.done + c.err === c.total && Date.now() - t0 > (flag('scroll', '') ? 65000 : 5000)) { out.totalMs = Date.now() - t0; break; }
      }
      if (Date.now() > deadline) { out.timeout = true; break; }
      if (flag('scroll', '') && Date.now() - t0 < 60000) await page.evaluate('window.scrollBy(0, 900)').catch(() => {});
      await sleep(1000);
    }
    out.items = await H('[...A.Imgs.items.values()].slice(0, 30).map((it) => ({ src: it.src.split("/").pop().slice(0, 40), W: it.W, H: it.H, status: it.status, err: it.err, ocrMs: it.ocrMs, n: it.all.filter((b) => b.tr).length, sample: it.all.filter((b) => b.tr).slice(0, 2).map((b) => b.text + " => " + b.tr) }))').catch(() => null);
    out.ocrMode = await H('A.Ocr.mode').catch(() => null);
    await shot('overlays');
    out.gmRequests = await page.evaluate('window.__gmLog.length');
  } else if (mode === 'ui') {
    const box = await H('(() => { const b = A.UI.el().fab.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()');
    const vp = page.viewportSize();
    await page.mouse.move(box[0], box[1]); await page.mouse.down();
    for (let i = 1; i <= 12; i++) { await page.mouse.move(box[0] + (vp.width / 2 - box[0]) * i / 12, box[1] + (vp.height - 40 - box[1]) * i / 12); await sleep(30); }
    await sleep(300);
    const xr = await page.evaluate('(() => { const s = window.__shadows[0]; const x = s.querySelector(".xt"); const r = x.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height, vis: getComputedStyle(x).opacity + "/" + getComputedStyle(x).display }; })()');
    out.xt = xr; await shot('drag');
    await page.mouse.move(xr.l + xr.w / 2, xr.t + xr.h / 2, { steps: 5 }); await sleep(200); await page.mouse.up(); await sleep(800);
    out.hiddenAfterDrop = await H('A.UI.hidden');
    out.fabDisplay = await H('getComputedStyle(A.UI.el().fab).display + "|" + getComputedStyle(A.UI.el().fab).visibility + "|" + A.UI.el().fab.getBoundingClientRect().width');
    await shot('hidden');
    await H('A.UI.setHidden(false)'); await sleep(300);
    await H('A.UI.openSheet()'); await sleep(600);
    out.sheet = await page.evaluate('(() => { const s = window.__shadows[0]; const t = s.textContent; return { hasFrom: t.includes("Dịch từ"), hasTo: t.includes("Dịch sang"), hasUpd: t.includes("Kiểm tra cập nhật"), len: t.length, selects: s.querySelectorAll("select").length }; })()');
    await shot('settings');
    out.updateClicked = await page.evaluate('(() => { const s = window.__shadows[0]; const b = [...s.querySelectorAll("button")].find((x) => x.textContent.includes("Kiểm tra cập nhật")); if (!b) return false; b.click(); return true; })()');
    await sleep(6000);
    out.updateResult = await page.evaluate('(() => { const b = [...window.__shadows[0].querySelectorAll("button")].find((x) => /cập nhật|Đã là|Có bản|Đang kiểm|Không kiểm/.test(x.textContent)); return b ? b.textContent : null; })()');
    out.toast = await H('(() => { const t = A.UI.el().toastEl; return t ? t.textContent : null; })()');
    await shot('settings-after-update');
    out.gm = await page.evaluate('window.__gmLog.slice(-4)');
  }
} catch (e) { out.fatal = String(e.message || e).slice(0, 300); }
out.errs = await page.evaluate('window.__errs').catch(() => null);
out.console = cons.slice(0, 20);
await shot('final');
console.log('RESULT ' + JSON.stringify(out, null, 1));
fs.writeFileSync(path.join(here, `result-${name}.json`), JSON.stringify(out, null, 1));
await browser.close();
