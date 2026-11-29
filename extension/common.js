/* TranslaterArtSup extension — cài đặt mặc định + tiện ích dùng chung.
 * Nạp ở: content script (trước content.js), popup.html, background (importScripts / background.scripts).
 * Không dùng module ES để chạy được ở cả ba nơi và trên Firefox.
 */
/* global globalThis */
(function (root) {
  'use strict';

  const DEFAULTS = Object.freeze({
    backendUrl: 'http://127.0.0.1:8765',
    source: 'auto',        // ngôn ngữ nguồn cho chữ trên trang
    target: 'vi',
    engine: 'google',
    ocrLang: 'auto',       // ngôn ngữ OCR cho ảnh
    glossary: '',          // slug glossary, '' = không dùng
    autoNames: true,       // tự nhận tên riêng (Hán-Việt) — backend có thể bỏ qua
    imageMode: true,
    textMode: true,
    keepOnScroll: false,
    autoMode: false,
    opacity: 0.96,
    tapMode: 'page',       // 'page' = dịch cả trang (mặc định) | 'viewport' = chỉ khung đang nhìn
    disabledSites: [],     // hostname tắt hẳn extension
    webTranslate: true,    // "Dịch web": tự dịch mọi trang không phải ngôn ngữ đích
    excludeSites: [       // "Không dịch các trang:" (tự dịch bỏ qua; bấm nút tay vẫn dùng được)
      'mail.google.com', 'accounts.google.com', '*.bank', 'vietcombank.com.vn', 'techcombank.com.vn',
      'mbbank.com.vn', 'tpb.vn', 'vpbank.com.vn', 'acb.com.vn', 'bidv.com.vn', 'vietinbank.vn',
      'momo.vn', 'zalopay.vn', 'paypal.com', 'localhost', '127.0.0.1',
    ],
  });

  const MSG = Object.freeze({
    CAPTURE: 'tas:capture',          // content -> bg: chụp khung nhìn, trả {ok, captureId}
    COMIC: 'tas:comic',              // content -> bg: {captureId, reqId} -> {ok, width, height, blocks}
    BATCH: 'tas:batch',              // content -> bg: {texts, reqId} -> {ok, translations}
    ABORT: 'tas:abort',              // content -> bg: {reqId}
    PAGE_IMG: 'tas:page-image',      // content -> bg: {reqId, url|dataUrl, cacheKey, origin, view?} -> {ok, width, height, blocks}
    PAGE_PART: 'tas:page-part',      // bg -> content: kết quả dở dang của một ảnh {reqId, width, height, blocks}
    CACHE_INFO: 'tas:cache-info',    // popup -> bg: {ok, images, texts, bytes}
    CACHE_CLEAR: 'tas:cache-clear',  // popup -> bg: xoá bộ nhớ dịch (ảnh + chữ)
    LOAD: 'tas:load',                // boot -> bg: chèn content.js + pagemode.js vào tab này
    TRIGGER: 'tas:trigger',          // bg/popup -> content: dịch khung nhìn
    TOGGLE_AUTO: 'tas:toggle-auto',  // bg -> content
    TAB_SHOW: 'tas:tab-show',        // popup -> bg: {tabId, url} gửi SHOW tới tab (chèn content script nếu thiếu)
    WARM: 'tas:warm',                // content -> bg: hỏi /api/meta, trả {ok, warm}
    SHOW: 'tas:show',                // bg/popup -> content: hiện lại nút đã ẩn bằng ⓧ
  });

  const CACHE_VERSION = 2;           // tăng khi bộ nhớ dịch bền có thể chứa bản dịch hỏng -> background xoá mục phiên bản cũ

  const ERR_NO_SERVER = 'Chưa chạy server dịch — mở run.bat';

  function normalizeUrl(u) {
    let s = String(u || '').trim();
    if (!s) return DEFAULTS.backendUrl;
    if (!/^https?:\/\//i.test(s)) s = 'http://' + s;
    return s.replace(/\/+$/, '');
  }

  /** Chỉ cho phép backend ở máy local (không bao giờ gửi nội dung trang ra ngoài). */
  function isLocalBackend(u) {
    try {
      const url = new URL(normalizeUrl(u));
      return (url.protocol === 'http:' || url.protocol === 'https:') &&
        ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
    } catch (_) {
      return false;
    }
  }

  /** host khớp một mục của danh sách loại trừ ("a.com" gồm cả subdomain; "*.bank" = mọi tên miền .bank). */
  function hostMatches(host, list) {
    host = String(host || '').toLowerCase();
    return (list || []).some((raw) => {
      const e = String(raw || '').trim().toLowerCase();
      if (!e) return false;
      if (e.startsWith('*.')) return host.endsWith(e.slice(1)) || host === e.slice(2);
      return host === e || host.endsWith('.' + e);
    });
  }

  async function loadSettings() {
    let got = {};
    try {
      got = await chrome.storage.sync.get(null);
    } catch (_) { /* storage lỗi -> mặc định */ }
    const s = Object.assign({}, DEFAULTS, got || {});
    s.backendUrl = normalizeUrl(s.backendUrl);
    if (!Array.isArray(s.disabledSites)) s.disabledSites = [];
    if (!Array.isArray(s.excludeSites)) s.excludeSites = DEFAULTS.excludeSites.slice();
    const op = Number(s.opacity);
    s.opacity = Number.isFinite(op) ? Math.min(1, Math.max(0.3, op)) : DEFAULTS.opacity;
    return s;
  }

  root.TAS = Object.freeze({ DEFAULTS, MSG, CACHE_VERSION, ERR_NO_SERVER, normalizeUrl, isLocalBackend, hostMatches, loadSettings });
})(typeof globalThis !== 'undefined' ? globalThis : self);
