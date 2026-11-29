/* TranslaterArtSup mobile — hạ tầng: GM wrapper, cài đặt, IndexedDB, tải model / dữ liệu từ CDN, OCR host (Web Worker -> luồng chính). */
const TAS_VERSION = '0.1.2';
const UPDATE_URL = 'https://raw.githubusercontent.com/DanhBoo/translaterartsup-public/main/userscript/translaterartsup.user.js';
// Repo công khai; build.mjs --ref <tag> ghi @<tag> thay @main (jsDelivr cache @main tới ~12 h). Đổi tay: Cài đặt > Nâng cao > Nguồn.
const CDN_BASE_DEFAULT = 'https://cdn.jsdelivr.net/gh/DanhBoo/translaterartsup-public@main/userscript/';
const ORT_BASE_DEFAULT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
const DATA_VERSION = 'd1';
const MODEL_VERSION = 'm1';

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
  cdnBase: '',
  ortBase: '',
  excludeSites: ['mail.google.com', 'accounts.google.com', '*.bank', 'vietcombank.com.vn', 'techcombank.com.vn',
    'mbbank.com.vn', 'tpb.vn', 'vpbank.com.vn', 'acb.com.vn', 'bidv.com.vn', 'vietinbank.vn', 'momo.vn', 'zalopay.vn',
    'paypal.com', 'localhost', '127.0.0.1'],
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

/** Gọi mạng qua GM.xmlHttpRequest (bỏ qua CORS). rt: '' | 'arraybuffer' | 'blob'. Trả {status, text, response, type, headers, url}. */
function gmHttp(o) {
  return new Promise((resolve, reject) => {
    const done = (r) => {
      const headers = parseHeaders(r.responseHeaders);
      resolve({ status: r.status, text: r.responseText, response: r.response, type: headers['content-type'] || '', headers, url: r.finalUrl || o.url });
    };
    const d = {
      method: o.method || 'GET', url: o.url, headers: o.headers || {}, data: o.data, timeout: o.timeout || 30000,
      responseType: o.rt || undefined, anonymous: !!o.anonymous,
      onload: done, onerror: () => reject(new Error('lỗi mạng')), ontimeout: () => reject(new Error('quá thời gian')),
      onabort: () => reject(new Error('đã huỷ')),
    };
    if (o.onprogress) d.onprogress = (p) => o.onprogress(p.loaded, p.total || p.totalSize || 0);
    if (!GMX.xhr) {   // chạy ngoài trình quản lý userscript (test): fetch thẳng
      fetch(o.url, { method: d.method, headers: d.headers, body: d.data }).then(async (r) => {
        const rt = o.rt === 'arraybuffer' ? await r.arrayBuffer() : o.rt === 'blob' ? await r.blob() : null;
        const text = o.rt ? undefined : await r.text();
        resolve({ status: r.status, text, response: rt === null ? text : rt, type: r.headers.get('content-type') || '', headers: {}, url: r.url });
      }, reject);
      return;
    }
    try { GMX.xhr(d); } catch (e) { reject(e); }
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
    if (!Array.isArray(this.v.excludeSites)) this.v.excludeSites = DEFAULTS.excludeSites.slice();
    const op = Number(this.v.opacity);
    this.v.opacity = Number.isFinite(op) ? Math.min(1, Math.max(0.3, op)) : DEFAULTS.opacity;
    return this.v;
  },
  async save(patch) {
    const prev = this.v;
    this.v = Object.assign({}, prev, patch);
    await GMX.set('settings', JSON.stringify(this.v));
    this.listeners.forEach((f) => { try { f(this.v, prev); } catch (e) { console.warn('[TAS]', e); } });
  },
  onChange(f) { this.listeners.push(f); },
  cdn() { const b = this.v.cdnBase || CDN_BASE_DEFAULT; return b.endsWith('/') ? b : b + '/'; },
  ort() { const b = this.v.ortBase || ORT_BASE_DEFAULT; return b.endsWith('/') ? b : b + '/'; },
};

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
          const r = indexedDB.open('tas-mobile', 1);
          r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
          r.onblocked = () => rej(new Error('IDB blocked'));
        } catch (e) { rej(e); }
      });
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

// ------------------------------------------------------------------ tải dữ liệu / model (có cache IDB)
const inflight = {};
/** kind: 'models' | 'data'. as: 'buf' | 'text'. Trả ArrayBuffer / string. */
async function cachedGet(kind, name, url, as, onprogress) {
  const key = (kind === 'models' ? MODEL_VERSION : DATA_VERSION) + ':' + name;
  const hit = await IDB.get(kind, key);
  if (hit !== undefined && hit !== null) return hit;
  const fk = kind + key;
  if (inflight[fk]) return inflight[fk];
  inflight[fk] = (async () => {
    const r = await gmHttp({ url, rt: as === 'buf' ? 'arraybuffer' : undefined, timeout: 180000, onprogress });
    if (r.status !== 200) throw new Error(`tải ${name}: HTTP ${r.status}`);
    let v = as === 'buf' ? r.response : r.text;
    if (as === 'buf' && !(v instanceof ArrayBuffer)) {
      if (v && v.buffer instanceof ArrayBuffer) v = v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength);
      else throw new Error(`tải ${name}: trình quản lý userscript không trả dữ liệu nhị phân`);
    }
    if (as === 'buf' && v.byteLength < 1000) throw new Error(`tải ${name}: file quá nhỏ (${v.byteLength} B)`);
    await IDB.set(kind, key, v);
    return v;
  })().finally(() => { delete inflight[fk]; });
  return inflight[fk];
}

const loadData = (name) => cachedGet('data', name, Settings.cdn() + 'data/' + name, 'text').then((t) => JSON.parse(t));

// ------------------------------------------------------------------ OCR host
const WORKER_GLUE = `
let eng = null;
onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.t === 'init') {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmPaths = { mjs: m.mjs, wasm: m.wasm };
      eng = createOcrEngine(ort);
      await eng.init({ det: m.det });
      postMessage({ id: m.id, ok: true });
    } else if (m.t === 'rec') {
      await eng.addRec(m.name, m.buf, m.dict);
      postMessage({ id: m.id, ok: true });
    } else if (m.t === 'run') {
      const r = await eng.run({ rgba: new Uint8ClampedArray(m.rgba), w: m.w, h: m.h, lang: m.lang, maxSide: m.maxSide });
      postMessage({ id: m.id, ok: true, r });
    }
  } catch (err) { postMessage({ id: m.id, ok: false, err: String((err && err.message) || err) }); }
};`;

const Ocr = (() => {
  let backend = null;        // {mode, call(t, payload, transfer)}
  let booting = null;
  const loaded = { ch: false, ko: false };
  let status = () => {};
  let mjsUrl = '', wasmUrl = '';

  function mkWorker() {
    const src = ORT_SRC + '\n;' + createOcrEngine.toString() + '\n' + WORKER_GLUE;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const w = new Worker(url);
    const pending = new Map();
    let seq = 0;
    w.onmessage = (e) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.ok) p.res(e.data); else p.rej(new Error(e.data.err));
    };
    w.onerror = (e) => { const err = new Error('worker: ' + (e.message || 'lỗi')); for (const p of pending.values()) p.rej(err); pending.clear(); };
    return {
      mode: 'worker',
      call(t, payload, transfer) {
        return new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); w.postMessage(Object.assign({ t, id }, payload), transfer || []); });
      },
      kill() { w.terminate(); },
    };
  }

  function mkInline() {
    let eng = null;
    return {
      mode: 'main',
      async call(t, p) {
        if (t === 'init') {
          ort.env.wasm.numThreads = 1;
          ort.env.wasm.wasmPaths = { mjs: p.mjs, wasm: p.wasm };
          eng = createOcrEngine(ort);
          await eng.init({ det: p.det });
          return {};
        }
        if (t === 'rec') { await eng.addRec(p.name, p.buf, p.dict); return {}; }
        if (t === 'run') return { r: await eng.run({ rgba: new Uint8ClampedArray(p.rgba), w: p.w, h: p.h, lang: p.lang, maxSide: p.maxSide }) };
        throw new Error('lệnh lạ');
      },
    };
  }

  const pct = (label) => (l, t) => status(`${label}${t ? ' ' + Math.round((100 * l) / t) + '%' : ''}`);

  async function boot() {
    const base = Settings.cdn(), ob = Settings.ort();
    status('Tải bộ chạy OCR…');
    const [mjsBuf, wasmBuf] = await Promise.all([
      cachedGet('models', 'ort-wasm-simd-threaded.mjs', ob + 'ort-wasm-simd-threaded.mjs', 'buf'),
      cachedGet('models', 'ort-wasm-simd-threaded.wasm', ob + 'ort-wasm-simd-threaded.wasm', 'buf', pct('Tải bộ chạy OCR')),
    ]);
    status('Tải model phát hiện chữ…');
    const det = await cachedGet('models', 'det_ppocrv5_mobile.onnx', base + 'models/det_ppocrv5_mobile.onnx', 'buf', pct('Tải model phát hiện chữ'));
    mjsUrl = URL.createObjectURL(new Blob([mjsBuf], { type: 'text/javascript' }));
    wasmUrl = URL.createObjectURL(new Blob([wasmBuf], { type: 'application/wasm' }));
    let be = null;
    if (typeof Worker === 'function' && typeof ORT_SRC === 'string' && !Settings.v.noWorker) {
      try {
        be = mkWorker();
        await Promise.race([be.call('init', { mjs: mjsUrl, wasm: wasmUrl, det: det.slice(0) }), new Promise((_, rej) => setTimeout(() => rej(new Error('worker quá chậm')), 60000))]);
      } catch (e) {
        console.warn('[TAS] OCR worker lỗi, chuyển sang luồng chính:', e && e.message);
        if (be && be.kill) be.kill();
        be = null;
      }
    }
    if (!be) { be = mkInline(); await be.call('init', { mjs: mjsUrl, wasm: wasmUrl, det }); }
    backend = be;
    return be;
  }

  async function ensureRec(name) {
    if (loaded[name]) return;
    const base = Settings.cdn();
    const lab = name === 'ko' ? 'Tải model đọc chữ Hàn' : 'Tải model đọc chữ Trung/Nhật/Anh';
    status(lab + '…');
    const [buf, dict] = await Promise.all([
      cachedGet('models', `rec_${name}_ppocrv5_mobile.onnx`, `${base}models/rec_${name}_ppocrv5_mobile.onnx`, 'buf', pct(lab)),
      cachedGet('models', `dict_${name}_ppocrv5.txt`, `${base}models/dict_${name}_ppocrv5.txt`, 'text'),
    ]);
    await backend.call('rec', { name, buf, dict }, backend.mode === 'worker' ? [buf] : []);
    loaded[name] = true;
  }

  return {
    setStatus(f) { status = f || (() => {}); },
    get mode() { return backend ? backend.mode : ''; },
    async ready(lang) {
      if (!backend) { if (!booting) booting = boot().catch((e) => { booting = null; throw e; }); await booting; }
      await ensureRec(lang === 'ko' ? 'ko' : 'ch');
      status('');
    },
    /** rgba: Uint8ClampedArray (sẽ bị chuyển sang worker). Trả {blocks, used, ms}. */
    async run(rgba, w, h, lang, maxSide) {
      await this.ready(lang);
      const l2 = (lang === 'ko' || lang === 'auto') ? lang : 'zh';
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await backend.call('run', { rgba: rgba.buffer, w, h, lang: l2, maxSide });
        if (res.r && res.r.needKo) { await ensureRec('ko'); status(''); continue; }
        return res.r;
      }
      throw new Error('OCR không ra kết quả');
    },
  };
})();
