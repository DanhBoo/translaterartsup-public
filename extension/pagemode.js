/* TranslaterArtSup extension — chế độ "Dịch web" / dịch cả trang (nạp theo yêu cầu cùng content.js).
 *
 * Bật (bấm nút, Alt+T hoặc "Dịch web" tự bật): tìm mọi ảnh truyện trên trang (img / picture / canvas / background-image),
 * dịch lần lượt (gần khung nhìn trước, rồi xuống cuối trang, rồi lên đầu), mỗi ảnh một lớp phủ dính vào ảnh; chữ trên trang
 * dịch dần quanh khung nhìn. Nội dung xuất hiện SAU đó (popup, bình luận tải thêm, chương mới, chữ bị trang vẽ lại) được
 * một MutationObserver duy nhất báo về và chỉ phần mới được dịch. Cuộn / đổi cỡ cửa sổ / bấm vào trang KHÔNG tắt chế độ;
 * chỉ bấm nút lại, Esc, Alt+T hoặc tắt trong popup mới tắt. Tắt = ẩn lớp phủ + trả chữ nguyên văn + TẠM DỪNG hàng đợi ảnh;
 * mọi kết quả (kể cả ảnh dài mới dịch dở, kể cả yêu cầu đang chạy) được giữ, bật lại là hiện ngay và chỉ dịch phần còn thiếu.
 *
 * Lấy điểm ảnh: service worker tải URL ảnh bằng mạng của trình duyệt (kèm cookie + Referer của trang); blob: / data: /
 * canvas thì đọc ngay trong trang; không tải được -> chụp khung nhìn (chỉ khi ảnh đang hiện) rồi OCR như chế độ khung nhìn.
 */
(() => {
  'use strict';
  const I = globalThis.__tasInternal;
  if (!I || I.pm || !I.eng) return;
  const { MSG } = I;
  const PM_FLAG = 'tas:pm';        // sessionStorage: bật tay -> trang sau cùng tab tự bật tiếp (khớp boot.js)

  const MIN_W = 200;
  const MIN_H = 150;
  const CONC = 2;                  // số ảnh dịch song song (thêm 1 chỗ riêng cho ảnh đang hiện trên màn hình)
  const TICK_MS = 1500;
  const MAX_SW_RETRY = 2;
  const RESULTS_MAX = 400;
  const TCACHE_MAX = 4000;
  const PEND_MAX = 300;
  const CHURN_MAX = 6;
  const LAZY_SRC = ['data-src', 'data-original', 'data-lazy-src', 'data-actualsrc', 'data-url', 'data-echo', 'data-lazy', 'data-hi-res-src'];
  const LAZY_SET = ['data-srcset', 'data-lazy-srcset'];
  const BAD_RE = /(^|[\s_-])(avatar|logo|icon|emoji|sprite|advert|ads?|banner|badge|profile|favicon)([\s_-]|$)/i;
  const SKIP_BG_TAGS = new Set(['IMG', 'CANVAS', 'SCRIPT', 'STYLE', 'VIDEO', 'SVG', 'HTML', 'BODY', 'HEAD']);
  const MO_ATTRS = ['src', 'srcset', 'data-src', 'data-srcset', 'data-original', 'data-lazy-src'];

  let active = false;
  let peeking = false;
  let epoch = 0;                    // tăng mỗi lần bật / tắt / reset -> công việc cũ tự bỏ kết quả
  let seq = 0;
  let layer = null;
  let styleEl = null;
  let tickTimer = 0;
  let flushTimer = 0;
  let fullTimer = 0;
  let idleTimer = 0;
  let invTimer = 0;
  let rafId = 0;
  let mo = null;
  let ro = null;
  let needScan = false;
  let autoChecked = true;           // đã đối chiếu ngôn ngữ phát hiện (chỉ khi tự bật)
  let startHref = '';
  let sig = '';
  let pauseUntil = 0;
  let capBusy = false;
  let tickCount = 0;
  let noServerTip = 0;
  const items = new Map();          // element -> item
  const results = new Map();        // key -> khối đã dịch xong (toạ độ theo tỉ lệ ảnh) — giữ qua tắt / bật
  const partials = new Map();       // key -> khối dịch dở của ảnh dài (cập nhật theo từng lát)
  const inflight = new Map();       // key -> Promise (yêu cầu còn chạy, kể cả khi đã tắt chế độ)
  const partKey = new Map();        // reqId -> key
  const canvasIds = new WeakMap();
  let ts = null;                    // phiên chữ trên trang
  let attempted = new WeakSet();
  let textBusy = false;
  let textBackoff = 0;
  let textJob = null;
  const pend = new Set();           // text node / phần tử mới xuất hiện, chờ dịch (từ MutationObserver)
  let pendOverflow = false;
  const churn = new WeakMap();      // nút bị trang đổi chữ liên tục -> bỏ sau vài lần
  const tcache = new Map();         // chữ gốc -> bản dịch (cùng cài đặt); chuỗi lặp lại hiện ngay, không gọi máy chủ

  const S = () => I.settings();
  const vh = () => I.vh();
  const vw = () => I.vw();

  // ---------------------------------------------------------------- CSS + lớp phủ
  function ensureStyle() {
    if (styleEl) return;
    styleEl = document.createElement('style');
    styleEl.textContent = `
      .pm-layer { position: fixed; inset: 0; overflow: hidden; pointer-events: none; }
      .pm-layer.peek { visibility: hidden; }
      .pm-img { position: absolute; left: 0; top: 0; overflow: hidden; pointer-events: none; will-change: transform; }
      .pm-img .box { pointer-events: none; cursor: default; }
      .pm-badge { position: absolute; left: 8px; top: 8px; width: 12px; height: 12px; border-radius: 50%; box-sizing: border-box;
        pointer-events: none; opacity: .85; }
      .pm-badge.q { background: rgba(120,120,128,.55); }
      .pm-badge.run { border: 2px solid rgba(37,99,235,.95); border-top-color: transparent; animation: spin .8s linear infinite; }
      .pm-badge.done { display: none; }
      .pm-badge.err { width: 22px; height: 22px; background: #dc2626; color: #fff; font: 700 14px/22px system-ui, sans-serif;
        text-align: center; pointer-events: auto; cursor: pointer; opacity: 1; box-shadow: 0 1px 4px rgba(0,0,0,.4); }
    `;
    I.shadow.appendChild(styleEl);
  }

  // ---------------------------------------------------------------- tìm ảnh
  const abs = (u) => { try { return new URL(u, document.baseURI).href; } catch (_) { return ''; } };

  function bestOfSrcset(v) {
    let best = '';
    let bw = -1;
    for (const part of String(v).split(/\s*,\s+|,$/)) {
      const p = part.trim().split(/\s+/);
      if (!p[0]) continue;
      const w = parseFloat(p[1]) || 1;
      if (w > bw) { bw = w; best = p[0]; }
    }
    return best;
  }

  function okScheme(u) {
    return /^https?:/i.test(u) || /^blob:/i.test(u) || /^data:image\//i.test(u);
  }

  function imgSrc(img) {
    if (img.currentSrc && img.complete && img.naturalWidth >= 32) return abs(img.currentSrc);
    for (const a of LAZY_SET) {
      const v = img.getAttribute(a);
      if (v) { const u = abs(bestOfSrcset(v)); if (okScheme(u)) return u; }
    }
    for (const a of LAZY_SRC) {
      const v = img.getAttribute(a);
      if (v && !/^data:image\/(gif|svg)/i.test(v)) { const u = abs(v.trim()); if (okScheme(u)) return u; }
    }
    const ss = img.getAttribute('srcset');
    if (ss) { const u = abs(bestOfSrcset(ss)); if (okScheme(u)) return u; }
    const src = img.getAttribute('src') || '';
    if (src && !(src.startsWith('data:') && src.length < 600)) { const u = abs(src); if (okScheme(u)) return u; }
    return '';
  }

  function shortKey(src) {
    return src.startsWith('data:') ? `data:${src.length}:${src.slice(-48)}` : src;
  }

  function sized(r) {
    return r.width >= MIN_W && r.height >= MIN_H;
  }

  function looksJunk(el) {
    const tag = `${el.getAttribute('class') || ''} ${el.id || ''} ${el.getAttribute('alt') || ''}`;
    return BAD_RE.test(tag);
  }

  // Ảnh có thật sự nhìn thấy được không (không bị ẩn bởi cha, không bị phần tử khác che tại tâm vùng hiện)?
  function onScreen(el, r) {
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const x = (Math.max(r.left, 0) + Math.min(r.right, vw())) / 2;
    const y = (Math.max(r.top, 0) + Math.min(r.bottom, vh())) / 2;
    const st = document.elementsFromPoint(x, y);
    for (let i = 0; i < Math.min(st.length, 4); i++) if (st[i] === el || el.contains(st[i])) return true;
    return false;
  }

  function visibleOk(el) {
    if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) !== 0;
  }

  function scan(withBg) {
    const out = [];
    for (const img of document.images) {
      const r = img.getBoundingClientRect();
      if (!sized(r) || looksJunk(img) || !visibleOk(img)) continue;
      const src = imgSrc(img);
      if (src) out.push({ el: img, kind: 'img', src, w: r.width });
    }
    for (const cv of document.getElementsByTagName('canvas')) {
      const r = cv.getBoundingClientRect();
      if (!sized(r) || cv.width < 2 || looksJunk(cv) || !visibleOk(cv)) continue;
      out.push({ el: cv, kind: 'canvas', src: '', w: r.width });
    }
    if (withBg && document.body) {
      let n = 0;
      for (const el of document.body.getElementsByTagName('*')) {
        if (++n > 6000) break;
        if (SKIP_BG_TAGS.has(el.tagName.toUpperCase()) || el.tagName.toLowerCase() === 'svg') continue;
        const r = el.getBoundingClientRect();
        if (!sized(r)) continue;
        const bg = getComputedStyle(el).backgroundImage;
        const m = bg && bg !== 'none' && /url\((['"]?)(.*?)\1\)/.exec(bg);
        if (!m || !m[2]) continue;
        const u = abs(m[2]);
        if (okScheme(u) && !looksJunk(el)) out.push({ el, kind: 'bg', src: u, w: r.width });
      }
    }
    return mainColumn(out);
  }

  // Ưu tiên cột đọc chính: nếu có ≥ 3 ảnh lớn thì bỏ ảnh hẹp hơn 40% độ rộng ảnh lớn điển hình (thumbnail, quảng cáo).
  function mainColumn(list) {
    const big = list.filter((c) => c.w >= 500).map((c) => c.w).sort((a, b) => a - b);
    if (big.length < 3) return list;
    const med = big[big.length >> 1];
    return list.filter((c) => c.w >= med * 0.4);
  }

  // ---------------------------------------------------------------- mục (mỗi ảnh một mục)
  function keyFor(c) {
    if (c.kind === 'canvas') {
      if (!canvasIds.has(c.el)) canvasIds.set(c.el, 'cv:' + location.href + '#' + (++seq));
      return canvasIds.get(c.el);
    }
    return shortKey(c.src);
  }

  function newItem(c) {
    const it = { el: c.el, kind: c.kind, src: c.src, key: keyFor(c), status: 'idle', blocks: [], boxes: [], cov: [],
      cont: null, badge: null, lw: -1, lh: -1, shown: false, gen: 0, reqIds: [], swRetry: 0, capTries: 0, retryAt: 0, err: '', cap: false };
    items.set(c.el, it);
    if (ro) ro.observe(c.el);
    ensureCont(it);
    fromMemory(it);
    return it;
  }

  /** Đã có kết quả (xong hẳn hoặc dịch dở) trong RAM: hiện ngay, khỏi gọi lại. */
  function fromMemory(it) {
    const done = results.get(it.key);
    const part = done || partials.get(it.key);
    if (!part || it.kind === 'canvas' && !done) return;
    it.blocks = part.slice();
    renderItem(it);
    if (done) { it.status = 'done'; paintBadge(it); }
  }

  function ensureCont(it) {
    if (it.cont || !layer) return;
    it.cont = document.createElement('div');
    it.cont.className = 'pm-img';
    it.cont.style.display = 'none';
    it.badge = document.createElement('div');
    it.badge.className = 'pm-badge q';
    it.badge.addEventListener('click', (e) => {
      e.stopPropagation();
      if (it.status !== 'error') return;
      it.status = 'idle'; it.swRetry = 0; it.capTries = 0; it.err = ''; it.capDone = false;
      paintBadge(it); pauseUntil = 0; pump(); updateUI();
    });
    it.cont.appendChild(it.badge);
    layer.appendChild(it.cont);
  }

  function paintBadge(it) {
    if (!it.badge) return;
    const cls = it.status === 'running' ? 'run' : it.status === 'error' ? 'err' : it.status === 'done' ? 'done' : 'q';
    it.badge.className = 'pm-badge ' + cls;
    it.badge.textContent = it.status === 'error' ? '!' : '';
    it.badge.title = it.status === 'error' ? (it.err || 'Lỗi') + ' — bấm để thử lại' : '';
  }

  function abortItem(it) {
    for (const id of it.reqIds) I.send({ type: MSG.ABORT, reqId: id });
    it.reqIds = [];
  }

  /** keepReq: giữ yêu cầu đang chạy (tắt chế độ: để kết quả về bộ nhớ). */
  function removeItem(it, keepReq) {
    it.gen++;
    if (!keepReq) abortItem(it);
    if (it.cont) it.cont.remove();
    if (ro) ro.unobserve(it.el);
    items.delete(it.el);
  }

  function clearBoxes(it) {
    for (const b of it.boxes) b.div.remove();
    it.boxes = [];
    it.blocks = [];
    it.cov = [];
    it.lw = -1;
  }

  function sync(found, withBg) {
    const seen = new Set();
    for (const c of found) {
      seen.add(c.el);
      const it = items.get(c.el);
      if (!it) { newItem(c); continue; }
      if (c.kind !== 'canvas' && it.src !== c.src) {      // lazy load xong / đổi ảnh
        it.gen++;
        abortItem(it);
        clearBoxes(it);
        it.src = c.src; it.key = shortKey(c.src);
        it.status = 'idle'; it.swRetry = 0; it.capTries = 0; it.cap = false;
        paintBadge(it);
        fromMemory(it);
      }
    }
    for (const it of [...items.values()]) {
      if (seen.has(it.el)) continue;
      if (!it.el.isConnected) { removeItem(it); continue; }
      if (it.kind === 'bg' && !withBg) continue;
      if (it.status === 'idle' || it.status === 'needcap') removeItem(it);
    }
  }

  // ---------------------------------------------------------------- hàng đợi
  function prio(it, r) {
    const H = vh();
    if (r.bottom > 0 && r.top < H) return Math.max(0, r.top);   // đang hiện: từ trên xuống
    if (r.top >= H) return r.top;                               // phía dưới: gần trước
    return 1e7 - r.bottom;                                      // phía trên: sau cùng
  }

  function pickNext(running) {
    let best = null;
    let bp = Infinity;
    const now = Date.now();
    for (const it of items.values()) {
      if (it.status !== 'idle' && it.status !== 'needcap') continue;
      if (it.retryAt > now) continue;
      const r = it.el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      const inView = r.bottom > 0 && r.top < vh();
      if (it.status === 'needcap' && (!inView || capBusy || !onScreen(it.el, r))) continue;
      const p = prio(it, r);
      if (running >= CONC && !(inView && running < CONC + 1)) continue;
      if (p < bp) { bp = p; best = it; }
    }
    return best;
  }

  function pump() {
    if (!active || Date.now() < pauseUntil) return;
    for (let guard = 0; guard < 8; guard++) {
      let running = 0;
      for (const it of items.values()) if (it.status === 'running') running++;
      const it = pickNext(running);
      if (!it) break;
      start1(it);
    }
  }

  function start1(it) {
    const ep = epoch;
    const gen = it.gen;
    it.status = 'running';
    paintBadge(it);
    const job = it.needCapNow ? runCapture(it, ep, gen) : runFetch(it, ep, gen);
    job.finally(() => { if (ep === epoch) { updateUI(); pump(); } });
  }

  function remember(map, key, val) {
    map.delete(key);
    map.set(key, val);
    while (map.size > RESULTS_MAX) map.delete(map.keys().next().value);
  }

  async function runFetch(it, ep, gen) {
    const reqId = `pm${++seq}`;
    it.reqIds.push(reqId);
    try {
      let blocks = results.get(it.key);
      if (!blocks) {
        let pr = inflight.get(it.key);
        if (!pr) {
          const key = it.key;
          partKey.set(reqId, key);
          pr = fetchResult(it, reqId);
          inflight.set(key, pr);
          const fin = () => { inflight.delete(key); partials.delete(key); partKey.delete(reqId); };
          pr.then(fin, fin);
        }
        blocks = await pr;
        remember(results, it.key, blocks);      // lưu cả khi chế độ đã tắt giữa chừng
      }
      if (ep !== epoch || gen !== it.gen) return;
      it.blocks = blocks.slice();
      renderItem(it);
      it.status = 'done';
    } catch (e) {
      if (ep !== epoch || gen !== it.gen) return;
      handleFail(it, e);
    } finally {
      it.reqIds = it.reqIds.filter((x) => x !== reqId);
      if (ep === epoch && gen === it.gen) paintBadge(it);
    }
  }

  function handleFail(it, e) {
    const code = (e && e.code) || '';
    if (code === 'aborted') { it.status = 'idle'; return; }
    if (code === 'sw_restart' && it.swRetry < MAX_SW_RETRY) { it.swRetry++; it.status = 'idle'; it.retryAt = Date.now() + 1500; return; }
    if ((code === 'fetch_failed' || code === 'decode_failed' || code === 'taint') && !it.capDone) {
      it.status = 'needcap'; it.needCapNow = true; return;
    }
    it.status = 'error';
    it.err = (e && e.message) || 'Lỗi';
    if (code === 'no_server' || code === 'invalidated') {
      pauseUntil = Date.now() + 8000;
      if (Date.now() - noServerTip > 5000) { noServerTip = Date.now(); I.showTip(it.err, 'err', 5000); }
    }
  }

  function readDataUrl(blob) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = () => rej(fr.error);
      fr.readAsDataURL(blob);
    });
  }

  const taint = () => Object.assign(new Error('Không đọc được điểm ảnh (khác nguồn)'), { code: 'taint' });

  /** Phần ảnh đang hiện, theo tỉ lệ chiều cao ảnh -> background dịch lát đó trước. */
  function viewHint(el) {
    const r = el.getBoundingClientRect();
    const H = vh();
    if (!(r.height > 0 && r.bottom > 0 && r.top < H)) return null;
    return [Math.max(0, -r.top) / r.height, Math.min(r.height, H - r.top) / r.height];
  }

  async function fetchResult(it, reqId) {
    const msg = { type: MSG.PAGE_IMG, reqId, cacheKey: it.key, origin: location.origin, view: viewHint(it.el) };
    if (it.kind === 'canvas') {
      msg.cacheKey = '';
      msg.dataUrl = await new Promise((res, rej) => {
        try {
          it.el.toBlob((b) => (b ? readDataUrl(b).then(res, rej) : rej(taint())), 'image/png');
        } catch (_) { rej(taint()); }
      });
    } else if (/^https?:/i.test(it.src)) {
      msg.url = it.src;
    } else {
      try {
        const res = await fetch(it.src);
        msg.dataUrl = await readDataUrl(await res.blob());
      } catch (_) { throw taint(); }
    }
    const r = await I.send(msg);
    if (!r.ok) throw Object.assign(new Error(r.error || 'Lỗi'), { code: r.code });
    return toFractions(r.blocks, r.width, r.height, 1);
  }

  // Kết quả dở dang của một ảnh dài (background gửi sau mỗi lát): hiện ngay các khối đã có.
  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || msg.type !== MSG.PAGE_PART) return;
    const key = partKey.get(msg.reqId);
    if (!key || results.has(key)) return;
    const frac = toFractions(msg.blocks, msg.width, msg.height, 1);
    remember(partials, key, frac);
    if (!active) return;
    for (const it of items.values()) {
      if (it.key !== key || it.status !== 'running') continue;
      it.blocks = frac.slice();
      renderItem(it);
    }
  });

  // Lọc khối y như chế độ khung nhìn rồi đổi sang tỉ lệ của ảnh.
  // rect (chụp màn hình): toạ độ ảnh chụp -> px CSS (chia scale) -> tỉ lệ so với ảnh lúc chụp.
  function toFractions(blocks, W, H, scale, rect) {
    const out = [];
    if (!Array.isArray(blocks)) return out;
    for (const b of blocks) {
      const p = I.parseBlock(b);
      if (!p) continue;
      let f;
      if (rect) {
        const x = p.x / scale; const y = p.y / scale; const w = p.w / scale; const h = p.h / scale;
        const cx = x + w / 2;
        const cy = y + h / 2;
        if (cx < rect.left || cx > rect.right || cy < rect.top || cy > rect.bottom) continue;
        f = { fx: (x - rect.left) / rect.width, fy: (y - rect.top) / rect.height, fw: w / rect.width, fh: h / rect.height };
      } else {
        f = { fx: p.x / W, fy: p.y / H, fw: p.w / W, fh: p.h / H };
      }
      f.fx = Math.max(0, f.fx); f.fy = Math.max(0, f.fy);
      f.fw = Math.min(f.fw, 1 - f.fx); f.fh = Math.min(f.fh, 1 - f.fy);
      out.push(Object.assign(f, { tr: p.tr, text: p.text, vertical: p.vertical }));
    }
    return out;
  }

  // ---------------------------------------------------------------- dự phòng: chụp khung nhìn
  async function runCapture(it, ep, gen) {
    capBusy = true;
    it.capDone = true;
    it.needCapNow = false;
    it.cap = true;
    try {
      let cap = null;
      let r1 = null;
      for (let k = 0; k < 3 && !cap; k++) {
        const r0 = it.el.getBoundingClientRect();
        const c = await I.captureViewport();
        if (ep !== epoch || gen !== it.gen) { if (c.ok) I.send({ type: MSG.ABORT, captureId: c.captureId }); return; }
        if (!c.ok) throw Object.assign(new Error(c.error), { code: c.code });
        r1 = it.el.getBoundingClientRect();
        if (Math.abs(r1.top - r0.top) <= 3 && Math.abs(r1.left - r0.left) <= 3) cap = c;
        else I.send({ type: MSG.ABORT, captureId: c.captureId });
      }
      if (!cap) { it.status = 'needcap'; it.needCapNow = true; it.capDone = false; it.retryAt = Date.now() + 1500; return; }
      const reqId = `pm${++seq}`;
      it.reqIds.push(reqId);
      const r = await I.send({ type: MSG.COMIC, captureId: cap.captureId, reqId });
      if (ep !== epoch || gen !== it.gen) return;
      if (!r.ok) throw Object.assign(new Error(r.error), { code: r.code });
      const scale = r.width / cap.cssWidth;
      const add = toFractions(r.blocks, r.width, r.height, scale, r1);
      for (const f of add) {
        if (!it.blocks.some((o) => fracOverlap(o, f) > 0.5)) it.blocks.push(f);
      }
      const H = vh();
      const v0 = Math.max(0, -r1.top) / r1.height;
      const v1 = Math.min(r1.height, H - r1.top) / r1.height;
      it.cov.push([v0, v1]);
      renderItem(it);
      it.status = 'done';
    } catch (e) {
      if (ep === epoch && gen === it.gen) handleFail(it, e);
    } finally {
      capBusy = false;
      if (ep === epoch && gen === it.gen) paintBadge(it);
    }
  }

  function fracOverlap(a, b) {
    const ix = Math.max(0, Math.min(a.fx + a.fw, b.fx + b.fw) - Math.max(a.fx, b.fx));
    const iy = Math.max(0, Math.min(a.fy + a.fh, b.fy + b.fh) - Math.max(a.fy, b.fy));
    return (ix * iy) / Math.max(1e-9, Math.min(a.fw * a.fh, b.fw * b.fh));
  }

  // Ảnh dịch bằng cách chụp chỉ phủ phần đã từng hiện: phần mới cuộn tới thì chụp tiếp.
  function recheckPartial() {
    if (capBusy) return;
    const H = vh();
    for (const it of items.values()) {
      if (!it.cap || it.status !== 'done') continue;
      const r = it.el.getBoundingClientRect();
      if (!(r.bottom > 0 && r.top < H) || r.height < 1 || !onScreen(it.el, r)) continue;
      const v0 = Math.max(0, -r.top) / r.height;
      const v1 = Math.min(r.height, H - r.top) / r.height;
      let covered = 0;
      for (const [a, b] of it.cov) covered += Math.max(0, Math.min(b, v1) - Math.max(a, v0));
      if ((v1 - v0) - covered > Math.max(0.05, 120 / r.height)) {
        it.status = 'needcap'; it.needCapNow = true; it.capDone = false; paintBadge(it);
      }
    }
  }

  // Trình đọc dạng trang (Jump+, Giga Viewer...) vẽ trang mới lên cùng một canvas: bản dịch cũ hết đúng.
  // Mục dịch bằng đường chụp màn hình không có cách biết nội dung đã đổi -> sau thao tác của người dùng
  // (phím / bấm / chạm) thì bỏ khung cũ và chụp lại khi canvas đang hiện. Bấm / chạm cũng có thể mở popup, menu…: quét lại chữ.
  function onUserNav(e) {
    if (!e.isTrusted) return;
    if (e.type !== 'keydown' || e.key === 'Enter') {
      clearTimeout(fullTimer);
      fullTimer = setTimeout(() => textTick(true), 600);
    }
    let any = false;
    for (const it of items.values()) if (it.cap && it.status === 'done') { any = true; break; }
    if (!any) return;
    clearTimeout(invTimer);
    invTimer = setTimeout(() => {
      for (const it of items.values()) {
        if (!it.cap || it.status !== 'done') continue;
        clearBoxes(it);
        it.status = 'needcap'; it.needCapNow = true; it.capDone = false; it.retryAt = Date.now() + 500;
        paintBadge(it);
      }
      schedulePos(); updateUI(); pump();
    }, 400);
  }

  // ---------------------------------------------------------------- vẽ lớp phủ
  function renderItem(it) {
    ensureCont(it);
    for (const b of it.boxes) b.div.remove();
    it.boxes = [];
    for (const f of it.blocks) {
      const div = document.createElement('div');
      div.className = 'box';
      div.textContent = f.tr;                  // không bao giờ innerHTML
      div.title = f.text.trim();
      it.cont.appendChild(div);
      it.boxes.push({ div, f });
    }
    it.lw = -1;
    schedulePos();
  }

  function layoutItem(it, W, H) {
    for (const b of it.boxes) {
      const f = b.f;
      const wd = I.widen(f.fw * W, f.fh * H, f.vertical);
      b.div.style.left = (f.fx * W + wd.dx) + 'px';
      b.div.style.top = (f.fy * H) + 'px';
      I.fitBox(b.div, wd.w, f.fh * H);
    }
  }

  function reposition() {
    rafId = 0;
    if (!active || !layer) return;
    const Hh = vh();
    const Ww = vw();
    for (const it of items.values()) {
      if (!it.cont) continue;
      const r = it.el.getBoundingClientRect();
      const empty = !it.boxes.length && (it.status === 'done');
      if (empty || !it.el.isConnected || r.width < 1 || r.height < 1 ||
          r.bottom < -100 || r.top > Hh + 100 || r.right < -100 || r.left > Ww + 100) {
        if (it.shown) { it.cont.style.display = 'none'; it.shown = false; }
        continue;
      }
      if (!it.shown) { it.cont.style.display = ''; it.shown = true; }
      it.cont.style.transform = `translate(${r.left}px, ${r.top}px)`;
      if (Math.abs(r.width - it.lw) > 0.5 || Math.abs(r.height - it.lh) > 0.5) {
        it.lw = r.width; it.lh = r.height;
        it.cont.style.width = r.width + 'px';
        it.cont.style.height = r.height + 'px';
        layoutItem(it, r.width, r.height);
      }
      if (it.badge) it.badge.style.top = Math.max(8, Math.min(r.height - 26, 8 - r.top)) + 'px';
    }
  }

  function schedulePos() {
    if (!rafId && active) rafId = requestAnimationFrame(reposition);
  }

  // ---------------------------------------------------------------- nút nổi: tiến độ
  function updateUI() {
    if (!active) return;
    let total = 0;
    let done = 0;
    let run = 0;
    let err = 0;
    let queued = 0;
    for (const it of items.values()) {
      total++;
      if (it.status === 'done') done++;
      else if (it.status === 'error') { err++; done++; }
      else if (it.status === 'running') run++;
      else queued++;
    }
    I.setState(run || queued ? 'working' : 'translated');
    I.core.textContent = total ? `${done}/${total}` : '文';
    I.core.style.fontSize = total ? (String(done + '/' + total).length > 5 ? '9px' : '11px') : '';
    I.btn.title = err ? `Dịch web: ${err} ảnh lỗi (bấm dấu ! trên ảnh để thử lại). Bấm để tắt.`
      : `Dịch web: ${done}/${total} ảnh. Bấm để tắt · Giữ: xem bản gốc`;
  }

  // ---------------------------------------------------------------- chữ trên trang (dịch dần + nội dung mới)
  const isOwn = (n) => { const e = ts && ts.byNode.get(n); return !!e && n.data === e.translated; };

  /** Bỏ nút ta vừa ghi, hoặc chuỗi y hệt bản dịch ta đã tạo (vd. trang nhân bản phần tử đã dịch). */
  function skipOwn(node, text) {
    return isOwn(node) || (ts && ts.produced.has(text));
  }

  /** Nhận danh sách thay đổi DOM: chỉ ghi nhớ phần cần xét, không làm việc nặng ở đây. */
  function onMutations(recs) {
    const doText = !!S().textMode;
    for (const r of recs) {
      if (r.type === 'characterData') {
        const n = r.target;
        if (isOwn(n)) continue;                       // chính ta vừa ghi
        attempted.delete(n);                          // trang đổi chữ nút này (vd. React vẽ lại chữ gốc) -> dịch lại
        const c = (churn.get(n) || 0) + 1;
        churn.set(n, c);
        if (doText && c <= CHURN_MAX) addRoot(n);
      } else if (r.type === 'childList') {
        needScan = true;
        if (!doText) continue;
        for (const a of r.addedNodes) {
          if (a === I.hostEl || (a.nodeType !== 1 && a.nodeType !== 3)) continue;
          addRoot(a);
        }
      } else needScan = true;                          // thuộc tính src / data-src của ảnh lazy-load
    }
    schedFlush();
  }

  function addRoot(n) {
    if (pend.size >= PEND_MAX) pendOverflow = true; else pend.add(n);
  }

  function schedFlush() {
    if (flushTimer || !active) return;
    flushTimer = setTimeout(() => {
      flushTimer = 0;
      if (!active) return;
      if (needScan) { needScan = false; doScan(false); }
      textTick(false);
    }, 300);
  }

  /** Dịch một lô text node (qua bộ nhớ chữ trước); trả false nếu phải dừng vòng. */
  async function translateFound(found, ep) {
    for (const f of found) attempted.add(f.node);
    const hit = [];
    const miss = [];
    for (const f of found) {
      const tr = tcache.get(f.text);
      if (tr !== undefined) hit.push(Object.assign({}, f, { tr })); else miss.push(f);
    }
    let items2 = hit;
    let detected = '';
    if (miss.length) {
      const job = { id: 'p' + (++seq), cancelled: false, reqIds: [] };
      textJob = job;
      const r = await I.translateTexts(job, miss);
      if (textJob === job) textJob = null;           // đừng xoá job của phiên mới (Hoàn tác nhanh)
      if (!active || ep !== epoch) return false;
      if (!r.ok) {
        textBackoff = Date.now() + 10000;
        for (const f of miss) attempted.delete(f.node);
      } else {
        for (const it of r.items) {
          if (it.tr === it.text) continue;       // không nhớ bản "dịch" y nguyên (có thể là lỗi)
          tcache.delete(it.text);
          tcache.set(it.text, it.tr);
        }
        while (tcache.size > TCACHE_MAX) tcache.delete(tcache.keys().next().value);
        items2 = hit.concat(r.items);
        detected = r.detected || '';
      }
      if (!r.ok && !hit.length) return false;
      if (detected && !autoChecked) {                  // tự dịch: trang thật ra đã ở ngôn ngữ đích -> dừng + trả nguyên
        autoChecked = true;
        if (I.sameLang && I.sameLang(detected, S().target)) { stop(false); return false; }
      }
    }
    if (mo) onMutations(mo.takeRecords());             // việc trang đã làm trước khi ta ghi: không để mất
    for (const it of items2) if (it.tr !== it.text) ts.produced.add(it.tr.trim());
    I.applyTexts(ts, items2);
    if (mo) mo.takeRecords();                          // bỏ các bản ghi do chính ta ghi chữ
    return miss.length === 0 || items2.length > hit.length;
  }

  async function textTick(full) {
    if (!active || textBusy || !S().textMode || Date.now() < textBackoff) return;
    textBusy = true;
    const ep = epoch;
    const opts = (roots) => ({ nodeSet: attempted, up: vh(), down: vh() * 3, max: 200, roots, skip: skipOwn });
    try {
      // 1) nội dung mới xuất hiện / chữ bị đổi: chỉ xét đúng các node đó
      for (let round = 0; round < 5 && active && ep === epoch && (pend.size || pendOverflow); round++) {
        if (pendOverflow) { pendOverflow = false; pend.clear(); full = true; break; }
        const roots = [...pend];
        pend.clear();
        const found = I.collectTexts(opts(roots));
        if (found.length && !(await translateFound(found, ep))) break;
      }
      // 2) quét theo khung nhìn (cuộn tới đâu dịch tới đó)
      if (full) {
        for (let round = 0; round < 30 && active && ep === epoch; round++) {
          const found = I.collectTexts(opts(null));
          if (!found.length) break;
          if (!(await translateFound(found, ep))) break;
        }
      }
    } finally {
      if (ep === epoch) textBusy = false;            // tick cũ không được mở khoá tick của phiên mới
      if (active && ep === epoch && (pend.size || pendOverflow)) schedFlush();
    }
  }

  // ---------------------------------------------------------------- vòng đời
  function settingsSig(s) {
    return [s.ocrLang, s.target, s.engine, s.glossary, s.source, !!s.imageMode, !!s.textMode].join('|');
  }

  function doScan(withBg) {
    if (!active) return;
    if (S().imageMode) sync(scan(withBg), withBg);
    updateUI();
    pump();
    schedulePos();
  }

  function onScrollish() {
    schedulePos();
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (!active) return;
      pump();
      recheckPartial();
      pump();
      textTick(true);
    }, 250);
  }

  function tick() {
    if (!active) return;
    const href = location.pathname + location.search;
    if (href !== startHref) { startHref = href; resetAll(); return; }   // SPA: sang chương khác
    tickCount++;
    doScan(tickCount % 3 === 0);
    recheckPartial();
  }

  function abortAll() {
    for (const it of items.values()) abortItem(it);
    if (textJob) {
      textJob.cancelled = true;
      for (const id of textJob.reqIds) I.send({ type: MSG.ABORT, reqId: id });
      textJob = null;
    }
  }

  function freshTexts() {
    ts = Object.assign(I.newTextSession(), { produced: new Set() });
    attempted = new WeakSet();
    pend.clear();
    pendOverflow = false;
  }

  function restoreAllTexts() {
    if (ts) I.restoreTexts(ts);
    freshTexts();
    if (mo) mo.takeRecords();                          // việc trả chữ gốc không phải thay đổi của trang
  }

  function resetAll() {
    epoch++;
    abortAll();
    for (const it of [...items.values()]) removeItem(it);
    inflight.clear();
    partials.clear();
    capBusy = false;
    textBusy = false;
    restoreAllTexts();
    sig = settingsSig(S());
    updateUI();
    doScan(true);
    textTick(true);
  }

  function setFlag(on) {
    try { if (on) sessionStorage.setItem(PM_FLAG, '1'); else sessionStorage.removeItem(PM_FLAG); } catch (_) { /* bỏ qua */ }
  }

  /** opts.auto: "Dịch web" tự bật (không nhớ qua trang sau; kiểm tra ngôn ngữ phát hiện); opts.resume: tiếp tục dịch tay của trang trước. */
  function start(opts) {
    if (active) return;
    opts = opts || {};
    const s = S();
    if (!s.imageMode && !s.textMode) {
      I.showTip('Đã tắt cả dịch ảnh lẫn dịch chữ — bật lại trong popup', 'err', 4000);
      return;
    }
    I.mount();
    ensureStyle();
    active = true;
    pm.active = true;
    pm.auto = !!opts.auto;
    autoChecked = !opts.auto;
    if (!opts.auto) setFlag(true);
    epoch++;
    layer = document.createElement('div');
    layer.className = 'pm-layer';
    I.wrap.insertBefore(layer, I.btn);
    freshTexts();
    startHref = location.pathname + location.search;
    sig = settingsSig(s);
    pauseUntil = 0;
    tickCount = 0;
    ro = new ResizeObserver(schedulePos);
    mo = new MutationObserver(onMutations);
    mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: MO_ATTRS });
    window.addEventListener('scroll', onScrollish, { capture: true, passive: true });
    window.addEventListener('resize', onScrollish, { passive: true });
    document.addEventListener('load', schedFlushImg, true);
    for (const t of ['keydown', 'pointerup', 'touchend']) window.addEventListener(t, onUserNav, true);
    tickTimer = setInterval(tick, TICK_MS);
    I.setState('working');
    warmCheck(epoch);
    doScan(true);
    textTick(true);
    setTimeout(() => { if (active && !items.size && !(ts && ts.texts.length)) updateUI(); }, 1200);
  }

  /** Lần chạm đầu: máy chủ còn nạp mô hình -> báo "Đang khởi động…" (yêu cầu vẫn gửi đi ngay, máy chủ xếp hàng). */
  async function warmCheck(ep0) {
    let r;
    try { r = await I.send({ type: MSG.WARM }); } catch (_) { return; }
    if (!r || !r.ok || r.warm || !active || ep0 !== epoch) return;
    I.showTip('Đang khởi động máy chủ dịch…', '', 2500);
    for (let i = 0; i < 20 && active && ep0 === epoch; i++) {
      await new Promise((res) => setTimeout(res, 1500));
      try { r = await I.send({ type: MSG.WARM }); } catch (_) { return; }
      if (!r || !r.ok || r.warm) return;
      if (i % 2 === 1) I.showTip('Đang khởi động máy chủ dịch…', '', 2500);
    }
  }

  function schedFlushImg() { needScan = true; schedFlush(); }

  /**
   * Tắt: ẩn lớp phủ, trả chữ nguyên văn, tạm dừng hàng đợi ảnh. KHÔNG huỷ yêu cầu ảnh đang chạy và KHÔNG xoá kết quả:
   * bật lại thì hiện ngay và chỉ dịch phần còn thiếu. byUser: người dùng chủ động tắt -> không tự bật lại ở trang sau cùng tab.
   */
  function stop(byUser) {
    if (!active) return;
    active = false;
    pm.active = false;
    pm.auto = false;
    epoch++;
    clearInterval(tickTimer); clearTimeout(flushTimer); clearTimeout(idleTimer); clearTimeout(fullTimer); clearTimeout(invTimer);
    flushTimer = 0; idleTimer = 0;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (mo) { mo.disconnect(); mo = null; }
    if (ro) { ro.disconnect(); ro = null; }
    window.removeEventListener('scroll', onScrollish, true);
    window.removeEventListener('resize', onScrollish);
    document.removeEventListener('load', schedFlushImg, true);
    for (const t of ['keydown', 'pointerup', 'touchend']) window.removeEventListener(t, onUserNav, true);
    if (textJob) {
      textJob.cancelled = true;
      for (const id of textJob.reqIds) I.send({ type: MSG.ABORT, reqId: id });
      textJob = null;
    }
    for (const it of [...items.values()]) {
      if (it.status === 'running' && it.reqIds.length && it.cap) abortItem(it);   // chỉ yêu cầu chụp màn hình mới bỏ
      else for (const id of it.reqIds) I.send({ type: MSG.ABORT, reqId: id, soft: true });   // lát đang bay chạy xong, không phát lát mới
      removeItem(it, true);
    }
    capBusy = false;
    textBusy = false;
    needScan = false;
    pend.clear();
    pendOverflow = false;
    if (peeking) peek(false);
    if (ts) I.restoreTexts(ts);
    ts = null;
    if (layer) { layer.remove(); layer = null; }
    if (byUser) setFlag(false);
    I.core.textContent = '文';
    I.core.style.fontSize = '';
    I.setState('idle');
  }

  function peek(on) {
    if (!active && on) return;
    peeking = !!on;
    pm.peeking = peeking;
    I.btn.classList.toggle('peeking', peeking);
    if (layer) layer.classList.toggle('peek', peeking);
    if (!ts) return;
    for (const t of ts.texts) {
      if (peeking && t.node.data === t.translated) t.node.data = t.original;
      else if (!peeking && t.node.data === t.original) t.node.data = t.translated;
    }
    if (mo) mo.takeRecords();                          // đổi chữ do ta, không phải do trang
  }

  function onSettings(s) {
    if (settingsSig(s) === sigSeen) return;
    sigSeen = settingsSig(s);
    results.clear(); partials.clear(); tcache.clear(); inflight.clear();
    if (active) resetAll();
  }
  let sigSeen = settingsSig(S());

  const pm = { active: false, auto: false, peeking: false, start, stop, peek, onSettings,
    get items() { return items; }, get stats() {
      let done = 0; let err = 0;
      for (const it of items.values()) { if (it.status === 'done') done++; else if (it.status === 'error') err++; }
      return { total: items.size, done, err };
    } };
  I.pm = pm;
})();
