/* TranslaterArtSup mobile — hạ tầng: GM wrapper, cài đặt, IndexedDB, tải model / dữ liệu từ CDN, OCR host (Web Worker -> luồng chính). */
const TAS_VERSION = '0.1.5';
const TAS_TEST = false;       // build.mjs --test đổi thành true (cho phép nguồn http://127.0.0.1 + móc kiểm thử)
const UPDATE_URL = 'https://raw.githubusercontent.com/DanhBoo/translaterartsup-public/main/userscript/translaterartsup.user.js';
// Repo công khai. Giữ @main (SHA commit của kho công khai khác kho riêng); file model/dữ liệu gắn thêm ?v=<phiên bản> để bust cache. Đổi tay: Cài đặt > Nâng cao > Nguồn (chỉ https://).
const CDN_BASE_DEFAULT = 'https://cdn.jsdelivr.net/gh/DanhBoo/translaterartsup-public@main/userscript/';
const ORT_BASE_DEFAULT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
const DATA_VERSION = 'd1';
const MODEL_VERSION = 'm1';
// SHA-256 của onnxruntime-web@1.22.0/dist/ort-wasm-simd-threaded.wasm: kiểm trước khi dùng (nguồn ortBase bị thay / mirror hỏng thì từ chối).
const ORT_WASM_SHA256 = '71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4';

// Không tự dịch các trang này (luôn áp dụng cho chế độ tự động; bấm nút tay vẫn dùng được). Danh sách riêng của người dùng nằm ở Settings.v.excludeSites.
const BUILTIN_EXCLUDE = ['mail.google.com', 'accounts.google.com', 'docs.google.com', 'drive.google.com', 'myaccount.google.com', '*.bank',
  'vietcombank.com.vn', 'techcombank.com.vn', 'mbbank.com.vn', 'tpb.vn', 'vpbank.com.vn', 'acb.com.vn', 'bidv.com.vn', 'vietinbank.vn',
  'momo.vn', 'zalopay.vn', 'paypal.com', 'stripe.com', 'outlook.live.com', 'outlook.office.com', 'outlook.office365.com', 'mail.yahoo.com',
  'proton.me', 'protonmail.com', 'web.whatsapp.com', 'messenger.com', 'discord.com', 'app.slack.com', 'web.telegram.org',
  'localhost', '*.local', '*.lan', '*.internal', '*.home.arpa'];
const isPrivateHost = (host) => {
  host = String(host || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (host === '::1' || /^f[cd][0-9a-f]{2}:/.test(host) || /^fe80:/.test(host)) return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const a = +m[1], b = +m[2];
  return a === 10 || a === 127 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254) || a === 0;
};
/** Nguồn model/dữ liệu chỉ nhận https:// (bản test thêm http://127.0.0.1). Sai -> trả '' (dùng mặc định). */
function safeBase(b) {
  b = String(b || '').trim();
  if (/^https:\/\/[^\s/]+/i.test(b)) return b;
  if (TAS_TEST && /^http:\/\/127\.0\.0\.1(:\d+)?\//.test(b)) return b;
  return '';
}

const DEFAULTS = {
  source: 'auto',              // ngôn ngữ nguồn của chữ trang; 'auto' = tự phát hiện
  target: 'vi',
  engine: 'google',
  ocrLang: 'auto',
  webTranslate: true,          // tự dịch chữ trang không phải ngôn ngữ đích
  autoImages: false,           // tự dịch cả ảnh khi tự dịch (nặng: tải model ~25 MB lần đầu)
  imageMode: true,             // bấm nút = dịch cả ảnh truyện
  glossary: '',
  opacity: 0.96,
  maxSide: 1280,               // cạnh dài lớn nhất đưa vào bộ phát hiện chữ
  noWorker: false,             // true: chạy OCR trên luồng chính (khi Web Worker bị trang chặn)
  storeModels: false,          // true: lưu model vào IndexedDB của TRANG NÀY (mỗi trang một bản ~30 MB; mặc định dựa vào cache HTTP của trình duyệt)
  excludeBuiltin: true,        // false: tắt danh sách loại trừ có sẵn (chỉ để kiểm thử)
  cdnBase: '',
  ortBase: '',
  excludeSites: [],            // danh sách riêng của người dùng (thêm vào BUILTIN_EXCLUDE)
};

// ------------------------------------------------------------------ GM
const GMX = (() => {
  const g = typeof GM !== 'undefined' ? GM : null;
  const legacy = {
    xhr: typeof GM_xmlhttpRequest === 'function' ? GM_xmlhttpRequest : null,
    get: typeof GM_getValue === 'function' ? GM_getValue : null,
    set: typeof GM_setValue === 'function' ? GM_setValue : null,
  };
  const xhr = (g && typeof g.xmlHttpRequest === 'function') ? (d) => g.xmlHttpRequest(d) : legacy.xhr;
  return {
    xhr,
    async get(k, d) {
      try {
        if (g && g.getValue) return await g.getValue(k, d);
        if (legacy.get) return legacy.get(k, d);
      } catch (e) { /* rơi xuống localStorage */ }
      try { const v = localStorage.getItem('tas:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    async set(k, v) {
      try {
        if (g && g.setValue) return await g.setValue(k, v);
        if (legacy.set) return legacy.set(k, v);
      } catch (e) { /* rơi xuống localStorage */ }
      try { localStorage.setItem('tas:' + k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ }
    },
  };
})();

function parseHeaders(s) {
  const o = {};
  String(s || '').split(/\r?\n/).forEach((l) => { const i = l.indexOf(':'); if (i > 0) o[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim(); });
  return o;
}

const tagOf = (v) => Object.prototype.toString.call(v);
/** ArrayBuffer có thể đến từ "realm" khác (iOS Userscripts / Firefox Xray) -> không dùng instanceof. */
function toArrayBuffer(v) {
  if (!v || typeof v !== 'object') return null;
  const t = tagOf(v);
  if (t === '[object ArrayBuffer]') return v;
  if (ArrayBuffer.isView(v) || (typeof v.byteLength === 'number' && v.buffer && tagOf(v.buffer) === '[object ArrayBuffer]')) return v.buffer.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
  return null;
}
const isBlob = (v) => !!v && typeof v === 'object' && /^\[object (Blob|File)\]$/.test(tagOf(v));

/** Gọi mạng qua GM.xmlHttpRequest (bỏ qua CORS). rt: '' | 'arraybuffer' | 'blob'. Trả {status, text, response, type, headers, url}.
 *  Có đồng hồ canh riêng (timeout + 5 s): trình quản lý không gọi lại thì vẫn thoát, hàng đợi không treo. */
function gmHttp(o) {
  return new Promise((resolve, reject) => {
    let settled = false, req = null, wd = 0;
    const timeout = o.timeout || 30000;
    const fin = (fn, v) => { if (settled) return; settled = true; clearTimeout(wd); fn(v); };
    const abort = () => { try { if (req && typeof req.abort === 'function') req.abort(); } catch (e) { /* bỏ qua */ } };
    // Có onprogress (tải file lớn): đồng hồ canh theo TIẾN ĐỘ (đứng hình `timeout` ms mới huỷ), không phải tổng thời gian.
    const arm = () => { clearTimeout(wd); wd = setTimeout(() => { abort(); fin(reject, new Error('quá thời gian')); }, timeout + 5000); };
    arm();
    if (o.signal) {
      if (o.signal.aborted) { fin(reject, new Error('đã huỷ')); return; }
      o.signal.addEventListener('abort', () => { abort(); fin(reject, new Error('đã huỷ')); }, { once: true });
    }
    const done = (r) => {
      const headers = parseHeaders(r.responseHeaders);
      fin(resolve, { status: r.status, text: r.responseText, response: r.response, type: headers['content-type'] || '', headers, url: r.finalUrl || o.url });
    };
    const d = {
      method: o.method || 'GET', url: o.url, headers: o.headers || {}, data: o.data, timeout: o.onprogress ? 0 : timeout,
      responseType: o.rt || undefined, anonymous: !!o.anonymous,
      onload: done, onerror: () => fin(reject, new Error('lỗi mạng')), ontimeout: () => fin(reject, new Error('quá thời gian')),
      onabort: () => fin(reject, new Error('đã huỷ')),
    };
    if (o.onprogress) d.onprogress = (p) => { if (!settled) { arm(); o.onprogress(p.loaded, p.total || p.totalSize || 0); } };
    if (!GMX.xhr) {   // chạy ngoài trình quản lý userscript (test): fetch thẳng
      fetch(o.url, { method: d.method, headers: d.headers, body: d.data }).then(async (r) => {
        const rt = o.rt === 'arraybuffer' ? await r.arrayBuffer() : o.rt === 'blob' ? await r.blob() : null;
        const text = o.rt ? undefined : await r.text();
        fin(resolve, { status: r.status, text, response: rt === null ? text : rt, type: r.headers.get('content-type') || '', headers: {}, url: r.url });
      }, (e) => fin(reject, e));
      return;
    }
    try { req = GMX.xhr(d); } catch (e) { fin(reject, e); }
  });
}

// ------------------------------------------------------------------ cài đặt
const Settings = {
  v: Object.assign({}, DEFAULTS),
  listeners: [],
  async load() {
    const got = await GMX.get('settings', null);
    let s = {};
    try { s = typeof got === 'string' ? JSON.parse(got) : (got || {}); } catch (e) { s = {}; }
    this.v = Object.assign({}, DEFAULTS, s);
    if (!Array.isArray(this.v.excludeSites)) this.v.excludeSites = [];
    this.v.cdnBase = safeBase(this.v.cdnBase); this.v.ortBase = safeBase(this.v.ortBase);
    const op = Number(this.v.opacity);
    this.v.opacity = Number.isFinite(op) ? Math.min(1, Math.max(0.3, op)) : DEFAULTS.opacity;
    return this.v;
  },
  async save(patch) {
    const prev = this.v;
    patch = Object.assign({}, patch);
    if ('cdnBase' in patch) patch.cdnBase = safeBase(patch.cdnBase);
    if ('ortBase' in patch) patch.ortBase = safeBase(patch.ortBase);
    this.v = Object.assign({}, prev, patch);
    await GMX.set('settings', JSON.stringify(this.v));
    this.listeners.forEach((f) => { try { f(this.v, prev); } catch (e) { console.warn('[TAS]', e); } });
  },
  onChange(f) { this.listeners.push(f); },
  cdn() { const b = safeBase(this.v.cdnBase) || CDN_BASE_DEFAULT; return b.endsWith('/') ? b : b + '/'; },
  ort() { const b = safeBase(this.v.ortBase) || ORT_BASE_DEFAULT; return b.endsWith('/') ? b : b + '/'; },
};

/** Trang bị loại khỏi chế độ TỰ dịch: danh sách có sẵn (thư/ngân hàng/thanh toán/chat, IP nội bộ, .local...) + danh sách của người dùng. */
function autoExcluded(host) {
  const u = Settings.v.excludeSites;
  if (hostMatches(host, u)) return true;
  if (Settings.v.excludeBuiltin === false) return false;
  return isPrivateHost(host) || hostMatches(host, BUILTIN_EXCLUDE);
}
function hostMatches(host, list) {
  host = String(host || '').toLowerCase();
  return (list || []).some((raw) => {
    const e = String(raw || '').trim().toLowerCase();
    if (!e) return false;
    if (e.startsWith('*.')) return host.endsWith(e.slice(1)) || host === e.slice(2);
    return host === e || host.endsWith('.' + e);
  });
}

// ------------------------------------------------------------------ IndexedDB
const IDB = (() => {
  let p = null;
  const STORES = ['models', 'img', 'txt', 'data'];
  function open() {
    if (!p) {
      p = new Promise((res, rej) => {
        try {
          const r = indexedDB.open('tas-mobile', 2);
          let bt = 0;
          r.onupgradeneeded = () => {
            for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s);
            for (const s of ['img', 'txt']) { const os = r.transaction.objectStore(s); if (!os.indexNames.contains('ts')) os.createIndex('ts', 'ts'); }   // LRU: quét theo lần dùng cuối
          };
          r.onsuccess = () => { clearTimeout(bt); const db = r.result; db.onversionchange = () => { db.close(); p = null; }; res(db); };
          r.onerror = () => { clearTimeout(bt); rej(r.error); };
          r.onblocked = () => { bt = setTimeout(() => rej(new Error('IDB blocked')), 4000); };   // tab bản cũ còn giữ kết nối v1: chờ chút rồi bỏ
        } catch (e) { rej(e); }
      });
      p.catch(() => { p = null; });
    }
    return p;
  }
  const tx = (store, mode, fn) => open().then((db) => new Promise((res, rej) => {
    const t = db.transaction(store, mode);
    const out = fn(t.objectStore(store));
    t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  }));
  return {
    async get(s, k) { try { return await tx(s, 'readonly', (o) => o.get(k)); } catch (e) { return undefined; } },
    async set(s, k, v) { try { await tx(s, 'readwrite', (o) => o.put(v, k)); return true; } catch (e) { return false; } },
    async setMany(s, pairs) { try { await tx(s, 'readwrite', (o) => { for (const [k, v] of pairs) o.put(v, k); }); return true; } catch (e) { return false; } },
    async del(s, k) { try { await tx(s, 'readwrite', (o) => o.delete(k)); } catch (e) { /* bỏ qua */ } },
    async clear(s) { try { await tx(s, 'readwrite', (o) => o.clear()); } catch (e) { /* bỏ qua */ } },
    async count(s) { try { return await tx(s, 'readonly', (o) => o.count()); } catch (e) { return 0; } },
    /** Làm mới `ts` của mục vừa đọc (tối đa 1 lần / 6 giờ) để quét theo LRU thật; mục bản cũ (chuỗi trần) được nâng thành {t, ts}. */
    touch(s, k, v) {
      const now = Date.now(), ts = v && typeof v === 'object' && v.ts ? v.ts : 0;
      if (ts && now - ts < 6 * 3600e3) return;
      this.set(s, k, typeof v === 'string' ? { t: v, ts: now } : Object.assign({}, v, { ts: now }));
    },
    /** Giữ kho `s` dưới maxN mục và maxBytes (ước lượng từ mẫu 40 mục mới nhất): xoá mục lâu không dùng nhất (theo .ts) tới 80% hạn mức.
     *  Không giải mã cả kho: đếm + duyệt khoá của chỉ mục ts. Mục không có ts (bản cũ) bị xoá trước. */
    async sweep(s, maxN, maxBytes) {
      try {
        let removed = 0;
        const total = await tx(s, 'readonly', (o) => o.count());
        let n = await tx(s, 'readonly', (o) => o.index('ts').count());
        if (total > n) {
          await tx(s, 'readwrite', (o) => {
            const req = o.openCursor();
            req.onsuccess = () => { const c = req.result; if (!c) return; const v = c.value; if (!(v && typeof v === 'object' && v.ts)) { c.delete(); removed++; } c.continue(); };
          });
          n = await tx(s, 'readonly', (o) => o.index('ts').count());
        }
        const sizeOf = (v) => (v && v.t ? v.t.length * 2 + 40 : JSON.stringify(v || '').length * 2);
        let sum = 0, cnt = 0;
        await tx(s, 'readonly', (o) => {
          const req = o.index('ts').openCursor(null, 'prev');
          req.onsuccess = () => { const c = req.result; if (!c || cnt >= 40) return; sum += sizeOf(c.value); cnt++; c.continue(); };
        });
        const avg = cnt ? sum / cnt : 0;
        let keep = n;
        if (n > maxN) keep = Math.floor(maxN * 0.8);
        if (avg && n * avg > maxBytes) keep = Math.min(keep, Math.floor((maxBytes * 0.8) / avg));
        if (keep >= n) return removed;
        const kill = [];
        await tx(s, 'readonly', (o) => {
          const req = o.index('ts').openKeyCursor();
          req.onsuccess = () => { const c = req.result; if (!c || kill.length >= n - keep) return; kill.push(c.primaryKey); c.continue(); };
        });
        await tx(s, 'readwrite', (o) => { for (const k of kill) o.delete(k); });
        return removed + kill.length;
      } catch (e) { return 0; }
    },
    /** Kho models / data: xoá mục của phiên bản cũ (khoá bắt đầu bằng "<phiên bản>:"). */
    async sweepVersions() {
      let n = 0;
      for (const [s, ver] of [['data', DATA_VERSION], ['models', MODEL_VERSION]]) {
        try {
          const stale = [];
          await tx(s, 'readonly', (o) => {
            const req = o.openKeyCursor();
            req.onsuccess = () => { const c = req.result; if (!c) return; if (!String(c.key).startsWith(ver + ':')) stale.push(c.key); c.continue(); };
          });
          if (stale.length) { await tx(s, 'readwrite', (o) => { for (const k of stale) o.delete(k); }); n += stale.length; }
        } catch (e) { /* bỏ qua */ }
      }
      return n;
    },
  };
})();

function hash53(str) {   // cyrb53 — khoá ngắn cho bộ nhớ chữ
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

// ------------------------------------------------------------------ tải dữ liệu / model
const inflight = {};
const withV = (url, v) => url + (url.includes('?') ? '&' : '?') + 'v=' + v;

const hexOf = (words) => Array.from(words, (x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
/** SHA-256 của ArrayBuffer. crypto.subtle chỉ có ở trang https (secure context); trang http dùng bản JS, nhường luồng mỗi 1 MB. */
async function sha256Hex(buf) {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buf)), (b) => b.toString(16).padStart(2, '0')).join('');
  } catch (e) { /* rơi xuống bản JS */ }
  const P = []; for (let c = 2; P.length < 64; c++) { let ok = true; for (const q of P) { if (q * q > c) break; if (c % q === 0) { ok = false; break; } } if (ok) P.push(c); }
  const fr = (x) => Math.floor((x - Math.floor(x)) * 4294967296) >>> 0;
  const K = Uint32Array.from(P, (p) => fr(Math.cbrt(p)));
  const Hh = Uint32Array.from(P.slice(0, 8), (p) => fr(Math.sqrt(p)));
  const W = new Uint32Array(64);
  const rr = (x, n) => (x >>> n) | (x << (32 - n));
  const block = (u, o) => {
    for (let i = 0; i < 16; i++) W[i] = (u[o + 4 * i] << 24) | (u[o + 4 * i + 1] << 16) | (u[o + 4 * i + 2] << 8) | u[o + 4 * i + 3];
    for (let i = 16; i < 64; i++) {
      const a = W[i - 15], b = W[i - 2];
      W[i] = (W[i - 16] + (rr(a, 7) ^ rr(a, 18) ^ (a >>> 3)) + W[i - 7] + (rr(b, 17) ^ rr(b, 19) ^ (b >>> 10))) >>> 0;
    }
    let a = Hh[0], b = Hh[1], c = Hh[2], d = Hh[3], e = Hh[4], f = Hh[5], g = Hh[6], hh = Hh[7];
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) >>> 0;
      const t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    Hh[0] += a; Hh[1] += b; Hh[2] += c; Hh[3] += d; Hh[4] += e; Hh[5] += f; Hh[6] += g; Hh[7] += hh;
  };
  const u8 = new Uint8Array(buf), n = u8.length, full = n - (n % 64), r = n - full;
  for (let o = 0; o < full; o += 64) { block(u8, o); if (o && (o & 0xfffff) === 0) await new Promise((res) => setTimeout(res, 0)); }
  const tail = new Uint8Array(r + 9 <= 64 ? 64 : 128);
  tail.set(u8.subarray(full)); tail[r] = 0x80;
  const dv = new DataView(tail.buffer);
  dv.setUint32(tail.length - 8, Math.floor((n * 8) / 4294967296)); dv.setUint32(tail.length - 4, (n * 8) >>> 0);
  for (let o = 0; o < tail.length; o += 64) block(tail, o);
  return hexOf(Hh);
}

/** fetch thường (jsDelivr trả ACAO *): không cookie, không Referer, đọc dần để báo tiến độ, tự huỷ nếu đứng hình 30 s hoặc khi `signal` huỷ. */
async function fetchBuf(url, as, onprogress, signal) {
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  if (signal) { if (signal.aborted) throw new Error('đã huỷ'); signal.addEventListener('abort', () => { if (ac) ac.abort(); }, { once: true }); }
  let stall = 0;
  const arm = () => { clearTimeout(stall); stall = setTimeout(() => { if (ac) ac.abort(); }, 30000); };
  arm();
  try {
    const r = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ac ? ac.signal : undefined });
    if (r.status !== 200) throw new Error('HTTP ' + r.status);
    if (as === 'text') return await r.text();
    const total = Number(r.headers.get('content-length')) || 0;
    if (!r.body || !r.body.getReader || !onprogress) return await r.arrayBuffer();
    const rd = r.body.getReader();
    const parts = []; let got = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      parts.push(value); got += value.length; arm();
      onprogress(got, total);
    }
    const out = new Uint8Array(got); let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out.buffer;
  } finally { clearTimeout(stall); }
}

/** kind: 'models' | 'data'. as: 'buf' | 'text'. Trả ArrayBuffer / string. opt: {signal, sha256}.
 *  Thứ tự: IndexedDB của trang (data luôn; models chỉ khi bật "storeModels") -> fetch thường -> GM.xmlHttpRequest
 *  (fetch bị CSP connect-src của trang chặn / lỗi mạng -> tự sang GM, cho cả data/*.json). sha256: kiểm trước khi lưu / dùng. */
async function cachedGet(kind, name, url, as, onprogress, opt) {
  opt = opt || {};
  const signal = opt.signal;
  const key = (kind === 'models' ? MODEL_VERSION : DATA_VERSION) + ':' + name;
  const persist = kind !== 'models' || !!Settings.v.storeModels;
  if (persist) {
    const hit = await IDB.get(kind, key);
    if (hit !== undefined && hit !== null) return hit;
  }
  const fk = kind + key;
  if (inflight[fk]) return inflight[fk];
  const pr = (async () => {
    let v = null, lastErr = null;
    try { v = await fetchBuf(url, as, onprogress, signal); } catch (e) { lastErr = e; v = null; }
    if (signal && signal.aborted) throw new Error('đã huỷ');
    if (v === null || v === undefined) {
      const r = await gmHttp({ url, rt: as === 'buf' ? 'arraybuffer' : undefined, timeout: 60000, onprogress, anonymous: true, signal });
      if (r.status !== 200) throw new Error(`tải ${name}: HTTP ${r.status}${lastErr ? ' (fetch: ' + lastErr.message + ')' : ''}`);
      v = as === 'buf' ? r.response : r.text;
      if (as === 'buf') {
        const ab = toArrayBuffer(v);
        if (!ab) throw new Error(`tải ${name}: trình quản lý userscript không trả dữ liệu nhị phân`);
        v = ab;
      }
    }
    if (as === 'buf' && v.byteLength < 1000) throw new Error(`tải ${name}: file quá nhỏ (${v.byteLength} B)`);
    if (opt.sha256 && as === 'buf') {
      const got = await sha256Hex(v);
      if (got !== opt.sha256) throw new Error(`tải ${name}: mã SHA-256 không khớp (${got.slice(0, 12)}…) — nguồn bị thay đổi, từ chối dùng`);
    }
    if (signal && signal.aborted) throw new Error('đã huỷ');
    if (persist) await IDB.set(kind, key, v);
    return v;
  })();
  inflight[fk] = pr;
  const clear = () => { if (inflight[fk] === pr) delete inflight[fk]; };
  pr.then(clear, clear);
  if (signal) signal.addEventListener('abort', clear, { once: true });   // huỷ rồi nạp lại ngay: không dính lời hứa cũ
  return pr;
}

const loadData = (name) => cachedGet('data', name, withV(Settings.cdn() + 'data/' + name, DATA_VERSION), 'text').then((t) => JSON.parse(t));
const loadText = (name) => cachedGet('data', name, withV(Settings.cdn() + 'data/' + name, DATA_VERSION), 'text');

// ------------------------------------------------------------------ OCR host
// Web Worker chỉ là tối ưu (cuộn mượt hơn): dựng từ blob nên có thể bị CSP / trình quản lý chặn -> phải báo "hello" trong 4 s, không thì
// chuyển sang luồng chính (nhường luồng giữa các bước). onnxruntime-web đã nhúng glue (không import()), wasm đưa qua wasmBinary.
const WORKER_GLUE = `
postMessage({ hello: true });
self.addEventListener('unhandledrejection', (ev) => postMessage({ log: 'unhandledrejection ' + String(ev.reason && (ev.reason.stack || ev.reason)) }));
let eng = null, last = null;
onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.t === 'init') {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;
      ort.env.wasm.wasmBinary = new Uint8Array(m.wasm);
      eng = createOcrEngine(ort);
      await eng.init({ det: m.det });
      postMessage({ id: m.id, ok: true });
    } else if (m.t === 'rec') {
      await eng.addRec(m.name, m.buf, m.dict);
      postMessage({ id: m.id, ok: true });
    } else if (m.t === 'run') {
      if (!m.again) last = { rgba: new Uint8ClampedArray(m.rgba), w: m.w, h: m.h, lang: m.lang, hint: m.hint, maxSide: m.maxSide };
      const r = await eng.run(last);
      postMessage({ id: m.id, ok: true, r });
    }
  } catch (err) { postMessage({ id: m.id, ok: false, err: String((err && err.message) || err) }); }
};`;

const Ocr = (() => {
  let backend = null;        // {mode, call(t, payload, transfer)}
  let booting = null, gen = 0, ac = null, idleTimer = 0;
  const loaded = { ch: false, ko: false };
  let status = () => {};

  function mkWorker() {
    const src = __tasOrtFactory.toString() + '\n' + __tasOrt.toString() + '\nconst ort = __tasOrt.call(globalThis);\n' + createOcrEngine.toString() + '\n' + WORKER_GLUE;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const w = new Worker(url);
    const pending = new Map();
    let seq = 0, helloRes = null;
    const hello = new Promise((res) => { helloRes = res; });
    w.onmessage = (e) => {
      if (e.data && e.data.hello) { helloRes(true); return; }
      if (e.data && e.data.log) { console.warn('[TAS] worker:', e.data.log); return; }
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.ok) p.res(e.data); else p.rej(new Error(e.data.err));
    };
    w.onerror = (e) => { const err = new Error('worker: ' + (e.message || 'lỗi')); for (const p of pending.values()) p.rej(err); pending.clear(); helloRes(false); };
    const failAll = (msg) => { for (const p of pending.values()) p.rej(new Error(msg)); pending.clear(); helloRes(false); };
    return {
      mode: 'worker',
      alive: (ms) => Promise.race([hello, new Promise((r) => setTimeout(() => r(false), ms))]),
      call(t, payload, transfer) {
        return new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); w.postMessage(Object.assign({ t, id }, payload), transfer || []); });
      },
      kill() { try { w.terminate(); URL.revokeObjectURL(url); } catch (e) { /* bỏ qua */ } failAll('đã huỷ'); },
    };
  }

  function mkInline() {
    let eng = null, last = null;
    return {
      mode: 'main',
      async call(t, p) {
        if (t === 'init') {
          ort.env.wasm.numThreads = 1;
          ort.env.wasm.proxy = false;
          ort.env.wasm.wasmBinary = new Uint8Array(p.wasm);
          eng = createOcrEngine(ort);
          await eng.init({ det: p.det, yieldMain: true, mainMaxSide: p.mainMaxSide, tile: p.tile });
          return {};
        }
        if (t === 'rec') { await eng.addRec(p.name, p.buf, p.dict); return {}; }
        if (t === 'run') {
          if (!p.again) last = { rgba: new Uint8ClampedArray(p.rgba), w: p.w, h: p.h, lang: p.lang, hint: p.hint, maxSide: p.maxSide };
          return { r: await eng.run(last) };
        }
        throw new Error('lệnh lạ');
      },
    };
  }

  const pct = (label) => (l, t) => status(`${label}${t ? ' ' + Math.round((100 * l) / t) + '%' : ''}`);
  const abortErr = () => new Error('đã huỷ');
  const chk = (g) => { if (g !== gen) throw abortErr(); };

  async function boot(g, signal) {
    const base = Settings.cdn(), ob = Settings.ort();
    status('Tải bộ chạy OCR…');
    const wasmBuf = await cachedGet('models', 'ort-wasm-simd-threaded.wasm', ob + 'ort-wasm-simd-threaded.wasm', 'buf', pct('Tải bộ chạy OCR'), { signal, sha256: ORT_WASM_SHA256 });
    chk(g);
    status('Tải model phát hiện chữ…');
    const det = await cachedGet('models', 'det_ppocrv5_mobile.onnx', withV(base + 'models/det_ppocrv5_mobile.onnx', MODEL_VERSION), 'buf', pct('Tải model phát hiện chữ'), { signal });
    chk(g);
    let be = null;
    if (typeof Worker === 'function' && !Settings.v.noWorker) {
      try {
        be = mkWorker();
        if (!(await be.alive(4000))) throw new Error('worker không khởi động');
        chk(g);
        const w2 = wasmBuf.slice(0), d2 = det.slice(0);
        await Promise.race([be.call('init', { wasm: w2, det: d2 }, [w2, d2]), new Promise((_, rej) => setTimeout(() => rej(new Error('worker quá chậm')), 60000))]);
      } catch (e) {
        if (g !== gen) { if (be && be.kill) be.kill(); throw abortErr(); }
        console.warn('[TAS] OCR worker lỗi, chuyển sang luồng chính:', e && e.message);
        if (be && be.kill) be.kill();
        be = null;
      }
    }
    chk(g);
    if (!be) { be = mkInline(); await be.call('init', { wasm: wasmBuf, det, mainMaxSide: Settings.v.mainMaxSide, tile: Settings.v.mainTile }); }
    if (g !== gen) { if (be.kill) be.kill(); throw abortErr(); }
    backend = be;
    return be;
  }

  async function ensureRec(name, g, signal) {
    if (loaded[name]) return;
    const base = Settings.cdn();
    const lab = name === 'ko' ? 'Tải model đọc chữ Hàn' : 'Tải model đọc chữ Trung/Nhật/Anh';
    status(lab + '…');
    const [buf, dict] = await Promise.all([
      cachedGet('models', `rec_${name}_ppocrv5_mobile.onnx`, withV(`${base}models/rec_${name}_ppocrv5_mobile.onnx`, MODEL_VERSION), 'buf', pct(lab), { signal }),
      cachedGet('models', `dict_${name}_ppocrv5.txt`, withV(`${base}models/dict_${name}_ppocrv5.txt`, MODEL_VERSION), 'text', null, { signal }),
    ]);
    chk(g);
    const be = backend;
    await be.call('rec', { name, buf, dict }, be.mode === 'worker' ? [buf] : []);
    if (g === gen && be === backend) loaded[name] = true;
  }

  /** Bỏ bộ chạy OCR (kill worker / thả phiên ORT) -> lần dùng sau dựng lại. */
  function shutdown() {
    clearTimeout(idleTimer); idleTimer = 0;
    const be = backend;
    backend = null; booting = null; loaded.ch = loaded.ko = false;
    if (be && be.kill) be.kill();
  }
  const armIdle = () => { clearTimeout(idleTimer); idleTimer = setTimeout(shutdown, 90000); };   // 90 s không dùng: nhả bộ nhớ wasm

  return {
    setStatus(f) { status = f || (() => {}); },
    get mode() { return backend ? backend.mode : ''; },
    /** Huỷ việc đang tải model / khởi động / chờ kết quả (đã dừng dịch). kill: dừng luôn worker (dismiss) -> dựng lại khi cần. */
    abort(kill) {
      gen++;
      if (ac) { try { ac.abort(); } catch (e) { /* bỏ qua */ } ac = null; }
      booting = null; status = () => {};
      if (kill) shutdown();
    },
    shutdown,
    async ready(lang) {
      const g = gen;
      if (!ac && typeof AbortController === 'function') ac = new AbortController();
      const signal = ac ? ac.signal : undefined;
      if (!backend) { if (!booting) booting = boot(g, signal).catch((e) => { if (g === gen) booting = null; throw e; }); await booting; }
      chk(g);
      await ensureRec(lang === 'ko' ? 'ko' : 'ch', g, signal);
      status('');
    },
    /** rgba: Uint8ClampedArray (chuyển sang worker). lang: 'auto' | 'ko' | 'zh' | 'ja' | 'en';
     *  hint: 'ko' | 'ch' | '' — chỉ là gợi ý model thử trước, mỗi lát vẫn tự kiểm lại. Trả {blocks, used, avg, ms}. */
    async run(rgba, w, h, lang, maxSide, hint) {
      const g = gen;
      clearTimeout(idleTimer);
      try {
        await this.ready(lang === 'auto' ? (hint === 'ko' ? 'ko' : 'ch') : lang);
        const l2 = (lang === 'ko' || lang === 'auto' || lang === 'en') ? lang : 'zh';
        const buf = rgba.buffer;
        let again = false;
        for (let attempt = 0; attempt < 3; attempt++) {
          chk(g);
          const be = backend;
          if (!be) throw abortErr();
          const res = await be.call('run', again ? { again: true } : { rgba: buf, w, h, lang: l2, hint: hint || '', maxSide }, !again && be.mode === 'worker' ? [buf] : []);
          chk(g);
          if (res.r && res.r.need) { await ensureRec(res.r.need, g, ac ? ac.signal : undefined); status(''); again = true; continue; }
          return res.r;
        }
        throw new Error('OCR không ra kết quả');
      } finally { if (g === gen) armIdle(); }
    },
  };
})();
