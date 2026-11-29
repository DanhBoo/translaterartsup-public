/* Tab "Văn bản": dịch đoạn văn, ⇄ đổi chiều, Hán-Việt + thêm glossary. */
'use strict';

(function () {
  const HV_MAX = 3000;          // giới hạn ký tự gửi /api/hanviet (query string)
  const GLOSSARY_SRC_MAX = 64;  // cụm dài hơn thì không gợi ý thêm vào glossary

  window.TA.modules.push(function initText(TA) {
    const { $, el } = TA;
    const src = $('#txt-src');
    const out = $('#txt-out');
    const meta = $('#txt-meta');
    const count = $('#txt-count');
    const btn = $('#btn-translate');
    const copyBtn = $('#btn-copy');
    let busy = null;  // AbortController khi đang dịch
    let outText = '';

    src.value = TA.store.get('text.src', '');
    updateCount();

    let saveTimer = 0;
    src.addEventListener('input', () => {
      updateCount();
      resetHanviet();
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => TA.store.set('text.src', src.value.slice(0, 20000)), 400);
    });
    src.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
        ev.preventDefault();
        translate();
      }
    });
    btn.addEventListener('click', translate);
    $('#btn-clear-src').addEventListener('click', () => {
      src.value = '';
      setOutput('');
      meta.replaceChildren();
      resetHanviet();
      TA.store.set('text.src', '');
      updateCount();
      src.focus();
    });
    copyBtn.addEventListener('click', async () => {
      if (!outText) return;
      const ok = await TA.copyText(outText);
      TA.toast(ok ? 'Đã sao chép bản dịch.' : 'Không sao chép được.', ok ? 'ok' : 'error');
    });

    function updateCount() {
      const n = Array.from(src.value).length;
      count.textContent = n.toLocaleString('vi-VN') + ' ký tự';
    }

    function setOutput(text) {
      outText = text || '';
      out.textContent = outText;
      copyBtn.disabled = !outText;
    }

    async function translate() {
      const text = src.value;
      if (!text.trim()) { TA.toast('Chưa có văn bản để dịch.', 'info', 2500); src.focus(); return; }
      if (busy) busy.abort();
      const ctl = (busy = new AbortController());
      const s = TA.settings('text');
      resetHanviet();  // khung Hán-Việt thuộc câu cũ
      btn.disabled = true;
      out.classList.add('busy');
      meta.replaceChildren(el('span', { class: 'chip info' }, 'Đang dịch…'));
      try {
        const r = await TA.api('/api/translate', {
          json: { text, source: s.source, target: s.target, engine: s.engine, glossary_slug: s.glossary_slug, auto_names: s.auto_names },
          signal: ctl.signal,
        });
        if (ctl !== busy) return;
        setOutput(r.translation || '');
        if (r.detected) TA.lastDetected.text = r.detected;
        renderMeta(r, s);
      } catch (e) {
        if (ctl !== busy) return;
        meta.replaceChildren();
        TA.showError(e, 'Dịch thất bại');
      } finally {
        if (ctl === busy) {
          busy = null;
          btn.disabled = false;
          out.classList.remove('busy');
        }
      }
    }

    function renderMeta(r, s) {
      const nodes = [];
      if (r.detected) {
        const lbl = s.source === 'auto' ? 'Nhận diện: ' : 'Nguồn: ';
        nodes.push(el('span', { class: 'chip info' }, lbl + TA.langName(r.detected)));
      }
      const qa = TA.qaChips(r, s.engine);
      const fellBack = (r.engine && r.engine !== s.engine) || (r.flags || []).includes('fallback');
      if (r.engine && !fellBack) nodes.push(el('span', { class: 'chip info' }, 'Engine: ' + TA.engineLabel(r.engine)));
      nodes.push(...qa);
      meta.replaceChildren(...nodes);
    }

    /* ---------- ⇄ đổi chiều: chỉ đổi ngôn ngữ của tab đang hiện (nội dung chỉ đổi ở tab Văn bản) ---------- */
    $('#btn-swap').addEventListener('click', () => {
      const scope = TA.langScope;
      const tSel = $('#sel-target');
      const cur = TA.settings(scope);
      let from = cur.source;
      if (from === 'auto') {
        if (!TA.lastDetected[scope]) {
          TA.toast('Chưa nhận diện được ngôn ngữ nguồn — hãy dịch một lần hoặc chọn ngôn ngữ nguồn.', 'info', 4000);
          return;
        }
        from = TA.lastDetected[scope];
      }
      const to = cur.target;
      if (!Array.from(tSel.options).some((o) => o.value === from)) {
        TA.toast('Không thể đặt “' + TA.langName(from) + '” làm ngôn ngữ đích.', 'error');
        return;
      }
      TA.setLangs(scope, to, from);
      TA.lastDetected[scope] = to;
      if (scope !== 'text') return;
      // đổi nội dung hai ô
      resetHanviet();
      const oldSrc = src.value;
      src.value = outText;
      setOutput(oldSrc);
      meta.replaceChildren();
      TA.store.set('text.src', src.value.slice(0, 20000));
      updateCount();
    });

    /* ---------- Hán-Việt ---------- */
    const panel = $('#hv-panel');
    const hvSrc = $('#hv-src');
    const hvDst = $('#hv-dst');
    const hvAdd = $('#hv-add');
    let hvText = '';
    let hvSeq = 0;  // bỏ kết quả /api/hanviet về muộn sau khi văn bản đã đổi

    /** ẩn + xoá khung Hán-Việt (gọi khi dịch câu mới / sửa văn bản gốc) */
    function resetHanviet() {
      hvSeq++;
      if (!hvText && panel.classList.contains('hidden')) return;
      hvText = '';
      hvSrc.textContent = '';
      hvDst.value = '';
      hvAdd.disabled = true;
      panel.classList.add('hidden');
    }

    $('#btn-hanviet').addEventListener('click', async () => {
      let text = src.value.slice(src.selectionStart, src.selectionEnd);
      if (!text.trim()) text = src.value;
      text = text.trim();
      if (!text) { TA.toast('Chưa có chữ để phiên âm.', 'info', 2500); return; }
      if (text.length > HV_MAX) {
        text = text.slice(0, HV_MAX);
        TA.toast('Chỉ phiên âm ' + HV_MAX + ' ký tự đầu.', 'info', 3000);
      }
      const my = ++hvSeq;
      try {
        const hv = await TA.hanviet(text);
        if (my !== hvSeq) return;
        hvText = text;
        hvSrc.textContent = text;
        hvDst.value = hv;
        const tooLong = text.length > GLOSSARY_SRC_MAX || /\n/.test(text);
        hvAdd.disabled = tooLong;
        hvAdd.title = tooLong ? 'Bôi đen một cụm ngắn (tên riêng, thuật ngữ) để thêm vào glossary' : '';
        panel.classList.remove('hidden');
      } catch (e) {
        TA.showError(e, 'Không phiên âm được');
      }
    });
    $('#hv-close').addEventListener('click', () => panel.classList.add('hidden'));
    hvAdd.addEventListener('click', () => TA.addGlossaryEntry(hvText, hvDst.value));
    hvDst.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !hvAdd.disabled) TA.addGlossaryEntry(hvText, hvDst.value); });
  });
})();
