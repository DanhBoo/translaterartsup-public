/* GM shim cho test: GM.xmlHttpRequest đi qua binding CDP (Node fetch, bỏ qua CORS) — giống trình quản lý userscript thật. */
(() => {
  const PRE = window.__TAS_PRESET__ || {};
  const store = Object.assign({}, PRE);
  const pending = new Map();
  let seq = 0;
  window.__gmResp = (id, payload) => { const p = pending.get(id); pending.delete(id); if (p) p(payload); };
  const b2b = (b) => { const s = atob(b); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
  const LOCAL = /^http:\/\/127\.0\.0\.1:8837\//;
  const NOFAST = !!window.__TAS_NOFAST__;
  const xhr = (d) => {
    const id = ++seq;
    if (!NOFAST && LOCAL.test(d.url) && location.hostname === "127.0.0.1") {   // nhanh: máy chủ model có CORS
      fetch(d.url).then(async (r) => {
        const out = { status: r.status, responseHeaders: 'content-type: ' + (r.headers.get('content-type') || ''), finalUrl: r.url };
        if (d.responseType === 'arraybuffer') out.response = await r.arrayBuffer(); else { out.responseText = await r.text(); out.response = out.responseText; }
        d.onload && d.onload(out);
      }, (e) => d.onerror && d.onerror(e));
      return { abort() {} };
    }
    new Promise((res) => {
      pending.set(id, res);
      window.__gmFetch(JSON.stringify({ id, method: d.method || 'GET', url: d.url, headers: d.headers || {}, data: d.data, rt: d.responseType || '' }));
    }).then((r) => {
      if (r.error) { d.onerror && d.onerror({ error: r.error }); return; }
      const out = { status: r.status, responseHeaders: r.headers, finalUrl: r.url };
      if (d.responseType === 'arraybuffer') out.response = b2b(r.b64);
      else if (d.responseType === 'blob') out.response = new Blob([b2b(r.b64)], { type: r.type });
      else { out.responseText = r.text; out.response = r.text; }
      d.onload && d.onload(out);
    });
    return { abort() {} };
  };
  window.__menus = {};
  window.GM = { registerMenuCommand: (l, f) => { window.__menus[l] = f; }, xmlHttpRequest: xhr, getValue: async (k, def) => (k in store ? store[k] : def), setValue: async (k, v) => { store[k] = v; } };
  window.GM_xmlhttpRequest = xhr;
  window.__TAS_HARNESS__ = {};
})();
