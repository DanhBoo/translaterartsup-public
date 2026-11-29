// Chạy kịch bản kiểm content.js trên test/harness.html (shim chrome.*, không cần cài extension).
//
// Chuẩn bị:
//   1) .venv/Scripts/python -m http.server 8790 --bind 127.0.0.1 -d extension
//   2) chrome --headless=new --remote-debugging-port=9223 --user-data-dir=<thư mục tạm>
//   3) node extension/test/run_harness.mjs [--shots docs/qc/screens]
// Biến môi trường: CDP_PORT (9223), HARNESS_URL (http://127.0.0.1:8790/test/harness.html)
import { openTarget, sleep } from './cdp.mjs';

const PORT = Number(process.env.CDP_PORT || 9223);
const URL0 = process.env.HARNESS_URL || 'http://127.0.0.1:8790/test/harness.html';
const shotDir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  — ' + JSON.stringify(detail) : ''}`);
}

const HELPERS = `
window.T = {
  H: () => window.__TAS_HARNESS__,
  api: () => window.__TAS_HARNESS__.api,
  text: () => document.body.innerText,
  btnCenter() { const r = T.api().btn.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; },
  boxes() { return [...T.api().layer.querySelectorAll('.box')].filter((b) => !b.hidden).map((b) => {
    const r = b.getBoundingClientRect(); return { t: b.textContent, x: r.left, y: r.top, w: r.width, h: r.height, fs: parseFloat(b.style.fontSize) }; }); },
  expected(asset) {
    const img = document.querySelector('img[data-asset="' + asset + '"]'); const r = img.getBoundingClientRect();
    const s = r.width / T.H().bubbles.width;
    return T.H().bubbles.images[asset].map((b) => ({ t: 'VI: ' + b.text.replace(/\\n/g, ''), x: r.left + b.bbox[0] * s, y: r.top + b.bbox[1] * s, w: b.bbox[2] * s, h: b.bbox[3] * s }))
      .filter((e) => e.y + e.h > 0 && e.y < innerHeight);
  },
  scrollToImg(asset, top) { const img = document.querySelector('img[data-asset="' + asset + '"]');
    window.scrollTo(0, img.getBoundingClientRect().top + scrollY - top); },
  async until(fn, ms = 3000) { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await new Promise((r) => setTimeout(r, 25)); } return false; },
};
true`;

async function main() {
  const p = await openTarget(PORT, 'about:blank');
  await p.send('Page.enable');
  await p.send('Runtime.enable');
  const errors = [];
  p.on((m) => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value).join(' '));
  });

  async function load(dpr = 1, query = '') {
    await p.send('Emulation.setDeviceMetricsOverride', { width: 900, height: 800, deviceScaleFactor: dpr, mobile: false });
    await p.send('Page.navigate', { url: URL0 + query });
    await sleep(600);
    await p.eval(`(async () => { await window.__TAS_HARNESS__.ready; await new Promise(r => { const t = () => window.__TAS_HARNESS__.api && document.querySelector('img').complete ? r() : setTimeout(t, 30); t(); }); return true; })()`);
    await p.eval('window.__tasInternal.ensureEngine().then(() => true)');
    await p.eval(HELPERS);
    await sleep(150);
  }

  async function tap() {
    const [x, y] = await p.eval('T.btnCenter()');
    await p.mouse('mouseMoved', x, y, 0);
    await p.mouse('mousePressed', x, y);
    await sleep(60);
    await p.mouse('mouseReleased', x, y, 0);
  }
  const state = () => p.eval('T.api().state');
  // Cuộn do người dùng (wheel tin cậy qua CDP) — tự dịch chỉ phản ứng với cuộn kiểu này.
  const wheel = (dy) => p.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 400, y: 400, deltaX: 0, deltaY: dy });
  const waitState = (s, ms = 4000) => p.eval(`T.until(() => T.api().state === ${JSON.stringify(s)}, ${ms})`);

  // ---------------------------------------------------------------- 1. tap -> dịch (DPR 1)
  await load(1);
  check('nút nổi hiện, trạng thái idle', (await state()) === 'idle' && (await p.eval('T.api().btn.hidden')) === false);
  check('không bấm thì không đổi gì (không gọi backend)', (await p.eval('T.H().log.length')) === 0);
  await p.eval(`T.scrollToImg('webtoon_ja.png', 380)`);
  await sleep(150);
  const before = await p.eval('T.text()');
  await tap();
  check('tap -> working', (await p.eval(`T.until(() => T.api().state === 'working', 1000)`)));
  check('tap -> translated', await waitState('translated'));
  check('ẩn nút + lớp phủ lúc chụp', (await p.eval('T.H().hiddenAtCapture')).every(Boolean), await p.eval('T.H().hiddenAtCapture'));
  const boxes = await p.eval('T.boxes()');
  const exp = await p.eval(`T.expected('webtoon_ja.png')`);
  check('số khung dịch ảnh = số bóng thoại trong khung nhìn', boxes.length === exp.length && exp.length > 0, { boxes: boxes.length, exp: exp.length });
  check('bỏ khối OCR nằm ngoài ảnh (decoy)', !boxes.some((b) => b.t.includes('DECOY')));
  const posErr = Math.max(...exp.map((e) => {
    const b = boxes.find((x) => x.t === e.t);
    return b ? Math.max(Math.abs(b.y - e.y), Math.abs((b.x + b.w / 2) - (e.x + e.w / 2))) : 999;
  }));
  check('toạ độ khung khớp bóng thoại (DPR 1, ≤2px)', posErr <= 2, { posErr });
  check('font tự co ≥ 10px', boxes.every((b) => b.fs >= 10), boxes.map((b) => b.fs));
  const after = await p.eval('T.text()');
  const txt = await p.eval(`({
    p1: document.querySelectorAll('p')[0].textContent,
    en: document.querySelectorAll('p')[2].textContent,
    input: document.querySelector('input').value, ta: document.querySelector('textarea').value,
    code: document.querySelector('code').textContent, ce: document.querySelector('[contenteditable]').textContent,
    nt: document.querySelector('.notranslate').textContent, vi: document.querySelectorAll('p')[4].textContent,
    sent: T.H().batches.flat() })`);
  check('chữ trên trang trong khung nhìn được thay', after !== before && after.includes('VI: '));
  check('bỏ qua input/textarea/code/contenteditable/notranslate/tiếng Việt',
    !txt.sent.some((s) => /不要翻译|code should|可编辑|notranslate|Đây là/.test(s)), txt.sent.filter((s) => /不要|code|可编辑|Đây/.test(s)));
  check('chỉ gửi chữ trong khung nhìn (không gửi 最后一段)', !txt.sent.some((s) => s.includes('最后一段')));
  if (shotDir) await p.shot(`${shotDir}/ext-harness-translated.png`);

  // ---------------------------------------------------------------- 2. cuộn nhỏ giữ, cuộn 100px -> trả nguyên
  await p.eval('scrollBy(0, 20)');
  await sleep(200);
  check('cuộn 20px: vẫn giữ bản dịch, khung đi theo ảnh', (await state()) === 'translated' &&
    Math.abs((await p.eval('T.boxes()[0].y')) - (boxes[0].y - 20)) <= 2);
  await p.eval('scrollBy(0, 100)');
  await sleep(250);
  check('cuộn thêm 100px -> idle', (await state()) === 'idle');
  check('trả trang về NGUYÊN VẸN (body.innerText y hệt)', (await p.eval('T.text()')) === before);
  check('xoá lớp phủ', (await p.eval('T.api().layer.childElementCount')) === 0);
  if (shotDir) await p.shot(`${shotDir}/ext-harness-restored.png`);

  // ---------------------------------------------------------------- 3. Esc + bấm lại để bỏ
  const before2 = await p.eval('T.text()');
  await tap();
  await waitState('translated');
  await p.key('Escape', 'Escape', 27);
  await sleep(100);
  check('Esc -> bỏ dịch, trang như cũ', (await state()) === 'idle' && (await p.eval('T.text()')) === before2);
  await tap();
  await waitState('translated');
  await tap();
  await sleep(100);
  check('bấm lại nút -> bỏ dịch', (await state()) === 'idle' && (await p.eval('T.text()')) === before2);

  // ---------------------------------------------------------------- 4. giữ nút (peek)
  await tap();
  await waitState('translated');
  const translatedText = await p.eval('T.text()');
  {
    const [x, y] = await p.eval('T.btnCenter()');
    await p.mouse('mousePressed', x, y);
    await sleep(800);
    const peekText = await p.eval('T.text()');
    const layerHidden = await p.eval('T.api().layer.hidden');
    await p.mouse('mouseReleased', x, y, 0);
    await sleep(120);
    check('giữ ≥600ms: hiện bản gốc + ẩn lớp phủ', peekText === before2 && layerHidden === true);
    check('thả tay: hiện lại bản dịch', (await p.eval('T.text()')) === translatedText && (await state()) === 'translated' &&
      (await p.eval('T.api().layer.hidden')) === false);
  }
  await p.eval('T.api().dismiss()');

  // ---------------------------------------------------------------- 5. kéo nút + dính cạnh + lưu
  {
    const [x, y] = await p.eval('T.btnCenter()');
    await p.mouse('mousePressed', x, y);
    for (let i = 1; i <= 10; i++) { await p.mouse('mouseMoved', x - (x - 200) * i / 10, y - (y - 300) * i / 10); await sleep(16); }
    await p.mouse('mouseReleased', 200, 300, 0);
    await sleep(400);
    const r = await p.eval(`(() => { const b = T.api().btn.getBoundingClientRect(); return { left: b.left, top: b.top, pos: T.api().pos,
      saved: T.H().areas.local['pos:' + location.hostname], state: T.api().state }; })()`);
    check('kéo nút -> dính mép trái, lưu vị trí theo site, không bị coi là tap', r.left === 6 && r.pos.side === 'left' &&
      r.saved && r.saved.side === 'left' && Math.abs(r.top + 24 - 300) <= 2 && r.state === 'idle', r);
    if (shotDir) await p.shot(`${shotDir}/ext-harness-dragged.png`);
  }

  // ---------------------------------------------------------------- 6. container cuộn riêng
  await p.eval(`document.getElementById('scroller').scrollIntoView({block: 'center'})`);
  await sleep(200);
  const before3 = await p.eval('T.text()');
  await tap();
  await waitState('translated');
  check('chữ trong container cuộn được dịch', (await p.eval(`document.querySelector('#scroller p').textContent`)).startsWith('VI: '));
  await p.eval(`document.getElementById('scroller').scrollTop += 100`);
  await sleep(250);
  check('cuộn container 100px -> trả nguyên', (await state()) === 'idle' && (await p.eval('T.text()')) === before3);

  // ---------------------------------------------------------------- 7. không có ảnh trong khung nhìn -> không chụp
  await p.eval('scrollTo(0, 0)');
  await sleep(150);
  const capN = await p.eval('T.H().captures.length');
  const hasMedia = await p.eval(`[...document.images].some(i => { const r = i.getBoundingClientRect(); return Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) >= 40; })`);
  await tap();
  await waitState('translated');
  const capN2 = await p.eval('T.H().captures.length');
  check('khung nhìn không có ảnh -> bỏ qua OCR (không chụp)', !hasMedia && capN2 === capN, { hasMedia, capN, capN2 });
  const links = await p.eval(`document.getElementById('links').textContent`);
  check('chữ Trung tách bởi thẻ <a>/<b>: thêm dấu cách giữa các node đã dịch', links === 'VI: 他喜欢 VI: 漫画 VI: 和 VI: 小说。', links);
  await p.eval('T.api().dismiss()');

  // ---------------------------------------------------------------- 8. tự dịch khi dừng cuộn (debounce + huỷ)
  await p.eval(`chrome.storage.sync.set({ autoMode: true })`);
  await sleep(100);
  {
    await sleep(1500);   // hết cửa sổ "có input của người dùng"
    const n0 = await p.eval('T.H().log.length');
    await p.eval('scrollBy(0, -300); true');
    await sleep(1200);
    check('trang tự cuộn (script, không wheel/phím/chuột) -> không tự dịch', (await p.eval('T.H().log.length')) === n0 && (await state()) === 'idle');
  }
  const cap0 = await p.eval('T.H().log.length');
  for (let i = 0; i < 10; i++) { await wheel(60); await sleep(100); }
  check('đang cuộn liên tục: chưa dịch', (await p.eval('T.H().log.length')) === cap0 && (await state()) === 'idle');
  await sleep(900);
  check('dừng cuộn 700ms -> tự dịch đúng 1 lượt', (await state()) === 'translated' &&
    (await p.eval(`T.H().log.slice(${cap0}).filter(l => l.type === 'tas:capture' || l.type === 'tas:batch').length`)) >= 1);
  const lv = await p.eval(`T.H().log.slice(${cap0}).map(l => l.type)`);
  check('tự dịch: tối đa 1 lần chụp', lv.filter((t) => t === 'tas:capture').length <= 1, lv);
  // huỷ khi cuộn tiếp
  await wheel(200);
  await sleep(150);
  check('cuộn đi -> bỏ dịch (auto)', (await state()) === 'idle');
  await p.eval('T.H().delayMs = 1500');
  await sleep(800);
  check('dừng cuộn -> bắt đầu dịch (đang chạy)', (await state()) === 'working');
  await wheel(150);
  await sleep(150);
  const ab = await p.eval('[...T.H().aborted]');
  check('cuộn tiếp khi đang dịch -> huỷ request (AbortController)', ab.length > 0 && (await state()) !== 'translated', ab);
  await sleep(1700);
  check('kết quả cũ không bị áp sau khi huỷ', (await state()) !== 'translated' || (await p.eval('T.api().job')) === null);
  await p.eval('T.H().delayMs = 60');
  await sleep(900);
  await p.eval('T.api().dismiss()');

  // Alt+Shift+T (giả lập lệnh từ background)
  await p.eval(`T.H().command('tas:toggle-auto')`);
  await sleep(150);
  check('Alt+Shift+T -> tắt tự dịch + báo', (await p.eval('T.api().settings.autoMode')) === false &&
    (await p.eval('T.api().tip.textContent')).includes('TẮT'));
  await p.eval('T.api().dismiss()');

  // ---------------------------------------------------------------- 9. Giữ khi cuộn
  await p.eval(`chrome.storage.sync.set({ keepOnScroll: true, autoMode: false })`);
  await p.eval(`T.scrollToImg('webtoon_zh.png', 100)`);
  await sleep(200);
  const before4 = await p.eval('T.text()');
  await tap();
  await waitState('translated');
  const b0 = await p.eval('T.boxes()');
  await p.eval('scrollBy(0, 300)');
  await sleep(250);
  const b1 = await p.eval('T.boxes()');
  check('Giữ khi cuộn: cuộn 300px vẫn giữ, khung đi theo ảnh',
    (await state()) === 'translated' && b1.length > 0 && Math.abs(b1[0].y - (b0[0].y - 300)) <= 2, { y0: b0[0]?.y, y1: b1[0]?.y });
  await p.eval(`T.H().command('tas:trigger')`);   // Alt+T khi đang dịch = bỏ
  await sleep(150);
  check('Alt+T lần 2 -> bỏ dịch, trang như cũ', (await state()) === 'idle' && (await p.eval('T.text()')) === before4);
  await p.eval(`chrome.storage.sync.set({ keepOnScroll: false })`);

  // ---------------------------------------------------------------- 10. lỗi server
  await p.eval('T.H().noServer = true');
  await tap();
  await waitState('error');
  const tip = await p.eval('T.api().tip.textContent');
  check('server tắt -> nút đỏ + "Chưa chạy server dịch — mở run.bat"', tip.includes('Chưa chạy server dịch — mở run.bat'), tip);
  if (shotDir) await p.shot(`${shotDir}/ext-harness-error.png`);
  await p.eval('T.H().noServer = false');

  // ---------------------------------------------------------------- 11. DPR 2 (màn hình retina / zoom)
  await load(2);
  await p.eval(`T.scrollToImg('webtoon_zh.png', 200)`);
  await sleep(150);
  await tap();
  await waitState('translated');
  {
    const bx = await p.eval('T.boxes()');
    const ex = await p.eval(`T.expected('webtoon_zh.png')`);
    const err = Math.max(...ex.map((e) => {
      const b = bx.find((x) => x.t === e.t);
      return b ? Math.max(Math.abs(b.y - e.y), Math.abs((b.x + b.w / 2) - (e.x + e.w / 2))) : 999;
    }));
    check('DPR 2: chia đúng tỉ lệ ảnh chụp/CSS (≤2px)', err <= 2 && ex.length > 0, { err, n: ex.length });
    if (shotDir) await p.shot(`${shotDir}/ext-harness-dpr2.png`);
  }
  await p.eval('T.api().dismiss()');

  check('không có lỗi JS trên trang', errors.length === 0, errors);
  await p.close();
  await sleep(100);
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} PASS`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(2); });
