/* TranslaterArtSup extension — background (service worker ở Chrome/Edge, background script ở Firefox).
 * Làm mọi việc cần quyền: chụp khung nhìn, gọi backend local (CSP / CORS của trang không ảnh hưởng),
 * phím tắt, menu chuột phải. Nội dung trang chỉ được gửi tới backend local đã cấu hình.
 */
/* global TAS, TASSlices, importScripts */
'use strict';

if (typeof TAS === 'undefined' && typeof importScripts === 'function') {
  importScripts('common.js', 'slices.js');
}

const { MSG, ERR_NO_SERVER } = TAS;

const CAPTURE_MIN_GAP_MS = 550;      // Chrome: tối đa 2 lần captureVisibleTab / giây
const CAPTURE_TTL_MS = 60_000;
const FETCH_TIMEOUT_MS = 120_000;    // OCR + dịch có thể lâu khi Google giới hạn
const HEALTH_TIMEOUT_MS = 2500;

const captures = new Map();          // captureId -> {dataUrl, ts}
const controllers = new Map();       // reqId -> AbortController
let lastCaptureAt = 0;
let captureChain = Promise.resolve();
let seq = 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ chụp khung nhìn

function capture(windowId) {
  // Xếp hàng để không vượt giới hạn tốc độ của trình duyệt.
  const job = captureChain.then(async () => {
    const wait = lastCaptureAt + CAPTURE_MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastCaptureAt = Date.now();
    const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: 'png' });
    const now = Date.now();
    for (const [k, v] of captures) if (now - v.ts > CAPTURE_TTL_MS) captures.delete(k);
    const captureId = `c${now}-${++seq}`;
    captures.set(captureId, { dataUrl, ts: now });
    return captureId;
  });
  captureChain = job.catch(() => {});
  return job;
}

async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl);
  return res.blob();
}

// ------------------------------------------------------------------ gọi backend

class BackendError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code || 'backend';
  }
}

function linkAbort(reqId, ms) {
  const ctl = new AbortController();
  if (reqId) controllers.set(reqId, ctl);
  const timer = setTimeout(() => ctl.abort(new DOMException('timeout', 'TimeoutError')), ms);
  return {
    signal: ctl.signal,
    done() {
      clearTimeout(timer);
      if (reqId && controllers.get(reqId) === ctl) controllers.delete(reqId);
    },
  };
}

async function health(base) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), HEALTH_TIMEOUT_MS);
  try {
    const r = await fetch(`${base}/api/meta`, { signal: ctl.signal, cache: 'no-store' });
    return r.ok;
  } catch (_) {
    return false;
  } finally {
    clearTimeout(t);
  }
}

async function readDetail(res) {
  try {
    const j = await res.json();
    if (j && typeof j.detail === 'string') return j.detail;
  } catch (_) { /* không phải JSON */ }
  return `HTTP ${res.status}`;
}

// MV3: service worker bị tắt nếu một fetch chờ phản hồi > 30 s. Gọi API extension định kỳ để gia hạn
// trong lúc còn việc đang chạy (OCR / dịch có thể lâu hơn 30 s).
let busy = 0;
let keepTimer = 0;
function keepAliveStart() {
  busy++;
  if (!keepTimer) {
    keepTimer = setInterval(() => { try { chrome.runtime.getPlatformInfo(() => void chrome.runtime.lastError); } catch (_) { /* bỏ qua */ } }, 20_000);
  }
}
function keepAliveEnd() {
  busy = Math.max(0, busy - 1);
  if (!busy && keepTimer) { clearInterval(keepTimer); keepTimer = 0; }
}

async function callBackend(base, path, init, reqId) {
  const link = linkAbort(reqId, FETCH_TIMEOUT_MS);
  let res;
  keepAliveStart();
  try {
    res = await fetch(base + path, Object.assign({}, init, { signal: link.signal, cache: 'no-store' }));
  } catch (e) {
    if (link.signal.aborted) {
      const reason = link.signal.reason;
      if (reason && reason.name === 'TimeoutError') throw new BackendError('Máy chủ dịch phản hồi quá lâu', 'timeout');
      throw new BackendError('Đã huỷ', 'aborted');
    }
    const up = await health(base);
    throw new BackendError(up ? `Lỗi kết nối: ${e.message || e}` : ERR_NO_SERVER, up ? 'network' : 'no_server');
  } finally {
    link.done();
    keepAliveEnd();
  }
  if (!res.ok) {
    const err = new BackendError(await readDetail(res), `http_${res.status}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

function checkBackend(s) {
  if (!TAS.isLocalBackend(s.backendUrl)) {
    throw new BackendError('Địa chỉ máy chủ phải là 127.0.0.1 hoặc localhost', 'not_local');
  }
}

async function comicTranslate(captureId, reqId) {
  const s = await TAS.loadSettings();
  checkBackend(s);
  const cap = captures.get(captureId);
  captures.delete(captureId);
  if (!cap) throw new BackendError('Ảnh chụp đã hết hạn, bấm lại', 'capture_expired');
  const blob = await dataUrlToBlob(cap.dataUrl);
  return comicPost(s, blob, 'viewport.png', reqId);
}

function comicPost(s, blob, name, reqId) {
  const fd = new FormData();
  fd.append('file', blob, name);
  fd.append('lang', s.ocrLang || 'auto');
  fd.append('target', s.target || 'vi');
  fd.append('engine', s.engine || 'google');
  if (s.glossary) fd.append('glossary_slug', s.glossary);
  return callBackend(s.backendUrl, '/api/comic/translate', { method: 'POST', body: fd }, reqId);
}

// ------------------------------------------------------------------ chế độ cả trang: lấy ảnh, cắt lát, gộp khối

const SL = TASSlices;
const PAGE_SLICE_H = 1600;           // cao tối đa mỗi lát gửi OCR (OCR thu nhỏ cạnh dài > 2500 px làm hỏng chữ)
const PAGE_OVERLAP = 120;
const PAGE_MAX_W = 2400;
const IMG_CACHE_BYTES = 50_000_000;  // bộ nhớ dịch ảnh bền (chrome.storage.local, cần unlimitedStorage)
const IMG_CACHE_COUNT = 5000;
const RAM_CACHE_BYTES = 8_000_000;
const TEXT_CACHE_MAX = 3000;         // số cặp chữ gốc -> bản dịch giữ cho mỗi bộ cài đặt
const TEXT_CACHE_SIGS = 4;
const aborted = new Set();
const softStop = new Set();          // reqId: không gửi thêm lát nào nữa (lát đang bay vẫn chạy xong và vào bộ nhớ)           // reqId đã huỷ (đã ghép tabId)
const refererSet = new Map();        // host -> giá trị Referer đã đặt
const ramImg = new Map();            // khoá lưu -> {res, size}: bản RAM (LRU nhỏ) của bộ nhớ ảnh

function hashStr(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
  return h;
}

/** Quy tắc DNR (session): ảnh từ host này, do extension tải, gửi kèm Referer = origin trang đang đọc. */
async function ensureReferer(imgUrl, origin) {
  if (!origin || !chrome.declarativeNetRequest || !chrome.declarativeNetRequest.updateSessionRules) return;
  let u;
  try { u = new URL(imgUrl); } catch (_) { return; }
  if (!/^https?:$/.test(u.protocol)) return;
  const value = origin.replace(/\/+$/, '') + '/';
  if (refererSet.get(u.hostname) === value) return;
  const id = 1000 + (hashStr(u.hostname) % 90000);
  try {
    await chrome.declarativeNetRequest.updateSessionRules({
      removeRuleIds: [id],
      addRules: [{
        id, priority: 1,
        action: { type: 'modifyHeaders', requestHeaders: [{ header: 'Referer', operation: 'set', value }] },
        condition: {
          requestDomains: [u.hostname], initiatorDomains: [chrome.runtime.id],
          resourceTypes: ['xmlhttprequest', 'other', 'image'],
        },
      }],
    });
    refererSet.set(u.hostname, value);
  } catch (e) {
    console.warn('[TAS] không đặt được Referer', e);
  }
}

async function fetchImageBlob(url, origin, signal) {
  await ensureReferer(url, origin);
  let res;
  try {
    res = await fetch(url, { credentials: 'include', signal });
  } catch (e) {
    if (signal.aborted) throw new BackendError('Đã huỷ', 'aborted');
    throw new BackendError('Không tải được ảnh: ' + (e.message || e), 'fetch_failed');
  }
  if (!res.ok) throw new BackendError(`Không tải được ảnh (HTTP ${res.status})`, 'fetch_failed');
  const blob = await res.blob();
  if (blob.size < 500 || (blob.type && !/^image\//i.test(blob.type) && !/octet-stream/i.test(blob.type))) {
    throw new BackendError('Trang trả về không phải ảnh', 'fetch_failed');
  }
  return blob;
}

// ---- bộ nhớ dịch ảnh bền: mỗi ảnh một khoá "ic:…" trong storage.local + chỉ mục LRU "icx".
//      Mục = {k, width, height, blocks, done:[[a,b]…] (đoạn đã dịch, px nguồn), complete}. Ảnh dịch dở giữ lại để làm tiếp phần thiếu.
const store = () => chrome.storage.local;

/** Phiên bản bộ nhớ bền thay đổi (CACHE_VERSION) -> xoá mọi mục "ic:"/"tc:" + chỉ mục cũ (có thể chứa bản dịch hỏng). */
async function migrateCache() {
  try {
    const got = await store().get('cv');
    if (got && got.cv === TAS.CACHE_VERSION) return;
    const all = await store().get(null);
    const old = Object.keys(all || {}).filter((k) => k.startsWith('ic:') || k.startsWith('tc:') || k === 'icx' || k === 'tcx');
    if (old.length) await store().remove(old);
    await store().set({ cv: TAS.CACHE_VERSION });
  } catch (_) { /* bỏ qua */ }
}
const cacheReady = migrateCache();
let icIdx = null;                    // Map khoá lưu -> {size, ts}
let icIdxTimer = 0;

async function icLoad() {
  await cacheReady;
  if (icIdx) return icIdx;
  icIdx = new Map();
  try {
    const got = await store().get('icx');
    for (const [sk, size, ts] of (got && got.icx) || []) icIdx.set(sk, { size, ts });
  } catch (_) { /* không có storage */ }
  return icIdx;
}

function icIdxSave() {
  clearTimeout(icIdxTimer);
  icIdxTimer = setTimeout(() => {
    const arr = [];
    for (const [sk, v] of icIdx) arr.push([sk, v.size, v.ts]);
    try { store().set({ icx: arr }); } catch (_) { /* bỏ qua */ }
  }, 1000);
}

const storeKey = (k) => 'ic:' + hashStr(k).toString(36) + '-' + hashStr(k.split('').reverse().join('')).toString(36) + '-' + k.length;

function ramPut(sk, res) {
  ramImg.delete(sk);
  ramImg.set(sk, { res, size: JSON.stringify(res).length });
  let total = 0;
  for (const v of ramImg.values()) total += v.size;
  for (const [key, v] of ramImg) {
    if (total <= RAM_CACHE_BYTES) break;
    ramImg.delete(key);
    total -= v.size;
  }
}

async function icGet(k) {
  const sk = storeKey(k);
  const m = ramImg.get(sk);
  if (m && m.res.k === k) { ramImg.delete(sk); ramImg.set(sk, m); return m.res; }
  await icLoad();
  if (!icIdx.has(sk)) return null;
  try {
    const got = await store().get(sk);
    const v = got && got[sk];
    if (v && v.k === k) {
      icIdx.get(sk).ts = Date.now();
      icIdxSave();
      ramPut(sk, v);
      return v;
    }
  } catch (_) { /* bỏ qua */ }
  return null;
}

async function icPut(k, res) {
  const sk = storeKey(k);
  const rec = Object.assign({ k }, res);
  ramPut(sk, rec);
  await icLoad();
  icIdx.set(sk, { size: JSON.stringify(rec).length, ts: Date.now() });
  let total = 0;
  for (const v of icIdx.values()) total += v.size;
  const drop = [];
  for (const [key, v] of [...icIdx.entries()].sort((p, q) => p[1].ts - q[1].ts)) {
    if (total <= IMG_CACHE_BYTES && icIdx.size - drop.length <= IMG_CACHE_COUNT) break;
    if (key === sk) continue;
    drop.push(key);
    total -= v.size;
  }
  for (const key of drop) { icIdx.delete(key); ramImg.delete(key); }
  try {
    await store().set({ [sk]: rec });
    if (drop.length) await store().remove(drop);
  } catch (_) { /* đầy / không có: chỉ dùng RAM */ }
  icIdxSave();
}

// ---- bản dịch hỏng: trả nguyên văn nguồn (chỉ khác dấu câu) trong khi nguồn không phải ngôn ngữ đích -> không lưu bền
const normTr = (t) => String(t || '').replace(/[\s\p{P}\p{S}]+/gu, '').toLowerCase();
const NON_TARGET_SCRIPT = /[぀-ヿ㐀-鿿가-힯฀-๿Ѐ-ӿ؀-ۿ]/;
function looksUntranslated(src, tr, target, detected) {
  const a = normTr(src);
  if (!a || a !== normTr(tr)) return false;
  const tg = String(target || 'vi').slice(0, 2).toLowerCase();
  if (/^(zh|ja|ko)/.test(tg) ? false : NON_TARGET_SCRIPT.test(src)) return true;
  const d = String(detected || '').slice(0, 2).toLowerCase();
  return !!d && d !== 'auto' && d !== tg && /\S+\s+\S+/.test(String(src).trim()) && /\p{L}{3}/u.test(src);
}

// ---- bộ nhớ dịch chữ: theo bộ cài đặt (nguồn|đích|engine|glossary), LRU theo thứ tự chèn của Map
const textMem = new Map();           // sig -> {map: Map(text -> tr), det: string, dirty: bool}
let textTimer = 0;

async function textLoad(sig) {
  await cacheReady;
  let e = textMem.get(sig);
  if (e) return e;
  e = { map: new Map(), det: '', dirty: false };
  textMem.set(sig, e);
  try {
    const got = await store().get('tc:' + sig);
    const v = got && got['tc:' + sig];
    if (v && Array.isArray(v.e)) { for (const [t, tr] of v.e) e.map.set(t, tr); e.det = v.d || ''; }
  } catch (_) { /* bỏ qua */ }
  return e;
}

function textSave(sig) {
  clearTimeout(textTimer);
  textTimer = setTimeout(async () => {
    try {
      const got = await store().get('tcx');
      const sigs = ((got && got.tcx) || []).filter((x) => x !== sig);
      sigs.push(sig);
      const drop = sigs.length > TEXT_CACHE_SIGS ? sigs.splice(0, sigs.length - TEXT_CACHE_SIGS) : [];
      const out = { tcx: sigs };
      for (const [s2, e] of textMem) {
        if (!e.dirty) continue;
        e.dirty = false;
        out['tc:' + s2] = { e: [...e.map.entries()], d: e.det };
      }
      await store().set(out);
      if (drop.length) { await store().remove(drop.map((x) => 'tc:' + x)); for (const x of drop) textMem.delete(x); }
    } catch (_) { /* bỏ qua */ }
  }, 2000);
}

async function cacheInfo() {
  await icLoad();
  let bytes = 0;
  for (const v of icIdx.values()) bytes += v.size;
  let texts = 0;
  try {
    const got = await store().get('tcx');
    for (const sig of (got && got.tcx) || []) {
      const e = await textLoad(sig);
      texts += e.map.size;
      for (const [t, tr] of e.map) bytes += (t.length + tr.length) * 2;
    }
  } catch (_) { /* bỏ qua */ }
  return { ok: true, images: icIdx.size, texts, bytes };
}

async function cacheClear() {
  await icLoad();
  const keys = [...icIdx.keys(), 'icx', 'tcx'];
  try {
    const got = await store().get('tcx');
    for (const sig of (got && got.tcx) || []) keys.push('tc:' + sig);
  } catch (_) { /* bỏ qua */ }
  for (const sig of textMem.keys()) keys.push('tc:' + sig);
  icIdx = new Map();
  ramImg.clear();
  textMem.clear();
  try { await store().remove(keys); } catch (_) { /* bỏ qua */ }
  return { ok: true };
}

/** Dọn khoá cài đặt đã bỏ (vd. "Dịch trước") và bộ nhớ tạm kiểu cũ (storage.session "pm:…"). */
async function dropStaleKeys() {
  try {
    await chrome.storage.sync.remove(['prefetch', 'prefetchScreens', 'prefetchMode', 'ahead', 'precache']);
    const old = await chrome.storage.session.get(null);
    const keys = Object.keys(old || {}).filter((k) => k.startsWith('pm:'));
    if (keys.length) await chrome.storage.session.remove(keys);
  } catch (_) { /* bỏ qua */ }
}

function sendPart(tabId, reqId, width, height, blocks) {
  if (!reqId || tabId === 'x') return;
  try {
    chrome.tabs.sendMessage(tabId, { type: MSG.PAGE_PART, reqId, width, height, blocks }).catch(() => {});
  } catch (_) { /* tab đã đóng */ }
}

async function pageImage(msg, rid, tabId) {
  const s = await TAS.loadSettings();
  checkBackend(s);
  const sig = [s.ocrLang, s.target, s.engine, s.glossary].join('|');   // (CACHE_VERSION: migrateCache xoá mục cũ)
  const ck = msg.cacheKey ? `${sig}|${msg.cacheKey}` : '';
  let entry = ck ? await icGet(ck) : null;
  if (entry && entry.complete) {
    return { ok: true, cached: true, width: entry.width, height: entry.height, blocks: entry.blocks };
  }
  if (entry && entry.blocks.length) sendPart(tabId, msg.reqId, entry.width, entry.height, entry.blocks);   // phần đã dịch: hiện ngay
  const ctl = new AbortController();
  controllers.set(rid, ctl);
  keepAliveStart();
  try {
    let blob;
    if (msg.dataUrl) blob = await dataUrlToBlob(msg.dataUrl);
    else if (msg.url) blob = await fetchImageBlob(msg.url, msg.origin, ctl.signal);
    else throw new BackendError('Thiếu nguồn ảnh', 'fetch_failed');
    if (aborted.has(rid)) throw new BackendError('Đã huỷ', 'aborted');
    if (softStop.has(rid)) throw new BackendError('Đã dừng', 'aborted');

    let bmp;
    try { bmp = await createImageBitmap(blob); } catch (_) {
      throw new BackendError('Không giải mã được ảnh', 'decode_failed');
    }
    const W = bmp.width;
    const H = bmp.height;
    if (entry && (entry.width !== W || entry.height !== H)) entry = null;   // ảnh đã đổi: làm lại từ đầu
    const done = entry ? entry.done.map((r) => r.slice()) : [];
    const all = entry ? entry.blocks.slice() : [];
    let badBlock = false;                    // có khối dịch = chữ OCR -> không lưu bền ảnh này (lần sau thử lại)
    const sc = W > PAGE_MAX_W ? PAGE_MAX_W / W : 1;
    const view = Array.isArray(msg.view) ? [msg.view[0] * H, msg.view[1] * H] : null;
    const work = SL.planWork(H, Math.floor(PAGE_SLICE_H / sc), Math.round(PAGE_OVERLAP / sc), done, view);
    // Backend OCR xử lý tuần tự nên gửi nhiều lát song song không nhanh hơn: chạy lần lượt, lát đang hiện trước.
    for (let k = 0; k < work.length; k++) {
      if (aborted.has(rid)) throw new BackendError('Đã huỷ', 'aborted');
      if (softStop.has(rid)) throw new BackendError('Đã dừng', 'aborted');    // tắt chế độ: không phát lát mới
      const sl = work[k];
      let part;
      if (work.length === 1 && H === sl.h && sc === 1 && /^image\/(png|jpeg)$/.test(blob.type)) part = blob;
      else {
        const cw = Math.round(W * sc);
        const ch = Math.max(1, Math.round(sl.h * sc));
        const cv = new OffscreenCanvas(cw, ch);
        cv.getContext('2d').drawImage(bmp, 0, sl.y, W, sl.h, 0, 0, cw, ch);
        part = await cv.convertToBlob({ type: 'image/png' });
      }
      const j = await comicPost(s, part, `slice${k}.png`, `${rid}:${k}`);
      const f = (j.width || Math.round(W * sc)) / W;      // pixel gửi đi / pixel gốc (ngang = dọc)
      const mapped = [];
      for (const b of Array.isArray(j.blocks) ? j.blocks : []) {
        if (!Array.isArray(b.bbox) || b.bbox.length < 4) continue;
        if (b.translation != null && looksUntranslated(b.text, b.translation, s.target, '')) badBlock = true;
        const [bx, by, bw, bh] = b.bbox.map(Number);
        mapped.push(Object.assign({}, b, { bbox: [bx / f, by / f + sl.y, bw / f, bh / f] }));
      }
      SL.mergeBlocks(all, mapped);
      done.push([sl.y, sl.y + sl.h]);
      const last = k === work.length - 1;
      if (ck && !badBlock) await icPut(ck, { width: W, height: H, blocks: all, done, complete: last });
      if (!last) sendPart(tabId, msg.reqId, W, H, all);          // hiện dần từng lát
    }
    if (bmp.close) bmp.close();
    if (ck && !badBlock && !work.length) await icPut(ck, { width: W, height: H, blocks: all, done, complete: true });
    return { ok: true, width: W, height: H, blocks: all };
  } finally {
    if (controllers.get(rid) === ctl) controllers.delete(rid);
    aborted.delete(rid);
    softStop.delete(rid);
    keepAliveEnd();
  }
}

async function batchTranslate(texts, reqId) {
  const s = await TAS.loadSettings();
  checkBackend(s);
  const target = s.target || 'vi';
  const sig = [s.source || 'auto', target, s.engine || 'google', s.glossary || '', s.autoNames ? 1 : 0].join('|');
  const cache = await textLoad(sig);
  const miss = [...new Set(texts)].filter((t) => !cache.map.has(t));
  const fresh = new Map();                       // bản dịch nghi hỏng: trả cho lần này, không lưu
  if (miss.length) {
    const body = { texts: miss, source: s.source || 'auto', target, engine: s.engine || 'google', auto_names: !!s.autoNames };
    if (s.glossary) body.glossary_slug = s.glossary;
    const j = await callBackend(s.backendUrl, '/api/translate/batch', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }, reqId);
    if (!j || !Array.isArray(j.translations) || j.translations.length !== miss.length) {
      throw new BackendError('Máy chủ trả số bản dịch không khớp', 'mismatch');
    }
    const bad = new Set(Array.isArray(j.untranslated) ? j.untranslated.map(Number) : []);
    const flags = Array.isArray(j.items) ? j.items : (Array.isArray(j.status) ? j.status : null);   // phòng khi máy chủ thêm cờ theo mục
    miss.forEach((t, i) => {
      const tr = j.translations[i];
      if (typeof tr !== 'string' || !tr.trim()) return;
      const f = flags && flags[i];
      const failed = bad.has(i) || (f && (f.ok === false || f.failed === true || f.untranslated === true)) ||
        looksUntranslated(t, tr, target, j.detected);
      if (failed) fresh.set(t, tr); else cache.map.set(t, tr);
    });
    if (j.detected && j.detected !== 'auto') cache.det = j.detected;
    cache.dirty = true;
  }
  const out = texts.map((t) => {
    if (fresh.has(t)) return fresh.get(t);
    const tr = cache.map.get(t);
    if (tr === undefined) return '';
    cache.map.delete(t);                        // đưa lên cuối = dùng gần nhất
    cache.map.set(t, tr);
    return tr;
  });
  while (cache.map.size > TEXT_CACHE_MAX) cache.map.delete(cache.map.keys().next().value);
  textSave(sig);
  return { translations: out, detected: cache.det };
}

// ------------------------------------------------------------------ message

function errPayload(e) {
  return { ok: false, error: (e && e.message) || String(e), code: (e && e.code) || 'error' };
}

const HANDLED = [MSG.CAPTURE, MSG.COMIC, MSG.BATCH, MSG.ABORT, MSG.PAGE_IMG, MSG.WARM, MSG.LOAD, MSG.CACHE_INFO, MSG.CACHE_CLEAR, MSG.TAB_SHOW];

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !HANDLED.includes(msg.type)) return false;
  // reqId của content script chỉ đếm trong từng tab -> ghép tabId để Esc ở tab A không huỷ việc của tab B.
  const tabId = sender && sender.tab ? sender.tab.id : 'x';
  const rid = msg.reqId ? `${tabId}:${msg.reqId}` : null;
  const run = async () => {
    switch (msg.type) {
      case MSG.CAPTURE: {
        if (!sender.tab) throw new BackendError('Không xác định được tab', 'no_tab');
        return { ok: true, captureId: await capture(sender.tab.windowId) };
      }
      case MSG.COMIC:
        return Object.assign({ ok: true }, await comicTranslate(msg.captureId, rid));
      case MSG.BATCH: {
        const texts = Array.isArray(msg.texts) ? msg.texts.map((t) => String(t)) : [];
        if (!texts.length) return { ok: true, translations: [] };
        return Object.assign({ ok: true }, await batchTranslate(texts, rid));
      }
      case MSG.PAGE_IMG:
        return pageImage(msg, rid, tabId);
      case MSG.LOAD: {            // chèn phần nặng của content script vào tab gọi
        if (!sender.tab) throw new BackendError('Không xác định được tab', 'no_tab');
        await chrome.scripting.executeScript({ target: { tabId: sender.tab.id, frameIds: [0] }, files: ['content.js', 'pagemode.js'] });
        return { ok: true };
      }
      case MSG.WARM: {
        const st = await TAS.loadSettings();
        try {
          const r = await fetch(`${st.backendUrl}/api/meta`, { cache: 'no-store', signal: AbortSignal.timeout(4000) });
          const j = r.ok ? await r.json() : null;
          return { ok: !!j, warm: !!(j && j.warm) };
        } catch (_) { return { ok: false, warm: false }; }
      }
      case MSG.CACHE_INFO:
        return cacheInfo();
      case MSG.TAB_SHOW:
        return { ok: await sendToTab({ id: msg.tabId, url: msg.url }, MSG.SHOW) };
      case MSG.CACHE_CLEAR:
        return cacheClear();
      case MSG.ABORT: {
        if (rid && msg.soft) {                 // tắt chế độ trang: chặn lát kế tiếp, giữ lát đang bay
          softStop.add(rid);
          if (softStop.size > 500) softStop.delete(softStop.values().next().value);
        } else if (rid) {
          aborted.add(rid);
          if (aborted.size > 500) aborted.delete(aborted.values().next().value);
          for (const [k, c] of controllers) if (k === rid || k.startsWith(rid + ':')) c.abort();
        }
        if (msg.captureId) captures.delete(msg.captureId);
        return { ok: true };
      }
      default:
        return undefined;
    }
  };
  run().then((r) => sendResponse(r), (e) => sendResponse(errPayload(e)));
  return true;  // trả lời bất đồng bộ
});

// ------------------------------------------------------------------ kích hoạt từ tab

async function sendToTab(tab, type) {
  if (!tab || tab.id == null || !/^https?:/i.test(tab.url || 'http:')) return false;
  try {
    await chrome.tabs.sendMessage(tab.id, { type });
    return true;
  } catch (_) {
    // Tab mở trước khi cài extension: chưa có content script -> chèn rồi gửi lại.
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['common.js', 'boot.js'] });
      await chrome.tabs.sendMessage(tab.id, { type });
      return true;
    } catch (e2) {
      console.warn('[TAS] không gửi được tới tab', e2);
      return false;
    }
  }
}

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (!tab) [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (command === 'translate-viewport') sendToTab(tab, MSG.TRIGGER);
  else if (command === 'toggle-auto') sendToTab(tab, MSG.TOGGLE_AUTO);
});

const MENU_ID = 'tas-translate-viewport';
const MENU_SHOW_ID = 'tas-show-button';

chrome.runtime.onInstalled.addListener(() => {
  dropStaleKeys();
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: 'Dịch vùng nhìn thấy',
      contexts: ['page', 'image', 'selection', 'link', 'video'],
      documentUrlPatterns: ['http://*/*', 'https://*/*'],
    });
    chrome.contextMenus.create({
      id: MENU_SHOW_ID,
      title: 'Hiện nút dịch',
      contexts: ['page', 'image', 'selection', 'link', 'video'],
      documentUrlPatterns: ['http://*/*', 'https://*/*'],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === MENU_ID) sendToTab(tab, MSG.TRIGGER);
  else if (info.menuItemId === MENU_SHOW_ID) sendToTab(tab, MSG.SHOW);
});
