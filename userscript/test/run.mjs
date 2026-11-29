// Chạy: node test/run.mjs <fixtures|text|auto|live> [url] [--cpu 4] [--mobile] [--name x] [--secs 120] [--settings '{"ocrLang":"ko"}']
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

const userscript = fs.readFileSync(path.join(here, '..', 'translaterartsup.user.js'), 'utf8');
const shim = fs.readFileSync(path.join(here, 'shim.js'), 'utf8');
const extraSettings = flag('settings', '{}') === true ? {} : JSON.parse(flag('settings', '{}'));
const preset = {
  settings: JSON.stringify({ cdnBase: 'http://127.0.0.1:8837/', ortBase: 'http://127.0.0.1:8837/vendor/ort/', excludeSites: [], webTranslate: mode === 'auto', ...extraSettings }),
};

const pageSrv = await staticServer(8838, [['/fixtures/', path.join(root, 'tests', 'fixtures')], ['/', path.join(here, 'pages')]]);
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
await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
await cdp.send('Runtime.addBinding', { name: '__gmFetch' });
attachGmBinding(cdp, process.env.TAS_GMLOG ? log : () => {});
if (mobile) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await cdp.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1' });
}
if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__TAS_PRESET__ = ${JSON.stringify(preset)};\n${shim}\n` });
await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: userscript });

const H = (expr) => cdp.eval(`(() => { const A = window.__TAS_HARNESS__.api; return (${expr}); })()`);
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
      if (c && c.total && c.done === c.total) break;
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
