// Kiểm chế độ "Dịch cả trang" (pagemode.js) trên test/pagemode.html với shim chrome.*.
// Chuẩn bị như run_harness.mjs (http.server 8790 trên thư mục extension + Chrome headless cổng 9223):
//   node extension/test/run_pagemode.mjs [--shots docs/qc/screens]
import { openTarget, sleep } from './cdp.mjs';

const PORT = Number(process.env.CDP_PORT || 9223);
const URL0 = process.env.PM_URL || 'http://127.0.0.1:8790/test/pagemode.html';
const shotDir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  — ' + JSON.stringify(detail) : ''}`);
}

const HELPERS = `
window.T = {
  H: () => window.__TAS_HARNESS__, api: () => window.__TAS_HARNESS__.api,
  pm: () => window.__TAS_HARNESS__.api.pm,
  norm() { const c = document.documentElement.cloneNode(true); c.querySelectorAll('tas-floating-translator').forEach(e => e.remove());
    const i2 = c.querySelector('#i2'); if (i2) { i2.removeAttribute('src'); i2.removeAttribute('data-src'); } return c.outerHTML; },
  boxes() { return [...T.api().shadow.querySelectorAll('.pm-layer .box')].map((b) => { const r = b.getBoundingClientRect();
    return { t: b.textContent, x: r.left, y: r.top, w: r.width, h: r.height, shown: b.parentElement.style.display !== 'none' }; }); },
  expected() { const out = []; const map = { i1: 'tall_1.png', i2: 'tall_2.png', i3: 'tall_3.png', i4: 'tall_4.png', i6: 'tall_6.png' };
    for (const [id, name] of Object.entries(map)) { const r = document.getElementById(id).getBoundingClientRect(); const s = r.width / T.H().tall.width;
      for (const b of T.H().tall.images[name]) out.push({ t: 'VI: ' + b.text, x: r.left + b.bbox[0] * s, y: r.top + b.bbox[1] * s, w: b.bbox[2] * s, h: b.bbox[3] * s }); }
    return out; },
  align() { const boxes = T.boxes(); const exp = T.expected().filter((e) => e.y > 0 && e.y + e.h < innerHeight);
    let max = 0; let missing = 0;
    for (const e of exp) { const b = boxes.find((x) => x.t === e.t && x.shown); if (!b) { missing++; continue; }
      max = Math.max(max, Math.abs(b.x - e.x), Math.abs(b.y - e.y), Math.abs(b.w - e.w)); }
    return { max, missing, n: exp.length }; },
  stats: () => { const s = T.pm().stats; return { ...s, core: T.api().shadow.querySelector('.core').textContent, state: T.api().state }; },
  async until(fn, ms = 6000) { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await new Promise((r) => setTimeout(r, 30)); } return false; },
};
true`;

async function main() {
  const p = await openTarget(PORT, 'about:blank');
  await p.send('Page.enable');
  await p.send('Runtime.enable');
  const errors = [];
  p.on((m) => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  });
  async function load(query = '', w = 900, h = 800) {
    await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await p.send('Page.navigate', { url: URL0 + query });
    await sleep(700);
    await p.eval(`(async () => { await window.__TAS_HARNESS__.ready; await new Promise(r => { const t = () => window.__TAS_HARNESS__.api && [...document.images].filter(i => i.src.startsWith('http')).every(i => i.complete) ? r() : setTimeout(t, 30); t(); }); return true; })()`);
    await p.eval('window.__tasInternal.ensureEngine().then(() => true)');
    await p.eval(HELPERS);
    await sleep(150);
  }
  const btnXY = () => p.eval('(() => { const r = T.api().btn.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()');
  async function tap() {
    const [x, y] = await btnXY();
    await p.mouse('mouseMoved', x, y, 0);
    await p.mouse('mousePressed', x, y);
    await sleep(60);
    await p.mouse('mouseReleased', x, y, 0);
  }
  const scrollTo = (sel, top) => p.eval(`window.scrollTo(0, document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect().top + scrollY - ${top}); true`);

  // ------------------------------------------------ 1. bật chế độ, dịch dần gần -> xa
  await load();
  check('chưa bấm: không gọi backend', (await p.eval('T.H().log.length + T.H().pmLog.length')) === 0);
  const before = await p.eval('T.norm()');
  const textBefore = await p.eval('document.body.innerText');
  const t0 = await p.eval('performance.now()');
  await tap();
  check('tap -> chế độ cả trang bật (không phải dịch khung nhìn)', (await p.eval('T.pm() && T.pm().active')) === true && (await p.eval('T.api().session')) === null);
  check('tìm đúng 7 ảnh truyện (bỏ icon 64px; gồm canvas + ảnh lazy + ảnh bị chặn)', await p.eval(`T.until(() => T.stats().total === 7, 3000)`), await p.eval('T.stats()'));
  await p.eval(`T.until(() => T.H().pmLog.length >= 2, 3000)`);
  const lazySrcAtFirst = await p.eval(`document.getElementById('i2').getAttribute('src').slice(0, 20)`);
  check('xong 6/7 ảnh (ảnh bị chặn chờ hiện mới chụp)', await p.eval(`T.until(() => T.stats().done >= 6, 15000)`), await p.eval('T.stats()'));
  const log = await p.eval('T.H().pmLog.map(l => ({ u: l.url.split("/").pop().split("?")[0], t: Math.round(l.t - ' + t0 + ') }))');
  console.log('  thứ tự gọi:', JSON.stringify(log));
  const order = log.map((l) => l.u);
  check('thứ tự: ảnh đang hiện (tall_1) trước, rồi dần xuống dưới', order[0] === 'tall_1.png' && order.indexOf('tall_2.png') < order.indexOf('tall_3.png') &&
    order.indexOf('tall_3.png') < order.indexOf('tall_4.png') && order.indexOf('tall_4.png') < order.indexOf('tall_6.png'), order);
  check('ảnh lazy (src còn là placeholder) dịch bằng URL data-src', order.includes('tall_2.png') && lazySrcAtFirst.startsWith('data:image/gif'), lazySrcAtFirst);
  check('ảnh bị chặn: thử URL đúng 1 lần rồi chờ chụp', order.filter((u) => u.startsWith('webtoon_zh')).length === 1, order);
  check('song song ≤ 3 (2 + 1 chỗ cho ảnh đang hiện)', (await p.eval('T.H().pmMax')) <= 3, await p.eval('T.H().pmMax'));
  check('nút hiện tiến độ x/N', /^\d+\/7$/.test(await p.eval('T.stats().core')), await p.eval('T.stats().core'));
  check('canvas được đọc điểm ảnh (gửi dataUrl)', await p.eval(`T.H().pmLog.some(l => l.url === '(data)')`));
  if (shotDir) await p.shot(`${shotDir}/page-1-first.png`);

  // ------------------------------------------------ 2. ảnh phía dưới đã dịch sẵn
  const reqsBeforeScroll = await p.eval('T.H().pmLog.length');
  await scrollTo('#i3', -1300);
  await sleep(150);
  let al = await p.eval('T.align()');
  check('cuộn xuống tall_3: khung dịch có sẵn (cả 2 bóng ở vùng chồng lát), không gọi lại backend', al.n >= 2 && al.missing === 0 && (await p.eval('T.H().pmLog.length')) === reqsBeforeScroll, al);
  check('khung dính ảnh sau khi cuộn (≤1px)', al.max <= 1, al);
  check('cuộn KHÔNG tắt chế độ', (await p.eval('T.pm().active')) === true);
  await scrollTo('#i4', -1300);
  await sleep(80);
  await p.eval('window.scrollBy(0, 77); true');
  await sleep(120);
  al = await p.eval('T.align()');
  check('cuộn lẻ sang tall_4: vẫn khít ≤1px, không khung trùng', al.n >= 1 && al.max <= 1 && al.missing === 0 && (await p.eval(`T.boxes().filter((b) => b.shown && b.t === 'VI: 我一定会变强。4').length`)) <= 1, al);
  if (shotDir) await p.shot(`${shotDir}/page-2-scrolled.png`);

  // ------------------------------------------------ 3. đổi cỡ cửa sổ
  await p.send('Emulation.setDeviceMetricsOverride', { width: 620, height: 800, deviceScaleFactor: 1, mobile: false });
  await scrollTo('#i3', -1000);
  await sleep(600);
  al = await p.eval('T.align()');
  check('đổi cỡ cửa sổ 900->620: khung co theo ảnh, lệch ≤1px, chế độ vẫn bật', al.max <= 1 && al.n >= 2 && (await p.eval('T.pm().active')), al);
  await p.send('Emulation.setDeviceMetricsOverride', { width: 900, height: 800, deviceScaleFactor: 1, mobile: false });
  await sleep(500);

  // ------------------------------------------------ 4. ảnh bị chặn -> chụp khung nhìn khi hiện
  await scrollTo('#ib', 60);
  check('ảnh bị chặn hiện ra -> đường chụp khung nhìn, xong 7/7', await p.eval(`T.until(() => T.stats().done === 7, 8000)`), await p.eval('T.stats()'));
  check('đã chụp khung nhìn cho ảnh bị chặn', (await p.eval('T.H().captures.length')) >= 1);
  const fb = await p.eval(`T.boxes().filter((b) => b.shown && b.t.startsWith('VI: ') && !/\\d$/.test(b.t))`);
  check('khung của ảnh chụp dự phòng hiện ra, không có DECOY', fb.length >= 1 && !(await p.eval(`T.boxes().some(b => b.t.includes('DECOY'))`)), fb.length);
  if (shotDir) await p.shot(`${shotDir}/page-3-fallback.png`);
  const caps1 = await p.eval('T.H().captures.length');
  await scrollTo('#ib', -900);
  check('cuộn tiếp trong ảnh chụp dự phòng -> chụp tiếp phần mới, thêm khung', await p.eval(`T.until(() => T.H().captures.length > ${caps1} && T.boxes().filter((b) => b.shown && !/\d$/.test(b.t)).length >= 1, 8000)`), await p.eval('T.H().captures.length'));

  // ------------------------------------------------ 5. chữ trên trang + click không tắt
  await p.eval('window.scrollTo(0, document.body.scrollHeight); true');
  await sleep(1500);
  const p1 = await p.eval(`document.getElementById('p1').textContent`);
  check('chữ cuối trang được dịch dần khi tới gần', p1.startsWith('VI: '), p1);
  await p.mouse('mouseMoved', 300, 300, 0); await p.mouse('mousePressed', 300, 300); await p.mouse('mouseReleased', 300, 300, 0);
  check('bấm vào trang KHÔNG tắt chế độ', (await p.eval('T.pm().active')) === true);

  // ------------------------------------------------ 6. giữ để xem bản gốc
  await p.eval('window.scrollTo(0, 0); true');
  await sleep(250);
  const [bx, by] = await btnXY();
  await p.mouse('mouseMoved', bx, by, 0); await p.mouse('mousePressed', bx, by);
  await sleep(900);
  check('giữ nút: ẩn lớp phủ + trả chữ gốc', (await p.eval(`T.api().shadow.querySelector('.pm-layer').classList.contains('peek')`)) &&
    (await p.eval(`document.getElementById('p0').textContent`)).startsWith('林动'));
  await p.mouse('mouseReleased', bx, by, 0);
  await sleep(200);
  check('thả: hiện lại bản dịch, vẫn bật', !(await p.eval(`T.api().shadow.querySelector('.pm-layer').classList.contains('peek')`)) &&
    (await p.eval('T.pm().active')) && (await p.eval(`document.getElementById('p0').textContent`)).startsWith('VI: '));

  // ------------------------------------------------ 7. trang tách text node rồi tắt
  await p.eval(`(() => { document.getElementById('p0').firstChild.splitText(6); document.getElementById('p1').firstChild.splitText(4); return true; })()`);
  await tap();
  await sleep(300);
  check('tap lần nữa -> tắt', (await p.eval('T.pm().active')) === false && (await p.eval(`T.api().shadow.querySelector('.pm-layer')`)) === null);
  await p.eval(`document.getElementById('p0').normalize(); document.getElementById('p1').normalize(); true`);
  check('tắt: chữ về y hệt dù trang đã splitText', (await p.eval('document.body.innerText')) === textBefore);
  const after = await p.eval('T.norm()');
  check('tắt: DOM y hệt trước khi bật (outerHTML, bỏ host extension)', after === before, after === before ? '' : { lenBefore: before.length, lenAfter: after.length });
  check('nút về idle, chữ 文', (await p.eval('T.api().state')) === 'idle' && (await p.eval(`T.api().shadow.querySelector('.core').textContent`)) === '文');

  // ------------------------------------------------ 8. Esc + Alt+T
  await tap();
  await sleep(300);
  await p.key('Escape', 'Escape', 27);
  await sleep(250);
  check('Esc -> tắt', (await p.eval('T.pm().active')) === false);
  await p.eval(`T.H().command('tas:trigger'); true`);
  await sleep(250);
  check('Alt+T (tas:trigger) -> bật', (await p.eval('T.pm().active')) === true);
  await p.eval(`T.H().command('tas:trigger'); true`);
  await sleep(250);
  check('Alt+T lần 2 -> tắt, DOM như cũ', (await p.eval('T.pm().active')) === false && (await p.eval('T.norm()')) === before);

  // ------------------------------------------------ 9. ảnh thêm sau + đổi chương (SPA)
  await tap();
  await p.eval(`T.until(() => T.stats().done >= 5, 12000)`);
  await p.eval(`(() => { const im = document.createElement('img'); im.className = 'page'; im.id = 'late'; im.src = 'assets/tall_5.png'; document.querySelector('main').insertBefore(im, document.getElementById('p1')); return true; })()`);
  check('ảnh thêm sau (infinite scroll) được xếp hàng và dịch', await p.eval(`T.until(() => T.stats().total === 8 && T.stats().done >= 7, 8000)`), await p.eval('T.stats()'));
  await p.eval(`history.pushState({}, '', '?chapter=2'); document.querySelectorAll('img.page, canvas.page').forEach((i) => { if (i.id !== 'i1') i.remove(); }); true`);
  check('đổi chương (URL đổi): reset, chế độ vẫn bật', await p.eval(`T.until(() => T.pm().active && T.stats().total === 1, 5000)`), await p.eval('T.stats()'));
  await tap();
  await sleep(250);

  // ------------------------------------------------ 10. trang tắt extension / chế độ "chỉ khung nhìn"
  await load('?settings=' + encodeURIComponent(JSON.stringify({ disabledSites: ['127.0.0.1'] })));
  check('trang bị tắt: không chèn host vào DOM', (await p.eval(`document.querySelector('tas-floating-translator')`)) === null);
  await p.eval(`T.H().command('tas:trigger'); T.H().command('tas:toggle-auto'); true`);
  await sleep(600);
  check('trang bị tắt: Alt+T / Alt+Y không làm gì, không gọi backend, không nạp phần nặng', (await p.eval('!!T.pm()')) === false && (await p.eval('T.H().log.length + T.H().pmLog.length')) === 0);
  await load('?settings=' + encodeURIComponent(JSON.stringify({ tapMode: 'viewport' })));
  await p.eval(`window.scrollTo(0, document.getElementById('ib').getBoundingClientRect().top + scrollY - 100); true`);
  await sleep(200);
  await tap();
  check('tapMode=viewport: tap dịch khung nhìn kiểu cũ', (await p.eval(`T.until(() => T.api().state === 'translated', 4000)`)) && (await p.eval('T.pm().active')) === false);
  check('tapMode=viewport không gọi tas:page-image', (await p.eval('T.H().pmLog.length')) === 0);

  // ------------------------------------------------ 11. tắt chế độ: không phát lát/yêu cầu mới
  await load();
  await p.eval('T.H().sliceN = 5; true');
  await tap();
  await p.eval(`T.until(() => T.H().sliceStarts >= 2, 4000)`);
  await tap();                                   // tắt giữa chừng
  const s0 = await p.eval('T.H().sliceStarts');
  const pm0 = await p.eval('T.H().pmLog.length');
  await sleep(2500);
  check('tắt: không có lát / ảnh mới nào được phát đi sau khi tắt (bộ đếm giữ nguyên)', (await p.eval('T.pm().active')) === false &&
    (await p.eval('T.H().sliceStarts')) === s0 && (await p.eval('T.H().pmLog.length')) === pm0, { s0, pm0, now: await p.eval('T.H().sliceStarts') });

  check('không có lỗi JS', errors.length === 0, errors);
  await p.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} PASS`);
  await sleep(200);
  process.exit(failed.length ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
