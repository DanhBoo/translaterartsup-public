// Chạy: node test/run.mjs <fixtures|text|ui|dismiss|auto|csp|mixed|button|peekdrag|inflight|texterr|dlclobber|longtask|idb|sha|connect|live> [url] [--cpu 4] [--mobile] [--world isolated] [--name x] [--secs 120] [--settings '{"ocrLang":"ko"}']
//   csp: trang có CSP script-src 'self' 'wasm-unsafe-eval' (không blob:, worker-src 'self'); --csp nowasm bỏ 'wasm-unsafe-eval'. mixed: trang ja/zh/ko lẫn nhau, ocrLang auto.
//   peekdrag: giữ nút (peek) rồi kéo vào ⓧ, Hoàn tác / menu phải dịch lại (H-A). inflight: 245 đoạn, dịch chậm 1,5 s/lô; ẩn giữa lô không được gửi thêm, Hoàn tác nhanh phải dịch đủ (H-B).
//   texterr: lỗi dịch chữ -> thử lại + chấm đỏ + tự dịch bù (M-C). dlclobber: ẩn lúc đang tải model (mạng 1,5 MB/s) -> còn nút Hoàn tác, worker/tải bị huỷ, lớp phủ gỡ (M-D).
//   longtask: OCR luồng chính (noWorker), đo long task (dùng --cpu 4). idb: LRU / ngưỡng byte / dọn phiên bản. sha: wasm sai SHA-256 bị từ chối. connect: CSP connect-src 'self' -> data/*.json vẫn tải được qua GM.
//   --world <tên>: nạp shim + userscript vào isolated world (giống content script của Violentmonkey) thay vì main world.
// Cần: node build.mjs --test (translaterartsup.test.user.js). TAS_PORT = cổng Chrome (>= 9370).
// Cần: python test/serve.py 8837 . (model + dữ liệu) đang chạy và translaterartsup.user.js đã build.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { launch, newTab, Cdp, attachGmBinding, staticServer } from './cdp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const args = process.argv.slice(2);
const mode = args[0] || 'fixtures';
const flag = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : d; };
const cpu = Number(flag('cpu', 1));
const mobile = !!flag('mobile', false);
const shotDir = path.join(root, 'docs', 'qc', 'screens');
const scratch = process.env.TAS_SCRATCH || path.join(os.tmpdir(), 'tas-t19');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const userscript = fs.readFileSync(flag('script', '') && flag('script', '') !== true ? flag('script', '') : path.join(here, '..', 'translaterartsup.test.user.js'), 'utf8');   // --script <file>: nạp bản khác (vd. bản cũ để chụp ảnh trước/sau)
const world = flag('world', '') === true ? 'tas_isolated' : flag('world', '');
const cspKind = flag('csp', 'strict');
const shim = fs.readFileSync(path.join(here, 'shim.js'), 'utf8');
const extraSettings = flag('settings', '{}') === true ? {} : JSON.parse(flag('settings', '{}'));
const preset = {
  settings: JSON.stringify({ cdnBase: 'http://127.0.0.1:8837/', ortBase: 'http://127.0.0.1:8837/vendor/ort/', excludeSites: [], excludeBuiltin: false, webTranslate: mode === 'auto', ...(mode === 'longtask' ? { noWorker: true } : {}), ...extraSettings }),
};

const CSP = { connect: "script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self'; object-src 'none'", strict: "script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; object-src 'none'", nowasm: "script-src 'self'; worker-src 'self'; object-src 'none'" };
const badOrt = path.join(scratch, 'badort'); fs.mkdirSync(badOrt, { recursive: true }); fs.writeFileSync(path.join(badOrt, 'ort-wasm-simd-threaded.wasm'), Buffer.alloc(4096, 7));
const pageSrv = await staticServer(8838, [['/badort/', badOrt], ['/fixtures/', path.join(root, 'tests', 'fixtures')], ['/csp/', path.join(here, 'pages')], ['/', path.join(here, 'pages')]],
  (u) => (u.startsWith('/csp/') ? { 'Content-Security-Policy': CSP[cspKind] || CSP.strict } : {}));
if (!process.env.TAS_KEEP) fs.rmSync(path.join(scratch, 'profile'), { recursive: true, force: true });
const chrome = await launch(path.join(scratch, 'profile'));
const tab = await newTab('about:blank');
const cdp = new Cdp(tab.webSocketDebuggerUrl);
await cdp.open;
const errors = [];
cdp.on((m) => {
  if (m.method === 'Runtime.exceptionThrown') errors.push((m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description) || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled') {
    const txt = m.params.args.map((a) => a.value || a.description || '').join(' ');
    if (/TAS/.test(txt)) log('console', m.params.type, txt.slice(0, 300));
  }
});
let ctxId = 0;
cdp.on((m) => { if (m.method === 'Runtime.executionContextCreated' && world && m.params.context.name === world) ctxId = m.params.context.id; });
await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
await cdp.send('Runtime.addBinding', { name: '__gmFetch' });
attachGmBinding(cdp, process.env.TAS_GMLOG ? log : () => {});
if (mobile) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cdp.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1' });
}
if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
const wo = world ? { worldName: world } : {};
await cdp.send('Page.addScriptToEvaluateOnNewDocument', Object.assign({ source: `window.__TAS_NOFAST__ = ${mode === 'connect'};\nwindow.__lt = []; window.__csp = [];\ntry { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch (e) {}\ndocument.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));\nwindow.__TAS_PRESET__ = ${JSON.stringify(preset)};\n${shim}\n` }, wo));
await cdp.send('Page.addScriptToEvaluateOnNewDocument', Object.assign({ source: userscript }, wo));

const H = (expr) => cdp.eval(`(() => { const A = window.__TAS_HARNESS__.api; return (${expr}); })()`, true, world ? ctxId : undefined);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(expr, ms, label) {
  const t0 = Date.now();
  for (;;) {
    let v = false;
    try { v = await H(expr); } catch (e) { /* chưa sẵn */ }
    if (v) return Date.now() - t0;
    if (Date.now() - t0 > ms) throw new Error('timeout: ' + (label || expr));
    await sleep(400);
  }
}
async function tapFab() {
  const [x, y] = await H('(() => { const b = A.UI.el().fab.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()');
  if (mobile) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await sleep(60);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }
}
async function goto(url) {
  await cdp.send('Page.navigate', { url });
  await sleep(1500);
  await waitFor('!!A.UI.el().fab', 30000, 'fab');
}

const result = { mode, cpu, mobile };
try {
  if (mode === 'fixtures') {
    await goto('http://127.0.0.1:8838/comic.html');
    log('trang sẵn sàng; bấm nút');
    const t0 = Date.now();
    await tapFab();
    await waitFor('A.Imgs.active && A.Imgs.counts().total >= 4 && A.Imgs.counts().done === A.Imgs.counts().total', 900000, 'ảnh xong');
    result.totalMs = Date.now() - t0;
    result.items = await H('[...A.Imgs.items.values()].map((it) => ({ src: it.src.split("/").pop(), W: it.W, H: it.H, status: it.status, err: it.err, ocrMs: it.ocrMs, sl: it.sl, steps: it.step, blocks: it.all.filter((b) => b.tr).map((b) => ({ text: b.text, tr: b.tr, score: b.score, bbox: b.bbox.map(Math.round) })) }))');
    result.ocrMode = await H('A.Ocr.mode');
    await cdp.eval('window.scrollTo(0, 0)'); await sleep(700);
    await cdp.shot(path.join(shotDir, `mobile-fixtures-${mobile ? 'iphone' : 'desktop'}-top.png`));
    const ys = await cdp.eval('[...document.images].map((i) => Math.round(i.getBoundingClientRect().top + scrollY))');
    for (let k = 0; k < Math.min(ys.length, 4); k++) { await cdp.eval(`window.scrollTo(0, ${ys[k] + 100})`); await sleep(700); await cdp.shot(path.join(shotDir, `mobile-fixtures-${mobile ? 'iphone' : 'desktop'}-img${k + 1}.png`)); }
    await tapFab(); await sleep(500);
    result.afterOff = await H('({ active: A.Ctl.active, shownContainers: [...A.Imgs.items.values()].filter((i) => i.cont && i.cont.style.display !== "none").length })');
  } else if (mode === 'text') {
    await goto('http://127.0.0.1:8838/text.html');
    const before = await cdp.eval('document.body.innerText');
    const t0 = Date.now();
    await tapFab();
    await waitFor('A.TextTr.active && A.TextTr.count >= 8 && !A.TextTr.busy', 90000, 'chữ xong');
    result.textMs = Date.now() - t0;
    result.during = await cdp.eval('document.body.innerText');
    await cdp.eval('window.scrollTo(0, 0)');
    await cdp.shot(path.join(shotDir, `mobile-text-${mobile ? 'iphone' : 'desktop'}.png`));
    await tapFab(); await sleep(400);
    const after = await cdp.eval('document.body.innerText');
    result.restoreExact = before === after;
    result.input = await cdp.eval('document.querySelector("input").value + "|" + document.querySelector("code").textContent + "|" + document.querySelector(".notranslate").textContent');
  } else if (mode === 'csp' || mode === 'mixed') {
    const page = mode === 'csp' ? 'http://127.0.0.1:8838/csp/comic.html' : 'http://127.0.0.1:8838/mixed.html';
    await goto(page);
    result.csp = mode === 'csp' ? CSP[cspKind] : undefined;
    result.blobProbe = await cdp.eval(`(async () => { try { const u = URL.createObjectURL(new Blob(['1'], { type: 'text/javascript' })); await import(u); return 'blob import OK'; } catch (e) { return 'blob import BLOCKED: ' + e.message; } })()`);
    const t0 = Date.now();
    await tapFab();
    try {
      await waitFor('A.Imgs.active && A.Imgs.counts().total >= 4 && A.Imgs.counts().done + A.Imgs.counts().err === A.Imgs.counts().total', 900000, 'ảnh xong');
    } catch (e) { result.waitError = String(e.message); }
    result.totalMs = Date.now() - t0;
    result.items = await H('[...A.Imgs.items.values()].map((it) => ({ src: it.src.split("/").pop(), status: it.status, err: it.err, langs: it.langs, sl: it.sl, blocks: it.all.filter((b) => b.tr).map((b) => ({ text: b.text, tr: b.tr, score: b.score })) }))');
    result.ocrMode = await H('A.Ocr.mode');
    if (mode === 'mixed') {
      const by = Object.fromEntries(result.items.map((i) => [i.src, i]));
      const txt = (n) => (by[n] ? by[n].blocks.map((b) => b.text).join('') : '');
      const hangul = (t) => (t.match(/[가-힣]/g) || []).length, han = (t) => (t.match(/[぀-ヿ㐀-鿿]/g) || []).length;
      result.checks = {
        ko_bubbles_hangul: hangul(txt('ko_bubbles.png')) >= 5,
        ko_strip_hangul: hangul(txt('ko_strip.png')) >= 5,
        ja_manga_cjk_no_hangul: han(txt('ocr_ja_manga.png')) >= 5 && hangul(txt('ocr_ja_manga.png')) === 0,
        zh_cjk_no_hangul: han(txt('ocr_zh.png')) >= 5 && hangul(txt('ocr_zh.png')) === 0,
        ja_h_cjk_no_hangul: han(txt('ocr_ja_h.png')) >= 5 && hangul(txt('ocr_ja_h.png')) === 0,
      };
      result.allOk = Object.values(result.checks).every(Boolean);
    }
  } else if (mode === 'button') {
    // Chụp nút nổi trên nền trắng / đen ở 5 trạng thái. --tag before|after đặt tên file: docs/qc/screens/button-<tag>-<nền>-<trạng thái>.png
    const tag = String(flag('tag', 'after'));
    for (const bg of ['white', 'black']) {
      await goto(`http://127.0.0.1:8838/${bg}.html`);
      const clip = async (name) => {
        const [x, y, w, hh] = await H('(() => { const b = A.UI.el().fab.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; })()');
        const r = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: Math.max(0, x - 26), y: Math.max(0, y - 34), width: w + 52, height: hh + 60, scale: 3 } });
        fs.mkdirSync(shotDir, { recursive: true });
        fs.writeFileSync(path.join(shotDir, `button-${tag}-${bg}-${name}.png`), Buffer.from(r.data, 'base64'));
      };
      await sleep(300);
      await clip('idle');
      await H("(A.UI.setState('working', '7/12'), 1)"); await sleep(350); await clip('working');
      await H("(A.UI.setState('translated', ''), 1)"); await sleep(350); await clip('translated');
      await H("(A.UI.setState('error', '!'), 1)"); await sleep(350); await clip('error');
      await H("(A.UI.setState('translated', ''), 1)");
      await sleep(3600); await clip('dim');
    }
    result.saved = fs.readdirSync(shotDir).filter((f) => f.startsWith(`button-${tag}-`));
  } else if (mode === 'ui') {
    await goto('http://127.0.0.1:8838/text.html');
    const before = await cdp.eval('document.body.innerText');
    await cdp.shot(path.join(shotDir, 'mobile-ui-idle.png'));
    const gearXY = await H('(() => { const b = A.UI.el().gear.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()');
    const touch = async (x, y, hold = 60) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(hold); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    await touch(gearXY[0], gearXY[1]);
    await sleep(400);
    result.sheetOpen = await H('!!document.querySelector("[data-tas=ui]") && A.UI.el().gear !== null');
    await cdp.shot(path.join(shotDir, 'mobile-ui-sheet.png'));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 60 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(300);
    // dịch chữ rồi giữ nút = xem bản gốc
    await tapFab();
    await waitFor('A.TextTr.active && A.TextTr.count >= 8 && !A.TextTr.busy', 90000, 'chữ xong');
    const translated = await cdp.eval('document.body.innerText');
    const [fx, fy] = await H('(() => { const b = A.UI.el().fab.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fx, y: fy }] });
    await sleep(900);
    result.peekShowsOriginal = (await cdp.eval('document.body.innerText')) === before;
    await cdp.shot(path.join(shotDir, 'mobile-ui-peek.png'));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(300);
    result.afterPeekTranslated = (await cdp.eval('document.body.innerText')) === translated;
    result.stillActive = await H('A.Ctl.active');
    // kéo nút sang trái
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: fx, y: fy }] });
    for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: fx - i * 30, y: fy - i * 20 }] }); await sleep(20); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(300);
    result.afterDrag = await H('(() => { const b = A.UI.el().fab.getBoundingClientRect(); return { left: Math.round(b.left), top: Math.round(b.top), active: A.Ctl.active }; })()');
    await cdp.shot(path.join(shotDir, 'mobile-ui-dragged.png'));
  } else if (mode === 'dismiss') {
    await goto('http://127.0.0.1:8838/text.html');
    const snap = () => cdp.eval('document.body.innerHTML');
    const before = await snap();
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const center = (sel) => H(`(() => { const b = ${sel}.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
    const drag = async (to, hold) => {
      const [fx, fy] = await center('A.UI.el().fab');
      await touch('touchStart', fx, fy);
      for (let i = 1; i <= 12; i++) { await touch('touchMove', fx + (to[0] - fx) * i / 12, fy + (to[1] - fy) * i / 12); await sleep(20); }
      await sleep(250);
      if (hold) await hold();
      await touch('touchEnd');
      await sleep(300);
    };
    const st = () => H('({ hidden: A.UI.hidden, active: A.Ctl.active, dismissed: A.Ctl.dismissed, fabDisplay: A.UI.el().fab.style.display, toast: A.UI.el().toastEl ? A.UI.el().toastEl.textContent : null })');
    result.xLabel = await H('A.UI.el().xt.getAttribute("aria-label")');
    // 1) dịch rồi kéo vào ⓧ
    await tapFab();
    await waitFor('A.TextTr.active && A.TextTr.count >= 8 && !A.TextTr.busy', 90000, 'chữ xong');
    const xc = await center('A.UI.el().xt');
    await drag(xc, async () => { result.duringDrag = await H('({ on: A.UI.el().xt.classList.contains("on"), near: A.UI.el().xt.classList.contains("near") })'); });
    result.afterDrop = await st();
    result.domIdentical1 = (await snap()) === before;
    // dừng: không tự dịch lại
    await sleep(1800);
    result.stillOff = await H('!A.Ctl.active && !A.TextTr.active');
    // 2) Hoàn tác
    const [ux, uy] = await center('A.UI.el().toastEl.querySelector("button")');
    await touch('touchStart', ux, uy); await sleep(60); await touch('touchEnd');
    await waitFor('A.Ctl.active && !A.UI.hidden', 20000, 'hoàn tác');
    await waitFor('A.TextTr.count >= 8 && !A.TextTr.busy', 60000, 'dịch lại');
    result.afterUndo = await st();
    // 3) kéo chỗ khác: chỉ đổi vị trí
    await drag([60, 300]);
    result.afterElsewhere = await st();
    result.elsewherePos = await H('(() => { const b = A.UI.el().fab.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top)]; })()');
    // 4) ẩn lần nữa -> menu "Hiện nút dịch"
    const xc2 = await center('A.UI.el().xt');
    await drag(await center('A.UI.el().xt'));
    result.dismissed2 = await st();
    result.domIdentical2 = (await snap()) === before;
    await sleep(3400);
    result.toastGone = await H('!A.UI.el().toastEl');
    result.menus = await cdp.eval('Object.keys(window.__menus)');
    await cdp.eval('window.__menus["Hiện nút dịch"]()');
    await sleep(300);
    result.afterMenuShow = await st();
    // 5) ẩn + "Dịch trang này"
    await drag(await center('A.UI.el().xt'));
    await cdp.eval('window.__menus["Dịch trang này"]()');
    await waitFor('A.Ctl.active && !A.UI.hidden', 20000, 'menu dịch');
    result.afterMenuTranslate = await st();
    // 6) tải lại: nút trở lại (không lưu trạng thái)
    await cdp.send('Page.navigate', { url: 'http://127.0.0.1:8838/text.html' });
    await sleep(1500);
    await waitFor('!!A.UI.el().fab', 30000, 'fab sau reload');
    result.afterReload = await st();
  } else if (mode === 'peekdrag') {
    // H-A: giữ nút (peek bật sau 450 ms) rồi kéo vào ⓧ; Hoàn tác / menu / bấm nút phải dịch lại
    await goto('http://127.0.0.1:8838/text.html');
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const center = (sel) => H(`(() => { const b = ${sel}.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
    const holdDrag = async (to) => {
      const [fx, fy] = await center('A.UI.el().fab');
      await touch('touchStart', fx, fy);
      await sleep(750);
      result.peekOn = await H('A.TextTr.peeking && A.UI.el().fab.classList.contains("peeking")');
      for (let i = 1; i <= 12; i++) { await touch('touchMove', fx + (to[0] - fx) * i / 12, fy + (to[1] - fy) * i / 12); await sleep(20); }
      await sleep(250);
      await touch('touchEnd');
      await sleep(400);
    };
    await tapFab();
    await waitFor('A.TextTr.active && A.TextTr.count >= 8 && !A.TextTr.busy', 90000, 'chữ xong');
    await holdDrag(await center('A.UI.el().xt'));
    result.afterDismiss = await H('({ dismissed: A.Ctl.dismissed, peeking: A.TextTr.peeking, cls: A.UI.el().fab.className, count: A.TextTr.count })');
    const [ux, uy] = await center('A.UI.el().toastEl.querySelector("button")');
    await touch('touchStart', ux, uy); await sleep(60); await touch('touchEnd');
    try { await waitFor('A.Ctl.active && A.TextTr.count >= 8 && !A.TextTr.busy', 60000, 'dịch lại sau Hoàn tác'); } catch (e) { result.undoError = e.message; }
    result.afterUndo = await H('({ active: A.Ctl.active, peeking: A.TextTr.peeking, count: A.TextTr.count })');
    // lần 2: ẩn, rồi menu "Dịch trang này"
    await holdDrag(await center('A.UI.el().xt'));
    await cdp.eval('window.__menus["Dịch trang này"]()');
    try { await waitFor('A.Ctl.active && A.TextTr.count >= 8 && !A.TextTr.busy', 60000, 'dịch lại sau menu'); } catch (e) { result.menuError = e.message; }
    result.afterMenu = await H('({ active: A.Ctl.active, peeking: A.TextTr.peeking, count: A.TextTr.count })');
    // lần 3: giữ rồi kéo sang chỗ khác (L-2): vị trí được lưu, không còn peek, vẫn dịch
    await holdDrag([60, 300]);
    result.afterElsewhere = await H('(() => { const b = A.UI.el().fab.getBoundingClientRect(); return { left: Math.round(b.left), peeking: A.TextTr.peeking, active: A.Ctl.active, count: A.TextTr.count, cls: A.UI.el().fab.className }; })()');
    await tapFab(); await sleep(500);
    result.tapOff = await H('({ active: A.Ctl.active, count: A.TextTr.count })');
    await tapFab();
    try { await waitFor('A.Ctl.active && A.TextTr.count >= 8 && !A.TextTr.busy', 60000, 'bấm bật lại'); } catch (e) { result.tapError = e.message; }
    result.afterTapOn = await H('({ active: A.Ctl.active, count: A.TextTr.count })');
    result.ok = !result.afterDismiss.peeking && result.afterUndo.count >= 8 && result.afterMenu.count >= 8 && !result.afterElsewhere.peeking && result.afterTapOn.count >= 8 && !result.undoError && !result.menuError && !result.tapError;
  } else if (mode === 'inflight') {
    // H-B: 245 đoạn, mỗi lô trả lời sau 1,5 s. (1) ẩn giữa lô: không gửi thêm lô. (2) ẩn rồi Hoàn tác trong 0,3 s: phải dịch đủ.
    await goto('http://127.0.0.1:8838/many.html');
    await H("(window.__calls = [], A.Tr.translateLines = async (lines) => { window.__calls.push(lines.length); await new Promise((r) => setTimeout(r, 1500)); return lines.map((l) => 'VI ' + l); }, 1)");
    await tapFab();
    await waitFor('window.__calls.length >= 1', 20000, 'lô đầu');
    const before = await H('window.__calls.length');
    await H('A.Ctl.dismiss()');
    await sleep(7000);
    result.callsAtDismiss = before; result.callsAfter = await H('window.__calls.length');
    result.leakedBatches = result.callsAfter - before;
    result.textAfterDismiss = await H('A.TextTr.count');
    // Hoàn tác nhanh
    await H('A.Ctl.reshow(true)');
    try { await waitFor('A.TextTr.count >= 245 && !A.TextTr.busy', 90000, 'dịch đủ sau Hoàn tác'); } catch (e) { result.undoError = e.message; }
    result.afterUndo = await H('({ count: A.TextTr.count, state: A.UI.state, active: A.Ctl.active })');
    // ẩn + Hoàn tác trong 0,3 s, giữa lô
    await H('A.Ctl.dismiss()'); await sleep(200);
    await H('A.Ctl.reshow(true)');
    const t0 = Date.now();
    try { await waitFor('A.TextTr.count >= 245 && !A.TextTr.busy', 90000, 'dịch đủ sau ẩn+Hoàn tác nhanh'); } catch (e) { result.quickUndoError = e.message; }
    result.quickUndo = await H('({ count: A.TextTr.count, state: A.UI.state, ms: 0 })'); result.quickUndo.ms = Date.now() - t0;
    // bấm tắt / bật liên tiếp giữa lô
    await tapFab(); await sleep(150); await tapFab();
    try { await waitFor('A.TextTr.count >= 245 && !A.TextTr.busy', 90000, 'dịch đủ sau tắt/bật'); } catch (e) { result.toggleError = e.message; }
    result.afterToggle = await H('({ count: A.TextTr.count, state: A.UI.state })');
    result.ok = result.leakedBatches <= 0 && !result.undoError && !result.quickUndoError && !result.toggleError && result.afterToggle.state === 'translated';
  } else if (mode === 'texterr') {
    // M-C: (A) lỗi 1 lần -> thử lại trong lượt; (B) lỗi 3 lần liên tiếp -> chấm đỏ + tự dịch bù sau ~12-15 s; (C) lỗi hẳn rồi DOM đổi -> dịch bù
    await goto('http://127.0.0.1:8838/text.html');
    const stub = async (failN) => { await H("(A.TCache.clearMem(), A.IDB.clear(\"txt\"))"); return H(`(window.__calls = 0, window.__failN = ${failN}, A.Tr.translateLines = async (lines) => { window.__calls++; if (window.__calls <= window.__failN) throw new Error('giả lập 429'); return lines.map((l) => "VI " + l); }, 1)`); };
    await stub(1);
    await tapFab();
    try { await waitFor('A.TextTr.count >= 8 && !A.TextTr.busy', 40000, '(A) dịch sau 1 lỗi'); } catch (e) { result.aError = e.message; }
    result.A = await H('({ calls: window.__calls, count: A.TextTr.count, state: A.UI.state })');
    await tapFab(); await sleep(400);
    await stub(3);
    const tB = Date.now();
    await tapFab();
    try { await waitFor('A.UI.state === "error" && A.TextTr.failed > 0', 30000, '(B) chấm đỏ'); result.Bred = await H('({ state: A.UI.state, failed: A.TextTr.failed, count: A.TextTr.count, title: A.UI.el().fab.title })'); } catch (e) { result.bRedError = e.message; }
    await sleep(4800);
    result.BredAfter4s = await H('A.UI.state');     // hết cửa sổ lỗi 4 s mà vẫn còn nút lỗi -> vẫn đỏ
    try { await waitFor('A.TextTr.count >= 8 && !A.TextTr.busy && A.TextTr.failed === 0', 60000, '(B) tự dịch bù'); } catch (e) { result.bError = e.message; }
    result.B = await H('({ calls: window.__calls, count: A.TextTr.count, state: A.UI.state, failed: A.TextTr.failed })'); result.B.ms = Date.now() - tB;
    await tapFab(); await sleep(300);
    await stub(1000);                                 // (C) lỗi mãi: hết 3 lượt hẹn giờ thì thôi, vẫn đỏ; sửa mạng + DOM đổi -> dịch bù
    await tapFab();
    await waitFor('A.UI.state === "error"', 30000, '(C) đỏ');
    await sleep(52000);
    result.C1 = await H('({ calls: window.__calls, count: A.TextTr.count, state: A.UI.state, failed: A.TextTr.failed })');
    await H('(window.__failN = 0, 1)');
    await cdp.eval('document.body.append(Object.assign(document.createElement("p"), { textContent: "新增的一段文字，需要翻译。" }))');
    try { await waitFor('A.TextTr.count >= 8 && A.TextTr.failed === 0', 20000, '(C) dịch bù khi DOM đổi'); } catch (e) { result.cError = e.message; }
    result.C2 = await H('({ calls: window.__calls, count: A.TextTr.count, state: A.UI.state, failed: A.TextTr.failed })');
    result.ok = !result.aError && result.A.calls === 2 && result.A.count >= 8 && !!result.Bred && !result.bError && result.B.state === 'translated' && result.C1.state === 'error' && !result.cError;
  } else if (mode === 'dlclobber') {
    // M-D: mạng 1,5 MB/s, bấm dịch ảnh, ẩn sau 2,5 s -> toast Hoàn tác còn nguyên, không có khe tiến độ, worker/tải huỷ, lớp phủ gỡ
    await goto('http://127.0.0.1:8838/comic.html');
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: 1.5 * 1024 * 1024, uploadThroughput: -1 });
    await tapFab();
    await sleep(2500);
    result.statusBefore = await H('A.UI.el().statusEl ? A.UI.el().statusEl.textContent : null');
    await H('A.Ctl.dismiss()');
    await sleep(800);
    result.toast = await H('({ text: A.UI.el().toastEl && A.UI.el().toastEl.textContent, hasUndo: !!(A.UI.el().toastEl && A.UI.el().toastEl.querySelector("button")), status: A.UI.el().statusEl ? A.UI.el().statusEl.textContent : null })');
    await sleep(2500);
    result.later = await H('({ ocrMode: A.Ocr.mode, layer: !!document.querySelector("[data-tas=layer]"), held: [...A.Imgs.items.values()].filter((i) => i.blob || i.slicer).length, status: A.UI.el().statusEl ? A.UI.el().statusEl.textContent : null, toast: A.UI.el().toastEl ? A.UI.el().toastEl.textContent : null })');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await H('A.Ctl.reshow(true)');
    try { await waitFor('A.Imgs.active && A.Imgs.counts().total >= 4 && A.Imgs.counts().done === A.Imgs.counts().total', 300000, 'ảnh xong sau Hoàn tác'); } catch (e) { result.undoError = e.message; }
    result.afterUndo = await H('({ counts: A.Imgs.counts(), ocrMode: A.Ocr.mode })');
    result.ok = result.toast.hasUndo && !result.toast.status && !result.later.layer && result.later.held === 0 && !result.later.ocrMode && !result.undoError;
  } else if (mode === 'longtask') {
    await goto('http://127.0.0.1:8838/comic.html');
    const t0 = Date.now();
    await tapFab();
    await waitFor('A.Imgs.active && A.Imgs.counts().total >= 4 && A.Imgs.counts().done + A.Imgs.counts().err === A.Imgs.counts().total', 1800000, 'ảnh xong');
    result.totalMs = Date.now() - t0;
    result.ocrMode = await H('A.Ocr.mode');
    const lt = await cdp.eval('window.__lt');
    const d = lt.map((x) => x[1]);
    result.longtasks = { n: d.length, over200: d.filter((x) => x > 200).length, over500: d.filter((x) => x > 500).length, max: Math.max(0, ...d), blockedMs: d.reduce((a, b) => a + b, 0), top: lt.slice().sort((a, b) => b[1] - a[1]).slice(0, 8).map((x) => x[1] + 'ms@' + x[0]) };
    result.items = await H('[...A.Imgs.items.values()].map((it) => ({ src: it.src.split("/").pop(), status: it.status, blocks: it.all.filter((b) => b.tr).map((b) => b.text) }))');
  } else if (mode === 'idb') {
    await goto('http://127.0.0.1:8838/text.html');
    const ev = (e) => cdp.eval(`(async () => { const A = window.__TAS_HARNESS__.api; ${e} })()`);
    result.lru = await ev(`
      await A.IDB.clear('txt');
      const rows = []; for (let i = 0; i < 101; i++) rows.push(['k' + i, i === 0 ? 'chuoi-cu' : { t: 'x' + i, ts: 1000 + i }]);
      await A.IDB.setMany('txt', rows);
      const killed = await A.IDB.sweep('txt', 50, Infinity);
      const left = await A.IDB.count('txt');
      const keys = []; for (let i = 0; i < 101; i++) if ((await A.IDB.get('txt', 'k' + i)) !== undefined) keys.push(i);
      return { killed, left, minKept: Math.min(...keys), maxKept: Math.max(...keys), legacyGone: (await A.IDB.get('txt', 'k0')) === undefined };`);
    result.touch = await ev(`
      await A.IDB.clear('txt');
      const rows = []; for (let i = 0; i < 60; i++) rows.push(['k' + i, { t: 'x' + i, ts: 1000 + i }]);
      await A.IDB.setMany('txt', rows);
      A.IDB.touch('txt', 'k0', await A.IDB.get('txt', 'k0'));        // k0 là mục CŨ NHẤT nhưng vừa được đọc
      await new Promise((r) => setTimeout(r, 300));
      await A.IDB.sweep('txt', 50, Infinity);
      return { left: await A.IDB.count('txt'), k0Kept: (await A.IDB.get('txt', 'k0')) !== undefined, k1Gone: (await A.IDB.get('txt', 'k1')) === undefined, k59Kept: (await A.IDB.get('txt', 'k59')) !== undefined };`);
    result.bytes = await ev(`
      await A.IDB.clear('txt');
      const rows = []; for (let i = 0; i < 20; i++) rows.push(['b' + i, { t: 'y'.repeat(5000), ts: 2000 + i }]);
      await A.IDB.setMany('txt', rows);
      const killed = await A.IDB.sweep('txt', 1e9, 100 * 1024);
      const keys = []; for (let i = 0; i < 20; i++) if ((await A.IDB.get('txt', 'b' + i)) !== undefined) keys.push(i);
      return { killed, left: keys.length, minKept: Math.min(...keys), maxKept: Math.max(...keys) };`);
    result.versions = await ev(`
      await A.IDB.set('data', 'd0:old.json', 'x'); await A.IDB.set('data', 'd2:new.json', 'y'); await A.IDB.set('models', 'm0:old.onnx', 'x'); await A.IDB.set('models', 'm1:new.onnx', 'y');
      const n = await A.IDB.sweepVersions();
      return { n, oldGone: (await A.IDB.get('data', 'd0:old.json')) === undefined && (await A.IDB.get('models', 'm0:old.onnx')) === undefined, newKept: (await A.IDB.get('data', 'd2:new.json')) === 'y' && (await A.IDB.get('models', 'm1:new.onnx')) === 'y' };`);
    result.memCap = await ev("for (let i = 0; i < 6500; i++) A.TCache.memSet('m' + i, 'v'); return A.TCache.mem.size;");
    result.ok = result.lru.left === 40 && result.lru.legacyGone && result.lru.minKept === 61 && result.touch.k0Kept && result.touch.k1Gone && result.touch.k59Kept && result.bytes.left < 20 && result.bytes.maxKept === 19 && result.versions.oldGone && result.versions.newKept && result.memCap === 6000;
  } else if (mode === 'sha') {
    await goto('http://127.0.0.1:8838/comic.html');
    result.sha = await H('(async () => { const b = new Uint8Array(1000).fill(3).buffer; return [await A.Core.sha256Hex(b), await A.Core.sha256Hex(new Uint8Array(0).buffer)]; })()');
    await H('A.Settings.save({ ortBase: "http://127.0.0.1:8838/badort/" })');
    result.bad = await H('A.Ocr.ready("zh").then(() => "OK (không được)", (e) => String(e.message))');
    result.ok = /SHA-256/.test(result.bad);
  } else if (mode === 'connect') {
    await goto('http://127.0.0.1:8838/csp/comic.html');
    result.data = await H('A.Core.loadData("hanviet_overrides.json").then((d) => "keys:" + Object.keys(d).length, (e) => "ERR " + e.message)');
    result.violations = await cdp.eval('window.__csp');
    result.ok = /^keys:/.test(result.data) && result.violations.some((v) => /connect-src/.test(v));
  } else if (mode === 'auto') {
    await goto('http://127.0.0.1:8838/text.html');
    await waitFor('A.TextTr.active && A.TextTr.count >= 8 && !A.TextTr.busy', 90000, 'tự dịch');
    result.during = await cdp.eval('document.body.innerText.slice(0, 300)');
  } else if (mode === 'live') {
    const url = args[1];
    await cdp.send('Page.navigate', { url });
    await sleep(2500);
    await waitFor('!!A.UI.el().fab', 30000, 'fab');
    await sleep(2500);
    await cdp.shot(path.join(shotDir, `mobile-live-${flag('name', 'page')}-before.png`));
    const t0 = Date.now();
    await tapFab();
    const secs = Number(flag('secs', 120)) * 1000;
    while (Date.now() - t0 < secs) {
      await sleep(5000);
      const c = await H('A.Imgs.counts()').catch(() => null);
      log('tiến độ', JSON.stringify(c));
      if (c && c.total && c.done + c.err === c.total) break;
    }
    result.totalMs = Date.now() - t0;
    result.counts = await H('A.Imgs.counts()');
    result.items = await H('[...A.Imgs.items.values()].map((it) => ({ src: it.src.slice(-50), W: it.W, H: it.H, status: it.status, err: it.err, ocrMs: it.ocrMs, sl: it.sl, steps: it.step, nblocks: it.all.filter((b) => b.tr).length, sample: it.all.filter((b) => b.tr).slice(0, 4).map((b) => b.text + " => " + b.tr) }))');
    const y = await H('(() => { const it = [...A.Imgs.items.values()].find((i) => i.boxes && i.boxes.length > 2); return it ? it.el.getBoundingClientRect().top + scrollY : -1; })()');
    if (y >= 0) { await cdp.eval(`window.scrollTo(0, ${Math.max(0, y)})`); await sleep(1500); await cdp.shot(path.join(shotDir, `mobile-live-${flag('name', 'page')}-after.png`)); }
    result.ocrMode = await H('A.Ocr.mode');
  }
} catch (e) {
  result.error = String((e && e.stack) || e);
  try { await cdp.shot(path.join(shotDir, 'mobile-error.png')); } catch (_) { /* bỏ */ }
}
result.pageErrors = errors.slice(0, 10);
console.log(JSON.stringify(result, null, 1));
cdp.close(); chrome.kill(); pageSrv.close();
setTimeout(() => process.exit(0), 500);
