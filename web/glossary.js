/* Tab "Glossary": chọn / tạo bộ, bảng mục, thêm / xoá, nhập / xuất hàng loạt. */
'use strict';

(function () {
  window.TA.modules.push(function initGlossary(TA) {
    const { $, el } = TA;
    const slugSel = $('#g-slug');
    const tbody = $('#g-body');
    const search = $('#g-search');
    const bulk = $('#g-bulk');
    const bulkStatus = $('#g-bulk-status');
    let slug = TA.store.get('gtab.slug', '') || '';
    let entries = {};
    let localOnly = new Set(); // bộ vừa tạo, chưa có mục nào trên máy chủ

    function renderSlugs() {
      const names = Array.from(new Set([...TA.glossaries, ...localOnly])).sort();
      if (!names.includes(slug)) slug = names.includes('tien-hiep') ? 'tien-hiep' : names[0] || '';
      slugSel.replaceChildren(...(names.length ? names.map((n) => el('option', { value: n }, n)) : [el('option', { value: '' }, '(chưa có — tạo mới)')]));
      slugSel.value = slug;
    }

    async function loadEntries() {
      entries = {};
      if (slug && !localOnly.has(slug)) {
        try {
          const r = await TA.api('/api/glossary/' + encodeURIComponent(slug));
          entries = (r && r.entries) || {};
        } catch (e) {
          TA.showError(e, 'Không tải được glossary “' + slug + '”');
        }
      }
      renderTable();
    }

    function renderTable() {
      const q = search.value.trim().toLowerCase();
      const keys = Object.keys(entries).sort((a, b) => a.localeCompare(b, 'vi'));
      const shown = q ? keys.filter((k) => k.toLowerCase().includes(q) || String(entries[k]).toLowerCase().includes(q)) : keys;
      tbody.replaceChildren(...shown.map((k) => el('tr', null,
        el('td', null, k),
        el('td', null, entries[k]),
        el('td', null, el('button', { type: 'button', class: 'btn ghost small', title: 'Xoá mục này', onclick: () => remove(k) }, 'Xoá')))));
      $('#g-count').textContent = slug ? (q ? shown.length + ' / ' : '') + keys.length + ' mục' : '';
      $('#g-empty').classList.toggle('hidden', shown.length > 0);
      $('#g-empty').textContent = !slug ? 'Chưa chọn bộ glossary nào — tạo mới ở trên.' : keys.length ? 'Không có mục khớp.' : 'Chưa có mục nào.';
    }

    function apply(r) {
      if (r && r.entries) entries = r.entries;
      if (localOnly.has(slug) && Object.keys(entries).length) localOnly.delete(slug);
      renderTable();
    }

    async function add(src, dst) {
      const r = await TA.api('/api/glossary/' + encodeURIComponent(slug), { json: { src, dst } });
      TA.addGlossaryName(slug);
      return r;
    }

    async function remove(src) {
      if (!window.confirm('Xoá “' + src + '” khỏi ' + slug + '?')) return;
      try {
        apply(await TA.api('/api/glossary/' + encodeURIComponent(slug), { method: 'DELETE', query: { src } }));
      } catch (e) {
        TA.showError(e, 'Không xoá được');
      }
    }

    slugSel.addEventListener('change', () => {
      slug = slugSel.value;
      TA.store.set('gtab.slug', slug);
      loadEntries();
    });
    $('#g-new-form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const v = $('#g-new').value.trim();
      if (!TA.SLUG_RE.test(v)) {
        TA.toast('Tên không hợp lệ: chỉ dùng chữ thường a-z, số 0-9, “-”, “_” (1–64 ký tự).', 'error');
        return;
      }
      if (!TA.glossaries.includes(v)) localOnly.add(v);
      slug = v;
      TA.store.set('gtab.slug', slug);
      $('#g-new').value = '';
      renderSlugs();
      loadEntries();
      TA.toast('Đã chọn bộ “' + v + '”. Bộ được lưu khi thêm mục đầu tiên.', 'info', 4000);
      $('#g-src').focus();
    });
    search.addEventListener('input', renderTable);

    $('#g-add-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!slug) { TA.toast('Hãy tạo hoặc chọn một bộ glossary trước.', 'error'); return; }
      const src = $('#g-src').value.trim();
      const dst = $('#g-dst').value.trim();
      if (!src || !dst) return;
      try {
        apply(await add(src, dst));
        $('#g-src').value = '';
        $('#g-dst').value = '';
        $('#g-src').focus();
      } catch (e) {
        TA.showError(e, 'Không thêm được');
      }
    });
    $('#g-src-hv').addEventListener('click', async () => {
      const src = $('#g-src').value.trim();
      if (!src) return;
      try { $('#g-dst').value = await TA.hanviet(src); } catch (e) { TA.showError(e, 'Không phiên âm được'); }
    });

    /* ---------- nhập / xuất ---------- */
    function parseBulk(text) {
      const out = [];
      const bad = [];
      text.split(/\r?\n/).forEach((line, i) => {
        const t = line.trim();
        if (!t || t.startsWith('#')) return;
        const k = t.indexOf('=');
        const src = k > 0 ? t.slice(0, k).trim() : '';
        const dst = k > 0 ? t.slice(k + 1).trim() : '';
        if (src && dst) out.push([src, dst]); else bad.push(i + 1);
      });
      return { out, bad };
    }
    $('#g-import').addEventListener('click', async () => {
      if (!slug) { TA.toast('Hãy tạo hoặc chọn một bộ glossary trước.', 'error'); return; }
      const { out, bad } = parseBulk(bulk.value);
      if (!out.length) { TA.toast('Không có dòng hợp lệ (dạng gốc=dịch).', 'error'); return; }
      const btn = $('#g-import');
      btn.disabled = true;
      let ok = 0;
      let lastErr = null;
      for (const [src, dst] of out) {
        bulkStatus.textContent = 'Đang nhập ' + (ok + 1) + '/' + out.length + '…';
        try { apply(await add(src, dst)); ok++; } catch (e) { lastErr = e; }
      }
      btn.disabled = false;
      bulkStatus.textContent = 'Đã nhập ' + ok + '/' + out.length + (bad.length ? ' · bỏ qua dòng ' + bad.slice(0, 10).join(', ') + (bad.length > 10 ? '…' : '') : '');
      if (lastErr) TA.showError(lastErr, 'Một số mục lỗi');
      else TA.toast('Đã nhập ' + ok + ' mục vào ' + slug + '.', 'ok');
    });
    function exportText() {
      return Object.keys(entries).sort((a, b) => a.localeCompare(b, 'vi')).map((k) => k + '=' + entries[k]).join('\n');
    }
    $('#g-export').addEventListener('click', () => {
      bulk.value = exportText();
      bulkStatus.textContent = 'Đã xuất ' + Object.keys(entries).length + ' mục.';
    });
    $('#g-download').addEventListener('click', () => {
      if (!slug) return;
      TA.downloadBlob(new Blob([exportText() + '\n'], { type: 'text/plain;charset=utf-8' }), 'glossary-' + slug + '.txt');
    });

    /* ---------- đồng bộ với chỗ khác ---------- */
    document.addEventListener('ta:glossaries', () => {
      const old = slug;
      renderSlugs();
      if (slug !== old) loadEntries();
    });
    document.addEventListener('ta:glossary-changed', (ev) => {
      if (ev.detail && ev.detail.slug === slug && ev.detail.entries) apply({ entries: ev.detail.entries });
    });
    document.addEventListener('ta:tab', (ev) => { if (ev.detail === 'glossary' && slug) loadEntries(); });

    renderSlugs();
    loadEntries();
  });
})();
