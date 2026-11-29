/* Shim `chrome.*` tối thiểu để chạy content.js trong trang thường (không cần cài extension).
 * Giả lập background: LOAD / CAPTURE / COMIC / BATCH / PAGE_IMG / ABORT với phản hồi đóng hộp.
 * COMIC trả bbox bóng thoại (từ assets/bubbles.json) quy về pixel "ảnh chụp" = CSS px × devicePixelRatio,
 * đúng như backend thật nhận ảnh captureVisibleTab — để kiểm cả phép đổi toạ độ.
 * Điều khiển từ test: window.__TAS_HARNESS__.{delayMs, failNext, noServer, log...}
 */
'use strict';

(function () {
  const preset = window.__TAS_HARNESS__ || {};
  const H = window.__TAS_HARNESS__ = {
    log: [], softStopped: new Set(), sliceStarts: 0, sliceN: 0, captures: [], batches: [], comics: 0, aborted: new Set(),
    delayMs: 60, failNext: null, noServer: false, bubbles: null, hiddenAtCapture: [], decoy: true,
    tall: null, pmDelay: 350, pmLog: [], pmActive: 0, pmMax: 0, detected: preset.detected || '',
  };

  const listeners = { changed: [], message: [] };
  const areas = { sync: { webTranslate: false, excludeSites: [] }, local: {} };
  Object.assign(areas.sync, preset.defaults || {});
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('settings')) Object.assign(areas.sync, JSON.parse(q.get('settings')));
  } catch (_) { /* bỏ qua */ }

  function area(name) {
    return {
      async get(keys) {
        const all = areas[name];
        if (keys == null) return JSON.parse(JSON.stringify(all));
        const ks = typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
        const out = {};
        for (const k of ks) if (k in all) out[k] = JSON.parse(JSON.stringify(all[k]));
        return out;
      },
      async set(obj) {
        const changes = {};
        for (const [k, v] of Object.entries(obj)) {
          changes[k] = { oldValue: areas[name][k], newValue: v };
          areas[name][k] = JSON.parse(JSON.stringify(v));
        }
        setTimeout(() => listeners.changed.forEach((fn) => fn(changes, name)), 0);
      },
    };
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let seq = 0;

  async function waitOrAbort(reqId, ms) {
    const end = Date.now() + (ms || H.delayMs);
    while (Date.now() < end) {
      if (H.aborted.has(reqId)) return false;
      await sleep(10);
    }
    return !H.aborted.has(reqId);
  }

  function comicBlocks() {
    const dpr = window.devicePixelRatio || 1;
    const W = window.innerWidth;
    const Hh = window.innerHeight;
    const blocks = [];
    for (const img of document.querySelectorAll('img[data-asset]')) {
      const info = H.bubbles && H.bubbles.images[img.dataset.asset];
      if (!info) continue;
      const r = img.getBoundingClientRect();
      const s = r.width / H.bubbles.width;
      for (const b of info) {
        const x = r.left + b.bbox[0] * s;
        const y = r.top + b.bbox[1] * s;
        const w = b.bbox[2] * s;
        const h = b.bbox[3] * s;
        if (y + h < 0 || y > Hh || x + w < 0 || x > W) continue;
        blocks.push({ bbox: [x * dpr, y * dpr, w * dpr, h * dpr].map(Math.round), text: b.text,
          translation: 'VI: ' + b.text.replace(/\n/g, ''), vertical: false, score: 0.99 });
      }
    }
    if (H.decoy) {
      // Khối "OCR" nằm trên đoạn chữ thường (không phải ảnh) -> content.js phải bỏ.
      const p = [...document.querySelectorAll('p')].find((el) => {
        const r = el.getBoundingClientRect();
        return r.top > 0 && r.bottom < Hh;
      });
      if (p) {
        const r = p.getBoundingClientRect();
        blocks.push({ bbox: [r.left * dpr, r.top * dpr, Math.min(200, r.width) * dpr, 20 * dpr].map(Math.round),
          text: 'DECOY', translation: 'DECOY-SHOULD-BE-SKIPPED', vertical: false, score: 0.9 });
      }
    }
    return { width: Math.round(W * dpr), height: Math.round(Hh * dpr), blocks };
  }

  async function handle(msg) {
    if (msg.type !== 'tas:load') H.log.push({ t: performance.now(), type: msg.type, reqId: msg.reqId });
    if (H.noServer && msg.type !== 'tas:capture' && msg.type !== 'tas:abort') {
      await sleep(20);
      return { ok: false, error: 'Chưa chạy server dịch — mở run.bat', code: 'no_server' };
    }
    switch (msg.type) {
      case 'tas:capture': {
        const api = H.api;
        const wrap = api && api.shadow.querySelector('.wrap');
        H.hiddenAtCapture.push(!!(wrap && getComputedStyle(wrap).display === 'none'));
        H.captures.push(performance.now());
        await sleep(15);
        H.pendingCapture = comicBlocks();      // "ảnh chụp" tại thời điểm chụp
        return { ok: true, captureId: 'cap' + (++seq) };
      }
      case 'tas:comic': {
        H.comics++;
        const snap = H.pendingCapture;
        if (!(await waitOrAbort(msg.reqId))) return { ok: false, error: 'Đã huỷ', code: 'aborted' };
        if (H.failNext === 'comic') { H.failNext = null; return { ok: false, error: 'OCR lỗi (giả)', code: 'http_502' }; }
        return Object.assign({ ok: true }, snap);
      }
      case 'tas:load': {         // thay cho chrome.scripting.executeScript của background thật
        H.loads = (H.loads || 0) + 1;
        for (const f of ['../content.js', '../pagemode.js']) {
          await new Promise((res, rej) => { const el = document.createElement('script'); el.src = f; el.onload = res; el.onerror = rej; document.head.appendChild(el); });
        }
        return { ok: true };
      }
      case 'tas:batch': {
        H.batches.push(msg.texts.slice());
        if (!(await waitOrAbort(msg.reqId))) return { ok: false, error: 'Đã huỷ', code: 'aborted' };
        if (H.failNext === 'batch') { H.failNext = null; return { ok: false, error: 'Dịch lỗi (giả)', code: 'http_502' }; }
        return { ok: true, translations: msg.texts.map((t) => 'VI: ' + t), engine: 'fake', detected: H.detected || 'zh-CN', flags: [] };
      }
      case 'tas:page-image': {
        H.pmLog.push({ t: performance.now(), url: msg.url || '(data)', reqId: msg.reqId, cacheKey: msg.cacheKey, view: msg.view });
        H.pmActive++;
        H.pmMax = Math.max(H.pmMax, H.pmActive);
        let ok;
        if (H.sliceN > 1 && msg.url && !/blocked/.test(msg.url)) {     // giả lập background gửi N lát lần lượt (như pageImage thật)
          ok = true;
          for (let k = 0; k < H.sliceN && ok; k++) {
            if (H.softStopped.has(msg.reqId)) { ok = false; break; }   // tắt chế độ: không phát lát mới
            H.sliceStarts++;
            ok = await waitOrAbort(msg.reqId, H.pmDelay);
          }
        } else if (H.progressive && msg.url && !/blocked/.test(msg.url)) {     // giả lập background gửi từng lát: nửa trên về trước
          ok = await waitOrAbort(msg.reqId, H.pmDelay / 2);
          const nm = new URL(msg.url).pathname.split('/').pop();
          const inf = H.tall.images[nm] || [];
          if (ok) listeners.message.forEach((fn) => fn({ type: 'tas:page-part', reqId: msg.reqId, width: H.tall.width, height: H.tall.height,
            blocks: inf.filter((b) => b.bbox[1] < H.tall.height / 2).map((b) => ({ bbox: b.bbox, text: b.text, translation: 'VI: ' + b.text, score: 0.99, vertical: false })) }));
          ok = ok && await waitOrAbort(msg.reqId, H.pmDelay / 2);
        } else ok = await waitOrAbort(msg.reqId, H.pmDelay);
        H.pmActive--;
        if (!ok) return { ok: false, error: 'Đã huỷ', code: 'aborted' };
        if (msg.url && /blocked/.test(msg.url)) return { ok: false, error: 'HTTP 403 (giả)', code: 'fetch_failed' };
        const T = H.tall;
        const toBlock = (b) => ({ bbox: b.bbox, text: b.text, translation: 'VI: ' + b.text, score: 0.99, vertical: false });
        if (msg.dataUrl) {     // canvas: 800x1200 = nửa trên tall_1
          return { ok: true, width: 800, height: 1200, blocks: T.images['tall_1.png'].filter((b) => b.bbox[1] + b.bbox[3] < 1200).map(toBlock) };
        }
        const name = new URL(msg.url).pathname.split('/').pop();
        const info = T.images[name];
        return { ok: true, width: T.width, height: T.height, blocks: info ? info.map(toBlock) : [] };
      }
      case 'tas:warm':
        return { ok: true, warm: true };
      case 'tas:abort':
        if (msg.reqId && msg.soft) H.softStopped.add(msg.reqId);
        else if (msg.reqId) H.aborted.add(msg.reqId);
        return { ok: true };
      default:
        return undefined;
    }
  }

  window.chrome = {
    runtime: {
      sendMessage: (msg) => handle(msg),
      onMessage: { addListener: (fn) => listeners.message.push(fn) },
    },
    storage: {
      sync: area('sync'),
      local: area('local'),
      onChanged: { addListener: (fn) => listeners.changed.push(fn) },
    },
  };

  // Giả lập lệnh từ background (Alt+T, Alt+Shift+T, menu chuột phải).
  H.command = (type) => listeners.message.forEach((fn) => fn({ type }));
  H.areas = areas;
  H.fireChanged = (changes, area) => listeners.changed.forEach((fn) => fn(changes, area || 'sync'));
  H.ready = Promise.all([
    fetch('assets/bubbles.json').then((r) => r.json()).then((j) => { H.bubbles = j; }),
    fetch('assets/tall.json').then((r) => r.json()).then((j) => { H.tall = j; }),
  ]);
})();
