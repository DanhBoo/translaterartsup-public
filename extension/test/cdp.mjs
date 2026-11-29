// CDP tối thiểu (Node ≥ 22 có WebSocket sẵn) để lái Chrome đã mở với --remote-debugging-port.
export async function openTarget(port, url) {
  const r = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  const t = await r.json();
  return connect(t.webSocketDebuggerUrl, t.id, port);
}

export async function attach(port, match) {
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const t = list.find(match);
  if (!t) throw new Error('không thấy target');
  return connect(t.webSocketDebuggerUrl, t.id, port);
}

export function connect(wsUrl, id, port) {
  const ws = new WebSocket(wsUrl);
  let n = 0;
  const pending = new Map();
  const handlers = [];
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) rej(new Error(m.error.message)); else res(m.result);
    } else if (m.method) handlers.forEach((h) => h(m));
  };
  const ready = new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const send = async (method, params = {}) => {
    await ready;
    const i = ++n;
    ws.send(JSON.stringify({ id: i, method, params }));
    return new Promise((res, rej) => pending.set(i, { res, rej }));
  };
  const api = {
    id,
    send,
    on: (h) => handlers.push(h),
    async eval(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      return r.result.value;
    },
    async shot(path) {
      const fs = await import('node:fs');
      const r = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path, Buffer.from(r.data, 'base64'));
    },
    async mouse(type, x, y, buttons = 1) {
      await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: 1 });
    },
    async key(key, code, keyCode) {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode });
    },
    async close() {
      try { await fetch(`http://127.0.0.1:${port}/json/close/${id}`); } catch (_) { /* bỏ qua */ }
      ws.close();
    },
  };
  return api;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
