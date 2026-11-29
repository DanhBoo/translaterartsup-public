// Test chế độ "Dịch cả trang" với extension THẬT + backend thật, trong Chrome debug riêng (cổng 9333, debug-chrome.bat).
// Chuẩn bị: http.server 8790 (thư mục extension), node extension/test/refserver.mjs (8792), backend 8765, debug-chrome.bat.
//   node extension/test/run_pagemode_real.mjs [--shots docs/qc/screens]
import { openTarget, sleep } from './cdp.mjs';

const PORT = Number(process.env.CDP_PORT || 9333);
const BACKEND = process.env.BACKEND || 'http://127.0.0.1:8765';
const ENGINE = process.env.ENGINE || 'microsoft';
const PAGE = process.env.PAGE_URL || 'http://127.0.0.1:8790/test/pagemode_real.html';
const EXT_ID = process.env.EXT_ID || 'foljbdnkgnmcamgpmhonjkekakjifmlc';
const shotDir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  — ' + JSON.stringify(detail) : ''}`);
}

async function main() {
  const sw = await openTarget(PORT, `chrome-extension://${EXT_ID}/popup.html`);
  await sw.send('Runtime.enable');
  await sleep(800);
  await sw.eval(`chrome.storage.sync.set({ backendUrl: ${JSON.stringify(BACKEND)}, engine: ${JSON.stringify(ENGINE)}, ocrLang: 'zh-CN', tapMode: 'page', imageMode: true, textMode: true, webTranslate: false, disabledSites: [] }).then(() => true)`);
  await sw.eval(`chrome.runtime.sendMessage({ type: 'tas:cache-clear' }).then((r) => r.ok)`);   // bộ nhớ dịch bền: bắt đầu sạch
  await sw.close();

  const p = await openTarget(PORT, 'about:blank');
  await p.send('Page.enable');
  await p.send('Runtime.enable');
  const contexts = [];
  p.on((m) => { if (m.method === 'Runtime.executionContextCreated') contexts.push(m.params.context); });
  await p.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 800, deviceScaleFactor: 1, mobile: false });
  await p.send('Page.navigate', { url: PAGE });
  await sleep(2500);
  const iso = () => contexts.filter((c) => c.auxData && c.auxData.type === 'isolated' && /chrome-extension:\/\//.test(c.origin || '')).pop();
  const evalIso = async (expr) => {
    const c = iso();
    if (!c) throw new Error('không thấy isolated world của content script');
    const r = await p.send('Runtime.evaluate', { expression: expr, contextId: c.id, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const NORM = `(() => { const c = document.documentElement.cloneNode(true); c.querySelectorAll('tas-floating-translator').forEach(e => e.remove()); return c.outerHTML; })()`;
  const before = await p.eval(NORM);
  const STAT = `(() => { const I = globalThis.__tasInternal; const rows = []; for (const [el, it] of I.pm.items) rows.push({ id: el.id, st: it.status, boxes: it.boxes.length, top: Math.round(el.getBoundingClientRect().top) });
    const S = I.shadow; return { rows, core: S.querySelector('.core').textContent, cls: S.querySelector('.btn').className }; })()`;
  const BOXES = `(() => { const I = globalThis.__tasInternal; return [...I.shadow.querySelectorAll('.pm-layer .box')].map((b) => { const r = b.getBoundingClientRect(); return { t: b.textContent, x: r.left, y: r.top, w: r.width, h: r.height, id: b.parentElement.dataset ? '' : '' }; }); })()`;

  const [bx, by] = await evalIso(`(() => { const r = globalThis.__tasInternal.btn.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  const t0 = Date.now();
  await p.mouse('mouseMoved', bx, by, 0); await p.mouse('mousePressed', bx, by); await sleep(60); await p.mouse('mouseReleased', bx, by, 0);
  let on = false;
  for (let i = 0; i < 40 && !on; i++) { await sleep(100); try { on = await evalIso('!!(globalThis.__tasInternal.pm && globalThis.__tasInternal.pm.active)'); } catch (_) { /* chưa nạp */ } }
  check('tap -> nạp phần nặng + chế độ cả trang bật', on === true);

  // Cuộn đều như người đọc (≈ 450 px/s) trong lúc dịch nền; ghi lại ảnh nào đang hiện mà chưa dịch xong.
  const done = {};
  const stuck = [];
  let scrollY = 0;
  let last = Date.now();
  for (let i = 0; i < 400; i++) {
    await sleep(200);
    const st = await evalIso(STAT);
    for (const r of st.rows) if (r.st === 'done' && !(r.id in done)) done[r.id] = Date.now() - t0;
    if (Date.now() - t0 > 2000) {      // cho 2 giây đầu để người đọc "bắt đầu cuộn"
      const dt = (Date.now() - last) / 1000;
      scrollY += 450 * dt;
      await p.eval(`window.scrollTo(0, ${Math.round(scrollY)}); true`);
      for (const r of st.rows) if (r.top < 700 && r.top > -2000 && r.st !== 'done' && r.st !== 'error') stuck.push({ t: Date.now() - t0, id: r.id, st: r.st });
    }
    last = Date.now();
    if (st.rows.length >= 6 && st.rows.filter((r) => r.id !== 'ib').every((r) => r.st === 'done' || r.st === 'error')) break;   // ảnh bị chặn chỉ chụp được khi hiện ra
  }
  const fin = await evalIso(STAT);
  console.log('  thời điểm xong từng ảnh (ms từ lúc bấm):', JSON.stringify(done));
  const stuckBy = {}; for (const x of stuck) stuckBy[x.id] = (stuckBy[x.id] || 0) + 1;
  console.log('  cuộn tới:', Math.round(scrollY), 'px; số mẫu (mỗi 200ms) ảnh đang hiện mà chưa xong, theo ảnh:', JSON.stringify(stuckBy));
  check('đủ 6 ảnh; 5 ảnh tải được đã done (ảnh bị chặn chờ hiện mới chụp)', fin.rows.length === 6 && fin.rows.filter((r) => r.id !== 'ib').every((r) => r.st === 'done') && ['needcap', 'done'].includes(fin.rows.find((r) => r.id === 'ib').st), fin.rows);
  check('nút ghi x/N', /^[56]\/6$/.test(fin.core), fin.core);
  const log = await (await fetch('http://127.0.0.1:8792/__log')).json();
  const reqs = log.filter((l) => l.path.startsWith('/assets/tall_') && l.dest === 'empty');   // chỉ tải kiểu fetch (service worker)
  check('service worker tải ảnh kèm Referer của trang (chống hotlink -> 200)', reqs.length >= 5 && reqs.every((l) => l.status === 200 && l.referer.startsWith('http://127.0.0.1:8790/')), reqs.slice(0, 3));
  const perImg = fin.rows.map((r) => `${r.id}:${r.boxes}`).join(' ');
  console.log('  số khung mỗi ảnh:', perImg);
  check('mỗi ảnh tall có đủ ~6 bóng thoại (gồm bóng ở vùng chồng lát 1480-1600, không nhân đôi)', fin.rows.filter((r) => r.id.startsWith('i') && r.id !== 'ib').every((r) => r.boxes >= 5 && r.boxes <= 6), perImg);
  const txt = await p.eval(`document.getElementById('p0').textContent`);
  check('chữ trên trang cũng được dịch', !/林动/.test(txt), txt);

  // Ảnh chụp màn hình ở vài điểm
  for (const [name, sel, off] of [['a', '#i1', -200], ['b', '#i2', -1300], ['c', '#ib', 20]]) {
    await p.eval(`window.scrollTo(0, document.querySelector('${sel}').getBoundingClientRect().top + scrollY - (${off})); true`);
    await sleep(500);
    if (shotDir) await p.shot(`${shotDir}/page-real-${name}.png`);
  }
  await p.eval(`window.scrollTo(0, document.querySelector('#ib').getBoundingClientRect().top + scrollY - 20); true`);
  await sleep(6000);
  check('ảnh bị chặn (403) -> dùng đường chụp khung nhìn, có khung', (await evalIso(STAT)).rows.find((r) => r.id === 'ib').boxes >= 1, (await evalIso(STAT)).rows.find((r) => r.id === 'ib'));
  // Không có khung nào chồng nhau trong cùng ảnh
  const ov = await evalIso(`(() => { const I = globalThis.__tasInternal; let bad = 0; for (const [el, it] of I.pm.items) { const b = it.blocks; for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
    const a = b[i], c = b[j]; const ix = Math.max(0, Math.min(a.fx + a.fw, c.fx + c.fw) - Math.max(a.fx, c.fx)); const iy = Math.max(0, Math.min(a.fy + a.fh, c.fy + c.fh) - Math.max(a.fy, c.fy));
    if (ix * iy / Math.min(a.fw * a.fh, c.fw * c.fh) > 0.3) bad++; } } return bad; })()`);
  check('không có khung trùng nhau (gộp vùng chồng lát)', ov === 0, ov);

  // Tắt
  await p.mouse('mouseMoved', bx, by, 0); await p.mouse('mousePressed', bx, by); await sleep(60); await p.mouse('mouseReleased', bx, by, 0);
  await sleep(400);
  check('tap lần nữa -> tắt', await evalIso('globalThis.__tasInternal.pm.active') === false);
  const after = await p.eval(NORM);
  check('DOM y hệt trước khi bật', after === before, after === before ? '' : { b: before.length, a: after.length });

  // Bật lại: dùng cache (không gọi lại backend / không tải lại ảnh)
  const swFetches = async () => (await (await fetch('http://127.0.0.1:8792/__log')).json()).filter((l) => l.dest === 'empty').length;   // bỏ request của thẻ <img> (cloneNode trong test cũng tải ảnh)
  const n1 = await swFetches();
  await p.eval('window.scrollTo(0, 0); true');
  const t1 = Date.now();
  await p.mouse('mouseMoved', bx, by, 0); await p.mouse('mousePressed', bx, by); await sleep(60); await p.mouse('mouseReleased', bx, by, 0);
  let ok2 = false;
  for (let i = 0; i < 100 && !ok2; i++) { await sleep(100); const st = await evalIso(STAT); ok2 = st.rows.length === 6 && st.rows.filter((r) => r.id !== 'ib').every((r) => r.st === 'done'); }
  const n2 = await swFetches();
    check(`bật lại: các ảnh có sẵn từ cache sau ${Date.now() - t1}ms, không tải lại ảnh`, ok2 && n2 - n1 <= 1, { newFetches: n2 - n1 });
  await p.mouse('mouseMoved', bx, by, 0); await p.mouse('mousePressed', bx, by); await sleep(60); await p.mouse('mouseReleased', bx, by, 0);
  await sleep(300);

  // Tải lại trang: ảnh đã dịch lấy từ bộ nhớ bền (storage.local) — không tải ảnh, không gọi backend.
  const info = await (async () => { const s2 = await openTarget(PORT, `chrome-extension://${EXT_ID}/popup.html`); await s2.send('Runtime.enable'); await sleep(500);
    const r = await s2.eval(`chrome.runtime.sendMessage({ type: 'tas:cache-info' })`); await s2.close(); return r; })();
  check('popup đọc được kích thước bộ nhớ dịch (có ảnh đã lưu)', info && info.ok && info.images >= 5 && info.bytes > 1000, info);
  const n3 = await swFetches();
  await p.send('Page.navigate', { url: PAGE });
  await sleep(2500);
  const [bx2, by2] = await evalIso(`(() => { const r = globalThis.__tasInternal.btn.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  const t2 = Date.now();
  await p.mouse('mouseMoved', bx2, by2, 0); await p.mouse('mousePressed', bx2, by2); await sleep(60); await p.mouse('mouseReleased', bx2, by2, 0);
  let ok3 = false;
  for (let i = 0; i < 100 && !ok3; i++) { await sleep(100); try { const st = await evalIso(STAT); ok3 = st.rows.length === 6 && st.rows.filter((r) => r.id !== 'ib').every((r) => r.st === 'done'); } catch (_) { /* đang nạp */ } }
  const n4 = await swFetches();
  check(`tải lại trang: ảnh đã dịch hiện sau ${Date.now() - t2}ms từ bộ nhớ bền, không tải lại ảnh`, ok3 && n4 - n3 <= 1, { newFetches: n4 - n3 });
  await p.mouse('mouseMoved', bx2, by2, 0); await p.mouse('mousePressed', bx2, by2); await sleep(60); await p.mouse('mouseReleased', bx2, by2, 0);

  // Tắt khi ảnh đầu đang dịch dở: yêu cầu vẫn chạy nốt vào bộ nhớ bền; bật lại thì ảnh đó hiện ngay.
  const cacheMsg = async (type) => { const s2 = await openTarget(PORT, `chrome-extension://${EXT_ID}/popup.html`); await s2.send('Runtime.enable'); await sleep(400);
    const r = await s2.eval(`chrome.runtime.sendMessage({ type: ${JSON.stringify(type)} })`); await s2.close(); return r; };
  await cacheMsg('tas:cache-clear');
  await p.send('Page.navigate', { url: PAGE });
  await sleep(2500);
  const [bx3, by3] = await evalIso(`(() => { const r = globalThis.__tasInternal.btn.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  const click = async () => { await p.mouse('mouseMoved', bx3, by3, 0); await p.mouse('mousePressed', bx3, by3); await sleep(60); await p.mouse('mouseReleased', bx3, by3, 0); };
  await click();
  await sleep(1800);
  await click();                                    // tắt khi i1 mới dịch dở
  await sleep(10000);
  const info2 = await cacheMsg('tas:cache-info');
  check('tắt giữa chừng: yêu cầu đang chạy vẫn xong vào bộ nhớ bền', info2.ok && info2.images >= 1, info2);
  const t3 = Date.now();
  await click();
  let first = -1;
  for (let i = 0; i < 100 && first < 0; i++) { await sleep(50); try { if (await evalIso(`(() => { for (const [el, it] of globalThis.__tasInternal.pm.items) if (el.id === 'i1') return it.boxes.length >= 1; return false; })()`)) first = Date.now() - t3; } catch (_) { /* chưa nạp */ } }
  check(`bật lại: phần i1 đã dịch dở hiện ngay (${first}ms), không chờ dịch lại từ đầu`, first >= 0 && first < 1500);
  await click();

  await p.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} PASS`);
  await sleep(200);
  process.exit(failed.length ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
