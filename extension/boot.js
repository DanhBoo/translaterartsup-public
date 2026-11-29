/* TranslaterArtSup extension — content script khởi động (chạy ở mọi trang, giữ thật nhẹ).
 *
 * Việc duy nhất của file này:
 *  - nếu trang chưa bị tắt: dựng nút nổi (closed Shadow DOM), nhớ vị trí, kéo / giữ / bấm;
 *  - quyết định có TỰ DỊCH trang hay không ("Dịch web"): bật, không nằm trong danh sách loại trừ, không có ô mật khẩu,
 *    trang chưa ở ngôn ngữ đích;
 *  - khi cần dịch (bấm nút, Alt+T, tự dịch) thì nhờ background chèn phần nặng (content.js + pagemode.js) rồi gọi nó.
 * Không có MutationObserver / IntersectionObserver / scroll listener ở đây; những thứ đó chỉ có trong phần nặng.
 */
/* global TAS */
(() => {
  'use strict';

  if (window.top !== window) return;               // chỉ khung chính
  if (window.__tasBootLoaded) return;              // chèn lại (scripting.executeScript) -> bỏ qua
  window.__tasBootLoaded = true;
  if (typeof TAS === 'undefined') return;

  const { MSG, DEFAULTS } = TAS;

  const LONG_PRESS_MS = 600;
  const DRAG_START_PX = 6;
  const BTN = 44;                   // cỡ nút (px)
  const EDGE = 6;                   // khoảng cách mép khi dính cạnh
  const SITE = location.hostname || 'local';
  const POS_KEY = 'pos:' + SITE;
  const PM_FLAG = 'tas:pm';         // sessionStorage: tab này đang bật dịch cả trang tay -> trang sau cùng tab tự bật tiếp
  const HOST_TAG = 'tas-floating-translator';
  const TIP_IDLE = 'Dịch web · Bấm: dịch / bỏ dịch · Giữ: xem bản gốc · Kéo: đổi chỗ';

  let settings = Object.assign({}, DEFAULTS);
  let state = 'idle';               // idle | working | translated | error
  let pos = { side: 'right', y: 0.62 };
  let built = false;
  let press = null;
  let tipTimer = 0; let dimTimer = 0;
  let hostEl; let shadow; let wrap; let btn; let core; let tip;
  let engP = null;
  let deciding = false;
  let dismissed = false;            // đã kéo nút vào ⓧ: ẩn nút + dừng dịch tới khi tải lại / Hoàn tác / Alt+T
  let xEl; let scrimEl; let xNear = false; let toastEl; let toastTimer = 0;
  const X_SIZE = 64;
  const X_SNAP = 70;

  const siteDisabled = () => settings.disabledSites.includes(SITE) || dismissed;
  const vw = () => document.documentElement.clientWidth || window.innerWidth;
  const vh = () => document.documentElement.clientHeight || window.innerHeight;
  const raf2 = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 30))));

  // Cầu nối cho content.js + pagemode.js (cùng isolated world, nạp sau khi cần).
  const I = globalThis.__tasInternal = {
    eng: null, pm: null, MSG, userOff: false, vw, vh, raf2, siteDisabled,
    settings: () => settings, getState: () => state,
  };

  async function send(msg) {
    try {
      const r = await chrome.runtime.sendMessage(msg);
      return r || { ok: false, error: 'Không có phản hồi từ extension' };
    } catch (e) {
      const m = String((e && e.message) || e);
      if (/context invalidated|Extension context/i.test(m)) {
        return { ok: false, error: 'Extension vừa được cập nhật — tải lại trang', code: 'invalidated' };
      }
      if (/message port closed|Receiving end does not exist|Could not establish connection/i.test(m)) {
        return { ok: false, error: 'Extension vừa khởi động lại — thử lại sau vài giây', code: 'sw_restart' };
      }
      return { ok: false, error: m };
    }
  }
  I.send = send;

  // ---------------------------------------------------------------- UI (closed shadow)
  function build() {
    if (built) return;
    built = true;
    hostEl = document.createElement(HOST_TAG);
    hostEl.setAttribute('style', 'all:initial !important;position:fixed !important;top:0 !important;' +
      'left:0 !important;width:0 !important;height:0 !important;z-index:2147483647 !important;' +
      'pointer-events:none !important;display:block !important;contain:none !important;');
    shadow = hostEl.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = `
      :host { all: initial; }
      .wrap { position: fixed; inset: 0; pointer-events: none; font-family: system-ui, "Segoe UI", Roboto, Arial, sans-serif; }
      .wrap.capturing { display: none; }
      [hidden] { display: none !important; }
      .btn {
        position: fixed; width: ${BTN}px; height: ${BTN}px; border-radius: 12px; pointer-events: auto; color: #fff;
        background: rgba(30,30,30,.55); box-shadow: 0 1px 4px rgba(0,0,0,.2), inset 0 0 0 1px rgba(255,255,255,.16);
        display: flex; align-items: center; justify-content: center; touch-action: none; user-select: none;
        -webkit-user-select: none; cursor: pointer; opacity: 1; transition: opacity .35s, transform .15s;
        -webkit-tap-highlight-color: transparent; outline: none;
      }
      @supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
        .btn { background: rgba(30,30,30,.38); -webkit-backdrop-filter: blur(12px) saturate(140%); backdrop-filter: blur(12px) saturate(140%); }
      }
      .btn.anim { transition: left .22s ease-out, top .22s ease-out, opacity .35s; }
      .btn.dim { opacity: .45; }
      .btn.dim:hover, .btn.dim:focus-visible { opacity: 1; }
      .btn.drag { transition: none; transform: scale(1.06); opacity: 1; }
      .btn:focus-visible { box-shadow: 0 0 0 2px rgba(255,255,255,.9); }
      .ring { position: absolute; inset: 22%; border-radius: 50%; border: 2px solid rgba(255,255,255,.6); pointer-events: none; transition: box-shadow .25s; }
      .core {
        position: relative; width: 38%; height: 38%; border-radius: 50%; background: rgba(255,255,255,.85); color: transparent;
        display: flex; align-items: center; justify-content: center; font: 700 10px/1 system-ui, -apple-system, sans-serif;
        pointer-events: none; overflow: hidden;
      }
      .btn.translated .ring { box-shadow: 0 0 10px 1px rgba(255,255,255,.55), inset 0 0 6px rgba(255,255,255,.35); }
      .btn.working .core { width: 70%; height: 70%; background: transparent; color: #fff; font-size: 11px; }
      .btn.working .ring { border-color: rgba(255,255,255,.18); }
      .btn.working::after { content: ''; position: absolute; inset: 3px; border-radius: 50%; border: 2px solid rgba(255,255,255,.95);
        border-top-color: transparent; border-right-color: transparent; animation: spin .9s linear infinite; pointer-events: none; }
      .btn.error::before { content: ''; position: absolute; right: -2px; top: -2px; width: 11px; height: 11px; border-radius: 50%;
        background: #ef4444; box-shadow: 0 0 0 2px rgba(255,255,255,.9); pointer-events: none; }
      .btn.peeking .ring { border-color: #fff; box-shadow: 0 0 12px 2px rgba(255,255,255,.8); }
      @keyframes spin { to { transform: rotate(360deg); } }
      .tip {
        position: fixed; max-width: 260px; padding: 7px 10px; border-radius: 8px; font-size: 13px; line-height: 1.35;
        background: rgba(17,17,17,.92); color: #fff; pointer-events: none; box-shadow: 0 2px 8px rgba(0,0,0,.3);
        white-space: normal;
      }
      .tip.err { background: rgba(185,28,28,.95); }
      .scrim { position: fixed; left: 0; right: 0; bottom: 0; height: 180px; pointer-events: none; opacity: 0; transition: opacity .18s;
        background: linear-gradient(to top, rgba(0,0,0,.45), rgba(0,0,0,0)); }
      .scrim.on { opacity: 1; }
      .xt { position: fixed; width: ${X_SIZE}px; height: ${X_SIZE}px; border-radius: 50%; pointer-events: none; display: flex; align-items: center;
        justify-content: center; font-size: 26px; color: #fff; background: rgba(28,28,30,.78); box-shadow: 0 2px 12px rgba(0,0,0,.4);
        left: 50%; margin-left: -${X_SIZE / 2}px; bottom: calc(28px + env(safe-area-inset-bottom, 0px)); opacity: 0; transform: scale(.7);
        transition: transform .15s, opacity .15s, background .15s; }
      .xt.on { opacity: 1; transform: scale(1); }
      .xt.on.near { transform: scale(1.3); background: rgba(220,38,38,.92); }
      .toast { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(24px + env(safe-area-inset-bottom, 0px)); max-width: min(92vw, 420px);
        display: flex; gap: 12px; align-items: center; padding: 10px 14px; border-radius: 12px; background: rgba(17,17,17,.94); color: #fff;
        font-size: 13px; line-height: 1.35; pointer-events: auto; box-shadow: 0 2px 10px rgba(0,0,0,.4); }
      .toast button { all: unset; cursor: pointer; font-weight: 700; color: #93c5fd; padding: 4px 6px; }
    `;
    wrap = document.createElement('div');
    wrap.className = 'wrap';
    btn = document.createElement('div');
    btn.className = 'btn';
    btn.setAttribute('role', 'button');
    btn.setAttribute('tabindex', '0');
    btn.setAttribute('aria-label', 'Dịch web');
    btn.title = TIP_IDLE;
    const ring = document.createElement('div');
    ring.className = 'ring';
    core = document.createElement('div');
    core.className = 'core';
    core.textContent = '文';
    btn.append(core, ring);
    tip = document.createElement('div');
    tip.className = 'tip';
    tip.hidden = true;
    scrimEl = document.createElement('div');
    scrimEl.className = 'scrim';
    xEl = document.createElement('div');
    xEl.className = 'xt';
    xEl.setAttribute('role', 'button');
    xEl.setAttribute('aria-label', 'Ẩn nút dịch');
    xEl.textContent = '✕';
    wrap.append(scrimEl, xEl, btn, tip);
    shadow.append(style, wrap);
    Object.assign(I, { shadow, wrap, btn, core, hostEl, setState, showTip, mount });
    bindButton();
    btn.addEventListener('pointerdown', wake);
    btn.addEventListener('pointerup', wake);
    wake();
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) mount(); });
    applyPos(false);
  }

  function mount() {
    if (siteDisabled()) return;      // trang đã tắt: không chèn gì vào DOM
    build();
    if (!hostEl.isConnected) (document.documentElement || document).appendChild(hostEl);
  }

  function showTip(text, kind, ms) {
    if (!built) return;
    clearTimeout(tipTimer);
    tip.textContent = text;
    tip.classList.toggle('err', kind === 'err');
    tip.hidden = false;
    placeTip();
    if (ms !== 0) tipTimer = setTimeout(() => { tip.hidden = true; }, ms || 2600);
  }

  function placeTip() {
    if (!built || tip.hidden) return;
    const r = btn.getBoundingClientRect();
    const tw = Math.min(260, vw() - 16);
    tip.style.maxWidth = tw + 'px';
    const w = tip.offsetWidth || tw;
    let left = pos.side === 'left' ? r.right + 8 : r.left - 8 - w;
    left = Math.max(8, Math.min(vw() - w - 8, left));
    const top = Math.max(8, Math.min(vh() - (tip.offsetHeight || 40) - 8, r.top + 6));
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }

  function wake() {
    if (!built) return;
    btn.classList.remove('dim');
    clearTimeout(dimTimer);
    dimTimer = setTimeout(() => { if (state === 'idle' && !btn.classList.contains('drag')) btn.classList.add('dim'); }, 3000);
  }

  function setState(s, msg) {
    state = s;
    if (!built) return;
    btn.classList.toggle('working', s === 'working');
    btn.classList.toggle('translated', s === 'translated');
    btn.classList.toggle('error', s === 'error');
    btn.setAttribute('aria-busy', s === 'working' ? 'true' : 'false');
    wake();
    if (s === 'error') {
      btn.title = msg || 'Lỗi';
      showTip(msg || 'Lỗi', 'err', 6000);
    } else {
      btn.title = TIP_IDLE;
      if (tip.classList.contains('err')) tip.hidden = true;
    }
  }

  // ---------------------------------------------------------------- vị trí nút
  function applyPos(animate) {
    if (!built) return;
    btn.classList.toggle('anim', !!animate);
    const x = pos.side === 'left' ? EDGE : vw() - BTN - EDGE;
    const y = Math.max(EDGE, Math.min(vh() - BTN - EDGE, pos.y * vh() - BTN / 2));
    btn.style.left = x + 'px';
    btn.style.top = y + 'px';
  }

  const validPos = (p) => p && (p.side === 'left' || p.side === 'right') && Number.isFinite(p.y);

  function savePos() {
    try { chrome.storage.local.set({ [POS_KEY]: pos }); } catch (_) { /* bỏ qua */ }
  }

  function onResize() {
    applyPos(false);
    placeTip();
    if (I.eng) I.eng.onResize();
  }

  function updateVisibility() {
    if (dismissed) return;                         // đang ẩn bằng ⓧ: đừng gỡ toast Hoàn tác / hiện lại nút
    const disabled = siteDisabled();
    if (disabled) {
      if (I.eng) I.eng.hide();
      if (built) { tip.hidden = true; btn.hidden = true; hostEl.remove(); }
    } else {
      mount();
      btn.hidden = false;
    }
  }

  // ---------------------------------------------------------------- kéo nút vào ⓧ để ẩn
  function showX(on) {
    if (!built) return;
    xEl.classList.toggle('on', on);
    scrimEl.classList.toggle('on', on);
    if (!on) { xNear = false; xEl.classList.remove('near'); }
  }
  function updateNear() {
    const r = btn.getBoundingClientRect();
    const c = xEl.getBoundingClientRect();
    const near = Math.hypot(r.left + r.width / 2 - (c.left + c.width / 2), r.top + r.height / 2 - (c.top + c.height / 2)) <= X_SNAP;
    if (near === xNear) return;
    xNear = near;
    xEl.classList.toggle('near', near);
    if (near) { try { if (navigator.vibrate) navigator.vibrate(15); } catch (_) { /* bỏ qua */ } }
  }
  function closeToast() { clearTimeout(toastTimer); if (toastEl) toastEl.remove(); toastEl = null; }
  function toast(msg, actionLabel, onAction, ms) {
    closeToast();
    toastEl = document.createElement('div');
    toastEl.className = 'toast';
    toastEl.setAttribute('role', 'status');
    const t = document.createElement('span');
    t.textContent = msg;
    toastEl.append(t);
    if (actionLabel) {
      const b = document.createElement('button');
      b.textContent = actionLabel;
      b.addEventListener('click', (e) => { e.stopPropagation(); onAction(); });
      toastEl.append(b);
    }
    wrap.append(toastEl);
    toastTimer = setTimeout(() => { closeToast(); if (dismissed && hostEl) hostEl.remove(); }, ms || 3000);
  }

  let wasOn = false;
  let wasAuto = false;
  function dismissButton() {
    wasAuto = !!(I.pm && I.pm.active && I.pm.auto);
    wasOn = !!(I.pm && I.pm.active) || !!(I.eng && I.eng.canPeek());
    I.userOff = true;
    if (I.eng) I.eng.hide();                       // trả chữ nguyên văn, gỡ lớp phủ ảnh, dừng hàng đợi + observer
    try { sessionStorage.removeItem(PM_FLAG); } catch (_) { /* bỏ qua */ }
    clearTimeout(tipTimer);
    tip.hidden = true;
    btn.classList.remove('drag', 'working', 'translated', 'error');
    state = 'idle';
    dismissed = true;
    btn.hidden = true;
    toast('Đã ẩn nút dịch — tải lại trang để hiện lại', 'Hoàn tác', () => reshow(true), 3000);
  }
  /** Hiện lại nút sau khi ẩn. retranslate: dịch lại nếu trước đó đang bật. */
  function reshow(retranslate) {
    if (!dismissed) return false;
    dismissed = false;
    closeToast();
    I.userOff = false;
    mount();
    btn.hidden = false;
    applyPos(false);
    if (retranslate && wasOn) {
      if (wasAuto && I.pm && !I.pm.active) I.pm.start({ auto: true });   // phiên tự bật quay lại là phiên tự bật
      else onTrigger();
    }
    wasOn = false;
    wasAuto = false;
    return true;
  }
  I.reshow = reshow;

  // ---------------------------------------------------------------- nút: tap / kéo / giữ
  function bindButton() {
    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopPropagation();
      try { btn.setPointerCapture(e.pointerId); } catch (_) { /* pointer giả trong test */ }
      const r = btn.getBoundingClientRect();
      press = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top,
        dragging: false, long: false, timer: 0 };
      press.timer = setTimeout(() => {
        if (!press || press.dragging) return;
        press.long = true;
        if (I.eng && I.eng.canPeek()) I.eng.peek(true);
        else showTip('Bấm để dịch · giữ khi đã dịch để xem bản gốc', '', 1800);
      }, LONG_PRESS_MS);
    });

    btn.addEventListener('pointermove', (e) => {
      if (!press || e.pointerId !== press.id) return;
      e.preventDefault();
      if (!press.dragging) {
        if (Math.hypot(e.clientX - press.x0, e.clientY - press.y0) < DRAG_START_PX || press.long) return;
        press.dragging = true;
        clearTimeout(press.timer);
        btn.classList.add('drag');
        btn.classList.remove('anim');
        tip.hidden = true;
        showX(true);
      }
      btn.style.left = Math.max(0, Math.min(vw() - BTN, e.clientX - press.dx)) + 'px';
      btn.style.top = Math.max(0, Math.min(vh() - BTN, e.clientY - press.dy)) + 'px';
      updateNear();
    });

    const endPress = (e, cancelled) => {
      if (!press || (e && e.pointerId !== press.id)) return;
      const p = press;
      press = null;
      clearTimeout(p.timer);
      try { btn.releasePointerCapture(p.id); } catch (_) { /* bỏ qua */ }
      btn.classList.remove('drag');
      if (p.dragging) {
        const hit = !cancelled && xNear;
        showX(false);
        if (hit) { dismissButton(); return; }
        const r = btn.getBoundingClientRect();
        pos = { side: r.left + BTN / 2 < vw() / 2 ? 'left' : 'right', y: (r.top + BTN / 2) / vh() };
        applyPos(true);
        savePos();
        return;
      }
      if (p.long) { if (I.eng) I.eng.peek(false); return; }
      if (!cancelled) onTap();
    };
    btn.addEventListener('pointerup', (e) => { e.preventDefault(); e.stopPropagation(); endPress(e, false); });
    btn.addEventListener('pointercancel', (e) => endPress(e, true));
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    btn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(); }
    });
  }

  // ---------------------------------------------------------------- nạp phần nặng theo yêu cầu
  function ensureEngine() {
    if (I.eng) return Promise.resolve(I.eng);
    if (!engP) {
      engP = send({ type: MSG.LOAD }).then((r) => {
        if (!I.eng) {
          engP = null;
          showTip((r && r.error) || 'Không nạp được phần dịch trên trang này', 'err', 4000);
          return null;
        }
        return I.eng;
      });
    }
    return engP;
  }
  I.ensureEngine = ensureEngine;

  async function onTap() {
    const eng = await ensureEngine();
    if (eng) eng.tap();
  }

  async function onTrigger() {
    mount();
    const eng = await ensureEngine();
    if (eng) eng.trigger();
  }

  async function onToggleAuto() {
    mount();
    const on = !settings.autoMode;
    settings.autoMode = on;
    try { await chrome.storage.sync.set({ autoMode: on }); } catch (_) { /* bỏ qua */ }
    showTip(on ? 'Tự dịch khi dừng cuộn: BẬT' : 'Tự dịch khi dừng cuộn: TẮT', '', 1800);
    const eng = await ensureEngine();
    if (eng) eng.onSettings(settings, true);
  }

  // ---------------------------------------------------------------- "Dịch web": quyết định có tự dịch không
  /** Chuẩn hoá mã ngôn ngữ: 'en-US' -> 'en', 'zh-Hant' / 'zh-TW' -> 'zh-TW', còn lại zh -> 'zh-CN'. '' = không rõ. */
  function normLang(l) {
    l = String(l || '').toLowerCase().replace(/_/g, '-').trim();
    if (!l || ['auto', 'x-default', 'mul', 'und', 'x'].includes(l)) return '';
    if (l.startsWith('zh')) return /tw|hk|mo|hant/.test(l) ? 'zh-TW' : 'zh-CN';
    if (l === 'iw') return 'he';
    return l.split('-')[0];
  }
  const sameLang = (a, b) => {
    a = normLang(a); b = normLang(b);
    if (!a || !b) return false;
    return a === b || (a.startsWith('zh') && b.startsWith('zh'));
  };

  const FAMILY = { cyr: ['ru', 'uk', 'bg', 'sr', 'be', 'mk', 'kk', 'mn'], ar: ['ar', 'fa', 'ur'] };

  /** Đoán ngôn ngữ trang: mẫu chữ nhìn thấy (chữ viết riêng + chữ Việt đặc trưng) rồi tới <html lang>.
   *  Trả {code, small}: code '' = chưa biết (trang Latin không khai báo lang); small = mẫu quá ít chữ. */
  function detectPageLang() {
    const html = normLang(document.documentElement.getAttribute('lang') || document.documentElement.lang);
    let sample = '';
    const root = document.body;
    if (root) {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const bad = /^(SCRIPT|STYLE|NOSCRIPT|CODE|PRE|TEXTAREA|TEMPLATE)$/;
      let seen = 0;
      for (let n = w.nextNode(); n && sample.length < 1500 && seen < 800; n = w.nextNode(), seen++) {
        const t = n.data.trim();
        if (t.length < 2 || bad.test(n.parentElement ? n.parentElement.tagName : '')) continue;
        sample += t + ' ';
      }
    }
    const c = (re) => (sample.match(re) || []).length;
    const kana = c(/[぀-ヿ]/g);
    const han = c(/[㐀-鿿]/g);
    const hangul = c(/[가-힯]/g);
    const cyr = c(/[Ѐ-ӿ]/g);
    const thai = c(/[฀-๿]/g);
    const arab = c(/[؀-ۿ]/g);
    const latin = c(/[A-Za-zÀ-ɏḀ-ỿ]/g);
    const vi = c(/[ơưđĩũạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/gi);
    const letters = kana + han + hangul + cyr + thai + arab + latin;
    if (letters < 30) return { code: html, small: true };
    const share = (n) => n / letters;
    const fam = (list, dflt) => (html && list.includes(html) ? html : dflt);
    if (share(kana) > 0.08) return { code: 'ja', small: false };
    if (share(hangul) > 0.3) return { code: 'ko', small: false };
    if (share(han) > 0.3) return { code: html === 'ja' ? 'ja' : /^zh/.test(html) ? html : 'zh-CN', small: false };
    if (share(cyr) > 0.3) return { code: fam(FAMILY.cyr, 'ru'), small: false };
    if (share(thai) > 0.3) return { code: 'th', small: false };
    if (share(arab) > 0.3) return { code: fam(FAMILY.ar, 'ar'), small: false };
    if (latin && vi / latin >= 0.02) return { code: 'vi', small: false };
    return { code: html, small: false };
  }

  function passwordVisible() {
    for (const el of document.querySelectorAll('input[type="password"]')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return true;
    }
    return false;
  }

  function autoAllowed() {
    return settings.webTranslate && !siteDisabled() && !I.userOff && !(I.pm && I.pm.active) &&
      !TAS.hostMatches(SITE, settings.excludeSites);
  }

  async function autoDecide(retry) {
    if (deciding || !autoAllowed()) return;
    if (document.hidden) {                     // tab nền: đợi tới khi người dùng mở ra
      document.addEventListener('visibilitychange', () => autoDecide(0), { once: true });
      return;
    }
    if (passwordVisible()) return;
    const r = detectPageLang();
    if (r.code && sameLang(r.code, settings.target)) return;     // trang đã ở ngôn ngữ đích
    if (!r.code && r.small) {                                    // trang chưa vẽ xong: thử lại vài lần
      if ((retry || 0) < 3) setTimeout(() => autoDecide((retry || 0) + 1), [1500, 3000, 6000][retry || 0]);
      return;
    }
    deciding = true;
    try {
      mount();
      const eng = await ensureEngine();
      if (eng && autoAllowed()) eng.autoStart();
    } finally { deciding = false; }
  }
  I.sameLang = sameLang;
  I.toggleAuto = onToggleAuto;

  // ---------------------------------------------------------------- cài đặt + message
  function applySettings(s) {
    const prev = settings;
    settings = s;
    if (built) {
      hostEl.style.setProperty('--tas-op', String(s.opacity));
    }
    updateVisibility();
    if (dismissed) return;
    if (I.eng) I.eng.onSettings(s);
    else if (s.autoMode && !siteDisabled()) ensureEngine().then((e) => e && e.onSettings(s));
    if (s.webTranslate && !prev.webTranslate) autoDecide(0);
    if (!s.webTranslate && I.pm && I.pm.active && I.pm.auto) I.pm.stop();
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync') TAS.loadSettings().then(applySettings);
    if (area === 'local' && changes[POS_KEY] && !press) {
      const p = changes[POS_KEY].newValue;
      if (validPos(p)) { pos = p; applyPos(true); }
    }
  });

  let readyRes;
  const ready = new Promise((r) => { readyRes = r; });

  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg) return;
    if (msg.type !== MSG.TRIGGER && msg.type !== MSG.TOGGLE_AUTO && msg.type !== MSG.SHOW) return;
    ready.then(() => {
      if (msg.type === MSG.SHOW) { reshow(false); return; }
      if (dismissed && msg.type === MSG.TRIGGER) { reshow(false); onTrigger(); return; }
      if (siteDisabled()) return;                    // trang đã tắt extension: phím tắt / menu cũng không làm gì
      if (msg.type === MSG.TRIGGER) onTrigger(); else onToggleAuto();
    });
  });

  // ---------------------------------------------------------------- khởi động
  async function init() {
    let got = {};
    try {
      [settings, got] = await Promise.all([TAS.loadSettings(), chrome.storage.local.get(POS_KEY)]);
    } catch (_) { settings = await TAS.loadSettings(); }
    if (validPos(got && got[POS_KEY])) pos = { side: got[POS_KEY].side, y: Math.min(0.98, Math.max(0.02, got[POS_KEY].y)) };
    readyRes();
    if (siteDisabled()) return;
    mount();
    hostEl.style.setProperty('--tas-op', String(settings.opacity));
    let resume = false;
    try { resume = sessionStorage.getItem(PM_FLAG) === '1'; } catch (_) { /* bỏ qua */ }
    if (resume) {                                     // trang trước cùng tab đang bật dịch tay: tiếp tục
      const eng = await ensureEngine();
      if (eng) eng.autoStart(true);
    } else if (settings.autoMode) {
      ensureEngine().then((e) => e && e.onSettings(settings));
    }
    if (!resume) autoDecide(0);
    // Chuyển trang kiểu SPA (đổi URL không tải lại): tự dịch lại nếu chưa dịch.
    if (window.navigation && window.navigation.addEventListener) {
      window.navigation.addEventListener('navigatesuccess', () => { setTimeout(() => autoDecide(0), 800); });
    }
  }

  // Cho test (harness): lộ trạng thái nút. Cờ này chỉ do trang test đặt; content script thật không thấy.
  if (globalThis.__TAS_HARNESS__) {
    globalThis.__TAS_HARNESS__.api = {
      get shadow() { return shadow; }, get btn() { return btn; }, get tip() { return tip; },
      get state() { return state; }, get pos() { return pos; }, get settings() { return settings; },
      get pm() { return I.pm; }, get eng() { return I.eng; }, get userOff() { return I.userOff; },
      autoDecide, get dismissed() { return dismissed; }, get xEl() { return xEl; }, get toastEl() { return toastEl; },
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
