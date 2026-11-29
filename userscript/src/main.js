/* TranslaterArtSup mobile — dịch chữ trên trang, dịch ảnh truyện (OCR trong trình duyệt), điều khiển. */
const SK_NOSPACE = new Set(['zh', 'zh-CN', 'zh-TW', 'ja']);
const RE_LETTER = /\p{L}/u;
const RE_CJK = /[぀-ヿ㐀-鿿가-힯豈-﫿]/;
const RE_VI = /[ơưđĩũạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'CODE', 'PRE', 'KBD', 'SAMP', 'VAR', 'SVG', 'MATH',
  'IFRAME', 'OBJECT', 'TEMPLATE', 'CANVAS', 'VIDEO', 'AUDIO']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Dịch chữ: không cookie (anonymous) để Google/Microsoft không gắn chữ với tài khoản đang đăng nhập; không gửi Referer.
const Tr = createTranslator({ http: (o) => gmHttp(Object.assign({ anonymous: true }, o)), loadData, loadText });

// ===================================================================== bộ nhớ dịch chữ
const MEM_MAX = 6000;
const TCache = {
  mem: new Map(),
  key(t) { const s = Settings.v; return hash53(`${s.engine}|${s.target}|${s.glossary}|${t}`); },
  async get(texts) {
    const out = new Array(texts.length);
    await Promise.all(texts.map(async (t, i) => {
      const k = this.key(t);
      let v = this.mem.get(k);
      if (v === undefined) {
        const r = await IDB.get('txt', k);
        v = typeof r === 'string' ? r : (r && typeof r.t === 'string' ? r.t : undefined);   // bản cũ lưu chuỗi trần
        if (v !== undefined) { this.memSet(k, v); IDB.touch('txt', k, r); }   // LRU thật: lần dùng cuối
      }
      out[i] = v;
    }));
    return out;
  },
  memSet(k, v) {
    this.mem.delete(k); this.mem.set(k, v);                         // LRU: mục mới ở cuối
    while (this.mem.size > MEM_MAX) this.mem.delete(this.mem.keys().next().value);
  },
  put(pairs) {
    const rows = [], ts = Date.now();
    for (const [t, tr] of pairs) { const k = this.key(t); this.memSet(k, tr); rows.push([k, { t: tr, ts }]); }
    return IDB.setMany('txt', rows);
  },
  clearMem() { this.mem.clear(); },
};

function trOpts(extra) {
  const s = Settings.v;
  return Object.assign({ target: s.target, engine: s.engine, glossary: s.glossary, source: s.source || 'auto', autoNames: true }, extra || {});
}

// ===================================================================== chữ trên trang
const TextTr = (() => {
  const entries = new Map();          // node -> {original, translated, parent}
  let attempted = new WeakSet();
  let fonts = new Map();
  let mo = null;
  let pend = new Set();
  let flushTimer = 0;
  let epoch = 0;
  let running = false;
  let backoff = 0;
  let active = false;
  let peeking = false;
  let queued = new Set(), wantFull = false, retryTimer = 0, retryPass = 0, failed = 0;   // failed: số nút chữ của lô lỗi chưa dịch lại được
  const blockCache = new WeakMap();
  const hiddenBy = new Map();         // phần tử cha đang ẩn/không có khung -> các node chữ chờ hiện (IntersectionObserver, không quét định kỳ)
  const hideCount = new WeakMap();
  let io = null, moreTimer = 0;
  const churn = new WeakMap();
  const own = (n) => { const e = entries.get(n); return !!e && n.data === e.translated; };

  function skipEl(el, cache) {
    for (let n = el; n; n = n.parentElement) {
      if (cache.has(n)) return cache.get(n);
      if (n === UI.host) return true;
      if (SKIP_TAGS.has(String(n.tagName).toUpperCase()) || n.isContentEditable) return true;
      if (n.getAttribute && (n.getAttribute('translate') === 'no' || n.classList.contains('notranslate'))) return true;
      if (n.tagName === 'BODY') break;
    }
    return false;
  }

  function watchHidden(n, parent) {
    if (!io) return;
    const c = (hideCount.get(n) || 0) + 1; hideCount.set(n, c);
    if (c > 3) return;
    let set = hiddenBy.get(parent);
    if (!set) { set = new Set(); hiddenBy.set(parent, set); io.observe(parent); }
    if (set.size < 60) set.add(n);
  }
  function onIntersect(entries) {
    let any = false;
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const set = hiddenBy.get(e.target);
      if (!set) continue;
      hiddenBy.delete(e.target); io.unobserve(e.target);
      for (const n of set) if (n.isConnected && !own(n) && pend.size < 300) { pend.add(n); any = true; }
    }
    if (any) schedFlush();
  }

  function collect(roots, max) {
    const H = window.innerHeight;
    const range = document.createRange();
    const out = [];
    const cache = new Map();
    const tgt = Settings.v.target;
    const visit = (n) => {
      if (attempted.has(n) || own(n)) return;
      const raw = n.data;
      const text = raw.trim();
      if ((text.length < 2 && !RE_CJK.test(text)) || !RE_LETTER.test(text)) return;
      if (tgt === 'vi' && RE_VI.test(text) && !RE_CJK.test(text)) return;
      const parent = n.parentElement;
      if (!parent) return;
      let sk = cache.get(parent);
      if (sk === undefined) { sk = skipEl(parent, cache); cache.set(parent, sk); }
      if (sk) return;
      range.selectNodeContents(n);
      const rs = range.getClientRects();
      if (!rs.length) { watchHidden(n, parent); return; }
      const r = rs[0];
      if (r.width <= 0 || r.height <= 0) { watchHidden(n, parent); return; }
      const cs = getComputedStyle(parent);
      if (cs.visibility === 'hidden' || cs.display === 'none') { watchHidden(n, parent); return; }
      const lead = raw.match(/^\s*/)[0];
      const mid = r.top + r.height / 2;
      const dist = mid < 0 ? -mid * 1.6 : (mid > H ? mid - H : 0);   // gần khung nhìn trước; phía trên xa hơn một chút
      out.push({ node: n, original: raw, text, lead, trail: raw.slice(lead.length + text.length), dist });
    };
    const walk = (root) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n && out.length < max; n = w.nextNode()) visit(n);
    };
    for (const r of roots) {
      if (out.length >= max) break;
      if (!r.isConnected) continue;
      if (r.nodeType === 3) visit(r); else if (r.nodeType === 1 && r !== UI.host) walk(r);
    }
    out.sort((a, b) => a.dist - b.dist);
    return out;
  }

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
  function spacing(it, tr) {
    let { lead, trail } = it;
    if (SK_NOSPACE.has(Settings.v.target) || !RE_CJK.test(it.text)) return [lead, trail];
    if (!lead && !/^[)\]}”’,.;:!?、。，）」』]/.test(tr) && /[\p{L}\p{N})\]”"'’:;,.!?]/u.test(neighbourChar(it.node, -1))) lead = ' ';
    if (!trail && !/[(\[{“‘（「『]$/.test(tr) && /[\p{L}\p{N}(\[“"‘]/u.test(neighbourChar(it.node, 1))) trail = ' ';
    return [lead, trail];
  }
  // Font Nhật/Trung của trang hay thiếu glyph Việt chồng dấu -> đặt font đủ glyph lên trước.
  function fontFix(el) {
    if (!el || Settings.v.target !== 'vi' || fonts.has(el)) return;
    const f = { orig: el.getAttribute('style'), applied: null };
    fonts.set(el, f);
    el.style.setProperty('font-family', '"Noto Sans", Roboto, "Segoe UI", Arial, ' + getComputedStyle(el).fontFamily, 'important');
    f.applied = el.getAttribute('style');
  }

  function apply(items) {
    let n = 0;
    for (const it of items) {
      if (it.node.data !== it.original || !it.node.isConnected || !it.tr || it.tr === it.text) continue;
      const [lead, trail] = spacing(it, it.tr);
      const translated = lead + it.tr + trail;
      it.node.data = translated;
      fontFix(it.node.parentElement);
      entries.set(it.node, { original: it.original, translated, parent: it.node.parentElement });
      n++;
    }
    return n;
  }

  async function translateBatch(items) {
    const uniq = [...new Set(items.map((i) => i.text))];
    const cached = await TCache.get(uniq);
    const map = new Map();
    const miss = [];
    uniq.forEach((t, i) => { if (cached[i] !== undefined) map.set(t, cached[i]); else miss.push(t); });
    if (miss.length) {
      const res = await Tr.translateLines(miss, trOpts());
      const pairs = [];
      miss.forEach((t, i) => { map.set(t, res[i]); if (res[i] && !Tr.stillSource(t, res[i])) pairs.push([t, res[i]]); });   // còn nguyên văn nguồn: không cache
      TCache.put(pairs);
    }
    for (const it of items) it.tr = map.get(it.text) || '';
    return items;
  }

  /** Quét + dịch. roots: danh sách node cần xét (mặc định cả body). Gần khung nhìn trước, rồi cả trang.
   *  Mỗi lô kiểm `live()` (còn bật + cùng đời epoch) trước khi gửi và trước khi áp dụng: dừng / ẩn là dừng gửi ngay. */
  async function tick(roots) {
    if (!active || peeking) return;
    if (running) {            // đang chạy: ghi nhớ phần cần quét, chạy tiếp ngay khi xong (không mất DOM mới)
      if (roots && queued.size < 300) for (const r of roots) queued.add(r); else wantFull = true;
      return;
    }
    if (Date.now() < backoff) return;
    if (Ctl.autoStarted && Ctl.passwordVisible()) { Ctl.stop(false); return; }   // trang đăng nhập hiện ra sau khi đã tự dịch
    running = true;
    const my = epoch;
    const live = () => active && my === epoch;
    let ok = true;
    try {
      for (let round = 0; round < 8 && live(); round++) {
        const found = collect(roots || [document.body || document.documentElement], 500);
        if (!found.length) break;
        UI.setTitle('Đang dịch chữ trên trang…');
        let batch = [], chars = 0;
        const flush = async () => {
          if (!batch.length) return;
          const cur = batch; batch = []; chars = 0;
          if (!live()) return;
          for (const f of cur) attempted.add(f.node);
          let err = null;
          for (let attempt = 0; attempt < 3 && live(); attempt++) {     // lỗi mạng / 429: thử lại 3 lần (chờ 1,5 s rồi 4 s)
            try { await translateBatch(cur); err = null; break; } catch (e) { err = e; if (attempt < 2) await sleep(attempt === 0 ? 1500 : 4000); }
          }
          if (!live()) return;                                          // đã dừng giữa chừng: không báo lỗi, không áp dụng
          if (err) {
            for (const f of cur) attempted.delete(f.node);              // đánh dấu CHƯA dịch: lượt quét sau (bấm lại / DOM đổi / hẹn giờ) thử lại
            failed += cur.length; ok = false;
            backoff = Date.now() + 12000;
            Ctl.onError('Không dịch được chữ: ' + (err.message || err));
            if (retryPass < 3 && !retryTimer) { retryPass++; retryTimer = setTimeout(() => { retryTimer = 0; tick(null); }, 12500 + Math.random() * 2500); }
            throw err;
          }
          apply(cur);
        };
        for (const f of found) {
          if (!live()) break;
          if (batch.length >= 50 || chars + f.text.length > 4500) await flush();
          if (!live()) break;
          batch.push(f); chars += f.text.length;
        }
        if (live()) await flush();
        if (roots) break;
        if (round === 7 && live() && !moreTimer) moreTimer = setTimeout(() => { moreTimer = 0; tick(null); }, 1200);   // trang dài: tiếp tục phần còn lại
        await sleep(60);
      }
      if (ok && live() && !roots) { failed = 0; retryPass = 0; }
    } catch (e) { /* đã báo */ } finally {
      running = false;
      if (active && my !== epoch) setTimeout(() => tick(null), 0);       // tắt rồi bật lại (Hoàn tác / bấm 2 lần) lúc lô còn chạy: quét lại toàn bộ
      else if (active && (queued.size || wantFull)) { const r = wantFull ? null : [...queued]; queued = new Set(); wantFull = false; setTimeout(() => tick(r), 50); }
      Ctl.refresh();
    }
  }

  function onMutations(recs) {
    if (peeking) return;
    for (const r of recs) {
      if (r.type === 'characterData') {
        const n = r.target;
        if (own(n)) continue;
        attempted.delete(n);
        const c = (churn.get(n) || 0) + 1; churn.set(n, c);
        if (c <= 5) pend.add(n);
      } else if (r.type === 'childList') {
        for (const a of r.addedNodes) if ((a.nodeType === 1 || a.nodeType === 3) && a !== UI.host && pend.size < 300) pend.add(a);
      }
    }
    schedFlush();
  }
  function schedFlush() {
    if (!flushTimer && pend.size) flushTimer = setTimeout(() => {
      flushTimer = 0;
      const roots = [...pend]; pend = new Set();
      tick(failed > 0 ? null : roots);     // còn nút lỗi: quét cả trang để thử lại luôn
    }, 450);
  }

  function restoreAll() {
    for (const [node, e] of entries) {
      if (node.data === e.translated) node.data = e.original;
    }
    entries.clear();
    for (const [el, f] of fonts) {
      if (el.getAttribute('style') === f.applied) { if (f.orig === null) el.removeAttribute('style'); else el.setAttribute('style', f.orig); }
      else el.style.removeProperty('font-family');
    }
    fonts.clear();
    attempted = new WeakSet();
    queued = new Set(); wantFull = false;
  }

  return {
    get active() { return active; },
    get count() { return entries.size; },
    get busy() { return running || pend.size > 0; },
    get failed() { return failed; },
    get peeking() { return peeking; },
    start() {
      if (active) return;
      active = true; epoch++; backoff = 0; peeking = false; failed = 0; retryPass = 0;
      mo = new MutationObserver(onMutations);
      mo.observe(document.body || document.documentElement, { childList: true, subtree: true, characterData: true });
      if (typeof IntersectionObserver === 'function') io = new IntersectionObserver(onIntersect, { rootMargin: '300px 0px' });
      tick(null);
    },
    stop() {
      active = false; epoch++; peeking = false; failed = 0;
      if (mo) mo.disconnect(); mo = null;
      clearTimeout(flushTimer); flushTimer = 0; clearTimeout(moreTimer); moreTimer = 0; clearTimeout(retryTimer); retryTimer = 0; pend = new Set();
      if (io) io.disconnect(); io = null; hiddenBy.clear();
      restoreAll();
    },
    peek(on) {
      peeking = on;
      for (const [node, e] of entries) {
        if (on) { if (node.data === e.translated) node.data = e.original; } else if (node.data === e.original) node.data = e.translated;
      }
      if (!on && active) setTimeout(() => tick(null), 250);     // DOM đổi lúc đang xem bản gốc: dịch bù
    },
    tick,
    resetCache() { attempted = new WeakSet(); },
  };
})();

// ===================================================================== ảnh truyện
const IMG_SLICE = 1600, IMG_OVERLAP = 120, OCR_MAX_W = 1100, MIN_W = 200, MIN_H = 150;
const LAZY_SRC = ['data-src', 'data-original', 'data-lazy-src', 'data-actualsrc', 'data-url', 'data-echo', 'data-lazy', 'data-hi-res-src'];
const LAZY_SET = ['data-srcset', 'data-lazy-srcset'];
const BAD_RE = /(^|[\s_-])(avatar|logo|icon|emoji|sprite|advert|ads?|banner|badge|profile|favicon)([\s_-]|$)/i;

function imageSize(u8) {   // [w,h] từ đầu file PNG / JPEG / GIF / WebP, hoặc null
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.length > 24 && u8[0] === 0x89 && u8[1] === 0x50) return [dv.getUint32(16), dv.getUint32(20)];
  if (u8.length > 10 && u8[0] === 0x47 && u8[1] === 0x49) return [dv.getUint16(6, true), dv.getUint16(8, true)];
  if (u8.length > 30 && u8[0] === 0x52 && u8[8] === 0x57) {
    const t = String.fromCharCode(u8[12], u8[13], u8[14], u8[15]);
    if (t === 'VP8X') return [1 + (u8[24] | (u8[25] << 8) | (u8[26] << 16)), 1 + (u8[27] | (u8[28] << 8) | (u8[29] << 16))];
    if (t === 'VP8L') { const b = dv.getUint32(21, true); return [1 + (b & 0x3fff), 1 + ((b >> 14) & 0x3fff)]; }
    if (t === 'VP8 ') return [dv.getUint16(26, true) & 0x3fff, dv.getUint16(28, true) & 0x3fff];
  }
  if (u8.length > 32 && u8[4] === 0x66 && u8[5] === 0x74 && u8[6] === 0x79 && u8[7] === 0x70) {   // ISO-BMFF (AVIF / HEIF): hộp 'ispe'
    for (let i = 8; i + 20 < u8.length; i++) {
      if (u8[i] === 0x69 && u8[i + 1] === 0x73 && u8[i + 2] === 0x70 && u8[i + 3] === 0x65) { const w = dv.getUint32(i + 8), hh = dv.getUint32(i + 12); if (w > 0 && hh > 0) return [w, hh]; }
    }
  }
  if (u8[0] === 0xff && u8[1] === 0xd8) {
    let i = 2;
    while (i + 9 < u8.length) {
      if (u8[i] !== 0xff) { i++; continue; }
      const m = u8[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [dv.getUint16(i + 7), dv.getUint16(i + 5)];
      i += 2 + dv.getUint16(i + 2);
    }
  }
  return null;
}

const abs = (u) => { try { return new URL(u, location.href).href; } catch (e) { return ''; } };
function bestOfSrcset(v) {
  let best = '', bw = -1;
  for (const part of String(v).split(/\s*,\s+|,$/)) {
    const p = part.trim().split(/\s+/);
    if (!p[0]) continue;
    const w = parseFloat(p[1]) || 1;
    if (w > bw) { bw = w; best = p[0]; }
  }
  return best;
}
const okScheme = (u) => /^https?:/i.test(u) || /^blob:/i.test(u) || /^data:image\//i.test(u);
function imgSrc(img) {
  if (img.currentSrc && img.complete && img.naturalWidth >= 32) return abs(img.currentSrc);
  for (const a of LAZY_SET) { const v = img.getAttribute(a); if (v) { const u = abs(bestOfSrcset(v)); if (okScheme(u)) return u; } }
  for (const a of LAZY_SRC) { const v = img.getAttribute(a); if (v && !/^data:image\/(gif|svg)/i.test(v)) { const u = abs(v.trim()); if (okScheme(u)) return u; } }
  const ss = img.getAttribute('srcset');
  if (ss) { const u = abs(bestOfSrcset(ss)); if (okScheme(u)) return u; }
  const src = img.getAttribute('src') || '';
  if (src && !(src.startsWith('data:') && src.length < 600)) { const u = abs(src); if (okScheme(u)) return u; }
  return '';
}
function visibleOk(el) {
  if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) !== 0;
}

async function loadImageBlob(src) {
  if (/^(blob|data):/i.test(src)) { const r = await fetch(src); return r.blob(); }
  // Không gửi AVIF (không đọc được kích thước -> phải giải mã cả ảnh). Referer chỉ là gốc trang (không lộ đường dẫn / query).
  const headers = { Accept: 'image/webp,image/apng,image/jpeg,image/png,image/*;q=0.8,*/*;q=0.5', Referer: location.origin + '/' };
  let sameOrigin = false;
  try { sameOrigin = new URL(src).origin === location.origin; } catch (e) { /* bỏ qua */ }
  if (sameOrigin) {
    try { const r = await fetch(src, { credentials: 'include' }); if (r.ok) return await r.blob(); } catch (e) { /* thử GM */ }
  }
  let lastErr = null;
  for (const rt of ['arraybuffer', 'blob']) {
    try {
      const r = await gmHttp({ url: src, headers, rt, timeout: 45000 });
      if (r.status !== 200) { lastErr = new Error('HTTP ' + r.status); if (r.status >= 400 && r.status < 500) break; continue; }
      const v = r.response;
      const type = (r.type || '').split(';')[0] || 'image/jpeg';
      if (isBlob(v)) return v.type ? v : new Blob([v], { type });
      const ab = toArrayBuffer(v);
      if (ab) return new Blob([ab], { type });
      lastErr = new Error('không nhận được dữ liệu ảnh');
    } catch (e) { lastErr = e; }
  }
  try { const r = await fetch(src, { credentials: 'include' }); if (r.ok) return await r.blob(); } catch (e) { /* bỏ qua */ }
  throw lastErr || new Error('không tải được ảnh');
}

const FULL_PX_CAP = 12e6;   // bitmap giữ lại tối đa ~48 MB RGBA
class Slicer {
  constructor(blob) { this.blob = blob; this.full = null; this.sf = 1; this.W = 0; this.H = 0; }
  /** Giải mã cả ảnh, thu nhỏ ngay khi giải mã (createImageBitmap resize) nếu quá lớn / rộng hơn mức OCR cần. */
  async makeFull() {
    const W = this.W, H = this.H;
    const sf = Math.min(1, OCR_MAX_W / W, Math.sqrt(FULL_PX_CAP / Math.max(1, W * H)));
    let bmp = null;
    if (sf < 0.999) {
      try { bmp = await createImageBitmap(this.blob, { resizeWidth: Math.max(8, Math.round(W * sf)), resizeHeight: Math.max(8, Math.round(H * sf)), resizeQuality: 'high' }); } catch (e) { bmp = null; }
    }
    if (!bmp) bmp = await createImageBitmap(this.blob);
    this.sf = bmp.width / W;
    return bmp;
  }
  async init() {
    const head = new Uint8Array(await this.blob.slice(0, 65536).arrayBuffer());
    let sz = imageSize(head);
    if (!sz) {   // định dạng lạ: giải mã một lần để biết kích thước; ảnh quá lớn thì giải mã lại ở cỡ nhỏ
      const b = await createImageBitmap(this.blob);
      sz = [b.width, b.height];
      this.W = sz[0]; this.H = sz[1];
      if (b.width * b.height > FULL_PX_CAP || b.width > OCR_MAX_W) { b.close && b.close(); this.full = await this.makeFull(); } else { this.full = b; this.sf = 1; }
    }
    [this.W, this.H] = sz;
    if (!(this.W > 0 && this.H > 0)) throw new Error('ảnh không đọc được');
    return this;
  }
  /** Cắt hàng [sy, sy+sh) rộng hết ảnh, thu nhỏ theo `scale` -> {rgba, w, h}. */
  async slice(sy, sh, scale) {
    const ow = Math.max(8, Math.round(this.W * scale)), oh = Math.max(8, Math.round(sh * scale));
    let bmp = null, own = false;
    try {
      if (this.full) { bmp = this.full; } else { bmp = await createImageBitmap(this.blob, 0, sy, this.W, sh); own = true; }
    } catch (e) {
      if (!this.full) this.full = await this.makeFull();
      bmp = this.full; own = false;
    }
    const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(ow, oh) : Object.assign(document.createElement('canvas'), { width: ow, height: oh });
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, ow, oh);
    if (own) g.drawImage(bmp, 0, 0, bmp.width, bmp.height, 0, 0, ow, oh);
    else { const f = this.sf; g.drawImage(bmp, 0, sy * f, this.W * f, sh * f, 0, 0, ow, oh); }
    if (own && bmp.close) bmp.close();
    const d = g.getImageData(0, 0, ow, oh);
    return { rgba: d.data, w: ow, h: oh };
  }
  /** Nhả bitmap đã giải mã (giữ blob; lần cắt sau giải mã lại). */
  release() { if (this.full && this.full.close) this.full.close(); this.full = null; this.sf = 1; }
  close() { this.release(); }
}

const Imgs = (() => {
  const items = new Map();      // element -> item
  const results = new Map();    // key -> blocks (xong hẳn)
  let active = false, epoch = 0, running = false, pausedUntil = 0;
  let layerHost = null, layerRoot = null, layerWrap = null, styleEl = null;
  let ro = null, io = null, mo = null, scanTimer = 0, posTimer = 0, rafId = 0, retryTimer = 0;
  let lastOcr = '';             // model OCR vừa cho kết quả tốt (ch | ko): chỉ là GỢI Ý model thử trước; mỗi lát vẫn tự kiểm lại
  const pageHint = () => (/[가-힯]/.test((document.body && document.body.innerText || '').slice(0, 4000)) ? 'ko' : '');
  const RES_MAX = 300;          // kết quả ảnh giữ trong bộ nhớ (LRU)
  const resSet = (k, v) => { results.delete(k); results.set(k, v); while (results.size > RES_MAX) results.delete(results.keys().next().value); };
  const persistable = (src) => !/^(blob|data):/i.test(src);   // blob:/data: đổi mỗi lần tải trang -> không lưu IDB

  function ensureLayer() {
    if (layerHost) return;
    layerHost = document.createElement('div');
    layerHost.setAttribute('data-tas', 'layer');
    layerHost.style.cssText = 'all:initial;position:absolute;left:0;top:0;width:0;height:0;overflow:visible;z-index:2147483000;pointer-events:none;';
    layerRoot = layerHost.attachShadow({ mode: 'closed' });
    styleEl = h('style', { text: `
      .img { position: absolute; overflow: hidden; pointer-events: none; }
      .box { position: absolute; box-sizing: border-box; display: flex; align-items: center; justify-content: center; text-align: center; padding: 1px 3px;
        border-radius: 7px; overflow: hidden; background: rgba(255,255,255,var(--op,.96)); color: #111; line-height: 1.15; overflow-wrap: anywhere; white-space: pre-wrap;
        font-family: "Noto Sans", Roboto, "Segoe UI", system-ui, Arial, sans-serif; font-weight: 600; box-shadow: 0 0 0 1px rgba(0,0,0,.08); }
      .bd { position: absolute; left: 6px; top: 6px; min-width: 12px; height: 12px; border-radius: 6px; background: rgba(120,120,128,.6); opacity: .85; }
      .bd.run { background: transparent; border: 2px solid #2563eb; border-top-color: transparent; width: 14px; height: 14px; animation: sp .8s linear infinite; }
      .bd.done { display: none; }
      .bd.err { width: 24px; height: 24px; background: #dc2626; color: #fff; font: 700 15px/24px system-ui, sans-serif; text-align: center; pointer-events: auto; border-radius: 12px; opacity: 1; }
      @keyframes sp { to { transform: rotate(360deg); } }
      .hide { visibility: hidden; }` });
    layerWrap = h('div', {});
    layerRoot.append(styleEl, layerWrap);
    (document.documentElement).append(layerHost);
    layerWrap.style.setProperty('--op', String(Settings.v.opacity));
  }

  const keyOf = (it) => `${it.src.startsWith('data:') ? 'data:' + it.src.length + ':' + it.src.slice(-40) : it.src}|${Settings.v.target}|${Settings.v.engine}|${Settings.v.ocrLang}|${Settings.v.glossary}`;

  // ------------------------------------------------------------ quét ảnh
  function scan() {
    const found = [];
    for (const img of document.images) {
      const r = img.getBoundingClientRect();
      if (r.width < MIN_W || r.height < MIN_H || BAD_RE.test(`${img.className || ''} ${img.id || ''} ${img.getAttribute('alt') || ''}`) || !visibleOk(img)) continue;
      const src = imgSrc(img);
      if (src) found.push({ el: img, src, w: r.width });
    }
    const big = found.filter((c) => c.w >= 280).map((c) => c.w).sort((a, b) => a - b);
    const list = big.length >= 3 ? found.filter((c) => c.w >= big[big.length >> 1] * 0.4) : found;
    const seen = new Set();
    for (const c of list) {
      seen.add(c.el);
      let it = items.get(c.el);
      if (it && it.src !== c.src) { dropItem(it); it = null; }
      if (!it) {
        it = { el: c.el, src: c.src, status: 'idle', all: [], done: [], cont: null, badge: null, boxes: [], lw: -1, lh: -1, W: 0, H: 0, blob: null, slicer: null, err: '', retryAt: 0, fails: 0, step: 0 };
        it.key = keyOf(it);
        items.set(c.el, it);
        if (ro) ro.observe(c.el);
        if (io) io.observe(c.el);
        const hit = results.get(it.key);
        if (hit) { it.all = hit.blocks.map((b) => Object.assign({}, b)); it.W = hit.W; it.H = hit.H; it.status = 'done'; render(it); }
      }
    }
    for (const [el, it] of items) if (!seen.has(el) && !el.isConnected) dropItem(it);
  }

  function dropItem(it) {
    items.delete(it.el);
    if (ro) ro.unobserve(it.el);
    if (io) io.unobserve(it.el);
    if (it.cont) it.cont.remove();
    if (it.slicer) it.slicer.close();
  }

  // ------------------------------------------------------------ ưu tiên
  function rectOf(it) { return it.el.getBoundingClientRect(); }
  function prio(it, r) {
    const H = window.innerHeight;
    if (r.bottom > 0 && r.top < H) return 0 + Math.max(0, r.top) / 10000;
    if (r.top >= H) return 1 + (r.top - H) / 100000;
    return 2 + (-r.bottom) / 100000;
  }
  function pickNext() {
    let best = null, bp = 1e9;
    const now = Date.now();
    for (const it of items.values()) {
      if (it.status === 'done' || it.status === 'running' || (it.status === 'error' && it.retryAt > now)) continue;
      const p = prio(it, rectOf(it));
      if (p < bp) { bp = p; best = it; }
    }
    return best;
  }

  // ------------------------------------------------------------ xử lý
  async function ensureSource(it) {
    if (it.slicer) return;
    const base = keyOf(it);
    const hint = await IDB.get('img', 's:' + hash53(base));     // kích thước đã biết -> tra cache khỏi tải lại ảnh
    if (hint && hint.W) {
      const k = base + '|' + hint.W + 'x' + hint.H;
      let hit = results.get(k);
      const fromDb = !hit;
      if (!hit) hit = await IDB.get('img', 'k:' + hash53(k));
      if (hit && Array.isArray(hit.blocks)) {
        if (fromDb) { IDB.touch('img', 'k:' + hash53(k), hit); IDB.touch('img', 's:' + hash53(base), hint); }   // LRU thật
        it.key = k; it.W = hit.W; it.H = hit.H; it.all = hit.blocks.map((b) => Object.assign({}, b)); it.status = 'done'; it.done = [[0, it.H]];
        resSet(k, hit);
        return;
      }
    }
    if (!it.blob) it.blob = await loadImageBlob(it.src);
    it.slicer = await new Slicer(it.blob).init();
    it.W = it.slicer.W; it.H = it.slicer.H;
    it.key = base + '|' + it.W + 'x' + it.H;
  }

  function viewOf(it) {
    const r = rectOf(it);
    if (!(r.bottom > 0 && r.top < window.innerHeight) || r.height < 1) return null;
    const k = it.H / r.height;
    return [Math.max(0, -r.top) * k, Math.min(r.height, window.innerHeight - r.top) * k];
  }

  function releaseItem(it) { if (it.slicer) { try { it.slicer.close(); } catch (e) { /* bỏ qua */ } it.slicer = null; } it.blob = null; }

  /** Chỉ giữ MỘT bitmap đã giải mã (ảnh đang xử lý): ảnh khác dở dang nhả bitmap để không đầy RAM. */
  function releaseOthers(cur) {
    for (const o of items.values()) if (o !== cur && o.slicer) o.slicer.release();
  }

  async function step(it) {
    const my = epoch;
    const stale = () => !active || my !== epoch;
    const bail = () => { releaseItem(it); if (it.status === 'running') it.status = 'idle'; };     // đã dừng: nhả ảnh đã giải mã + blob
    it.status = 'running'; paint(it);
    try {
      releaseOthers(it);
      await ensureSource(it);
      if (stale()) { bail(); return; }
      if (it.status === 'done') { render(it); return; }
      const scale = Math.min(1, OCR_MAX_W / it.W);
      const sliceH = Math.max(400, Math.round(IMG_SLICE / scale));
      const plan = TASSlices.planWork(it.H, sliceH, Math.round(IMG_OVERLAP / scale), it.done, viewOf(it));
      if (!plan.length) { await translateBlocks(it); finish(it); return; }
      const s = plan[0];
      const { rgba, w, h } = await it.slicer.slice(s.y, s.h, scale);
      if (stale()) { bail(); return; }
      const forced = Settings.v.ocrLang;
      const auto = forced === 'auto';
      const t0 = Date.now();
      const res = await Ocr.run(rgba, w, h, forced, Settings.v.maxSide, auto ? (lastOcr || pageHint()) : '');
      it.ocrMs = (it.ocrMs || 0) + (Date.now() - t0);
      (it.sl = it.sl || []).push({ w, h, det: res.ms.det, rec: res.ms.rec, wall: Date.now() - t0, used: res.used, avg: res.avg });
      (it.langs = it.langs || []).push(res.used);
      if (stale()) { bail(); return; }
      if (auto && res.blocks.length >= 2 && res.avg >= 0.8) lastOcr = res.used;
      const src = forced === 'ja' ? 'ja' : forced === 'zh' ? 'zh' : forced === 'ko' ? 'ko' : forced === 'en' ? 'en' : 'auto';
      const nb = res.blocks.map((b) => ({
        text: b.text, vertical: b.vertical, score: b.score, src,
        bbox: [b.bbox[0] / scale, s.y + b.bbox[1] / scale, b.bbox[2] / scale, b.bbox[3] / scale],
      }));
      TASSlices.mergeBlocks(it.all, nb);
      it.done.push([s.y, s.y + s.h]);
      await translateBlocks(it);
      if (stale()) { bail(); return; }
      it.step++;
      it.fails = 0;
      const left = TASSlices.planWork(it.H, sliceH, Math.round(IMG_OVERLAP / scale), it.done, null);
      if (!left.length) finish(it); else { it.status = 'idle'; render(it); }
    } catch (e) {
      if (stale()) { bail(); return; }                // lỗi do đã huỷ (dừng / ẩn): không tính là ảnh lỗi
      console.warn('[TAS] ảnh lỗi', it.src, e);
      it.fails = (it.fails || 0) + 1;
      it.status = 'error'; it.err = (e && e.message) || String(e);
      // tự thử lại tối đa 2 lần (chờ 6 s rồi 25 s); sau đó chờ người dùng bấm vào dấu đỏ
      it.retryAt = it.fails <= 2 ? Date.now() + (it.fails === 1 ? 6000 : 25000) : Infinity;
      if (it.fails > 2) Ctl.onError('Ảnh lỗi: ' + it.err);
      scheduleRetry();
    }
    paint(it); Ctl.refresh();
  }

  function scheduleRetry() {
    clearTimeout(retryTimer); retryTimer = 0;
    let at = Infinity;
    for (const it of items.values()) if (it.status === 'error' && it.retryAt < at) at = it.retryAt;
    if (at !== Infinity && active) retryTimer = setTimeout(() => { retryTimer = 0; pump(); }, Math.max(100, at - Date.now() + 50));
  }

  async function translateBlocks(it) {
    const todo = it.all.filter((b) => b.tr === undefined);
    if (!todo.length) { render(it); return; }
    const texts = todo.map((b) => b.text.replace(/\s*\n\s*/g, b.vertical ? '' : ' ').trim());
    const cached = await TCache.get(texts);
    const need = [];
    todo.forEach((b, i) => { if (cached[i] !== undefined) b.tr = cached[i]; else need.push(i); });
    if (need.length) {
      try {
        const first = todo[need[0]];
        const res = await Tr.translateLines(need.map((i) => texts[i]), trOpts({ source: first.src }));
        const pairs = [];
        need.forEach((i, k) => { todo[i].tr = res[k] || ''; if (res[k] && !Tr.stillSource(texts[i], res[k])) pairs.push([texts[i], res[k]]); });
        TCache.put(pairs);
      } catch (e) {
        pausedUntil = Date.now() + 10000;
        Ctl.onError('Không dịch được: ' + (e.message || e));
        throw e;
      }
    }
    render(it);
  }

  function finish(it) {
    it.status = 'done';
    it.all = it.all.filter(keepBlock);
    const rec = { W: it.W, H: it.H, blocks: it.all.map((b) => ({ text: b.text, tr: b.tr, bbox: b.bbox, vertical: b.vertical, score: b.score })), ts: Date.now() };
    resSet(it.key, rec);
    if (persistable(it.src)) {
      IDB.set('img', 'k:' + hash53(it.key), rec);
      IDB.set('img', 's:' + hash53(keyOf(it)), { W: it.W, H: it.H, ts: rec.ts });
    }
    if (it.slicer) { it.slicer.close(); it.slicer = null; }
    it.blob = null;
    render(it);
  }

  function keepBlock(b) {
    const tr = typeof b.tr === 'string' ? b.tr.trim() : '';
    if (!tr || b.score < 0.5) return false;
    if (tr.replace(/\s+/g, '') === String(b.text || '').replace(/\s+/g, '')) return false;
    return b.bbox[2] > 2 && b.bbox[3] > 2;
  }

  async function pump() {
    if (running || !active || Date.now() < pausedUntil) return;
    running = true;
    try {
      for (let n = 0; n < 1000 && active; n++) {
        if (Date.now() < pausedUntil) { await sleep(pausedUntil - Date.now()); }
        const it = pickNext();
        if (!it) break;
        await step(it);
        await sleep(0);
      }
    } finally { running = false; scheduleRetry(); Ctl.refresh(); }
  }

  // ------------------------------------------------------------ vẽ
  function ensureCont(it) {
    if (it.cont || !active) return;
    ensureLayer();
    it.cont = h('div', { class: 'img', style: 'display:none' });
    it.badge = h('div', { class: 'bd' });
    it.badge.addEventListener('click', (e) => { e.stopPropagation(); if (it.status === 'error') { it.status = 'idle'; it.err = ''; it.fails = 0; it.retryAt = 0; paint(it); pausedUntil = 0; pump(); } });
    it.cont.append(it.badge);
    layerWrap.append(it.cont);
  }
  function paint(it) {
    ensureCont(it);
    if (!it.badge) return;
    const dead = it.status === 'error' && it.fails > 2;     // còn đang tự thử lại thì chưa hiện dấu đỏ
    const c = it.status === 'running' ? 'run' : dead ? 'err' : it.status === 'done' ? 'done' : '';
    it.badge.className = 'bd ' + c;
    it.badge.textContent = dead ? '!' : '';
    it.badge.title = dead ? (it.err || 'Lỗi') + ' — bấm để thử lại' : '';
  }
  function render(it) {
    ensureCont(it);
    if (!it.cont) return;
    for (const b of it.boxes) b.div.remove();
    it.boxes = [];
    for (const b of it.all.filter(keepBlock)) {
      const div = h('div', { class: 'box', text: b.tr.trim().normalize('NFC') });
      it.cont.append(div);
      it.boxes.push({ div, b });
    }
    it.lw = -1;
    paint(it);
    schedPos();
  }
  const widen = (w, hgt, vertical) => {
    if (!(vertical || w < 56)) return { w, dx: 0 };
    const nw = Math.min(Math.max(w * 2.4, 72), Math.max(w, 200), Math.max(w, hgt * 1.2));
    return { w: nw, dx: -(nw - w) / 2 };
  };
  function fitBox(div, w, hh) {
    div.style.width = w + 'px'; div.style.height = hh + 'px'; div.style.minHeight = '';
    const len = Math.max(1, div.textContent.length);
    let fs = Math.floor(Math.min(24, Math.max(8, Math.sqrt((w * hh) / len) * 0.95)));
    div.style.fontSize = fs + 'px';
    const fits = () => div.scrollHeight <= div.clientHeight + 1 && div.scrollWidth <= div.clientWidth + 1;
    while (fs > 8 && !fits()) { fs -= 1; div.style.fontSize = fs + 'px'; }
    if (!fits()) { div.style.height = 'auto'; div.style.minHeight = hh + 'px'; }
  }
  function reposition() {
    rafId = 0;
    if (!active || !layerHost) return;
    const H = window.innerHeight, Wd = window.innerWidth;
    const o = layerHost.getBoundingClientRect();     // gốc toạ độ của lớp phủ (tuyệt đối theo tài liệu)
    for (const it of items.values()) {
      if (!it.cont) continue;
      const r = rectOf(it);
      const far = r.bottom < -H || r.top > 2 * H || r.right < -50 || r.left > Wd + 50;
      if (far || !it.el.isConnected || r.width < 1 || r.height < 1) { if (it.cont.style.display !== 'none') it.cont.style.display = 'none'; continue; }
      if (it.boxes.length === 0 && it.status === 'done') { it.cont.style.display = 'none'; continue; }
      it.cont.style.display = '';
      it.cont.style.left = (r.left - o.left) + 'px';
      it.cont.style.top = (r.top - o.top) + 'px';
      if (Math.abs(r.width - it.lw) > 0.5 || Math.abs(r.height - it.lh) > 0.5) {
        it.lw = r.width; it.lh = r.height;
        it.cont.style.width = r.width + 'px'; it.cont.style.height = r.height + 'px';
        for (const { div, b } of it.boxes) {
          let fw = b.bbox[2] / it.W * r.width, fh = b.bbox[3] / it.H * r.height;
          const pad = Math.min(8, 0.12 * Math.min(fw, fh));      // phủ rộng hơn khung OCR một chút (che hết nét chữ gốc)
          const wd = widen(fw + 2 * pad, fh + 2 * pad, b.vertical);
          div.style.left = (b.bbox[0] / it.W * r.width - pad + wd.dx) + 'px';
          div.style.top = (b.bbox[1] / it.H * r.height - pad) + 'px';
          fitBox(div, wd.w, fh + 2 * pad);
        }
      }
    }
  }
  function schedPos() { if (!rafId && active) rafId = requestAnimationFrame(reposition); }
  function rescan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => { if (!active) return; scan(); schedPos(); pump(); Ctl.refresh(); }, 300);
  }

  function counts() {
    let total = 0, done = 0, run = 0, err = 0;
    for (const it of items.values()) { total++; if (it.status === 'done') done++; else if (it.status === 'error' && it.fails > 2) err++; else if (it.status === 'running') run++; }
    return { total, done, run, err, queued: total - done - run - err };
  }

  return {
    get active() { return active; },
    counts,
    get items() { return items; },
    start() {
      if (active) return;
      active = true; epoch++; pausedUntil = 0;
      ensureLayer();
      layerWrap.classList.remove('hide');
      layerWrap.style.setProperty('--op', String(Settings.v.opacity));
      ro = new ResizeObserver(schedPos);
      // Không quét định kỳ: MutationObserver (đổi DOM / src), sự kiện load của ảnh, IntersectionObserver (ảnh lười tải vào gần khung nhìn), cuộn.
      mo = new MutationObserver(rescan);
      mo.observe(document.body || document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset', 'data-src', 'data-srcset', 'data-original', 'data-lazy-src'] });
      if (typeof IntersectionObserver === 'function') io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) rescan(); }, { rootMargin: '150% 0px' });
      document.addEventListener('load', rescan, true);
      window.addEventListener('scroll', this.onScroll, { passive: true });
      window.addEventListener('resize', schedPos);
      scan();
      for (const it of items.values()) { ensureCont(it); if (ro) ro.observe(it.el); if (io) io.observe(it.el); if (it.status === 'done' || it.all.length) render(it); }
      schedPos(); pump();
    },
    onScroll() { clearTimeout(posTimer); posTimer = setTimeout(() => { schedPos(); rescan(); }, 120); },
    kick() { pump(); },
    stop() {
      active = false; epoch++;
      clearTimeout(scanTimer); clearTimeout(posTimer); clearTimeout(retryTimer); retryTimer = 0;
      if (mo) mo.disconnect(); mo = null;
      if (ro) ro.disconnect(); ro = null;
      if (io) io.disconnect(); io = null;
      document.removeEventListener('load', rescan, true);
      window.removeEventListener('scroll', this.onScroll);
      window.removeEventListener('resize', schedPos);
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      // nhả hết: ảnh đã giải mã, blob, lớp phủ khỏi DOM (kết quả đã đọc vẫn giữ trong it.all -> bật lại là vẽ lại ngay)
      for (const it of items.values()) { if (it.status === 'running') it.status = 'idle'; releaseItem(it); it.cont = null; it.badge = null; it.boxes = []; it.lw = -1; }
      if (layerHost) layerHost.remove();
      layerHost = layerRoot = layerWrap = styleEl = null;
    },
    resume() { if (layerHost) layerHost.style.display = ''; },
    get hasLayer() { return !!layerHost && layerHost.isConnected; },
    peek(on) { if (layerWrap) layerWrap.classList.toggle('hide', on); },
    setOpacity(v) { if (layerWrap) layerWrap.style.setProperty('--op', String(v)); },
    sweep() { return Promise.all([IDB.sweep('img', 3000, 200 * 1024 * 1024), IDB.sweep('txt', 20000, 40 * 1024 * 1024), IDB.sweepVersions()]); },
    reset() {   // đổi cài đặt dịch: bỏ kết quả cũ
      for (const it of [...items.values()]) dropItem(it);
      items.clear(); results.clear(); lastOcr = '';
    },
    async clearCache() { results.clear(); await IDB.clear('img'); },
    fitProbe: fitBox,
  };
})();

// ===================================================================== điều khiển
function registerMenu(label, fn) {
  try {
    if (typeof GM !== 'undefined' && GM && typeof GM.registerMenuCommand === 'function') GM.registerMenuCommand(label, fn);
    else if (typeof GM_registerMenuCommand === 'function') GM_registerMenuCommand(label, fn);
  } catch (e) { /* trình quản lý không hỗ trợ menu */ }
}

const Ctl = (() => {
  let active = false, imagesOn = false, userOff = false, errAt = 0, autoDeciding = false, dismissed = false, wasOn = false, wasImgs = false, wasAuto = false, autoStarted = false;
  const SITE = location.hostname;
  const OFF_KEY = 'tas:off:' + SITE;

  function sample() {
    let s = '';
    const w = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
    let seen = 0;
    for (let n = w.nextNode(); n && s.length < 1500 && seen < 800; n = w.nextNode(), seen++) {
      const t = n.data.trim();
      if (t.length < 2 || /^(SCRIPT|STYLE|NOSCRIPT|CODE|PRE|TEXTAREA|TEMPLATE)$/.test(n.parentElement ? n.parentElement.tagName : '')) continue;
      s += t + ' ';
    }
    return s;
  }
  function pageLang() {
    const html = (document.documentElement.lang || '').toLowerCase();
    const s = sample();
    const c = (re) => (s.match(re) || []).length;
    const kana = c(/[぀-ヿ]/g), han = c(/[㐀-鿿]/g), hangul = c(/[가-힯]/g), cyr = c(/[Ѐ-ӿ]/g), thai = c(/[฀-๿]/g);
    const latin = c(/[A-Za-zÀ-ɏḀ-ỿ]/g), vi = c(/[ơưđĩũạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/gi);
    const letters = kana + han + hangul + cyr + thai + latin;
    if (letters < 30) return { code: html.slice(0, 2), small: true };
    const sh = (n) => n / letters;
    if (sh(kana) > 0.08) return { code: 'ja' };
    if (sh(hangul) > 0.3) return { code: 'ko' };
    if (sh(han) > 0.3) return { code: 'zh' };
    if (sh(cyr) > 0.3) return { code: 'ru' };
    if (sh(thai) > 0.3) return { code: 'th' };
    if (latin && vi / latin >= 0.02) return { code: 'vi' };
    return { code: html.slice(0, 2) || 'en' };
  }
  function passwordVisible() {
    for (const el of document.querySelectorAll('input[type="password"], input[autocomplete="one-time-code"]')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return true;
    }
    return false;
  }
  const sameLang = (a, b) => String(a).slice(0, 2).toLowerCase() === String(b).slice(0, 2).toLowerCase();

  function refresh() {
    if (!active) { UI.setState('idle'); UI.setTitle('Bấm: dịch trang · Giữ: xem bản gốc'); return; }
    const c = Imgs.counts();
    const working = TextTr.busy || (imagesOn && (c.run + c.queued > 0));
    const label = imagesOn && c.total ? `${c.done}/${c.total}` : '';
    const errNote = c.err ? ` (${c.err} ảnh lỗi — bấm dấu đỏ để thử lại)` : '';
    const textErr = TextTr.failed > 0;                          // còn chữ chưa dịch được (lỗi mạng...): chấm đỏ tới khi dịch bù xong
    const showErr = textErr || Date.now() - errAt < 4000;
    UI.setState(showErr ? 'error' : working ? 'working' : 'translated', showErr ? '!' : label);
    UI.setTitle(textErr ? `Còn ${TextTr.failed} đoạn chữ chưa dịch được — sẽ tự thử lại; tắt rồi bật nút để thử ngay.` : imagesOn ? `Dịch web: ${c.done}/${c.total} ảnh${errNote}. Bấm để tắt.` : 'Đã dịch chữ trang. Bấm để tắt.');
    UI.setInfo({ mode: Ocr.mode === 'worker' ? 'Web Worker' : Ocr.mode === 'main' ? 'luồng chính' : '', engine: Settings.v.engine });
  }

  function onError(msg) { errAt = Date.now(); UI.toast(msg, 4500); refresh(); setTimeout(refresh, 4200); }

  async function start(opts) {
    if (active) { if (opts.images && !imagesOn) startImages(); return; }
    active = true; imagesOn = false; userOff = false; autoStarted = !!opts.auto;
    try { sessionStorage.removeItem(OFF_KEY); } catch (e) { /* bỏ qua */ }
    TextTr.start();
    if (opts.images) startImages();
    refresh();
  }
  function startImages() {
    imagesOn = true;
    Ocr.setStatus((m) => UI.status(m));      // khe riêng: không đè thông báo / nút Hoàn tác
    Imgs.resume(); Imgs.start();
    refresh();
  }
  /** hard: ẩn nút (dismiss) -> dừng luôn worker OCR (dựng lại khi cần). Dừng thường chỉ huỷ việc đang tải / chờ. */
  function stop(byUser, hard) {
    if (!active) return;
    active = false; imagesOn = false;
    TextTr.stop(); Imgs.stop(); Ocr.abort(!!hard); UI.status('');
    autoStarted = false;
    if (byUser) { userOff = true; try { sessionStorage.setItem(OFF_KEY, '1'); } catch (e) { /* bỏ qua */ } }
    UI.toast('', 1);
    refresh();
  }

  async function autoDecide(retry) {
    const s = Settings.v;
    if (dismissed || autoDeciding || active || userOff || !s.webTranslate || autoExcluded(SITE)) return;
    try { if (sessionStorage.getItem(OFF_KEY) === '1') { userOff = true; return; } } catch (e) { /* bỏ qua */ }
    if (document.hidden) { document.addEventListener('visibilitychange', () => autoDecide(0), { once: true }); return; }
    if (passwordVisible()) return;
    const r = pageLang();
    if (r.code && sameLang(r.code, s.target)) return;
    if (r.small) { if ((retry || 0) < 3) setTimeout(() => autoDecide((retry || 0) + 1), [1500, 3000, 6000][retry || 0]); return; }
    autoDeciding = true;
    try { await start({ images: !!s.autoImages, auto: true }); } finally { autoDeciding = false; }
  }

  /** Kéo nút vào ⓧ: tắt dịch (trả y hệt), ẩn nút + bánh răng, dừng tự dịch tới khi tải lại / Hoàn tác / menu. */
  function dismiss() {
    if (dismissed) return;
    wasOn = active; wasImgs = imagesOn; wasAuto = autoStarted;
    if (active) stop(false, true);              // false: không ghi cờ "người dùng tắt" vào sessionStorage — tải lại là có nút lại
    dismissed = true; userOff = true;
    UI.closeSheet(); UI.setHidden(true); UI.status('');
    UI.toastAction('Đã ẩn nút dịch — tải lại trang để hiện lại', 'Hoàn tác', () => reshow(true), 3000);
  }
  function reshow(retranslate) {
    if (!dismissed) return false;
    dismissed = false; userOff = false;
    try { sessionStorage.removeItem(OFF_KEY); } catch (e) { /* bỏ qua */ }
    UI.toast('', 1); UI.setHidden(false);
    if (retranslate && wasOn) start({ images: wasImgs, auto: wasAuto });
    wasOn = false; wasAuto = false;
    refresh();
    return true;
  }
  /** Menu userscript "Dịch trang này": hiện nút (nếu đang ẩn) rồi bật dịch. */
  function translateNow() {
    reshow(false);
    if (!active) start({ images: Settings.v.imageMode });
  }

  async function init() {
    await Settings.load();
    if (window.top !== window.self) return;                     // không chạy trong iframe
    UI.mount();
    UI.on({
      dismiss,
      tap() { if (active) stop(true); else start({ images: Settings.v.imageMode }); },
      peek(on) { TextTr.peek(on); Imgs.peek(on); },
      imagesNow() { start({ images: true }); },
      async clear() {
        TCache.clearMem(); await IDB.clear('txt'); await Imgs.clearCache();
        if (active) { TextTr.stop(); Imgs.reset(); TextTr.start(); if (imagesOn) Imgs.start(); }
        return 'Đã xoá bộ nhớ dịch';
      },
    });
    Settings.onChange((s, prev) => {
      if (dismissed) return;
      if (s.target !== prev.target || s.engine !== prev.engine || s.glossary !== prev.glossary || s.ocrLang !== prev.ocrLang) {
        if (active) { const im = imagesOn, au = autoStarted; stop(false); Imgs.reset(); start({ images: im, auto: au }); }
      }
      if (s.webTranslate && !prev.webTranslate) autoDecide(0);
      if (s.opacity !== prev.opacity) Imgs.setOpacity(s.opacity);
      if (!s.webTranslate && active && autoStarted) stop(false);
    });
    registerMenu('Hiện nút dịch', () => { reshow(false); });
    registerMenu('Dịch trang này', translateNow);
    refresh();
    autoDecide(0);
    let last = location.href;
    const urlChanged = () => { if (location.href !== last) { last = location.href; if (active) { stop(false); Imgs.reset(); } setTimeout(() => autoDecide(0), 800); } };
    window.addEventListener('popstate', urlChanged); window.addEventListener('hashchange', urlChanged);
    if (typeof navigation !== 'undefined' && navigation.addEventListener) navigation.addEventListener('navigatesuccess', urlChanged);
    else setInterval(() => { if (!document.hidden) urlChanged(); }, 1500);   // trình duyệt chưa có Navigation API: đường dẫn SPA đổi bằng pushState
    setTimeout(() => { Imgs.sweep().catch(() => {}); }, 20000);                // dọn cache IndexedDB (giới hạn 3000 ảnh / 200 MB)
  }

  return { init, start, stop, dismiss, reshow, translateNow, passwordVisible, get autoStarted() { return autoStarted; }, get dismissed() { return dismissed; }, refresh, onError, get active() { return active; }, get imagesOn() { return imagesOn; } };
})();

if (typeof window !== 'undefined') {
  /*TEST*/
  // Chỉ có trong bản test (build.mjs --test): lộ trạng thái cho harness. Bản phát hành bị cắt khối này.
  if (window.__TAS_HARNESS__) window.__TAS_HARNESS__.api = { Ctl, Imgs, TextTr, Settings, Ocr, Tr, UI, IDB, TASSlices, TCache, Core: { loadData, cachedGet, sha256Hex, gmHttp } };
  /*/TEST*/
  const go = () => Ctl.init().catch((e) => console.error('[TAS] init', e));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true }); else go();
}
