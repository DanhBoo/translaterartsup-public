/* Tab "Truyện chữ": tải chương qua URL, đọc song ngữ, chuyển chương, lịch sử, tra Hán-Việt. */
'use strict';

(function () {
  const HISTORY_MAX = 20;
  const FONT_MIN = 14;
  const FONT_MAX = 30;

  window.TA.modules.push(function initNovel(TA) {
    const { $, $$, el } = TA;
    const form = $('#novel-form');
    const urlIn = $('#novel-url');
    const goBtn = $('#novel-go');
    const loading = $('#novel-loading');
    const loadingText = $('#novel-loading-text');
    const reader = $('#reader');
    const bar = $('#reader-bar');
    const body = $('#chap-body');
    const toolbar = $('#sel-toolbar');
    const selResult = $('#sel-result');
    let chapter = null;
    let ctl = null;
    let timer = 0;

    /* ---------- chế độ hiển thị + cỡ chữ ---------- */
    let mode = TA.store.get('novel.mode', 'bi');
    let fontSize = TA.store.get('novel.font', 19);
    function applyMode() {
      reader.dataset.mode = mode;
      for (const b of $$('#novel-modes button')) b.setAttribute('aria-pressed', b.dataset.mode === mode ? 'true' : 'false');
    }
    function applyFont() {
      fontSize = Math.max(FONT_MIN, Math.min(FONT_MAX, fontSize));
      document.documentElement.style.setProperty('--reader-size', fontSize + 'px');
      $('#font-size-label').textContent = fontSize + 'px';
      TA.store.set('novel.font', fontSize);
    }
    for (const b of $$('#novel-modes button')) {
      b.addEventListener('click', () => {
        mode = b.dataset.mode;
        TA.store.set('novel.mode', mode);
        applyMode();
        hideToolbar();
      });
    }
    $('#font-dec').addEventListener('click', () => { fontSize -= 1; applyFont(); });
    $('#font-inc').addEventListener('click', () => { fontSize += 1; applyFont(); });
    applyMode();
    applyFont();

    /* ---------- tự nhận tên riêng (Hán-Việt) — gửi kèm request dưới tên auto_names ---------- */
    const autoNames = $('#novel-auto-names');
    autoNames.checked = TA.store.get('auto_names', true) !== false;
    autoNames.addEventListener('change', () => TA.store.set('auto_names', autoNames.checked));

    /* ---------- tải chương ---------- */
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      load(urlIn.value.trim());
    });
    $('#novel-cancel').addEventListener('click', () => { if (ctl) ctl.abort(); });

    function setLoading(on) {
      loading.classList.toggle('hidden', !on);
      goBtn.disabled = on;
      for (const b of $$('[data-nav]', reader)) b.disabled = on || !navUrl(b.dataset.nav);
      clearInterval(timer);
      if (on) {
        const t0 = Date.now();
        const tick = () => {
          const s = Math.floor((Date.now() - t0) / 1000);
          loadingText.textContent = 'Đang tải & dịch chương… ' + s + ' giây (thường 5–30 giây, có thể tới 2 phút nếu Google giới hạn)';
        };
        tick();
        timer = setInterval(tick, 1000);
      }
    }

    async function load(url) {
      if (!url) return;
      if (!TA.safeHttpUrl(url)) { TA.toast('URL phải bắt đầu bằng http:// hoặc https://', 'error'); return; }
      if (ctl) ctl.abort();
      const my = (ctl = new AbortController());
      urlIn.value = url;
      hideToolbar();
      setLoading(true);
      const s = TA.settings('novel');
      try {
        const r = await TA.api('/api/novel/translate', {
          json: { url, source: s.source, target: s.target, engine: s.engine, glossary_slug: s.glossary_slug, auto_names: s.auto_names },
          signal: my.signal,
        });
        if (my !== ctl) return;
        chapter = r;
        if (r.lang_guess) TA.lastDetected.novel = r.lang_guess;
        render(r, s);
        addHistory(r.url || url, r.title_translation || r.title || url);
        TA.store.set('novel.last', r.url || url);
        window.scrollTo({ top: Math.max(0, bar.getBoundingClientRect().top + window.scrollY - 70) });
      } catch (e) {
        if (my !== ctl) return;
        if (e && e.name === 'AbortError') TA.toast('Đã huỷ tải chương.', 'info', 2500);
        else TA.showError(e, 'Không tải được chương');
      } finally {
        if (my === ctl) {
          ctl = null;
          setLoading(false);
        }
      }
    }
    TA.loadChapter = load;

    function navUrl(dir) {
      if (!chapter) return null;
      return dir === 'prev' ? chapter.prev_url : chapter.next_url;
    }

    function render(c, s) {
      reader.classList.remove('hidden');
      bar.classList.remove('hidden');
      $('#chap-title-tr').textContent = c.title_translation || c.title || '(không có tiêu đề)';
      const tOrig = $('#chap-title-orig');
      tOrig.textContent = c.title && c.title !== c.title_translation ? c.title : '';
      tOrig.dataset.src = '1';

      const metaNodes = [];
      const href = TA.safeHttpUrl(c.url);
      if (href) metaNodes.push(el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, 'Trang gốc'));
      if (c.site) metaNodes.push(' · ' + c.site);
      if (c.lang_guess) metaNodes.push(' · ' + TA.langName(c.lang_guess));
      const paras = c.paragraphs || [];
      metaNodes.push(' · ' + paras.length + ' đoạn');
      for (const chip of TA.qaChips(c, s && s.engine)) metaNodes.push(' ', chip);
      $('#chap-meta').replaceChildren(...metaNodes);

      const tr = c.translations || [];
      const frag = document.createDocumentFragment();
      paras.forEach((p, i) => {
        frag.append(el('p', { class: 'orig', dataset: { src: '1', i: String(i) } }, p));
        frag.append(el('p', { class: 'tr' }, tr[i] != null ? tr[i] : ''));
      });
      body.replaceChildren(frag);
      if (tr.length !== paras.length) TA.toast('Số đoạn dịch (' + tr.length + ') khác số đoạn gốc (' + paras.length + ').', 'info', 5000);
      for (const b of $$('[data-nav]', reader)) {
        const u = navUrl(b.dataset.nav);
        b.disabled = !u;
        b.title = u || (b.dataset.nav === 'prev' ? 'Không có chương trước' : 'Không có chương sau');
      }
    }

    for (const b of $$('[data-nav]', reader)) {
      b.addEventListener('click', () => { const u = navUrl(b.dataset.nav); if (u) load(u); });
    }
    document.addEventListener('keydown', (ev) => {
      if (TA.activeTab !== 'novel' || TA.isTyping() || ev.ctrlKey || ev.altKey || ev.metaKey) return;
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      if (ctl) return;
      const u = navUrl(ev.key === 'ArrowLeft' ? 'prev' : 'next');
      if (u) { ev.preventDefault(); load(u); }
    });

    /* ---------- lịch sử ---------- */
    const histList = $('#novel-history-list');
    function getHistory() { const h = TA.store.get('novel.history', []); return Array.isArray(h) ? h : []; }
    function addHistory(url, title) {
      const h = getHistory().filter((x) => x && x.url !== url);
      h.unshift({ url, title: String(title).slice(0, 200), t: Date.now() });
      TA.store.set('novel.history', h.slice(0, HISTORY_MAX));
      renderHistory();
    }
    function renderHistory() {
      const h = getHistory();
      if (!h.length) { histList.replaceChildren(el('li', { class: 'muted small' }, 'Chưa có chương nào.')); return; }
      histList.replaceChildren(...h.map((x) => el('li', null,
        el('button', { type: 'button', title: x.url, onclick: () => { $('#novel-history').open = false; load(x.url); } },
          x.title || x.url, el('span', { class: 'h-url' }, x.url)))));
      histList.append(el('li', null, el('button', {
        type: 'button', class: 'small muted',
        onclick: () => { TA.store.set('novel.history', []); renderHistory(); },
      }, 'Xoá lịch sử')));
    }
    renderHistory();
    document.addEventListener('click', (ev) => {
      const d = $('#novel-history');
      if (d.open && !d.contains(ev.target)) d.open = false;
    });
    const last = TA.store.get('novel.last', '');
    if (last && !urlIn.value) urlIn.value = last;

    /* ---------- thanh công cụ khi bôi đen chữ gốc ---------- */
    let selText = '';
    let hvCache = null; // {text, hv}

    function hideToolbar() {
      toolbar.classList.add('hidden');
      selText = '';
    }
    function selectionInOriginal() {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
      const text = sel.toString().trim();
      if (!text || text.length > 200) return null;
      const range = sel.getRangeAt(0);
      const node = (n) => (n && n.nodeType === 1 ? n : n && n.parentElement);
      const a = node(range.startContainer);
      const b = node(range.endContainer);
      const pa = a && a.closest('[data-src]');
      const pb = b && b.closest('[data-src]');
      if (!pa || !pb || !reader.contains(pa) || pa !== pb) return null;
      return { text, rect: range.getBoundingClientRect() };
    }
    function maybeShowToolbar() {
      if (TA.activeTab !== 'novel') return;
      const s = selectionInOriginal();
      if (!s) { hideToolbar(); return; }
      if (s.text === selText && !toolbar.classList.contains('hidden')) return;
      selText = s.text;
      selResult.textContent = '';
      toolbar.classList.remove('hidden');
      const tw = toolbar.offsetWidth;
      const left = Math.max(8, Math.min(window.scrollX + s.rect.left, window.scrollX + document.documentElement.clientWidth - tw - 8));
      let top = window.scrollY + s.rect.top - toolbar.offsetHeight - 8;
      if (top < window.scrollY + 60) top = window.scrollY + s.rect.bottom + 8;
      toolbar.style.left = left + 'px';
      toolbar.style.top = top + 'px';
    }
    reader.addEventListener('mouseup', () => setTimeout(maybeShowToolbar, 0));
    reader.addEventListener('touchend', () => setTimeout(maybeShowToolbar, 250));
    reader.addEventListener('keyup', (ev) => { if (ev.shiftKey) maybeShowToolbar(); });
    document.addEventListener('mousedown', (ev) => { if (!toolbar.contains(ev.target)) hideToolbar(); });
    document.addEventListener('ta:tab', hideToolbar);
    toolbar.addEventListener('mousedown', (ev) => ev.preventDefault()); // giữ vùng chọn

    async function hvOf(text) {
      if (hvCache && hvCache.text === text) return hvCache.hv;
      const hv = await TA.hanviet(text);
      hvCache = { text, hv };
      return hv;
    }
    toolbar.addEventListener('click', async (ev) => {
      const b = ev.target.closest('button[data-act]');
      if (!b || !selText) return;
      const text = selText;
      if (b.dataset.act === 'hanviet') {
        selResult.textContent = '…';
        try { selResult.textContent = await hvOf(text); } catch (e) { selResult.textContent = ''; TA.showError(e, 'Không phiên âm được'); }
      } else {
        let hv = '';
        try { hv = await hvOf(text); } catch (_) { hv = ''; }
        const dst = window.prompt('Bản dịch cho “' + text + '”:', hv);
        if (dst != null && dst.trim()) {
          await TA.addGlossaryEntry(text, dst);
          hideToolbar();
        }
      }
    });
  });
})();
