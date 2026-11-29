/* TranslaterArtSup extension — phần "nặng" của content script: dịch khung nhìn, dịch chữ trên trang, tự dịch khi dừng cuộn,
 * và các hàm dùng chung cho pagemode.js. KHÔNG chạy mặc định: boot.js nhờ background chèn file này (cùng pagemode.js)
 * khi người dùng bấm nút / Alt+T / bật tự dịch / "Dịch web" quyết định dịch trang.
 *
 * Nguyên tắc:
 *  - Chữ trang / bản dịch chỉ đi qua textContent / Text.data, không bao giờ innerHTML.
 *  - Bỏ dịch = trả từng text node về đúng chuỗi gốc + xoá lớp phủ.
 */
(() => {
  'use strict';
  const I = globalThis.__tasInternal;
  if (!I || I.eng || !I.shadow) return;        // chưa dựng nút (trang bị tắt) thì không nạp
  const { MSG } = I;
  const ERR_NO_SERVER = TAS.ERR_NO_SERVER;
  const S = () => I.settings();

  // ---------------------------------------------------------------- hằng số
  const DISMISS_PX = 40;            // cuộn quá ngưỡng này -> bỏ bản dịch (chế độ khung nhìn)
  const AUTO_IDLE_MS = 700;         // dừng cuộn bao lâu thì tự dịch
  const USER_INPUT_MS = 1200;       // cuộn do người dùng = có wheel/touch/phím/chuột trong khoảng này
  const AUTO_MAX_PER_MIN = 6;
  const MAX_NODES = 400;            // số text node tối đa mỗi lần
  const BATCH_TEXTS = 60;
  const BATCH_CHARS = 6000;
  const MIN_MEDIA = 40;             // ảnh nhỏ hơn (px CSS) thì bỏ qua
  const MIN_FONT = 10;

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'CODE',
    'PRE', 'KBD', 'SAMP', 'VAR', 'SVG', 'MATH', 'IFRAME', 'OBJECT', 'TEMPLATE', 'CANVAS', 'VIDEO', 'AUDIO']);
  const RE_LETTER = /\p{L}/u;
  const RE_CJK = /[぀-ヿ㐀-鿿가-힯豈-﫿]/;
  // Chỉ chữ ĐẶC TRƯNG tiếng Việt (ơ ư đ ĩ ũ + nguyên âm có dấu thanh chồng). Không dùng â ê ô ă ã vì Pháp / Bồ / Romania cũng có.
  const RE_VI = /[ơưđĩũạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;

  // ---------------------------------------------------------------- trạng thái
  let session = null;               // bản dịch viewport đang hiện
  let job = null;                   // lượt dịch viewport đang chạy
  let jobSeq = 0;
  let autoTimer = 0;
  let rafPending = false;
  let lastVW = window.innerWidth;
  let lastVH = window.innerHeight;
  let peeking = false;
  let lastUserInput = 0;
  let pointerHeld = false;
  let autoStamps = [];
  let inputBound = false;

  const { shadow, wrap, btn, hostEl } = I;
  const send = I.send;
  const setState = I.setState;
  const vw = I.vw;
  const vh = I.vh;

  // ---------------------------------------------------------------- lớp phủ (viewport) + CSS
  const style = document.createElement('style');
  style.textContent = `
    .layer { position: fixed; inset: 0; overflow: hidden; pointer-events: none; }
    .box {
      position: absolute; box-sizing: border-box; display: flex; align-items: center; justify-content: center;
      text-align: center; padding: 2px 4px; border-radius: 8px; overflow: hidden;
      background: rgba(255,255,255,var(--tas-op, .96)); color: #111; line-height: 1.18;
      overflow-wrap: anywhere; word-break: normal; white-space: pre-wrap; pointer-events: auto; cursor: pointer;
      box-shadow: 0 0 0 1px rgba(0,0,0,.08), 0 1px 3px rgba(0,0,0,.12);
      font-family: "Segoe UI", system-ui, Roboto, Arial, sans-serif; font-weight: 500;
    }
    .box.peek { background: transparent; color: transparent; box-shadow: 0 0 0 1.5px rgba(37,99,235,.7); }
  `;
  const layer = document.createElement('div');
  layer.className = 'layer';
  shadow.appendChild(style);
  wrap.insertBefore(layer, btn);
  layer.style.setProperty('--tas-op', String(S().opacity));

  // ---------------------------------------------------------------- hàm dùng chung (cả pagemode.js)
  /** Lọc khối OCR như nhau ở mọi chế độ: bỏ rác / độ tin thấp / bản dịch y hệt chữ gốc. Trả null nếu bỏ. */
  function parseBlock(b) {
    const tr = typeof b.translation === 'string' ? b.translation.trim().normalize('NFC') : '';
    if (!tr || !Array.isArray(b.bbox) || b.bbox.length < 4) return null;
    if (tr.replace(/\s+/g, '') === String(b.text || '').replace(/\s+/g, '')) return null;
    if (typeof b.score === 'number' && b.score < 0.5) return null;
    const [x, y, w, h] = b.bbox.map(Number);
    if (!(w > 2 && h > 2)) return null;
    return { tr, text: String(b.text || ''), x, y, w, h, vertical: !!b.vertical };
  }

  /** Khối dọc / quá hẹp: nới ngang cho chữ Việt nằm ngang, giữ tâm. Trả {w, dx}. */
  function widen(w, h, vertical) {
    if (!(vertical || w < 56)) return { w, dx: 0 };
    const nw = Math.min(Math.max(w * 2.4, 72), Math.max(w, 200), Math.max(w, h * 1.2));
    return { w: nw, dx: -(nw - w) / 2 };
  }

  /** Đặt cỡ hộp và co chữ tới khi vừa (tối thiểu 10px); vẫn tràn thì cho hộp cao thêm. */
  function fitBox(div, w, h) {
    div.style.width = w + 'px';
    div.style.height = h + 'px';
    div.style.minHeight = '';
    const len = Math.max(1, div.textContent.length);
    let fs = Math.floor(Math.min(26, Math.max(MIN_FONT, Math.sqrt((w * h) / len) * 0.95)));
    div.style.fontSize = fs + 'px';
    const fits = () => div.scrollHeight <= div.clientHeight + 1 && div.scrollWidth <= div.clientWidth + 1;
    while (fs > MIN_FONT && !fits()) { fs -= 1; div.style.fontSize = fs + 'px'; }
    if (!fits()) { div.style.height = 'auto'; div.style.minHeight = h + 'px'; }
  }

  // ---------------------------------------------------------------- theo dõi cuộn
  function scrollableAncestors(el, into, visited) {
    for (let n = el; n && n !== document.documentElement && n !== document.body; n = n.parentElement) {
      if (n.nodeType !== 1) continue;
      if (visited) { if (visited.has(n)) return; visited.add(n); }
      if (n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1) {
        const cs = getComputedStyle(n);
        if (/(auto|scroll|overlay)/.test(cs.overflowY + cs.overflowX) && !into.has(n)) {
          into.set(n, { x: n.scrollLeft, y: n.scrollTop });
        }
      }
    }
  }

  // Mốc cuộn: window + mọi container cuộn chứa chữ / ảnh đã dịch. Container không chứa gì đã dịch thì bỏ qua.
  function makeBase(extraEls) {
    const els = new Map();
    const visited = new Set();
    const c = document.elementFromPoint(vw() / 2, vh() / 2);
    if (c) scrollableAncestors(c, els, visited);
    for (const e of extraEls || []) if (e) scrollableAncestors(e, els, visited);
    return { x: window.scrollX, y: window.scrollY, els };
  }

  // Thay chữ có thể làm trình duyệt chỉnh scroll (scroll anchoring) ngay khi tính bố cục:
  // ép bố cục rồi lấy lại mốc, để lần cuộn sau chỉ tính phần người dùng cuộn.
  function rebaseNow(ref) {
    void document.documentElement.getBoundingClientRect();
    ref.base.x = window.scrollX;
    ref.base.y = window.scrollY;
    for (const [el, p] of ref.base.els) { p.x = el.scrollLeft; p.y = el.scrollTop; }
  }

  function displacement(ref, target) {
    const b = ref.base;
    if (!target || target === document || target === window || target === document.documentElement ||
        target === document.scrollingElement || target === document.body) {
      return Math.max(Math.abs(window.scrollX - b.x), Math.abs(window.scrollY - b.y));
    }
    const p = target.nodeType === 1 ? b.els.get(target) : null;
    if (!p) return 0;                     // container không chứa gì đã dịch
    return Math.max(Math.abs(target.scrollLeft - p.x), Math.abs(target.scrollTop - p.y));
  }

  function onScroll(e) {
    const t = e.target;
    if (t === hostEl) return;
    scheduleReposition();
    // Chỉ cuộn do người dùng (wheel / chạm / phím / kéo thanh cuộn) mới kích hoạt tự dịch; trang tự cuộn thì bỏ qua.
    if (S().autoMode && !I.siteDisabled() && (pointerHeld || Date.now() - lastUserInput < USER_INPUT_MS)) {
      clearTimeout(autoTimer);
      autoTimer = setTimeout(onScrollIdle, AUTO_IDLE_MS);
    }
    if (job) {
      const d = displacement(job, t);
      // Cuộn tiếp khi đang dịch: huỷ (kết quả ảnh không còn khớp chỗ) trừ khi "Giữ khi cuộn" + bấm tay.
      if (d > DISMISS_PX && (job.trigger === 'auto' || !S().keepOnScroll)) {
        cancelJob();
        if (session && !S().keepOnScroll) dismiss();
        else finishIdleOrTranslated();
      }
    }
    if (session && !S().keepOnScroll && !peeking) {
      if (displacement(session, t) > DISMISS_PX) dismiss();
    }
  }

  function onScrollIdle() {
    if (!S().autoMode || I.siteDisabled() || I.getState() === 'working' || peeking) return;
    if (I.pm && I.pm.active) return;
    const now = Date.now();
    autoStamps = autoStamps.filter((t) => now - t < 60000);
    if (autoStamps.length >= AUTO_MAX_PER_MIN) return;
    if (session && !S().keepOnScroll) return;   // chưa cuộn đủ xa: bản dịch hiện tại vẫn đúng
    autoStamps.push(now);
    translateViewport('auto');
  }

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const big = w !== lastVW || Math.abs(h - lastVH) > 120;
    lastVW = w;
    lastVH = h;
    if (big && (session || job)) {
      cancelJob();
      dismiss();
    } else {
      scheduleReposition();
    }
  }

  function onKey(e) {
    if (e.key !== 'Escape') return;
    if (I.pm && I.pm.active) { I.userOff = true; I.pm.stop(true); return; }
    if (session || job) {
      cancelJob();
      dismiss();
    }
  }

  window.addEventListener('scroll', onScroll, { capture: true, passive: true });
  window.addEventListener('keydown', onKey, true);

  // Dấu hiệu "người dùng đang cuộn" chỉ cần khi bật tự dịch khi dừng cuộn.
  const markInput = (e) => { if (e.isTrusted) lastUserInput = Date.now(); };
  const onPointerDown = (e) => { if (e.isTrusted) { pointerHeld = true; lastUserInput = Date.now(); } };
  const onPointerUp = () => { pointerHeld = false; lastUserInput = Date.now(); };
  const INPUT_EVENTS = ['wheel', 'touchmove', 'keydown', 'mousedown'];
  function syncInputListeners(on) {
    if (on === inputBound) return;
    inputBound = on;
    const op = { capture: true, passive: true };
    const act = on ? 'addEventListener' : 'removeEventListener';
    for (const t of INPUT_EVENTS) window[act](t, markInput, op);
    window[act]('pointerdown', onPointerDown, op);
    for (const t of ['pointerup', 'pointercancel']) window[act](t, onPointerUp, op);
  }

  // ---------------------------------------------------------------- media trong khung nhìn
  function visibleRect(r) {
    const left = Math.max(0, r.left);
    const top = Math.max(0, r.top);
    const right = Math.min(vw(), r.right);
    const bottom = Math.min(vh(), r.bottom);
    if (right - left < MIN_MEDIA || bottom - top < MIN_MEDIA) return null;
    return { left, top, right, bottom };
  }

  function findMedia() {
    const out = [];
    const seen = new Set();
    const add = (el) => {
      if (seen.has(el) || hostEl.contains(el)) return;
      seen.add(el);
      const r = el.getBoundingClientRect();
      if (r.width < MIN_MEDIA || r.height < MIN_MEDIA) return;
      const v = visibleRect(r);
      if (!v) return;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || Number(cs.opacity) === 0) return;
      out.push({ el, rect: { left: r.left, top: r.top, width: r.width, height: r.height }, vis: v });
    };
    for (const el of document.querySelectorAll('img, canvas, video, svg, picture, embed')) {
      if (el.tagName === 'PICTURE') { const img = el.querySelector('img'); if (img) add(img); continue; }
      if (el.tagName.toLowerCase() === 'svg' && el.ownerSVGElement) continue;   // svg lồng
      add(el);
    }
    // background-image: lấy mẫu lưới điểm thay vì quét mọi phần tử.
    const W = vw();
    const H = vh();
    for (let i = 1; i <= 5; i++) {
      for (let j = 1; j <= 7; j++) {
        const stack = document.elementsFromPoint((W * i) / 6, (H * j) / 8);
        for (let k = 0; k < Math.min(stack.length, 8); k++) {
          const el = stack[k];
          if (seen.has(el) || el === document.documentElement || el === document.body) continue;
          const bg = getComputedStyle(el).backgroundImage;
          if (bg && bg !== 'none' && /url\(/.test(bg)) add(el);
        }
      }
    }
    return out;
  }

  // ---------------------------------------------------------------- text node
  function skipElement(el) {
    for (let n = el; n; n = n.parentElement) {
      if (n === hostEl) return true;
      if (SKIP_TAGS.has(n.tagName) || SKIP_TAGS.has(String(n.tagName).toUpperCase())) return true;
      if (n.isContentEditable) return true;
      if (n.getAttribute && (n.getAttribute('translate') === 'no' || n.classList.contains('notranslate'))) return true;
      if (n.tagName === 'BODY') return false;
    }
    return false;
  }

  /**
   * Thu các text node cần dịch.
   * opts: {nodeSet, up, down, max}  mở rộng vùng quét lên / xuống (px) và dùng tập nút đã thử riêng (chế độ cả trang);
   *       roots      chỉ quét trong các node này (text node hoặc phần tử) — dùng cho nội dung mới xuất hiện;
   *       skip(node, text)  loại thêm (vd. chữ ta vừa tự ghi).
   */
  function collectTexts(opts) {
    const o = opts || {};
    const W = vw();
    const H = vh();
    const target = S().target || 'vi';
    const handled = o.nodeSet || (session ? session.nodeSet : null);
    const up = o.up || 0;
    const down = o.down || 0;
    const maxN = o.max || MAX_NODES;
    const range = document.createRange();
    const out = [];
    const skipCache = new Map();
    const visit = (n) => {
      if (handled && handled.has(n)) return;
      const raw = n.data;
      const text = raw.trim();
      if ((text.length < 2 && !RE_CJK.test(text)) || !RE_LETTER.test(text)) return;  // 1 chữ Hán (和, 的) vẫn dịch
      if (target === 'vi' && RE_VI.test(text) && !RE_CJK.test(text)) return;       // đã là tiếng Việt
      if (o.skip && o.skip(n, text)) return;
      const parent = n.parentElement;
      if (!parent) return;
      let skip = skipCache.get(parent);
      if (skip === undefined) { skip = skipElement(parent); skipCache.set(parent, skip); }
      if (skip) return;
      range.selectNodeContents(n);
      let inView = false;
      for (const r of range.getClientRects()) {
        if (r.width > 0 && r.height > 0 && r.bottom > -up && r.top < H + down && r.right > 0 && r.left < W) { inView = true; break; }
      }
      if (!inView) return;
      const cs = getComputedStyle(parent);
      if (cs.visibility === 'hidden' || cs.display === 'none') return;
      const lead = raw.match(/^\s*/)[0];
      out.push({ node: n, original: raw, text, lead, trail: raw.slice(lead.length + text.length) });
    };
    const walk = (root) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n && out.length < maxN; n = walker.nextNode()) visit(n);
    };
    if (o.roots) {
      for (const r of o.roots) {
        if (out.length >= maxN) break;
        if (!r.isConnected) continue;
        if (r.nodeType === 3) visit(r);
        else if (r.nodeType === 1 && r !== hostEl) walk(r);
      }
    } else {
      walk(document.body || document.documentElement);
    }
    if (range.detach) range.detach();
    return out;
  }

  // ---------------------------------------------------------------- phiên chữ + huỷ / bỏ dịch
  function newTextSession() {
    return { texts: [], byNode: new Map(), nodeSet: new WeakSet(), fonts: null };
  }

  function cancelJob() {
    if (!job) return;
    const j = job;
    job = null;
    j.cancelled = true;
    for (const id of j.reqIds) send({ type: MSG.ABORT, reqId: id });
  }

  function finishIdleOrTranslated() {
    setState(session ? 'translated' : 'idle');
  }

  // Trả chữ gốc, chịu được việc trang tách (splitText) / gộp (normalize) / bọc lại text node đã dịch:
  // nút còn nguyên -> trả thẳng; nếu không, tìm chuỗi đã dịch trong các đoạn text-node liền kề dưới phần tử cha.
  function restoreTexts(s) {
    const missed = [];
    for (const t of s.texts) {
      if (t.node.data === t.translated) t.node.data = t.original;
      else missed.push(t);
    }
    for (const t of missed) restoreLoose(t);
    s.texts.length = 0;
    s.byNode.clear();
    s.nodeSet = new WeakSet();
    if (s.fonts) {
      for (const [el, f] of s.fonts) {
        if (el.getAttribute('style') === f.applied) {
          if (f.orig === null) el.removeAttribute('style'); else el.setAttribute('style', f.orig);
        } else if (f.v) el.style.setProperty('font-family', f.v, f.pr);   // trang đã sửa style: chỉ gỡ phần của mình
        else el.style.removeProperty('font-family');
      }
      s.fonts.clear();
    }
  }

  function restoreLoose(t) {
    const root = (t.node.isConnected && t.node.parentElement) || (t.parent && t.parent.isConnected ? t.parent : null);
    if (!root) return;
    const scan = (el) => {
      let run = [];
      const flush = () => {
        const cat = run.map((n) => n.data).join('');
        const i = run.length ? cat.indexOf(t.translated) : -1;
        if (i >= 0) {
          run[0].data = cat.slice(0, i) + t.original + cat.slice(i + t.translated.length);
          for (let k = 1; k < run.length; k++) run[k].data = '';
          return true;
        }
        run = [];
        return false;
      };
      for (let c = el.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) { run.push(c); continue; }
        if (flush()) return true;
        if (c.nodeType === 1 && scan(c)) return true;
      }
      return flush();
    };
    scan(root);
  }

  function dismiss() {
    cancelJob();
    if (peeking) { peeking = false; btn.classList.remove('peeking'); }
    if (session) restoreTexts(session);
    session = null;
    layer.textContent = '';
    layer.hidden = false;
    setState('idle');
  }

  // ---------------------------------------------------------------- dịch khung nhìn
  async function translateViewport(trigger) {
    if (I.siteDisabled()) return;
    I.mount();
    if (I.getState() === 'working') return;
    if (session && trigger !== 'auto') { dismiss(); return; }
    if (session && !S().keepOnScroll) dismiss();

    const doImage = !!S().imageMode;
    const doText = !!S().textMode;
    if (!doImage && !doText) {
      I.showTip('Đã tắt cả dịch ảnh lẫn dịch chữ — bật lại trong popup', 'err', 4000);
      return;
    }

    const media = doImage ? findMedia() : [];
    const texts = doText ? collectTexts() : [];
    if (!media.length && !texts.length) {
      if (trigger !== 'auto') I.showTip('Không thấy chữ hay ảnh cần dịch ở đây', '', 2200);
      return;
    }

    const myJob = { id: ++jobSeq, trigger, reqIds: [], cancelled: false,
      base: makeBase(media.map((m) => m.el).concat(texts.map((t) => t.node.parentElement))) };
    job = myJob;
    setState('working');

    // 1) Chụp màn hình trước khi thay chữ (ẩn nút + lớp phủ).
    let captureInfo = null;
    let captureErr = null;
    if (media.length) {
      const c = await captureViewport();
      if (c.ok) captureInfo = c; else captureErr = c;
      if (myJob.cancelled) { if (c.ok) send({ type: MSG.ABORT, captureId: c.captureId }); return; }
    }

    // 2) Gửi song song: OCR ảnh + dịch chữ.
    const tasks = [];
    if (captureInfo) {
      const reqId = `j${myJob.id}-img`;
      myJob.reqIds.push(reqId);
      tasks.push(send({ type: MSG.COMIC, captureId: captureInfo.captureId, reqId }).then((r) => ({ kind: 'img', r })));
    }
    if (texts.length) {
      tasks.push(translateTexts(myJob, texts).then((r) => ({ kind: 'text', r })));
    }
    const results = await Promise.all(tasks);
    if (myJob.cancelled || job !== myJob) return;
    job = null;

    // 3) Áp kết quả.
    const errors = [];
    if (captureErr) errors.push(captureErr);
    const s = session || Object.assign(newTextSession(), { blocks: [], base: myJob.base });
    let nText = 0;
    let nImg = 0;
    for (const { kind, r } of results) {
      if (!r.ok) { errors.push(r); continue; }
      if (kind === 'text') nText += applyTexts(s, r.items);
      else nImg += renderBlocks(s, r, media, captureInfo.cssWidth);
    }

    if (nText || nImg || s.texts.length || s.blocks.length) {
      session = s;
      rebaseNow(s);
      scheduleReposition();
      setState('translated');
      if (errors.length) I.showTip(partialMsg(errors), 'err', 4500);
      else if (!nText && !nImg && trigger !== 'auto') I.showTip('Không có chữ mới để dịch', '', 1800);
    } else if (errors.length) {
      setState('error', errorMsg(errors));
    } else {
      setState('idle');
      if (trigger !== 'auto') I.showTip(media.length ? 'Không nhận ra chữ trong ảnh' : 'Không có chữ cần dịch', '', 2200);
    }
  }

  function errorMsg(errors) {
    const e = errors.find((x) => x.code === 'no_server') || errors[0];
    return (e && e.error) || 'Lỗi không rõ';
  }

  function partialMsg(errors) {
    const m = errorMsg(errors);
    return m === ERR_NO_SERVER ? m : 'Dịch được một phần: ' + m;
  }

  async function captureViewport() {
    wrap.classList.add('capturing');
    await I.raf2();
    const cssWidth = window.innerWidth;
    const r = await send({ type: MSG.CAPTURE });
    wrap.classList.remove('capturing');
    return r.ok ? { ok: true, captureId: r.captureId, cssWidth } : r;
  }

  /** Dịch các text node đã thu (gom chữ trùng, chia lô, 2 lô song song). Trả {ok, items[+tr], detected} hoặc lỗi. */
  async function translateTexts(myJob, items) {
    const uniq = [];
    const index = new Map();
    for (const it of items) {
      if (!index.has(it.text)) { index.set(it.text, uniq.length); uniq.push(it.text); }
    }
    const batches = [];
    let cur = [];
    let chars = 0;
    for (const t of uniq) {
      if (cur.length && (cur.length >= BATCH_TEXTS || chars + t.length > BATCH_CHARS)) {
        batches.push(cur); cur = []; chars = 0;
      }
      cur.push(t); chars += t.length;
    }
    if (cur.length) batches.push(cur);

    const out = new Map();
    let firstErr = null;
    let detected = '';
    let next = 0;
    const worker = async () => {
      while (next < batches.length && !myJob.cancelled) {
        const b = batches[next];
        const reqId = `j${myJob.id}-t${next++}`;
        myJob.reqIds.push(reqId);
        const r = await send({ type: MSG.BATCH, texts: b, reqId });
        if (!r.ok) { firstErr = firstErr || r; if (r.code === 'no_server' || r.code === 'invalidated') return; continue; }
        if (!detected && r.detected && r.detected !== 'auto') detected = r.detected;
        b.forEach((t, i) => {
          const tr = r.translations[i];
          if (typeof tr === 'string' && tr.trim()) out.set(t, tr.trim().normalize('NFC'));
        });
      }
    };
    await Promise.all([worker(), worker()]);
    if (!out.size && firstErr) return firstErr;
    return { ok: true, detected, items: items.filter((it) => out.has(it.text)).map((it) => Object.assign({}, it, { tr: out.get(it.text) })) };
  }

  const NO_SPACE_TARGETS = new Set(['zh-CN', 'zh-TW', 'ja', 'ko', 'th']);
  const blockCache = new WeakMap();

  function blockOf(el) {
    let n = el;
    while (n && n !== document.body) {
      if (blockCache.has(n)) return blockCache.get(n);
      const d = getComputedStyle(n).display;
      if (!d.startsWith('inline') && d !== 'contents') break;
      n = n.parentElement;
    }
    const b = n || document.body;
    blockCache.set(el, b);
    return b;
  }

  // Text node kề bên trong cùng khối (chữ Trung/Nhật không có dấu cách giữa các node, tiếng Việt thì cần).
  function neighbourChar(node, dir) {
    const block = blockOf(node.parentElement);
    const w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    w.currentNode = node;
    for (let k = 0; k < 4; k++) {
      const m = dir < 0 ? w.previousNode() : w.nextNode();
      if (!m) return '';
      if (!m.data.length) continue;
      if (blockOf(m.parentElement) !== block) return '';
      return dir < 0 ? m.data[m.data.length - 1] : m.data[0];
    }
    return '';
  }

  function spacing(it) {
    let { lead, trail } = it;
    if (NO_SPACE_TARGETS.has(S().target) || !RE_CJK.test(it.text)) return [lead, trail];
    // Không chêm cách trước dấu đóng / phẩy, hay sau dấu mở của chính bản dịch.
    if (!lead && !/^[)\]}”’,.;:!?、。，）」』]/.test(it.tr) &&
        /[\p{L}\p{N})\]”"'’:;,.!?]/u.test(neighbourChar(it.node, -1))) lead = ' ';
    if (!trail && !/[(\[{“‘（「『]$/.test(it.tr) &&
        /[\p{L}\p{N}(\[“"‘]/u.test(neighbourChar(it.node, 1))) trail = ' ';
    return [lead, trail];
  }

  // Font Nhật/Trung của trang thường thiếu chữ Việt có dấu chồng (ầ, ế, ỗ…) -> dấu rơi lệch.
  // Đặt font có đủ glyph Việt lên trước font gốc cho phần tử chứa chữ đã dịch; trả lại khi bỏ dịch.
  const VI_FONTS = '"Segoe UI", "Noto Sans", Arial, ';
  function fontFix(s, el) {
    if (!el || S().target !== 'vi') return;
    if (!s.fonts) s.fonts = new Map();
    if (s.fonts.has(el)) return;
    const f = { v: el.style.getPropertyValue('font-family'), pr: el.style.getPropertyPriority('font-family'),
      orig: el.getAttribute('style'), applied: null };
    s.fonts.set(el, f);
    el.style.setProperty('font-family', VI_FONTS + getComputedStyle(el).fontFamily, 'important');
    f.applied = el.getAttribute('style');
  }

  /** Ghi bản dịch vào text node. Nút đã dịch rồi bị trang trả về chữ gốc thì dịch lại (giữ MỘT mục khôi phục / nút). */
  function applyTexts(s, items) {
    let n = 0;
    for (const it of items) {
      if (it.node.data !== it.original || !it.node.isConnected) continue;  // trang đã đổi chữ này
      if (it.tr === it.text) continue;
      const [lead, trail] = spacing(it);
      const translated = lead + it.tr + trail;
      it.node.data = translated;
      fontFix(s, it.node.parentElement);
      const old = s.byNode.get(it.node);
      if (old) { old.original = it.original; old.translated = translated; } else {
        const entry = { node: it.node, original: it.original, translated, parent: it.node.parentElement };
        s.texts.push(entry);
        s.byNode.set(it.node, entry);
      }
      s.nodeSet.add(it.node);
      n++;
    }
    return n;
  }

  // ---------------------------------------------------------------- lớp phủ ảnh (viewport)
  function renderBlocks(s, r, media, cssWidth) {
    const blocks = Array.isArray(r.blocks) ? r.blocks : [];
    if (!blocks.length || !r.width) return 0;
    const scale = r.width / cssWidth;           // = devicePixelRatio (gồm cả zoom trang)
    let n = 0;
    for (const b of blocks) {
      const p = parseBlock(b);
      if (!p) continue;
      const x = p.x / scale;
      const y = p.y / scale;
      const w = p.w / scale;
      const h = p.h / scale;
      const m = pickMedia(media, x, y, w, h);
      if (!m) continue;                           // chữ ngoài ảnh: phần text DOM lo
      const offX = x - m.rect.left;
      const offY = y - m.rect.top;
      if (s.blocks.some((o) => o.anchor === m.el && overlap(o, offX, offY, w, h) > 0.5)) continue;
      const box = document.createElement('div');
      box.className = 'box';
      box.textContent = p.tr;                     // không bao giờ innerHTML
      box.title = p.text.trim();
      box.addEventListener('click', (e) => { e.stopPropagation(); box.classList.toggle('peek'); });
      const wd = widen(w, h, p.vertical);
      const item = { anchor: m.el, offX, offY, w, h, box, lw: wd.w, lox: offX + wd.dx };
      layer.appendChild(box);
      fitBox(box, item.lw, h);
      positionBox(item);
      s.blocks.push(item);
      n++;
    }
    return n;
  }

  function overlap(o, x, y, w, h) {
    const ix = Math.max(0, Math.min(o.offX + o.w, x + w) - Math.max(o.offX, x));
    const iy = Math.max(0, Math.min(o.offY + o.h, y + h) - Math.max(o.offY, y));
    return (ix * iy) / Math.max(1, Math.min(o.w * o.h, w * h));
  }

  function pickMedia(media, x, y, w, h) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    let best = null;
    let bestScore = 0;
    for (const m of media) {
      const v = m.vis;
      const ix = Math.max(0, Math.min(v.right, x + w) - Math.max(v.left, x));
      const iy = Math.max(0, Math.min(v.bottom, y + h) - Math.max(v.top, y));
      const frac = (ix * iy) / Math.max(1, w * h);
      const centerIn = cx >= v.left - 4 && cx <= v.right + 4 && cy >= v.top - 4 && cy <= v.bottom + 4;
      if (!centerIn && frac < 0.4) continue;
      // Ưu tiên phần tử nhỏ nhất chứa khối (ảnh nằm trong khung có background).
      const score = frac + (centerIn ? 1 : 0) + 1 / Math.max(1, m.rect.width * m.rect.height);
      if (score > bestScore) { best = m; bestScore = score; }
    }
    return best;
  }

  function positionBox(item) {
    const r = item.anchor.getBoundingClientRect();
    if (!item.anchor.isConnected || (r.width === 0 && r.height === 0)) { item.box.hidden = true; return; }
    item.box.hidden = false;
    item.box.style.left = (r.left + item.lox) + 'px';
    item.box.style.top = (r.top + item.offY) + 'px';
  }

  function scheduleReposition() {
    if (rafPending || !session || !session.blocks.length) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      if (session) for (const b of session.blocks) positionBox(b);
    });
  }

  // ---------------------------------------------------------------- peek (giữ nút)
  function startPeek() {
    if (!session || peeking) return;
    peeking = true;
    btn.classList.add('peeking');
    for (const t of session.texts) if (t.node.data === t.translated) t.node.data = t.original;
    layer.hidden = true;
  }

  function endPeek() {
    if (!peeking) return;
    peeking = false;
    btn.classList.remove('peeking');
    if (session) {
      for (const t of session.texts) if (t.node.data === t.original) t.node.data = t.translated;
      rebaseNow(session);
    }
    layer.hidden = false;
  }

  // ---------------------------------------------------------------- giao diện cho boot.js
  const eng = {
    tap() {
      const pm = I.pm;
      if (pm && pm.active) { I.userOff = true; pm.stop(true); return; }
      if (I.getState() === 'working') { cancelJob(); finishIdleOrTranslated(); return; }
      if (session) { dismiss(); return; }
      if (pm && S().tapMode !== 'viewport') { I.userOff = false; pm.start(); return; }
      translateViewport('tap');
    },
    trigger() {                       // Alt+T / menu chuột phải / popup
      const pm = I.pm;
      if (pm && pm.active) { I.userOff = true; pm.stop(true); return; }
      if (I.getState() === 'working') return;
      if (!session && pm && S().tapMode !== 'viewport') { I.userOff = false; pm.start(); return; }
      translateViewport('command');
    },
    autoStart(resume) {               // "Dịch web" tự bật (hoặc tiếp tục dịch tay của trang trước)
      const pm = I.pm;
      if (pm && !pm.active) pm.start(resume ? { resume: true } : { auto: true });
    },
    onSettings(s, fromToggle) {
      hostEl.style.setProperty('--tas-op', String(s.opacity));
      layer.style.setProperty('--tas-op', String(s.opacity));
      syncInputListeners(!!s.autoMode);
      if (!s.autoMode) clearTimeout(autoTimer);
      if (I.pm) I.pm.onSettings(s);
      if (fromToggle && s.autoMode && !session && I.getState() !== 'working') translateViewport('auto');
    },
    onResize,
    hide() {                          // trang vừa bị tắt extension
      if (I.pm && I.pm.active) I.pm.stop(true);
      cancelJob();
      if (session) dismiss();
    },
    canPeek: () => !!session || !!(I.pm && I.pm.active),
    peek(on) {
      if (I.pm && I.pm.active) { I.pm.peek(on); return; }
      if (on) startPeek(); else endPeek();
    },
  };

  Object.assign(I, { parseBlock, widen, fitBox, newTextSession, collectTexts, applyTexts, translateTexts, restoreTexts,
    captureViewport, eng });
  syncInputListeners(!!S().autoMode);

  const H = globalThis.__TAS_HARNESS__;
  if (H && H.api) {
    Object.defineProperties(H.api, {
      layer: { get: () => layer, configurable: true },
      session: { get: () => session, configurable: true },
      job: { get: () => job, configurable: true },
    });
    H.api.translate = (t) => translateViewport(t || 'tap');
    H.api.dismiss = dismiss;
    H.api.toggleAuto = () => I.toggleAuto();
  }
})();
