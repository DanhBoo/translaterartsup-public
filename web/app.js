/* TranslaterArtSup — lõi UI: API, toast, lưu cài đặt, tab, meta, glossary chung.
 * Quy tắc an toàn: không bao giờ đưa văn bản gốc / bản dịch vào innerHTML,
 * chỉ dùng textContent / createElement (helper el()).
 */
'use strict';

(function () {
  const TA = (window.TA = {
    modules: [],          // init(TA) của từng tab, gọi sau khi có meta
    meta: null,
    langNames: {},
    glossaries: [],
    lastDetected: {},     // ngôn ngữ nguồn nhận diện gần nhất, theo tab: {text: 'zh-CN', ...}
  });

  /* ---------- tiện ích DOM ---------- */
  TA.$ = (sel, root) => (root || document).querySelector(sel);
  TA.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /** el('div', {class: 'x', onclick: fn}, 'text', childNode) — text luôn qua textContent */
  TA.el = function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else if (k === 'dataset') Object.assign(node.dataset, v);
        else node.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (const c of children) {
      if (c == null || c === false) continue;
      node.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return node;
  };

  TA.isTyping = function () {
    const a = document.activeElement;
    if (!a) return false;
    const tag = a.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT' || a.isContentEditable) return true;
    if (tag === 'INPUT') {
      const t = (a.type || 'text').toLowerCase();
      return !['button', 'submit', 'checkbox', 'radio', 'range', 'file', 'reset'].includes(t);
    }
    return false;
  };

  TA.safeHttpUrl = function (u) {
    try {
      const url = new URL(u, location.href);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
    } catch (_) { return null; }
  };

  TA.copyText = async function (text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      const ta = TA.el('textarea', { style: 'position:fixed;left:-9999px;top:0' });
      ta.value = text;
      document.body.append(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
      ta.remove();
      return ok;
    }
  };

  TA.downloadBlob = function (blob, name) {
    const url = URL.createObjectURL(blob);
    const a = TA.el('a', { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  /* ---------- localStorage ---------- */
  const PREFIX = 'tas.';
  TA.store = {
    get(key, def) {
      try {
        const v = localStorage.getItem(PREFIX + key);
        return v == null ? def : JSON.parse(v);
      } catch (_) { return def; }
    },
    set(key, val) {
      try { localStorage.setItem(PREFIX + key, JSON.stringify(val)); } catch (_) { /* quota / private mode */ }
    },
    remove(key) {
      try { localStorage.removeItem(PREFIX + key); } catch (_) { /* private mode */ }
    },
  };

  /* ---------- toast ---------- */
  TA.toast = function (msg, kind = 'error', ms) {
    const box = TA.$('#toasts');
    const close = TA.el('button', { type: 'button', 'aria-label': 'Đóng' }, '×');
    const t = TA.el('div', { class: 'toast ' + kind, role: kind === 'error' ? 'alert' : 'status' },
      TA.el('span', { class: 't-msg' }, msg), close);
    const remove = () => t.remove();
    close.addEventListener('click', remove);
    box.append(t);
    while (box.children.length > 5) box.firstElementChild.remove();
    const life = ms != null ? ms : (kind === 'error' ? 12000 : 3500);
    if (life > 0) setTimeout(remove, life);
    return t;
  };

  /* ---------- API ---------- */
  class ApiError extends Error {
    constructor(msg, status) { super(msg); this.status = status; }
  }
  TA.ApiError = ApiError;

  function detailText(body, status) {
    if (body && body.detail != null) {
      const d = body.detail;
      if (typeof d === 'string') return d;
      if (Array.isArray(d)) {
        return d.map((x) => (x && x.msg ? (x.loc ? x.loc.join('.') + ': ' : '') + x.msg : JSON.stringify(x))).join('\n');
      }
      return JSON.stringify(d);
    }
    return 'Lỗi máy chủ (HTTP ' + status + ')';
  }

  /** api('/api/x', {method, json, form, signal, query}) → JSON; lỗi → ApiError(detail) */
  TA.api = async function (path, opts = {}) {
    let url = path;
    if (opts.query) {
      const q = new URLSearchParams();
      for (const [k, v] of Object.entries(opts.query)) if (v != null && v !== '') q.set(k, v);
      const s = q.toString();
      if (s) url += (url.includes('?') ? '&' : '?') + s;
    }
    const init = { method: opts.method || (opts.json || opts.form ? 'POST' : 'GET'), signal: opts.signal, headers: {} };
    if (opts.json) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(opts.json);
    } else if (opts.form) {
      init.body = opts.form;
    }
    let res;
    try {
      res = await fetch(url, init);
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      setStatus(false);
      throw new ApiError('Không kết nối được máy chủ (' + location.host + '). Đã chạy run.bat chưa?', 0);
    }
    let body = null;
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      try { body = await res.json(); } catch (_) { body = null; }
    } else if (!res.ok) {
      try {
        const txt = (await res.text()).trim();
        body = txt && !txt.startsWith('<') ? { detail: txt.slice(0, 300) } : null;  // bỏ trang lỗi HTML
      } catch (_) { body = null; }
    }
    if (!res.ok) throw new ApiError(detailText(body, res.status), res.status);
    setStatus(true);
    return body;
  };

  /** báo lỗi API qua toast (bỏ qua khi người dùng tự huỷ) */
  TA.showError = function (e, prefix) {
    if (e && e.name === 'AbortError') return;
    const msg = (e && e.message) || String(e);
    TA.toast(prefix ? prefix + ': ' + msg : msg, 'error');
    if (!(e instanceof ApiError)) console.error(e);
  };

  /** nguồn hiển thị của ảnh từ URL (trình duyệt tải thẳng). mock.js có thể ghi đè. */
  TA.imageSrc = function (url) { return url; };

  /* ---------- trạng thái máy chủ ---------- */
  function setStatus(ok) {
    const dot = TA.$('#status-dot');
    const txt = TA.$('#status-text');
    if (!dot) return;
    dot.className = 'dot ' + (ok ? 'ok' : 'bad');
    txt.textContent = ok ? 'Máy chủ: đang chạy' : 'Máy chủ: mất kết nối';
  }
  TA.setStatus = setStatus;

  /* ---------- tab ---------- */
  function activateTab(name) {
    if (!TA.$('#panel-' + name)) name = 'text';
    for (const t of TA.$$('.tab')) {
      const on = t.dataset.tab === name;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    }
    for (const p of TA.$$('.panel')) p.classList.toggle('active', p.id === 'panel-' + name);
    TA.activeTab = name;
    TA.store.set('tab', name);
    document.dispatchEvent(new CustomEvent('ta:tab', { detail: name }));
  }
  TA.activateTab = activateTab;

  /* ---------- meta / select ---------- */
  const FALLBACK_LANGS = [
    ['auto', 'Tự nhận diện'], ['vi', 'Tiếng Việt'], ['zh-CN', 'Tiếng Trung (giản thể)'], ['zh-TW', 'Tiếng Trung (phồn thể)'],
    ['ja', 'Tiếng Nhật'], ['en', 'Tiếng Anh'], ['ko', 'Tiếng Hàn'], ['fr', 'Tiếng Pháp'], ['de', 'Tiếng Đức'],
    ['es', 'Tiếng Tây Ban Nha'], ['ru', 'Tiếng Nga'], ['th', 'Tiếng Thái'], ['id', 'Tiếng Indonesia'],
    ['pt', 'Tiếng Bồ Đào Nha'], ['it', 'Tiếng Ý'],
  ].map(([code, name]) => ({ code, name }));
  const FALLBACK_ENGINES = [
    { name: 'google', label: 'Google Translate (web)', available: true, needs_key: false },
    { name: 'mymemory', label: 'MyMemory', available: true, needs_key: false },
    { name: 'llm', label: 'LLM (tuỳ chọn)', available: false, needs_key: true },
  ];

  TA.langName = (code) => TA.langNames[code] || code;

  function fillLangSelects(langs) {
    const src = TA.$('#sel-source');
    const tgt = TA.$('#sel-target');
    src.replaceChildren();
    tgt.replaceChildren();
    const hasAuto = langs.some((l) => l.code === 'auto');
    if (!hasAuto) src.append(TA.el('option', { value: 'auto' }, 'Tự nhận diện'));
    for (const l of langs) {
      const name = l.code === 'auto' ? 'Tự nhận diện' : l.name;
      TA.langNames[l.code] = name;
      src.append(TA.el('option', { value: l.code }, name));
      if (l.code !== 'auto') tgt.append(TA.el('option', { value: l.code }, name));
    }
    TA.langNames.auto = 'Tự nhận diện';
    for (const scope of LANG_SCOPES) {
      // chuẩn hoá giá trị đã lưu theo danh sách ngôn ngữ thật
      const cur = TA.langs[scope];
      setSelect(src, cur.source, 'auto');
      setSelect(tgt, cur.target, 'vi');
      TA.langs[scope] = { source: src.value, target: tgt.value };
    }
    applyLangScope();
  }

  /* ---------- ngôn ngữ nguồn/đích riêng từng tab ---------- */
  const LANG_SCOPES = ['text', 'novel', 'comic'];
  const SCOPE_NAMES = { text: 'Văn bản', novel: 'Truyện chữ', comic: 'Truyện tranh' };
  TA.langScope = 'text';
  TA.langs = {};

  /** đọc cài đặt ngôn ngữ từng tab; lần đầu chép từ khoá dùng chung cũ ("source"/"target") rồi xoá khoá cũ */
  function loadLangs() {
    const oldSrc = TA.store.get('source', null);
    const oldTgt = TA.store.get('target', null);
    for (const scope of LANG_SCOPES) {
      let source = TA.store.get(scope + '.source', null);
      let target = TA.store.get(scope + '.target', null);
      if (source == null) { source = oldSrc || 'auto'; TA.store.set(scope + '.source', source); }
      if (target == null) { target = oldTgt || 'vi'; TA.store.set(scope + '.target', target); }
      TA.langs[scope] = { source, target };
    }
    if (oldSrc != null || oldTgt != null) { TA.store.remove('source'); TA.store.remove('target'); }
  }

  /** đổi ngôn ngữ của một tab; nếu tab đó đang hiện thì cập nhật luôn bộ chọn */
  TA.setLangs = function (scope, source, target) {
    if (!TA.langs[scope]) return;
    TA.langs[scope] = { source, target };
    TA.store.set(scope + '.source', source);
    TA.store.set(scope + '.target', target);
    if (scope === TA.langScope) applyLangScope();
  };

  function applyLangScope() {
    const src = TA.$('#sel-source');
    const tgt = TA.$('#sel-target');
    const cur = TA.langs[TA.langScope];
    if (!src || !cur || !src.options.length) return;
    setSelect(src, cur.source, 'auto');
    setSelect(tgt, cur.target, 'vi');
    const hint = TA.$('#lang-scope');
    if (hint) hint.textContent = 'Ngôn ngữ riêng tab ' + SCOPE_NAMES[TA.langScope];
  }

  document.addEventListener('ta:tab', (ev) => {
    // tab Glossary không dịch → giữ ngôn ngữ của tab dịch gần nhất
    if (LANG_SCOPES.includes(ev.detail)) TA.langScope = ev.detail;
    applyLangScope();
  });

  function setSelect(sel, val, def) {
    const opts = Array.from(sel.options);
    const ok = (v) => opts.some((o) => o.value === v && !o.disabled);
    if (ok(val)) sel.value = val;
    else if (def != null && ok(def)) sel.value = def;
    else {
      const first = opts.find((o) => !o.disabled);
      if (first) sel.value = first.value;
    }
  }
  TA.setSelect = setSelect;

  function fillEngines(engines) {
    const sel = TA.$('#sel-engine');
    sel.replaceChildren();
    for (const e of engines) {
      const o = TA.el('option', { value: e.name }, e.label + (e.available ? '' : ' (chưa cấu hình)'));
      if (!e.available) {
        o.disabled = true;
        o.title = 'cần cấu hình .env';
      }
      sel.append(o);
    }
    setSelect(sel, TA.store.get('engine', 'google'), 'google');
  }

  /** cài đặt cho một tab (mặc định: tab dịch đang hiện). Ngôn ngữ theo tab, engine/glossary dùng chung. */
  TA.settings = (scope) => {
    const l = TA.langs[scope || TA.langScope] || TA.langs.text || {};
    return {
      source: l.source || 'auto',
      target: l.target || 'vi',
      engine: TA.$('#sel-engine').value || 'google',
      glossary_slug: TA.$('#sel-glossary').value || undefined,
      auto_names: TA.store.get('auto_names', true) !== false,
    };
  };

  /* ---------- engine dự phòng + cảnh báo QA (dùng chung cho các tab) ---------- */
  TA.FLAG_LABELS = {
    cjk_left: 'Còn sót chữ Hán/kana',
    pinyin_left: 'Còn sót phiên âm pinyin',
    register_mismatch: 'Xưng hô có thể lệch thể loại',
    length_ratio: 'Độ dài bất thường',
    paragraph_mismatch: 'Lệch số đoạn',
  };

  TA.engineLabel = function (name) {
    const e = ((TA.meta && TA.meta.engines) || []).find((x) => x && x.name === name);
    return e && e.label ? e.label : name;
  };

  /** chip "Đã chuyển sang <engine>" + chip cảnh báo QA từ response {engine?, flags?}; trả mảng node */
  TA.qaChips = function (r, requested) {
    const nodes = [];
    if (!r) return nodes;
    const flags = Array.isArray(r.flags) ? r.flags.map(String) : [];
    const used = r.engine ? String(r.engine) : '';
    if ((used && requested && used !== requested) || flags.includes('fallback')) {
      nodes.push(TA.el('span', {
        class: 'chip', title: 'Engine đã chọn (' + TA.engineLabel(requested) + ') lỗi hoặc bị giới hạn, máy chủ đã dùng engine dự phòng',
      }, 'Đã chuyển sang ' + (used ? TA.engineLabel(used) : 'engine dự phòng')));
    }
    for (const f of flags) {
      if (f === 'fallback') continue;
      nodes.push(TA.el('span', { class: 'chip', title: 'Cảnh báo kiểm tra chất lượng: ' + f }, '⚠ ' + (TA.FLAG_LABELS[f] || f)));
    }
    return nodes;
  };

  /* ---------- danh sách glossary (dùng chung) ---------- */
  TA.SLUG_RE = /^[a-z0-9_-]{1,64}$/;

  TA.renderGlossaryOptions = function () {
    const sel = TA.$('#sel-glossary');
    const cur = sel.value || TA.store.get('glossary', '');
    sel.replaceChildren(TA.el('option', { value: '' }, '(không dùng)'));
    for (const g of TA.glossaries) sel.append(TA.el('option', { value: g }, g));
    sel.value = TA.glossaries.includes(cur) ? cur : '';
    document.dispatchEvent(new CustomEvent('ta:glossaries'));
  };

  TA.loadGlossaries = async function () {
    try {
      const r = await TA.api('/api/glossary');
      TA.glossaries = Array.from(new Set((r && r.glossaries) || [])).sort();
    } catch (e) {
      TA.showError(e, 'Không tải được danh sách glossary');
    }
    TA.renderGlossaryOptions();
  };

  TA.addGlossaryName = function (slug) {
    if (!TA.glossaries.includes(slug)) {
      TA.glossaries.push(slug);
      TA.glossaries.sort();
      TA.renderGlossaryOptions();
    }
  };

  /** thêm 1 mục vào glossary; nếu chưa chọn bộ nào thì hỏi tên bộ */
  TA.addGlossaryEntry = async function (src, dst, slug) {
    src = (src || '').trim();
    dst = (dst || '').trim();
    if (!src || !dst) { TA.toast('Thiếu chữ gốc hoặc bản dịch.', 'error'); return null; }
    slug = slug || TA.$('#sel-glossary').value;
    if (!slug) {
      const ans = window.prompt('Chưa chọn glossary. Nhập tên bộ glossary (a-z, 0-9, -, _):', TA.store.get('gtab.slug', '') || 'chung');
      if (ans == null) return null;
      slug = ans.trim();
    }
    if (!TA.SLUG_RE.test(slug)) { TA.toast('Tên glossary không hợp lệ: chỉ a-z, 0-9, “-”, “_” (1–64 ký tự).', 'error'); return null; }
    try {
      const r = await TA.api('/api/glossary/' + encodeURIComponent(slug), { json: { src, dst } });
      TA.addGlossaryName(slug);
      if (!TA.$('#sel-glossary').value) {
        TA.$('#sel-glossary').value = slug;
        TA.store.set('glossary', slug);
      }
      TA.toast('Đã thêm “' + src + '” → “' + dst + '” vào ' + slug, 'ok');
      document.dispatchEvent(new CustomEvent('ta:glossary-changed', { detail: { slug, entries: r && r.entries } }));
      return r;
    } catch (e) {
      TA.showError(e, 'Không thêm được vào glossary');
      return null;
    }
  };

  TA.hanviet = async function (text) {
    const r = await TA.api('/api/hanviet', { query: { text } });
    return (r && r.hanviet) || '';
  };

  /* ---------- khởi động ---------- */
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Không tải được ' + src));
      document.head.append(s);
    });
  }

  async function boot() {
    if (/[?&]mock=1(&|$)/.test(location.search)) {
      try { await loadScript('mock.js'); } catch (e) { TA.showError(e); }
    }

    // tab
    for (const t of TA.$$('.tab')) t.addEventListener('click', () => activateTab(t.dataset.tab));
    TA.$('.tabs').addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
      const tabs = TA.$$('.tab');
      const i = tabs.findIndex((t) => t.dataset.tab === TA.activeTab);
      const n = tabs[(i + (ev.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      activateTab(n.dataset.tab);
      n.focus();
      ev.preventDefault();
      ev.stopPropagation();
    });
    loadLangs();
    activateTab(TA.store.get('tab', 'text'));

    // meta
    let meta;
    try {
      meta = await TA.api('/api/meta');
    } catch (e) {
      setStatus(false);
      TA.showError(e, 'Không tải được /api/meta');
      meta = { langs: FALLBACK_LANGS, engines: FALLBACK_ENGINES, ocr: {} };
    }
    TA.meta = meta;
    fillLangSelects(meta.langs && meta.langs.length ? meta.langs : FALLBACK_LANGS);
    fillEngines(meta.engines && meta.engines.length ? meta.engines : FALLBACK_ENGINES);

    for (const [id, key] of [['#sel-engine', 'engine'], ['#sel-glossary', 'glossary']]) {
      TA.$(id).addEventListener('change', (ev) => TA.store.set(key, ev.target.value));
    }
    const onLangChange = () => TA.setLangs(TA.langScope, TA.$('#sel-source').value, TA.$('#sel-target').value);
    TA.$('#sel-source').addEventListener('change', onLangChange);
    TA.$('#sel-target').addEventListener('change', onLangChange);

    await TA.loadGlossaries();

    for (const init of TA.modules) {
      try { init(TA); } catch (e) { console.error(e); TA.toast('Lỗi khởi tạo giao diện: ' + e.message); }
    }

    // ping trạng thái máy chủ mỗi 30 giây
    setInterval(async () => {
      try { await TA.api('/api/meta'); } catch (_) { setStatus(false); }
    }, 30000);
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
