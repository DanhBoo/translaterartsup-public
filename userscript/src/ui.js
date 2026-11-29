/* TranslaterArtSup mobile — giao diện: nút nổi kéo được (shadow DOM kín), bảng cài đặt, thông báo. Không dùng innerHTML. */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}

const LANG_NAMES = [['vi', 'Tiếng Việt'], ['en', 'Tiếng Anh (English)'], ['zh-CN', 'Tiếng Trung giản thể (中文)'],
  ['zh-TW', 'Tiếng Trung phồn thể (中文)'], ['ja', 'Tiếng Nhật (日本語)'], ['ko', 'Tiếng Hàn (한국어)'], ['fr', 'Tiếng Pháp (Français)'],
  ['de', 'Tiếng Đức (Deutsch)'], ['es', 'Tiếng Tây Ban Nha (Español)'], ['ru', 'Tiếng Nga (Русский)'], ['th', 'Tiếng Thái (ไทย)'],
  ['id', 'Tiếng Indonesia'], ['pt', 'Tiếng Bồ Đào Nha (Português)'], ['it', 'Tiếng Ý (Italiano)']];

const UI_CSS = `
:host { all: initial; }
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.root { --bg: #fff; --fg: #1c1c1e; --mut: #6b7280; --line: rgba(0,0,0,.12); --acc: #2563eb; --card: #f3f4f6;
  --btn: rgba(255,255,255,.92); --btnfg: #1c1c1e;
  font: 14px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--fg); }
@media (prefers-color-scheme: dark) { .root { --bg: #1c1c1e; --fg: #f2f2f7; --mut: #9ca3af; --line: rgba(255,255,255,.16);
  --acc: #60a5fa; --card: #2c2c2e; --btn: rgba(44,44,46,.94); --btnfg: #f2f2f7; } }
.fab { position: fixed; z-index: 2147483647; width: var(--fs, 52px); height: var(--fs, 52px); border-radius: 14px; color: #fff;
  background: rgba(30,30,30,.55); box-shadow: 0 2px 8px rgba(0,0,0,.25), inset 0 0 0 1px rgba(255,255,255,.16), 0 0 0 1px rgba(0,0,0,.16);
  display: flex; align-items: center; justify-content: center; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; touch-action: none; cursor: pointer;
  opacity: 1; transition: opacity .35s, transform .15s; }
@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .fab, .gear { background: rgba(30,30,30,.38); -webkit-backdrop-filter: blur(12px) saturate(140%); backdrop-filter: blur(12px) saturate(140%); } }
.fab.dim, .gear.dim { opacity: .45; }
.fab::before { content: ''; position: absolute; inset: 22%; border-radius: 50%; border: 2px solid rgba(255,255,255,.6); pointer-events: none; transition: box-shadow .25s; }
.fab .core { position: relative; width: 38%; height: 38%; border-radius: 50%; background: rgba(255,255,255,.85); color: rgba(20,20,22,.85);
  display: flex; align-items: center; justify-content: center; font: 700 10px/1 system-ui, -apple-system, sans-serif; pointer-events: none; overflow: hidden; }
.fab.translated::before { box-shadow: 0 0 10px 1px rgba(255,255,255,.55), inset 0 0 6px rgba(255,255,255,.35); }
.fab.working .core { width: 70%; height: 70%; background: transparent; color: #fff; font-size: 11px; }
.fab.working::before { border-color: rgba(255,255,255,.18); }
.fab.working::after { content: ''; position: absolute; inset: 3px; border-radius: 50%; border: 2px solid rgba(255,255,255,.95); border-top-color: transparent; border-right-color: transparent; animation: sp .9s linear infinite; pointer-events: none; }
.fab .dot { position: absolute; right: -2px; top: -2px; width: 11px; height: 11px; border-radius: 50%; background: #ef4444; box-shadow: 0 0 0 2px rgba(255,255,255,.9); display: none; pointer-events: none; }
.fab.error .dot { display: block; }
.fab.drag { transition: none; transform: scale(1.06); }
.fab.peeking::before { border-color: #fff; box-shadow: 0 0 12px 2px rgba(255,255,255,.8); }
@keyframes sp { to { transform: rotate(360deg); } }
.gear { position: fixed; z-index: 2147483647; width: 24px; height: 24px; border-radius: 8px; background: rgba(30,30,30,.55); color: #fff; font-size: 13px;
  display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,.25), inset 0 0 0 1px rgba(255,255,255,.16), 0 0 0 1px rgba(0,0,0,.16);
  opacity: 1; transition: opacity .35s; cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.toast { position: fixed; z-index: 2147483647; left: 50%; bottom: calc(18px + env(safe-area-inset-bottom)); transform: translateX(-50%); max-width: 88vw;
  background: rgba(20,20,22,.92); color: #fff; padding: 9px 14px; border-radius: 14px; font-size: 13px; text-align: center; pointer-events: none;
  box-shadow: 0 2px 12px rgba(0,0,0,.4); }
.scrim { position: fixed; inset: 0; z-index: 2147483647; background: rgba(0,0,0,.35); }
.dscrim { position: fixed; z-index: 2147483646; left: 0; right: 0; bottom: 0; height: 200px; pointer-events: none; opacity: 0; transition: opacity .18s;
  background: linear-gradient(to top, rgba(0,0,0,.45), rgba(0,0,0,0)); }
.dscrim.on { opacity: 1; }
.xt { position: fixed; z-index: 2147483646; width: 64px; height: 64px; border-radius: 50%; left: 50%; margin-left: -32px; bottom: calc(32px + env(safe-area-inset-bottom));
  display: flex; align-items: center; justify-content: center; font-size: 26px; color: #fff; background: rgba(28,28,30,.78); box-shadow: 0 2px 12px rgba(0,0,0,.4);
  pointer-events: none; opacity: 0; transform: scale(.7); transition: transform .15s, opacity .15s, background .15s; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.xt.on { opacity: 1; transform: scale(1); } .xt.on.near { transform: scale(1.3); background: rgba(220,38,38,.92); }
.toast.st { bottom: calc(66px + env(safe-area-inset-bottom)); }
.toast.act { pointer-events: auto; display: flex; gap: 14px; align-items: center; }
.toast.act button { all: unset; cursor: pointer; font-weight: 700; color: #93c5fd; padding: 4px 6px; }
.sheet { position: fixed; z-index: 2147483647; left: 0; right: 0; bottom: 0; max-height: 82vh; max-height: 82dvh; overflow-y: auto; -webkit-overflow-scrolling: touch;
  background: var(--bg); color: var(--fg); border-radius: 18px 18px 0 0; padding: 14px 16px calc(20px + env(safe-area-inset-bottom));
  box-shadow: 0 -4px 24px rgba(0,0,0,.35); max-width: 560px; margin: 0 auto; }
.sheet h2 { margin: 0 0 4px; font-size: 17px; }
.sheet .sub { color: var(--mut); font-size: 12px; margin-bottom: 10px; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid var(--line); }
.row .lbl { flex: 1; min-width: 0; } .lbl small { display: block; display: block; color: var(--mut); font-size: 12px; }
select, input[type=text], textarea { font: inherit; font-size: 16px; color: var(--fg); background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 7px 8px; max-width: 52%; }
textarea { width: 100%; max-width: 100%; min-height: 70px; } .block { display: block; padding: 10px 0; border-top: 1px solid var(--line); } .block .lbl { margin-bottom: 6px; }
input[type=range] { width: 46%; }
.sw { position: relative; width: 46px; height: 28px; flex: none; }
.sw input { opacity: 0; position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; }
.sw i { position: absolute; inset: 0; border-radius: 14px; background: var(--line); transition: background .2s; pointer-events: none; }
.sw i::after { content: ''; position: absolute; left: 3px; top: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; transition: transform .2s; box-shadow: 0 1px 3px rgba(0,0,0,.4); }
.sw input:checked + i { background: var(--acc); } .sw input:checked + i::after { transform: translateX(18px); }
.btns { display: flex; gap: 8px; flex-wrap: wrap; padding: 10px 0 2px; border-top: 1px solid var(--line); }
button.b { font: inherit; font-weight: 600; border: 0; border-radius: 12px; padding: 10px 14px; background: var(--card); color: var(--fg); }
button.b.pri { background: var(--acc); color: #fff; }
details { border-top: 1px solid var(--line); padding: 8px 0; } summary { font-weight: 600; color: var(--mut); }
.credits { font-size: 11.5px; color: var(--mut); line-height: 1.5; } .credits a { color: var(--acc); }
`;

const UI = (() => {
  let FS = 52, GS = 24, dimTimer = 0;
  let host = null, root = null, wrap = null, fab = null, core = null, gear = null, xt = null, dscrim = null, near = false, hidden = false, sheetEl = null, scrim = null, toastEl = null, toastTimer = 0, statusEl = null;
  const cb = { tap: () => {}, dismiss: () => {}, peek: () => {}, imagesNow: () => {}, clear: async () => '' };
  let pos = { side: 'r', y: 0.7 };
  const POS_KEY = 'pos:' + location.hostname;
  let state = 'idle';
  let info = { engine: '', ocr: '', mode: '' };

  function place() {
    const W = window.innerWidth, Hh = window.innerHeight, S = FS;
    const y = Math.min(Hh - S - 8, Math.max(8, pos.y * Hh));
    fab.style.top = y + 'px';
    fab.style.left = pos.side === 'l' ? '6px' : (W - S - 6) + 'px';
    gear.style.top = (y - 20) + 'px';
    gear.style.left = pos.side === 'l' ? '18px' : (W - GS - 18) + 'px';
  }

  function mount() {
    if (host) return;
    host = document.createElement('div');
    host.setAttribute('data-tas', 'ui');
    host.style.cssText = 'all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;';
    root = host.attachShadow({ mode: 'closed' });
    wrap = h('div', { class: 'root' });
    try { FS = window.matchMedia('(pointer: coarse)').matches ? 52 : 44; } catch (_) { FS = 52; }
    core = h('div', { class: 'core', text: '' });
    fab = h('div', { class: 'fab', role: 'button', 'aria-label': 'Dịch trang', style: `--fs:${FS}px` }, core, h('i', { class: 'dot' }));
    gear = h('div', { class: 'gear', role: 'button', 'aria-label': 'Cài đặt dịch', text: '⚙' });
    dscrim = h('div', { class: 'dscrim' });
    xt = h('div', { class: 'xt', role: 'button', 'aria-label': 'Ẩn nút dịch', text: '✕' });
    wrap.append(h('style', { text: UI_CSS }), dscrim, xt, fab, gear);
    root.append(wrap);
    (document.documentElement || document.body).append(host);
    place();
    window.addEventListener('resize', place);
    window.addEventListener('orientationchange', () => setTimeout(place, 300));
    bindDrag();
    for (const el of [fab, gear]) { el.addEventListener('pointerenter', () => undim()); el.addEventListener('pointerdown', () => undim()); el.addEventListener('pointerleave', () => undim()); }
    undim();
    gear.addEventListener('click', (e) => { e.stopPropagation(); openSheet(); });
    GMX.get(POS_KEY, null).then((p) => { if (p && (p.side === 'l' || p.side === 'r') && p.y > 0 && p.y < 1) { pos = p; place(); } });
  }

  /** Nút mờ dần (0.45) sau 3 s không chạm; chạm / rê chuột / kéo là rõ lại. */
  function undim() {
    if (!fab) return;
    fab.classList.remove('dim'); gear.classList.remove('dim');
    clearTimeout(dimTimer);
    dimTimer = setTimeout(() => { if (!sheetEl && !fab.classList.contains('drag') && !fab.classList.contains('peeking')) { fab.classList.add('dim'); gear.classList.add('dim'); } else undim(); }, 3000);
  }

  function bindDrag() {
    let sx = 0, sy = 0, ox = 0, oy = 0, moved = false, down = false, peeking = false, timer = 0, pid = -1;
    fab.addEventListener('pointerdown', (e) => {
      down = true; moved = false; peeking = false; pid = e.pointerId;
      sx = e.clientX; sy = e.clientY;
      const r = fab.getBoundingClientRect(); ox = r.left; oy = r.top;
      try { fab.setPointerCapture(pid); } catch (_) { /* bỏ qua */ }
      timer = setTimeout(() => { if (down && !moved) { peeking = true; fab.classList.add('peeking'); cb.peek(true); } }, 450);
      e.preventDefault();
    });
    fab.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) > 9) {
        moved = true; clearTimeout(timer); fab.classList.add('drag'); showX(true);
        if (peeking) { peeking = false; fab.classList.remove('peeking'); cb.peek(false); }   // đang giữ xem bản gốc mà kéo: trả bản dịch ngay
      }
      if (moved) {
        fab.style.left = (ox + dx) + 'px'; fab.style.top = (oy + dy) + 'px';
        gear.style.left = (ox + dx + (FS - GS) / 2) + 'px'; gear.style.top = (oy + dy - 20) + 'px';
        updateNear();
      }
    });
    const end = (e) => {
      if (!down) return;
      down = false; clearTimeout(timer);
      try { fab.releasePointerCapture(pid); } catch (_) { /* bỏ qua */ }
      fab.classList.remove('drag');
      const wasPeek = peeking;
      if (peeking) { peeking = false; fab.classList.remove('peeking'); cb.peek(false); }   // luôn tắt peek TRƯỚC khi ẩn / lưu vị trí (H-A)
      const hit = moved && near && e.type === 'pointerup';
      showX(false);
      if (hit) { cb.dismiss(); return; }
      if (moved && e.type === 'pointerup') {
        const r = fab.getBoundingClientRect();
        pos = { side: r.left + FS / 2 < window.innerWidth / 2 ? 'l' : 'r', y: Math.min(0.95, Math.max(0.03, r.top / window.innerHeight)) };
        place(); GMX.set(POS_KEY, pos);
      } else if (wasPeek) { /* thả sau khi giữ: chỉ xem bản gốc, không phải bấm */ }
      else if (!moved && e.type === 'pointerup') cb.tap();
      else place();
    };
    fab.addEventListener('pointerup', end);
    fab.addEventListener('pointercancel', end);
    fab.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function showX(on) {
    if (!xt) return;
    xt.classList.toggle('on', on); dscrim.classList.toggle('on', on);
    if (!on) { near = false; xt.classList.remove('near'); }
  }
  function updateNear() {
    const a = fab.getBoundingClientRect(), b = xt.getBoundingClientRect();
    const n = Math.hypot(a.left + a.width / 2 - (b.left + b.width / 2), a.top + a.height / 2 - (b.top + b.height / 2)) <= 70;
    if (n === near) return;
    near = n; xt.classList.toggle('near', n);
    if (n) { try { if (navigator.vibrate) navigator.vibrate(15); } catch (_) { /* bỏ qua */ } }
  }
  /** Ẩn / hiện nút + bánh răng (sau khi kéo vào ⓧ). */
  function setHidden(v) {
    hidden = !!v;
    if (hidden) status('');
    if (!fab) return;
    fab.style.display = gear.style.display = hidden ? 'none' : '';
    if (!hidden) place();
  }
  function toastAction(msg, label, onAction, ms) {
    toast(msg, ms);
    if (!toastEl) return;
    toastEl.classList.add('act');
    const b = h('button', { text: label });
    b.addEventListener('click', (e) => { e.stopPropagation(); toast('', 1); onAction(); });
    toastEl.append(b);
  }

  function setState(s, label) {
    state = s;
    if (!fab) return;
    fab.classList.remove('working', 'translated', 'error');
    if (s !== 'idle') fab.classList.add(s);
    core.textContent = label || (s === 'translated' ? 'Vi' : '');
    undim();
  }
  function setTitle(t) { if (fab) fab.title = t; }

  function toast(msg, ms) {
    if (!wrap) return;
    if (toastEl) toastEl.remove();
    clearTimeout(toastTimer);
    if (!msg) { toastEl = null; return; }
    toastEl = h('div', { class: 'toast', text: msg });
    wrap.append(toastEl);
    if (ms !== 0) toastTimer = setTimeout(() => { if (toastEl) toastEl.remove(); toastEl = null; }, ms || 3200);
  }

  /** Dòng tiến độ (tải model...) ở khe riêng, KHÔNG đè thông báo / nút Hoàn tác. msg rỗng = xoá. */
  function status(msg) {
    if (!wrap) return;
    if (!msg) { if (statusEl) statusEl.remove(); statusEl = null; return; }
    if (hidden) return;                       // nút đang ẩn: không hiện tiến độ
    if (!statusEl) { statusEl = h('div', { class: 'toast st' }); wrap.append(statusEl); }
    statusEl.textContent = msg;
  }

  function closeSheet() { if (sheetEl) { sheetEl.remove(); scrim.remove(); sheetEl = scrim = null; } }

  function sw(key, label, sub) {
    const inp = h('input', { type: 'checkbox' });
    inp.checked = !!Settings.v[key];
    inp.addEventListener('change', () => Settings.save({ [key]: inp.checked }));
    return h('div', { class: 'row' }, h('div', { class: 'lbl' }, label, sub && h('small', { text: sub })), h('label', { class: 'sw' }, inp, h('i')));
  }
  function sel(key, label, opts, sub) {
    const s = h('select', {}, opts.map(([v, t]) => h('option', { value: v, text: t })));
    s.value = String(Settings.v[key]);
    s.addEventListener('change', () => Settings.save({ [key]: key === 'maxSide' ? Number(s.value) : s.value }));
    return h('div', { class: 'row' }, h('div', { class: 'lbl' }, label, sub && h('small', { text: sub })), s);
  }

  function openSheet() {
    if (sheetEl) { closeSheet(); return; }
    scrim = h('div', { class: 'scrim', onclick: closeSheet });
    const op = h('input', { type: 'range', min: '0.3', max: '1', step: '0.02' });
    op.value = String(Settings.v.opacity);
    op.addEventListener('input', () => Settings.save({ opacity: Number(op.value) }));
    const ex = h('textarea', { spellcheck: 'false' });
    ex.value = (Settings.v.excludeSites || []).join('\n');
    ex.addEventListener('change', () => Settings.save({ excludeSites: ex.value.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean) }));
    const cdn = h('input', { type: 'text', placeholder: CDN_BASE_DEFAULT, style: 'max-width:100%;width:100%' });
    cdn.value = Settings.v.cdnBase || '';
    cdn.addEventListener('change', async () => {
      const v = cdn.value.trim();
      if (v && !safeBase(v)) { cdn.value = ''; toast('Nguồn chỉ nhận địa chỉ https://', 3500); }
      await Settings.save({ cdnBase: v });
    });
    const clearBtn = h('button', { class: 'b', text: 'Xoá bộ nhớ dịch' });
    clearBtn.addEventListener('click', async () => { clearBtn.textContent = 'Đang xoá…'; clearBtn.textContent = await cb.clear(); });
    const updBtn = h('button', { class: 'b', text: 'Kiểm tra cập nhật' });
    updBtn.addEventListener('click', async () => {
      if (updBtn.dataset.url) { window.open(updBtn.dataset.url, '_blank'); return; }
      updBtn.textContent = 'Đang kiểm…';
      try {
        const r = await gmHttp({ url: UPDATE_URL + '?t=' + Date.now(), timeout: 15000 });
        const m = /@version\s+([\d.]+)/.exec(r.text || '');
        const newer = m && m[1].split('.').map(Number).reduce((acc, n, i) => acc || Math.sign(n - (TAS_VERSION.split('.').map(Number)[i] || 0)), 0) > 0;
        if (newer) { updBtn.dataset.url = UPDATE_URL; updBtn.textContent = `Có bản ${m[1]} — bấm để cập nhật`; updBtn.classList.add('pri'); }
        else updBtn.textContent = `Đã là bản mới nhất (v${TAS_VERSION})`;
      } catch (e) { updBtn.textContent = 'Không kiểm được — thử lại'; }
    });
    const imgBtn = h('button', { class: 'b pri', text: 'Dịch ảnh truyện trên trang này' });
    imgBtn.addEventListener('click', () => { closeSheet(); cb.imagesNow(); });
    sheetEl = h('div', { class: 'sheet' },
      h('h2', { text: 'Dịch trang — TranslaterArtSup' }),
      h('div', { class: 'sub', text: `v${TAS_VERSION} · ${info.mode ? 'OCR: ' + info.mode : 'OCR chưa nạp'}${info.engine ? ' · ' + info.engine : ''}` }),
      sel('source', 'Dịch từ', [['auto', 'Tự phát hiện ngôn ngữ'], ...LANG_NAMES]),
      sel('target', 'Dịch sang', LANG_NAMES),
      sw('webTranslate', 'Dịch web', 'Tự dịch chữ trang khi không phải ngôn ngữ đích'),
      sw('imageMode', 'Dịch cả ảnh truyện khi bấm nút', 'Đọc chữ trong ảnh bằng OCR ngay trên điện thoại'),
      sw('autoImages', 'Tự dịch cả ảnh khi tự dịch', 'Tốn pin và ~30 MB tải lần đầu cho mỗi trang web'),
      sel('engine', 'Máy dịch', [['google', 'Google Dịch'], ['microsoft', 'Microsoft (Edge)']]),
      sel('ocrLang', 'Ngôn ngữ chữ trong ảnh', [['auto', 'Tự nhận diện'], ['ja', 'Nhật'], ['zh', 'Trung'], ['ko', 'Hàn'], ['en', 'Anh']]),
      sel('glossary', 'Bộ thuật ngữ', [['', 'Không'], ['tien-hiep', 'Tiên hiệp'], ['murim', 'Võ lâm (Hàn)']], 'Tên riêng Trung tự đổi sang Hán-Việt'),
      sel('maxSide', 'Chất lượng OCR', [['960', 'Nhanh (960 px)'], ['1280', 'Cân bằng (1280 px)'], ['1600', 'Chính xác (1600 px)']]),
      h('div', { class: 'row' }, h('div', { class: 'lbl', text: 'Độ đục khung dịch' }), op),
      h('div', { class: 'block' }, h('div', { class: 'lbl' }, 'Không tự dịch các trang', h('small', { text: 'Thêm vào danh sách có sẵn (thư, ngân hàng, thanh toán, chat, IP nội bộ, .local). Mỗi dòng một tên miền. Bấm nút tay vẫn dùng được.' })), ex),
      h('div', { class: 'btns' }, imgBtn, clearBtn, updBtn),
      h('details', {}, h('summary', { text: 'Nâng cao' }),
        sw('storeModels', 'Lưu model trong trang này', 'Dùng offline, nhưng mỗi trang web giữ một bản ~30 MB. Tắt: dựa vào bộ nhớ đệm của trình duyệt'),
        sw('noWorker', 'OCR trên luồng chính', 'Tự chuyển khi trang chặn Web Worker (OCR nhường luồng từng bước)'),
        h('div', { class: 'block' }, h('div', { class: 'lbl' }, 'Nguồn model & dữ liệu', h('small', { text: 'Thư mục chứa models/ và data/ (mặc định jsDelivr từ kho GitHub). Đổi rồi tải lại trang.' })), cdn)),
      h('details', {}, h('summary', { text: 'Ghi công & quyền riêng tư' }),
        h('div', { class: 'credits' },
          h('p', { text: 'OCR chạy ngay trên máy bạn (onnxruntime-web, MIT; model PP-OCRv5 của PaddleOCR, Apache-2.0). Ảnh không bị gửi đi để đọc chữ.' }),
          h('p', { text: 'Chữ đã đọc / chữ trên trang được gửi tới Google Dịch hoặc Microsoft (Edge) để dịch. Không có máy chủ riêng.' }),
          h('p', { text: 'Dữ liệu: hanviet-pinyin-wordlist (MIT), Wiktionary qua kaikki.org (CC BY-SA 4.0), CC-CEDICT (CC BY-SA 4.0), Unihan (Unicode License) — dữ liệu phái sinh dùng lại theo CC BY-SA 4.0.' }))),
    );
    wrap.append(scrim, sheetEl);
  }

  return {
    mount, setState, setTitle, toast, status, toastAction, setHidden, openSheet, closeSheet,
    on(o) { Object.assign(cb, o); },
    setInfo(i) { Object.assign(info, i); },
    get state() { return state; },
    get host() { return host; },
    el() { return { fab, core, gear, xt, get toastEl() { return toastEl; }, get statusEl() { return statusEl; } }; },
    get hidden() { return hidden; },
  };
})();
