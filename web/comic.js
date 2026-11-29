/* Tab "Truyện tranh / Ảnh": nhập ảnh, OCR + dịch từng khối, vẽ đè bản dịch lên <canvas>.
 * Ảnh từ URL: máy chủ tự tải để OCR (image_url); trình duyệt hiển thị thẳng từ URL đó (canvas có thể bị chặn xuất PNG).
 */
'use strict';

(function () {
  const MIN_FONT = 10;
  const FONT_FAMILY = '"Segoe UI", system-ui, Roboto, Arial, sans-serif';
  const LINE_H = 1.18;

  window.TA.modules.push(function initComic(TA) {
    const { $, $$, el } = TA;
    const strip = $('#strip');
    const canvas = $('#comic-canvas');
    const ctx = canvas.getContext('2d');
    const wrap = $('#canvas-wrap');
    const work = $('#comic-work');
    const tip = $('#comic-tip');
    const status = $('#comic-status');
    const editor = $('#block-editor');
    const list = $('#block-list');
    const opacityIn = $('#comic-opacity');
    const langSel = $('#comic-lang');
    const allBtn = $('#comic-all');
    const clearBtn = $('#comic-clear');
    const dlBtn = $('#comic-download');
    const origBtn = $('#comic-orig');
    const cancelBtn = $('#comic-cancel');
    const comicMeta = $('#comic-meta');

    let items = [];
    let seq = 0;
    let current = null;
    let pinnedOrig = false;
    let heldOrig = false;
    let hoverIdx = -1;
    let editIdx = -1;
    let runningAll = false;
    let cancelAll = false;   // bấm Huỷ khi đang “Dịch tất cả”

    /* ---------- cài đặt ---------- */
    TA.setSelect(langSel, TA.store.get('comic.lang', 'auto'), 'auto');
    langSel.addEventListener('change', () => TA.store.set('comic.lang', langSel.value));
    opacityIn.value = String(TA.store.get('comic.opacity', 92));
    const showOpacity = () => { $('#comic-opacity-val').textContent = opacityIn.value + '%'; };
    showOpacity();
    opacityIn.addEventListener('input', () => { showOpacity(); TA.store.set('comic.opacity', Number(opacityIn.value)); render(); });

    const ocr = (TA.meta && TA.meta.ocr) || {};
    const ocrNames = Object.keys(ocr);
    if (ocrNames.length) {
      $('#ocr-status').textContent = 'OCR: ' + ocrNames.map((k) => k + (ocr[k] ? ' ✓' : ' ✗')).join(' · ');
      if (!ocrNames.some((k) => ocr[k])) TA.toast('Chưa có OCR nào khả dụng trên máy chủ — tab Truyện tranh sẽ không dịch được.', 'error');
    }

    /* ---------- thêm ảnh ---------- */
    function addItem(it) {
      it.id = ++seq;
      it.state = 'idle';
      items.push(it);
      renderStrip();
      if (!current) select(it, false);
      return it;
    }
    function addFiles(files) {
      let n = 0;
      for (const f of files) {
        if (!f || !/^image\//.test(f.type)) continue;
        addItem({ kind: 'file', file: f, name: f.name || 'anh-dan.png', src: URL.createObjectURL(f), objUrl: true });
        n++;
      }
      if (!n) TA.toast('Không có tệp ảnh hợp lệ.', 'error', 3000);
      return n;
    }
    function addUrl(url) {
      const u = TA.safeHttpUrl(url);
      if (!u) { TA.toast('URL ảnh không hợp lệ.', 'error', 3000); return null; }
      let name = 'anh';
      try { name = decodeURIComponent(new URL(u).pathname.split('/').pop() || 'anh'); } catch (_) { /* giữ mặc định */ }
      return addItem({ kind: 'url', url: u, name, src: TA.imageSrc(u) });
    }

    $('#comic-files').addEventListener('change', (ev) => { addFiles(ev.target.files); ev.target.value = ''; });
    const dz = $('#dropzone');
    dz.addEventListener('dragover', (ev) => { ev.preventDefault(); dz.classList.add('over'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('over'));
    dz.addEventListener('drop', (ev) => {
      ev.preventDefault();
      dz.classList.remove('over');
      const dt = ev.dataTransfer;
      if (dt.files && dt.files.length) { addFiles(dt.files); return; }
      const uri = (dt.getData('text/uri-list') || dt.getData('text/plain') || '').split(/\r?\n/).find((l) => l && !l.startsWith('#'));
      if (uri) addUrl(uri.trim());
    });
    document.addEventListener('paste', (ev) => {
      if (TA.activeTab !== 'comic') return;
      const files = Array.from((ev.clipboardData && ev.clipboardData.items) || [])
        .filter((i) => i.kind === 'file' && /^image\//.test(i.type)).map((i) => i.getAsFile()).filter(Boolean);
      if (files.length) {
        ev.preventDefault();
        addFiles(files);
        TA.toast('Đã dán ' + files.length + ' ảnh.', 'ok', 2000);
      }
    });
    $('#comic-img-form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (addUrl($('#comic-img-url').value.trim())) $('#comic-img-url').value = '';
    });
    function clearAll() {
      for (const it of items) if (it.objUrl) URL.revokeObjectURL(it.src);
      items = [];
      current = null;
      work.classList.add('hidden');
      renderStrip();
    }
    clearBtn.addEventListener('click', () => { if (!runningAll) clearAll(); });

    /* ---------- dải ảnh thu nhỏ ---------- */
    const STATE_LABEL = { idle: '', working: '…', done: '✓', error: '!' };
    function renderStrip() {
      strip.replaceChildren(...items.map((it, i) => {
        const b = el('button', {
          type: 'button', class: 'thumb' + (it === current ? ' active' : ''),
          title: it.name + (it.error ? '\nLỗi: ' + it.error : ''), onclick: () => select(it, true),
        },
        el('img', { src: it.src, alt: 'Ảnh ' + (i + 1), loading: 'lazy', decoding: 'async' }),
        el('span', { class: 't-idx' }, String(i + 1)));
        if (STATE_LABEL[it.state]) b.append(el('span', { class: 't-state ' + it.state }, STATE_LABEL[it.state]));
        return b;
      }));
      const done = items.filter((i) => i.state === 'done').length;
      $('#strip-count').textContent = items.length ? items.length + ' ảnh · đã dịch ' + done : 'Chưa có ảnh';
      allBtn.disabled = !items.length || runningAll;
      clearBtn.disabled = !items.length || runningAll;
      cancelBtn.classList.toggle('hidden', !runningAll && !items.some((i) => i.state === 'working'));
    }

    /* ---------- tải ảnh + dịch ---------- */
    function loadImage(it) {
      if (it.imgPromise) return it.imgPromise;
      it.imgPromise = new Promise((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => { it._img = img; resolve(img); };
        img.onerror = () => { it.imgPromise = null; reject(new Error('Không tải được ảnh: ' + it.name)); };
        img.src = it.src;
      });
      return it.imgPromise;
    }

    function translateItem(it, force) {
      if (it.promise && !force) return it.promise;
      if (it.state === 'done' && !force) return Promise.resolve(it.result);
      const s = TA.settings('comic');
      const fd = new FormData();
      if (it.kind === 'file') fd.append('file', it.file, it.name);
      else {
        fd.append('image_url', it.url);
      }
      fd.append('lang', langSel.value || 'auto');
      fd.append('target', s.target);
      fd.append('engine', s.engine);
      if (s.glossary_slug) fd.append('glossary_slug', s.glossary_slug);
      it.state = 'working';
      it.error = null;
      it.t0 = Date.now();
      const ctl = (it.ctl = new AbortController());
      renderStrip();
      if (it === current) showStatus();
      it.promise = TA.api('/api/comic/translate', { form: fd, signal: ctl.signal })
        .then((r) => {
          const blocks = ((r && r.blocks) || []).map((b) => ({
            bbox: (b.bbox || [0, 0, 0, 0]).map(Number), text: b.text || '', vertical: !!b.vertical,
            translation: b.translation || '', machine: b.translation || '', edited: false, layout: null,
          }));
          it.result = { width: Number(r.width) || 0, height: Number(r.height) || 0, blocks, qa: { engine: r.engine, flags: r.flags }, engine: s.engine };
          it.state = 'done';
          return it.result;
        })
        .catch((e) => {
          if (e && e.name === 'AbortError') {
            // người dùng huỷ: về trạng thái chưa dịch (giữ kết quả cũ nếu đang “Dịch lại”)
            it.state = it.result ? 'done' : 'idle';
            it.error = null;
          } else {
            it.state = 'error';
            it.error = e.message || String(e);
          }
          throw e;
        })
        .finally(() => {
          it.promise = null;
          it.ctl = null;
          renderStrip();
          if (it === current) { hideStatus(); render(); renderList(); }
        });
      return it.promise;
    }

    async function select(it, andTranslate) {
      current = it;
      hoverIdx = -1;
      closeEditor();
      renderStrip();
      work.classList.remove('hidden');
      renderList();
      try {
        await loadImage(it);
      } catch (e) {
        if (current === it) TA.showError(e);
        return;
      }
      if (current !== it) return;
      render();
      if (it.state === 'working') showStatus();
      else hideStatus();
      if (andTranslate && it.state !== 'done' && it.state !== 'working') {
        try { await translateItem(it); } catch (e) { TA.showError(e, 'Dịch ảnh thất bại'); }
      }
    }

    allBtn.addEventListener('click', async () => {
      if (runningAll) return;
      runningAll = true;
      cancelAll = false;
      renderStrip();
      let fails = 0;
      try {
        for (const it of items.slice()) {
          if (cancelAll) break;
          if (!items.includes(it) || it.state === 'done') continue;
          if (!current) select(it, false);
          try { await translateItem(it); } catch (e) {
            if (e && e.name === 'AbortError') continue;
            fails++;
            console.warn(e);
          }
        }
      } finally {
        runningAll = false;
        renderStrip();
      }
      if (cancelAll) return;
      TA.toast(fails ? 'Xong, ' + fails + ' ảnh lỗi (xem dấu ! trên ảnh thu nhỏ).' : 'Đã dịch xong tất cả ảnh.', fails ? 'error' : 'ok');
    });

    /** Huỷ: dừng “Dịch tất cả” và mọi request OCR/dịch đang chạy */
    function cancelComic() {
      const working = items.filter((i) => i.ctl);
      if (!working.length && !runningAll) return;
      cancelAll = runningAll;
      for (const it of working) it.ctl.abort();
      TA.toast('Đã huỷ dịch ảnh.', 'info', 2500);
    }
    cancelBtn.addEventListener('click', cancelComic);
    $('#comic-redo').addEventListener('click', async () => {
      if (!current || current.state === 'working') return;
      try { await translateItem(current, true); } catch (e) { TA.showError(e, 'Dịch ảnh thất bại'); }
    });

    let statusTimer = 0;
    const statusText = el('span');
    status.replaceChildren(el('span', { class: 'spinner' }), statusText,
      el('button', { type: 'button', class: 'btn small', onclick: () => cancelComic() }, 'Huỷ'));
    function showStatus() {
      status.classList.remove('hidden');
      clearInterval(statusTimer);
      const it = current;
      const tick = () => {
        const sec = Math.floor((Date.now() - (it.t0 || Date.now())) / 1000);
        statusText.textContent = 'Đang OCR & dịch… ' + sec + ' giây' + (sec >= 10 ? ' (có thể tới 2 phút nếu Google giới hạn)' : '');
      };
      tick();
      statusTimer = setInterval(tick, 1000);
    }
    function hideStatus() {
      clearInterval(statusTimer);
      status.classList.add('hidden');
    }

    /* ---------- bố cục chữ ---------- */
    function fontOf(size) { return '600 ' + size + 'px ' + FONT_FAMILY; }

    function wrapText(text, maxW) {
      const lines = [];
      lines.broke = false;  // true nếu phải cắt giữa từ
      for (const para of String(text).split('\n')) {
        let line = '';
        for (const word of para.split(/\s+/).filter(Boolean)) {
          const test = line ? line + ' ' + word : word;
          if (ctx.measureText(test).width <= maxW) { line = test; continue; }
          if (line) lines.push(line);
          line = '';
          let chunk = '';
          for (const ch of word) {
            if (chunk && ctx.measureText(chunk + ch).width > maxW) { lines.push(chunk); chunk = ch; lines.broke = true; }
            else chunk += ch;
          }
          line = chunk;
        }
        if (line) lines.push(line);
      }
      return lines;
    }

    function layoutBlock(b, scale, imgW, imgH) {
      let [x, y, w, h] = b.bbox.map((v) => v * scale);
      // khối dọc (chữ Nhật/Trung dọc) quá hẹp → nới ngang để chữ Việt nằm ngang đọc được
      if ((b.vertical || h > w * 1.6) && w < h * 0.5) {
        const nw = Math.min(h * 0.55, w * 2.5);
        x -= (nw - w) / 2;
        w = nw;
      }
      const pad = Math.max(3, Math.round(Math.min(w, h) * 0.08));
      let bx = Math.max(0, x - pad);
      let by = Math.max(0, y - pad);
      let bw = Math.min(imgW, x + w + pad) - bx;
      let bh = Math.min(imgH, y + h + pad) - by;
      const inner = Math.max(4, Math.round(Math.min(bw, bh) * 0.06));
      const iw = Math.max(8, bw - inner * 2);
      const ih = Math.max(8, bh - inner * 2);
      const maxSize = Math.max(MIN_FONT, Math.min(Math.floor(ih), Math.round(imgW / 24), 64));
      let size = maxSize;
      let lines = [];
      for (; size >= MIN_FONT; size--) {
        ctx.font = fontOf(size);
        lines = wrapText(b.translation, iw);
        if (!lines.broke && lines.length * size * LINE_H <= ih) break;
      }
      if (size < MIN_FONT) {
        size = MIN_FONT;
        ctx.font = fontOf(size);
        lines = wrapText(b.translation, iw);
        // không vừa ở cỡ nhỏ nhất → nới khung theo chiều dọc
        const need = lines.length * size * LINE_H + inner * 2;
        if (need > bh) {
          const extra = need - bh;
          by = Math.max(0, by - extra / 2);
          bh = Math.min(imgH - by, need);
        }
      }
      return { x: bx, y: by, w: bw, h: bh, size, lines };
    }

    function roundRect(x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    function currentImage() { return current && current._img; }

    function render(forExport) {
      if (!current) return;
      const it = current;
      if (!it._img) {
        loadImage(it).then(() => { if (current === it) render(forExport); }).catch(() => {});
        return;
      }
      const img = it._img;
      const W = img.naturalWidth;
      const H = img.naturalHeight;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(img, 0, 0);
      dlBtn.disabled = !(it.result && it.result.blocks.length);
      const res = it.result;
      if (!res || ((pinnedOrig || heldOrig) && !forExport)) return;
      const scale = res.width ? W / res.width : 1;
      const alpha = Number(opacityIn.value) / 100;
      res.blocks.forEach((b, i) => {
        if (!b.translation.trim()) return;
        if (!b.layout || b.layout.scale !== scale) { b.layout = layoutBlock(b, scale, W, H); b.layout.scale = scale; }
        const L = b.layout;
        ctx.fillStyle = 'rgba(255,255,255,' + alpha + ')';
        roundRect(L.x, L.y, L.w, L.h, Math.min(L.w, L.h) * 0.18);
        ctx.fill();
        if (!forExport && (i === hoverIdx || i === editIdx)) {
          ctx.strokeStyle = '#2563eb';
          ctx.lineWidth = Math.max(2, W / 400);
          ctx.stroke();
        }
        ctx.fillStyle = '#111';
        ctx.font = fontOf(L.size);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lh = L.size * LINE_H;
        const cx = L.x + L.w / 2;
        let cy = L.y + L.h / 2 - ((L.lines.length - 1) * lh) / 2;
        for (const line of L.lines) { ctx.fillText(line, cx, cy); cy += lh; }
      });
    }

    /* ---------- danh sách khối ---------- */
    function renderList() {
      const res = current && current.result;
      comicMeta.replaceChildren(...(res ? TA.qaChips(res.qa, res.engine) : []));
      if (!res) {
        list.replaceChildren(el('li', { class: 'muted small' },
          current && current.state === 'error' ? 'Lỗi: ' + current.error : current && current.state === 'working' ? 'Đang xử lý…' : 'Bấm ảnh thu nhỏ hoặc “Dịch tất cả” để dịch.'));
        $('#block-count').textContent = '';
        return;
      }
      $('#block-count').textContent = '(' + res.blocks.length + ')';
      if (!res.blocks.length) { list.replaceChildren(el('li', { class: 'muted small' }, 'Không tìm thấy chữ trong ảnh.')); return; }
      list.replaceChildren(...res.blocks.map((b, i) => el('li', {
        dataset: { i: String(i) }, class: i === hoverIdx ? 'hl' : null, title: 'Bấm để sửa bản dịch',
        onmouseenter: () => setHover(i), onmouseleave: () => setHover(-1), onclick: () => openEditor(i),
      },
      el('span', { class: 'b-orig' }, b.text),
      el('span', { class: 'b-tr' + (b.edited ? ' edited' : '') }, b.translation || '—'))));
    }

    function setHover(i) {
      if (i === hoverIdx) return;
      hoverIdx = i;
      for (const li of $$('li[data-i]', list)) li.classList.toggle('hl', Number(li.dataset.i) === i);
      render();
    }

    /* ---------- hover / click trên canvas ---------- */
    function toImageXY(ev) {
      const r = canvas.getBoundingClientRect();
      return { x: ((ev.clientX - r.left) * canvas.width) / r.width, y: ((ev.clientY - r.top) * canvas.height) / r.height, r };
    }
    function hitTest(x, y) {
      const res = current && current.result;
      if (!res) return -1;
      for (let i = res.blocks.length - 1; i >= 0; i--) {
        const L = res.blocks[i].layout;
        if (L && x >= L.x && x <= L.x + L.w && y >= L.y && y <= L.y + L.h) return i;
      }
      return -1;
    }
    canvas.addEventListener('mousemove', (ev) => {
      const p = toImageXY(ev);
      const i = hitTest(p.x, p.y);
      setHover(i);
      if (i < 0 || editIdx >= 0) { tip.classList.add('hidden'); canvas.style.cursor = 'default'; return; }
      canvas.style.cursor = 'pointer';
      const b = current.result.blocks[i];
      tip.replaceChildren(el('span', { class: 'tip-orig' }, b.text), b.translation);
      tip.classList.remove('hidden');
      const wr = wrap.getBoundingClientRect();
      let left = ev.clientX - wr.left + 14;
      let top = ev.clientY - wr.top + 14;
      if (left + tip.offsetWidth > wr.width) left = Math.max(0, ev.clientX - wr.left - tip.offsetWidth - 10);
      if (top + tip.offsetHeight > wr.height) top = Math.max(0, ev.clientY - wr.top - tip.offsetHeight - 10);
      tip.style.left = left + 'px';
      tip.style.top = top + 'px';
    });
    canvas.addEventListener('mouseleave', () => { tip.classList.add('hidden'); if (editIdx < 0) setHover(-1); });
    canvas.addEventListener('click', (ev) => {
      const p = toImageXY(ev);
      const i = hitTest(p.x, p.y);
      if (i >= 0) openEditor(i); else closeEditor();
    });

    /* ---------- sửa tay bản dịch ---------- */
    const beText = $('#be-text');
    function openEditor(i) {
      const res = current && current.result;
      if (!res || !res.blocks[i]) return;
      const b = res.blocks[i];
      editIdx = i;
      tip.classList.add('hidden');
      $('#be-orig').textContent = 'Gốc: ' + b.text;
      beText.value = b.translation;
      editor.classList.remove('hidden');
      // đặt editor cạnh khối (toạ độ hiển thị)
      const r = canvas.getBoundingClientRect();
      const k = r.width / canvas.width;
      const L = b.layout || { x: b.bbox[0], y: b.bbox[1], w: b.bbox[2], h: b.bbox[3] };
      const wW = wrap.clientWidth;
      const left = Math.max(0, Math.min(L.x * k, wW - editor.offsetWidth));
      let top = (L.y + L.h) * k + 6;
      if (top + editor.offsetHeight > wrap.clientHeight) top = Math.max(0, L.y * k - editor.offsetHeight - 6);
      editor.style.left = left + 'px';
      editor.style.top = top + 'px';
      render();
      beText.focus();
      beText.select();
    }
    function closeEditor() {
      if (editIdx < 0) return;
      editIdx = -1;
      editor.classList.add('hidden');
      render();
    }
    function saveEditor() {
      const res = current && current.result;
      if (!res || editIdx < 0) return;
      const b = res.blocks[editIdx];
      b.translation = beText.value.trim();
      b.edited = b.translation !== b.machine;
      b.layout = null;
      closeEditor();
      renderList();
    }
    $('#be-save').addEventListener('click', saveEditor);
    $('#be-cancel').addEventListener('click', closeEditor);
    beText.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') { ev.preventDefault(); closeEditor(); }
      else if (ev.key === 'Enter' && (ev.ctrlKey || !ev.shiftKey)) { ev.preventDefault(); saveEditor(); }
    });

    /* ---------- so sánh bản gốc ---------- */
    origBtn.addEventListener('click', () => {
      pinnedOrig = !pinnedOrig;
      origBtn.setAttribute('aria-pressed', pinnedOrig ? 'true' : 'false');
      render();
    });
    document.addEventListener('keydown', (ev) => {
      if (TA.activeTab !== 'comic' || TA.isTyping() || ev.ctrlKey || ev.altKey || ev.metaKey) return;
      if ((ev.key === 'o' || ev.key === 'O') && !ev.repeat) { heldOrig = true; render(); }
      else if (ev.key === 'Escape') closeEditor();
    });
    document.addEventListener('keyup', (ev) => {
      if ((ev.key === 'o' || ev.key === 'O') && heldOrig) { heldOrig = false; render(); }
    });
    window.addEventListener('blur', () => { if (heldOrig) { heldOrig = false; render(); } });

    /* ---------- tải ảnh đã dịch ---------- */
    dlBtn.addEventListener('click', () => {
      if (!current || !currentImage()) return;
      render(true);
      try {
        canvas.toBlob((blob) => {
          render();
          if (!blob) { TA.toast('Không xuất được ảnh.', 'error'); return; }
          const base = (current.name || 'anh').replace(/\.[a-z0-9]+$/i, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'anh';
          TA.downloadBlob(blob, base + '-' + (TA.settings('comic').target || 'vi') + '.png');
        }, 'image/png');
      } catch (e) {
        render();
        TA.showError(e, 'Không xuất được ảnh (canvas bị chặn bảo mật?)');
      }
    });

    renderStrip();
  });
})();
