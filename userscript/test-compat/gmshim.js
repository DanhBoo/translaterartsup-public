/* GM shim cho test-compat. Biến thể: __TAS_GMVARIANT__ = 'violentmonkey' | 'userscripts' (app Userscripts của quoid trên iOS: không có registerMenuCommand, không GM_* legacy). */
(() => {
  const V = window.__TAS_GMVARIANT__ || 'violentmonkey';
  const PRE = window.__TAS_PRESET__ || {};
  const store = Object.assign({}, PRE);
  const b2b = (b) => { const s = atob(b); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
  window.__gmLog = [];
  const xhr = (d) => {
    const t0 = performance.now();
    window.__gmFetch(JSON.stringify({ method: d.method || 'GET', url: d.url, headers: d.headers || {}, data: d.data, rt: d.responseType || '' })).then((r) => {
      window.__gmLog.push([d.url.slice(0, 100), r.status || r.error, Math.round(performance.now() - t0)]);
      if (r.error) { d.onerror && d.onerror({ error: r.error }); return; }
      const out = { status: r.status, responseHeaders: r.headers, finalUrl: r.url };
      if (d.responseType === 'arraybuffer') out.response = b2b(r.b64);
      else if (d.responseType === 'blob') out.response = new Blob([b2b(r.b64)], { type: r.type });
      else { out.responseText = r.text; out.response = r.text; }
      d.onload && d.onload(out);
    }, (e) => d.onerror && d.onerror({ error: String(e) }));
    return { abort() {} };
  };
  window.__menus = {};
  const GM = { xmlHttpRequest: xhr, getValue: async (k, def) => (k in store ? store[k] : def), setValue: async (k, v) => { store[k] = v; } };
  if (V === 'violentmonkey') {
    GM.registerMenuCommand = (l, f) => { window.__menus[l] = f; };
    window.GM_xmlhttpRequest = xhr; window.GM_getValue = (k, d) => (k in store ? store[k] : d); window.GM_setValue = (k, v) => { store[k] = v; };
    window.GM_registerMenuCommand = GM.registerMenuCommand;
  }
  window.GM = GM;
  window.__TAS_HARNESS__ = {};
})();
