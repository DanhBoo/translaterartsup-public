/* Mock backend cho kiểm thử UI độc lập: chỉ nạp khi URL có ?mock=1 (xem boot() trong app.js).
 * Ghi đè window.fetch cho mọi /api/* và TA.imageSrc (ảnh truyện tranh sinh bằng canvas).
 * Kích lỗi thử: dịch văn bản chứa "lỗi" → 502; URL truyện chứa "error" → 400.
 * Kích thử khác: văn bản chứa "pinyin" → flag pinyin_left, "xưng hô" → register_mismatch, "flagmoi" → flag lạ;
 *   văn bản chứa "fallback" / URL truyện chứa "fallback" → engine "microsoft" + flag "fallback";
 *   URL truyện / trang truyện tranh chứa "slow" → chờ 15 s / 8 s (thử nút Huỷ).
 * Request JSON gần nhất lưu ở window.__mockLast = {method, path, body} (để kiểm field gửi đi).
 */
'use strict';

(function () {
  const TA = window.TA;
  const realFetch = window.fetch.bind(window);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const json = (body, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { 'content-type': 'application/json' },
  });

  const LANGS = [
    ['auto', 'Tự nhận diện'], ['vi', 'Tiếng Việt'], ['zh-CN', 'Tiếng Trung (giản thể)'], ['zh-TW', 'Tiếng Trung (phồn thể)'],
    ['ja', 'Tiếng Nhật'], ['en', 'Tiếng Anh'], ['ko', 'Tiếng Hàn'], ['fr', 'Tiếng Pháp'], ['de', 'Tiếng Đức'],
    ['es', 'Tiếng Tây Ban Nha'], ['ru', 'Tiếng Nga'], ['th', 'Tiếng Thái'], ['id', 'Tiếng Indonesia'],
    ['pt', 'Tiếng Bồ Đào Nha'], ['it', 'Tiếng Ý'],
  ].map(([code, name]) => ({ code, name }));

  const HV = {
    林: 'lâm', 动: 'động', 動: 'động', 萧: 'tiêu', 炎: 'viêm', 斗: 'đấu', 气: 'khí', 氣: 'khí', 修: 'tu', 炼: 'luyện',
    天: 'thiên', 地: 'địa', 人: 'nhân', 山: 'sơn', 门: 'môn', 宗: 'tông', 剑: 'kiếm', 仙: 'tiên', 道: 'đạo', 魔: 'ma',
    王: 'vương', 李: 'lý', 张: 'trương', 云: 'vân', 风: 'phong', 龙: 'long', 帝: 'đế', 第: 'đệ', 一: 'nhất', 章: 'chương',
    的: 'đích', 是: 'thị', 他: 'tha', 我: 'ngã', 你: 'nhĩ', 大: 'đại', 小: 'tiểu', 中: 'trung', 国: 'quốc', 心: 'tâm',
  };
  function hanviet(text) {
    let out = '';
    let prevHan = false;
    for (const ch of text) {
      const r = HV[ch];
      if (r) {
        out += (prevHan ? ' ' : '') + r.charAt(0).toUpperCase() + r.slice(1);
        prevHan = true;
      } else {
        out += ch;
        prevHan = false;
      }
    }
    return out;
  }

  function detect(text) {
    if (/[぀-ヿ]/.test(text)) return 'ja';
    if (/[가-힯]/.test(text)) return 'ko';
    if (/[一-鿿]/.test(text)) return /[們這說會國門]/.test(text) ? 'zh-TW' : 'zh-CN';
    if (/[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(text)) return 'vi';
    return 'en';
  }
  function fakeTranslate(text, target) {
    return text.split('\n').map((l) => (l.trim() ? '[' + target + '] ' + l.replace(/[぀-ヿ一-鿿]+/g, (m) => hanviet(m) === m ? 'chữ' : hanviet(m)) : l)).join('\n');
  }

  /* ---------- glossary trong bộ nhớ ---------- */
  const glossaries = {
    'tien-hiep': { 修炼: 'tu luyện', 斗气: 'đấu khí', 宗门: 'tông môn', 仙人: 'tiên nhân' },
    'dau-pha': { 萧炎: 'Tiêu Viêm', 林动: 'Lâm Động' },
  };

  /* ---------- truyện chữ ---------- */
  function chapter(url) {
    const m = /chapter[-/_]?(\d+)/i.exec(url);
    const n = m ? Number(m[1]) : 1;
    const base = m ? url.slice(0, m.index) : 'https://mock.example/novel/';
    const paragraphs = [
      '林动站在山门前，望着远方的天空。',
      '“修炼之道，在于心。”老人缓缓说道。',
      '他深吸一口气，体内的斗气开始运转。',
      '第' + n + '章的故事，从这里开始。这一段比较长，用来测试换行与排版是否美观，确保阅读体验良好，不会出现溢出或者重叠的问题。',
      '风起云涌，剑光如龙。',
    ];
    return {
      url, title: '第' + n + '章 山门', paragraphs,
      next_url: base + 'chapter-' + (n + 1), prev_url: n > 1 ? base + 'chapter-' + (n - 1) : null,
      lang_guess: 'zh-CN', site: 'mock',
    };
  }

  /* ---------- truyện tranh: ảnh sinh bằng canvas ---------- */
  const PAGE_W = 800;
  const PAGE_H = 1100;
  const BUBBLES = [
    { bbox: [470, 90, 70, 230], text: 'ここは\nどこだ…？', vertical: true, tr: 'Đây là đâu…?' },
    { bbox: [90, 150, 260, 90], text: 'おい、待てよ！', vertical: false, tr: 'Này, đợi đã!' },
    { bbox: [520, 640, 200, 120], text: '本当に\n行くのか？', vertical: false, tr: 'Cậu thật sự định đi sao?' },
    { bbox: [110, 760, 64, 260], text: '絶対に\n負けない', vertical: true, tr: 'Nhất định không chịu thua' },
    { bbox: [300, 940, 300, 70], text: 'ドカーン！！', vertical: false, tr: 'BÙM!!' },
  ];
  const pageCache = new Map();
  function hashStr(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
  function makePage(url) {
    if (pageCache.has(url)) return pageCache.get(url);
    const seed = hashStr(url);
    const c = document.createElement('canvas');
    c.width = PAGE_W;
    c.height = PAGE_H;
    const g = c.getContext('2d');
    g.fillStyle = '#fafafa';
    g.fillRect(0, 0, PAGE_W, PAGE_H);
    // khung tranh
    const hue = seed % 360;
    const panels = [[20, 20, 760, 500], [20, 540, 370, 540], [410, 540, 370, 540]];
    panels.forEach(([x, y, w, h], i) => {
      const grd = g.createLinearGradient(x, y, x + w, y + h);
      grd.addColorStop(0, 'hsl(' + ((hue + i * 40) % 360) + ',45%,78%)');
      grd.addColorStop(1, 'hsl(' + ((hue + i * 40 + 60) % 360) + ',40%,55%)');
      g.fillStyle = grd;
      g.fillRect(x, y, w, h);
      g.strokeStyle = '#111';
      g.lineWidth = 4;
      g.strokeRect(x, y, w, h);
    });
    // "nhân vật"
    g.fillStyle = 'rgba(30,30,40,.55)';
    g.beginPath(); g.arc(250, 380, 90, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(620, 900, 70, 0, Math.PI * 2); g.fill();
    // bóng thoại + chữ Nhật
    for (const b of BUBBLES) {
      const [x, y, w, h] = b.bbox;
      g.fillStyle = '#fff';
      g.strokeStyle = '#111';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(x + w / 2, y + h / 2, w / 2 + 28, h / 2 + 24, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#111';
      g.font = 'bold 30px "Yu Gothic", "Meiryo", "MS Gothic", sans-serif';
      g.textBaseline = 'top';
      const cols = b.text.split('\n');
      if (b.vertical) {
        cols.forEach((col, ci) => {
          let yy = y;
          const xx = x + w - 32 - ci * 34;
          for (const ch of col) { g.fillText(ch, xx, yy); yy += 32; }
        });
      } else {
        cols.forEach((line, li) => g.fillText(line, x + 6, y + 6 + li * 36));
      }
    }
    g.fillStyle = '#555';
    g.font = '16px sans-serif';
    g.fillText('MOCK · ' + url.slice(-40), 30, PAGE_H - 30);
    const data = c.toDataURL('image/png');
    pageCache.set(url, data);
    return data;
  }
  async function imageSize(file) {
    try {
      const bmp = await createImageBitmap(file);
      const s = { w: bmp.width, h: bmp.height };
      bmp.close && bmp.close();
      return s;
    } catch (_) { return { w: PAGE_W, h: PAGE_H }; }
  }

  TA.imageSrc = (url) => makePage(url);

  /* ---------- router ---------- */
  async function route(method, path, q, body) {
    if (path === '/api/meta') {
      return json({
        langs: LANGS,
        engines: [
          { name: 'google', label: 'Google Translate (web)', available: true, needs_key: false },
          { name: 'mymemory', label: 'MyMemory', available: true, needs_key: false },
          { name: 'microsoft', label: 'Microsoft (Edge, miễn phí)', available: true, needs_key: false },
          { name: 'llm', label: 'LLM (Ollama / Gemini / Groq)', available: false, needs_key: true },
        ],
        ocr: { rapidocr: true, tesseract: true },
      });
    }
    if (path === '/api/translate' && method === 'POST') {
      await sleep(400);
      const b = JSON.parse(body || '{}');
      const text = String(b.text || '');
      if (!text.trim()) return json({ detail: 'Văn bản trống' }, 400);
      if (/lỗi/i.test(text)) return json({ detail: 'Mọi engine đều lỗi (mock)' }, 502);
      const detected = b.source && b.source !== 'auto' ? b.source : detect(text);
      const flags = [];
      if (/[぀-ヿ]/.test(text)) flags.push('cjk_left');
      if (text.length > 300) flags.push('length_ratio');
      if (/\n\s*\n\s*\n/.test(text)) flags.push('paragraph_mismatch');
      if (/pinyin/i.test(text)) flags.push('pinyin_left');
      if (/xưng hô/i.test(text)) flags.push('register_mismatch');
      if (/flagmoi/i.test(text)) flags.push('some_new_flag');
      let engine = b.engine === 'mymemory' || text.length % 5 !== 0 ? (b.engine || 'google') : 'mymemory';
      if (/fallback/i.test(text)) { engine = 'microsoft'; flags.push('fallback'); }
      return json({ translation: fakeTranslate(text, b.target || 'vi'), engine, detected, flags });
    }
    if ((path === '/api/novel/fetch' || path === '/api/novel/translate') && method === 'POST') {
      const b = JSON.parse(body || '{}');
      await sleep(/slow/i.test(b.url || '') ? 15000 : path.endsWith('translate') ? 2300 : 600);
      if (/error/i.test(b.url || '')) return json({ detail: 'Không tải được trang (mock): HTTP 403' }, 400);
      const c = chapter(String(b.url || ''));
      if (path.endsWith('translate')) {
        c.title_translation = 'Chương ' + /\d+/.exec(c.title)[0] + ': Sơn môn';
        c.translations = c.paragraphs.map((p) => fakeTranslate(p, b.target || 'vi').replace(/^\[vi\] /, ''));
        if (/fallback/i.test(b.url || '')) { c.engine = 'microsoft'; c.flags = ['fallback', 'register_mismatch']; }
      }
      return json(c);
    }
    if ((path === '/api/comic/translate' || path === '/api/ocr') && method === 'POST') {
      const fd = body instanceof FormData ? body : new FormData();
      await sleep(/slow/i.test(String(fd.get('image_url') || '')) ? 8000 : 1200);
      let size = { w: PAGE_W, h: PAGE_H };
      const file = fd.get('file');
      if (file && typeof file !== 'string') size = await imageSize(file);
      else if (!fd.get('image_url')) return json({ detail: 'Cần file hoặc image_url' }, 400);
      const sx = size.w / PAGE_W;
      const sy = size.h / PAGE_H;
      const blocks = BUBBLES.map((b) => {
        const out = {
          bbox: [Math.round(b.bbox[0] * sx), Math.round(b.bbox[1] * sy), Math.round(b.bbox[2] * sx), Math.round(b.bbox[3] * sy)],
          text: b.text.replace(/\n/g, ''), vertical: b.vertical, score: 0.93,
        };
        if (path === '/api/comic/translate') out.translation = b.tr;
        return out;
      });
      return json({ width: size.w, height: size.h, blocks });
    }
    if (path === '/api/glossary' && method === 'GET') {
      return json({ glossaries: Object.keys(glossaries).sort() });
    }
    const gm = /^\/api\/glossary\/([^/]+)$/.exec(path);
    if (gm) {
      const slug = decodeURIComponent(gm[1]);
      if (!/^[a-z0-9_-]{1,64}$/.test(slug)) return json({ detail: 'slug không hợp lệ' }, 400);
      await sleep(120);
      if (method === 'GET') return json({ slug, entries: glossaries[slug] || {} });
      if (method === 'POST') {
        const b = JSON.parse(body || '{}');
        if (!b.src || !b.dst) return json({ detail: 'Thiếu src/dst' }, 400);
        glossaries[slug] = Object.assign(glossaries[slug] || {}, { [b.src]: b.dst });
        return json({ slug, entries: glossaries[slug] });
      }
      if (method === 'DELETE') {
        const g = glossaries[slug] || {};
        delete g[q.get('src')];
        return json({ slug, entries: g });
      }
    }
    if (path === '/api/hanviet') {
      await sleep(100);
      const text = q.get('text') || '';
      return json({ text, hanviet: hanviet(text) });
    }
    return json({ detail: 'Mock: không có endpoint ' + method + ' ' + path }, 404);
  }

  window.fetch = async function (input, init) {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return realFetch(input, init);
    const method = ((init && init.method) || 'GET').toUpperCase();
    if (init && typeof init.body === 'string') {
      try { window.__mockLast = { method, path: url.pathname, body: JSON.parse(init.body) }; } catch (_) { /* không phải JSON */ }
    }
    if (init && init.signal && init.signal.aborted) throw new DOMException('Aborted', 'AbortError');
    const p = route(method, url.pathname, url.searchParams, init && init.body);
    if (!(init && init.signal)) return p;
    return new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
      p.then(resolve, reject);
    });
  };

  // nhãn MOCK trên thanh tiêu đề
  const brand = document.querySelector('.brand');
  if (brand) {
    const tag = document.createElement('span');
    tag.className = 'chip';
    tag.style.marginLeft = '8px';
    tag.textContent = 'MOCK';
    tag.title = 'Đang dùng dữ liệu giả (mock.js) — bỏ ?mock=1 để dùng máy chủ thật';
    brand.append(tag);
  }
  console.info('[mock] fetch /api/* đã được giả lập');
})();
