/* TranslaterArtSup extension — popup cài đặt (lưu chrome.storage.sync). */
/* global TAS */
'use strict';

const $ = (id) => document.getElementById(id);
const { DEFAULTS, MSG, ERR_NO_SERVER } = TAS;

const FALLBACK_LANGS = [
  ['auto', 'Tự nhận diện'], ['vi', 'Tiếng Việt'], ['zh-CN', 'Trung (giản thể)'], ['zh-TW', 'Trung (phồn thể)'],
  ['ja', 'Nhật'], ['en', 'Anh'], ['ko', 'Hàn'], ['fr', 'Pháp'], ['de', 'Đức'], ['es', 'Tây Ban Nha'],
  ['ru', 'Nga'], ['th', 'Thái'], ['id', 'Indonesia'], ['pt', 'Bồ Đào Nha'], ['it', 'Ý'],
];
const FALLBACK_ENGINES = [
  { name: 'google', label: 'Google', available: true },
  { name: 'microsoft', label: 'Microsoft (Edge)', available: true },
  { name: 'mymemory', label: 'MyMemory', available: true },
];

let settings = Object.assign({}, DEFAULTS);
let site = '';
let savedTimer = 0;

function option(value, label) {
  const o = document.createElement('option');
  o.value = value;
  o.textContent = label;        // textContent: dữ liệu từ server không bao giờ thành HTML
  return o;
}

function fillSelect(sel, items, value) {
  sel.replaceChildren(...items.map(([v, l]) => option(v, l)));
  if (value != null && ![...sel.options].some((o) => o.value === value)) sel.append(option(value, value));
  if (value != null) sel.value = value;
}

function flash(text) {
  const f = $('saved');
  f.textContent = text;
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => { f.textContent = ''; }, 1500);
}

async function save(patch) {
  Object.assign(settings, patch);
  try {
    await chrome.storage.sync.set(patch);
    flash('Đã lưu');
  } catch (e) {
    flash('Lỗi lưu: ' + (e.message || e));
  }
}

async function getJSON(path, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms || 3000);
  try {
    const r = await fetch(settings.backendUrl + path, { signal: ctl.signal, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

function setServer(ok, msg) {
  const dot = $('status');
  dot.className = 'dot ' + (ok ? 'ok' : 'err');
  dot.title = ok ? 'Máy chủ dịch đang chạy' : (msg || ERR_NO_SERVER);
  const box = $('serverMsg');
  box.hidden = ok;
  box.textContent = ok ? '' : (msg || ERR_NO_SERVER);
}

async function loadServerData() {
  $('openApp').href = settings.backendUrl + '/';
  if (!TAS.isLocalBackend(settings.backendUrl)) {
    setServer(false, 'Địa chỉ máy chủ phải là 127.0.0.1 hoặc localhost');
    return;
  }
  let meta = null;
  try {
    meta = await getJSON('/api/meta');
    setServer(true);
  } catch (_) {
    setServer(false, ERR_NO_SERVER);
  }
  const langs = meta && Array.isArray(meta.langs) ? meta.langs.map((l) => [l.code, l.name]) : FALLBACK_LANGS;
  fillSelect($('source'), langs, settings.source);
  fillSelect($('target'), langs.filter(([c]) => c !== 'auto'), settings.target);
  const engines = meta && Array.isArray(meta.engines) ? meta.engines : FALLBACK_ENGINES;
  fillSelect($('engine'), engines.map((e) => [e.name, (e.label || e.name) + (e.available === false ? ' (chưa cấu hình)' : '')]),
    settings.engine);
  if (meta && meta.ocr && !meta.ocr.rapidocr && !meta.ocr.tesseract) {
    $('imageMode').parentElement.title = 'Máy chủ chưa có OCR — dịch ảnh sẽ lỗi';
  }
  try {
    const g = await getJSON('/api/glossary');
    const list = Array.isArray(g.glossaries) ? g.glossaries : [];
    fillSelect($('glossary'), [['', '— không dùng —']].concat(list.map((s) => [s, s])), settings.glossary || '');
  } catch (_) {
    fillSelect($('glossary'), [['', '— không dùng —']], settings.glossary || '');
  }
}

/** "https://Mail.Google.com/x" -> "mail.google.com"; giữ "*.bank". */
function normHost(v) {
  let s = String(v || '').trim().toLowerCase();
  if (!s) return '';
  s = s.replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '').replace(/:\d+$/, '');
  return /^[*a-z0-9.\-]+$/.test(s) ? s : '';
}

function fmtBytes(n) {
  return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
}

async function showCache() {
  try {
    const r = await chrome.runtime.sendMessage({ type: MSG.CACHE_INFO });
    $('cacheInfo').textContent = r && r.ok
      ? `Bộ nhớ dịch: ${r.images} ảnh, ${r.texts} đoạn chữ, ${fmtBytes(r.bytes)}` : 'Bộ nhớ dịch: không đọc được';
  } catch (_) { $('cacheInfo').textContent = 'Bộ nhớ dịch: không đọc được'; }
}

async function activeTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab || null;
  } catch (_) {
    return null;
  }
}

async function init() {
  settings = await TAS.loadSettings();

  for (const id of ['webTranslate', 'imageMode', 'textMode', 'keepOnScroll', 'autoMode', 'autoNames']) {
    $(id).checked = !!settings[id];
    $(id).addEventListener('change', () => save({ [id]: $(id).checked }));
  }
  for (const id of ['target', 'source', 'engine', 'ocrLang', 'glossary', 'tapMode']) {
    $(id).addEventListener('change', () => save({ [id]: $(id).value }));
  }
  $('ocrLang').value = settings.ocrLang;
  $('tapMode').value = settings.tapMode === 'viewport' ? 'viewport' : 'page';
  $('opacity').value = String(settings.opacity);
  $('opacityOut').textContent = Math.round(settings.opacity * 100) + '%';
  $('opacity').addEventListener('input', () => {
    $('opacityOut').textContent = Math.round(Number($('opacity').value) * 100) + '%';
  });
  $('opacity').addEventListener('change', () => save({ opacity: Number($('opacity').value) }));

  $('excludeSites').value = settings.excludeSites.join('\n');
  $('excludeSites').addEventListener('change', () => {
    const list = [...new Set($('excludeSites').value.split(/[\s,;]+/).map(normHost).filter(Boolean))];
    $('excludeSites').value = list.join('\n');
    save({ excludeSites: list });
  });

  $('backendUrl').value = settings.backendUrl;
  $('saveUrl').addEventListener('click', async () => {
    const url = TAS.normalizeUrl($('backendUrl').value);
    if (!TAS.isLocalBackend(url)) {
      setServer(false, 'Địa chỉ máy chủ phải là 127.0.0.1 hoặc localhost');
      return;
    }
    $('backendUrl').value = url;
    await save({ backendUrl: url });
    await loadServerData();
  });

  const tab = await activeTab();
  let host = '';
  try { host = tab && tab.url ? new URL(tab.url).hostname : ''; } catch (_) { host = ''; }
  const web = tab && /^https?:/i.test(tab.url || '');
  site = host;
  $('siteName').textContent = host || 'trang này';
  $('siteEnabled').checked = !settings.disabledSites.includes(host);
  $('siteEnabled').disabled = !web;
  $('siteEnabled').addEventListener('change', () => {
    const set = new Set(settings.disabledSites);
    if ($('siteEnabled').checked) set.delete(site); else set.add(site);
    save({ disabledSites: [...set] });
  });

  $('translateNow').disabled = !web;
  $('translateNow').addEventListener('click', async () => {
    if (!tab) return;
    try {
      await chrome.tabs.sendMessage(tab.id, { type: MSG.TRIGGER });
      window.close();
    } catch (_) {
      try {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['common.js', 'boot.js'] });
        await chrome.tabs.sendMessage(tab.id, { type: MSG.TRIGGER });
        window.close();
      } catch (e2) {
        flash('Không chạy được trên trang này');
      }
    }
  });

  $('showBtn').disabled = !web;
  $('showBtn').addEventListener('click', async () => {
    if (!tab) return;
    try {
      const r = await chrome.runtime.sendMessage({ type: MSG.TAB_SHOW, tabId: tab.id, url: tab.url });
      if (!r || !r.ok) throw new Error('no');
      window.close();
    } catch (_) { flash('Không chạy được trên trang này'); }
  });

  $('shortcuts').addEventListener('click', (e) => {
    e.preventDefault();
    const edge = /Edg\//.test(navigator.userAgent);
    chrome.tabs.create({ url: edge ? 'edge://extensions/shortcuts' : 'chrome://extensions/shortcuts' });
  });
  try {
    const cmds = await chrome.commands.getAll();
    const key = (n) => { const c = cmds.find((x) => x.name === n); return c && c.shortcut ? c.shortcut : 'chưa gán'; };
    $('kbdTranslate').textContent = key('translate-viewport');
    $('kbdAuto').textContent = key('toggle-auto');
  } catch (_) { /* Firefox cũ: giữ chữ mặc định */ }

  $('clearCache').addEventListener('click', async () => {
    await chrome.runtime.sendMessage({ type: MSG.CACHE_CLEAR });
    flash('Đã xoá bộ nhớ dịch');
    showCache();
  });
  showCache();

  await loadServerData();
}

init();
