/* TranslaterArtSup mobile — OCR trong trình duyệt (onnxruntime-web WASM) với PP-OCRv5:
 *   phát hiện chữ (DB, det_ppocrv5_mobile) -> nhận dạng (rec_ch: Trung/Nhật/Anh, rec_ko: Hàn) -> gom dòng thành khối.
 * Hàm createOcrEngine(ort) TỰ CHỨA (không tham chiếu biến ngoài) để chạy được cả trong Web Worker (nhúng bằng toString())
 * lẫn trên luồng chính.
 *
 * Engine API (async):
 *   init({det: ArrayBuffer, yieldMain?: bool})    nạp model phát hiện (yieldMain: chạy trên luồng chính -> nhường luồng giữa các bước)
 *   addRec(name, ArrayBuffer, dictText)           name = 'ch' | 'ko'
 *   run({rgba: Uint8ClampedArray, w, h, lang, hint, maxSide}) -> {blocks:[{text,bbox:[x,y,w,h],vertical,score}], used:'ch'|'ko', avg, ms:{det,rec}}
 *     lang 'auto': thử model theo `hint` ('ko' | 'ch' | ''), kết quả kém (điểm thấp / sai hệ chữ) thì thử model còn lại; cần model chưa nạp -> {need:'ko'|'ch'}.
 */
function createOcrEngine(ort) {
  'use strict';
  const REC_H = 48;
  const MAX_REC_W = 1600;
  const MIN_SCORE = 0.5;
  const MAX_BOXES = 120;
  let detSess = null;
  const recs = {};            // name -> {sess, dict}
  let yieldFn = null;         // luồng chính: nhường giữa các bước để trang còn cuộn được
  let BATCH = 6, mainMax = 0;
  let TILE = 224, MARGIN = 64, BAND = 96;   // luồng chính: det chạy theo dải TILE hàng (+ lề MARGIN), blit theo dải BAND hàng -> mỗi lần chặn luồng ngắn

  async function mkSession(buf) {
    return ort.InferenceSession.create(new Uint8Array(buf), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  }

  // ------------------------------------------------------------ tiền xử lý
  /** Cắt vùng [sx0,sy0,sx1,sy1) của RGBA, đổi cỡ bilinear về ow x oh, ghi vào dst (CHW, BGR) tại offset (dx cột, bề rộng dstW). */
  function blit(rgba, W, H, sx0, sy0, sx1, sy1, ow, oh, dst, dstW, dx, mean, std, ya, yb) {
    const plane = dstW * oh;
    const sw = sx1 - sx0, sh = sy1 - sy0;
    const kx = sw / ow, ky = sh / oh;
    const m0 = mean[0], m1 = mean[1], m2 = mean[2];
    const i0 = 1 / (255 * std[0]), i1 = 1 / (255 * std[1]), i2 = 1 / (255 * std[2]);
    for (let y = ya || 0, ye = yb === undefined ? oh : yb; y < ye; y++) {
      let fy = (y + 0.5) * ky - 0.5 + sy0;
      if (fy < 0) fy = 0; else if (fy > H - 1) fy = H - 1;
      const y0 = fy | 0, y1 = y0 + 1 < H ? y0 + 1 : y0, wy = fy - y0;
      for (let x = 0; x < ow; x++) {
        let fx = (x + 0.5) * kx - 0.5 + sx0;
        if (fx < 0) fx = 0; else if (fx > W - 1) fx = W - 1;
        const x0 = fx | 0, x1 = x0 + 1 < W ? x0 + 1 : x0, wx = fx - x0;
        const a = (y0 * W + x0) * 4, b = (y0 * W + x1) * 4, c = (y1 * W + x0) * 4, d = (y1 * W + x1) * 4;
        const w00 = (1 - wx) * (1 - wy), w01 = wx * (1 - wy), w10 = (1 - wx) * wy, w11 = wx * wy;
        const o = y * dstW + dx + x;
        // kênh B, G, R (PaddleOCR / RapidOCR đưa ảnh BGR)
        dst[o] = (rgba[a + 2] * w00 + rgba[b + 2] * w01 + rgba[c + 2] * w10 + rgba[d + 2] * w11) * i0 - m0 / std[0];
        dst[plane + o] = (rgba[a + 1] * w00 + rgba[b + 1] * w01 + rgba[c + 1] * w10 + rgba[d + 1] * w11) * i1 - m1 / std[1];
        dst[2 * plane + o] = (rgba[a] * w00 + rgba[b] * w01 + rgba[c] * w10 + rgba[d] * w11) * i2 - m2 / std[2];
      }
    }
  }

  // ------------------------------------------------------------ phát hiện (DB)
  const DET_MEAN = [0.485, 0.456, 0.406];
  const DET_STD = [0.229, 0.224, 0.225];

  async function detect(rgba, W, H, maxSide) {
    let s = 1;
    if (yieldFn && mainMax) maxSide = Math.min(maxSide, mainMax);
    const mx = Math.max(W, H), mn = Math.min(W, H);
    if (mx > maxSide) s = maxSide / mx;
    if (mn * s < 320 && mx * s < maxSide) s = Math.min(maxSide / mx, 320 / mn);   // ảnh nhỏ: phóng lên cho det thấy chữ
    const nw = Math.max(32, Math.round((W * s) / 32) * 32);
    const nh = Math.max(32, Math.round((H * s) / 32) * 32);
    const data = new Float32Array(3 * nw * nh);
    if (yieldFn) { for (let y0 = 0; y0 < nh; y0 += BAND) { blit(rgba, W, H, 0, 0, W, H, nw, nh, data, nw, 0, DET_MEAN, DET_STD, y0, Math.min(nh, y0 + BAND)); await yieldFn(); } }
    else blit(rgba, W, H, 0, 0, W, H, nw, nh, data, nw, 0, DET_MEAN, DET_STD);
    let prob, ph, pw;
    if (yieldFn && nh > TILE + 2 * MARGIN) {
      // Luồng chính: một lần session.run là MỘT khối đồng bộ (wasm 1 luồng) -> chạy theo dải hàng, ghép bản đồ xác suất, nhường luồng giữa các dải.
      ph = nh; pw = nw; prob = new Float32Array(nw * nh);
      for (let a = 0; a < nh; a += TILE) {
        const b = Math.min(nh, a + TILE), ra = Math.max(0, a - MARGIN), rb = Math.min(nh, b + MARGIN), th = rb - ra;
        const t = new Float32Array(3 * nw * th);
        for (let ch = 0; ch < 3; ch++) t.set(data.subarray(ch * nw * nh + ra * nw, ch * nw * nh + rb * nw), ch * nw * th);
        const o = (await detSess.run({ [detSess.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, th, nw]) }))[detSess.outputNames[0]];
        if (o.dims[o.dims.length - 2] !== th || o.dims[o.dims.length - 1] !== nw) throw new Error('det: đầu ra lệch cỡ đầu vào');
        prob.set(o.data.subarray((a - ra) * nw, (a - ra) * nw + (b - a) * nw), a * nw);
        await yieldFn();
      }
    } else {
      if (yieldFn) await yieldFn();
      const out = await detSess.run({ [detSess.inputNames[0]]: new ort.Tensor('float32', data, [1, 3, nh, nw]) });
      if (yieldFn) await yieldFn();
      prob = out[detSess.outputNames[0]].data;
      const dims = out[detSess.outputNames[0]].dims;
      ph = dims[dims.length - 2]; pw = dims[dims.length - 1];
    }
    const thr = 0.3, boxThr = 0.55, ratio = 1.5;
    const seen = new Uint8Array(pw * ph);
    const stack = new Int32Array(pw * ph);
    const boxes = [];
    const sx = W / pw, sy = H / ph;
    for (let i0 = 0; i0 < pw * ph; i0++) {
      if (yieldFn && i0 && (i0 & 0x3ffff) === 0) await yieldFn();   // quét bản đồ ~1.4 M điểm: nhường luồng mỗi 262 k điểm
      if (seen[i0] || prob[i0] <= thr) continue;
      let sp = 0;
      stack[sp++] = i0; seen[i0] = 1;
      let minx = pw, miny = ph, maxx = 0, maxy = 0, n = 0, sum = 0;
      while (sp) {
        const i = stack[--sp];
        const y = (i / pw) | 0, x = i - y * pw;
        n++; sum += prob[i];
        if (x < minx) minx = x; if (x > maxx) maxx = x;
        if (y < miny) miny = y; if (y > maxy) maxy = y;
        if (x > 0 && !seen[i - 1] && prob[i - 1] > thr) { seen[i - 1] = 1; stack[sp++] = i - 1; }
        if (x < pw - 1 && !seen[i + 1] && prob[i + 1] > thr) { seen[i + 1] = 1; stack[sp++] = i + 1; }
        if (y > 0 && !seen[i - pw] && prob[i - pw] > thr) { seen[i - pw] = 1; stack[sp++] = i - pw; }
        if (y < ph - 1 && !seen[i + pw] && prob[i + pw] > thr) { seen[i + pw] = 1; stack[sp++] = i + pw; }
      }
      const bw = maxx - minx + 1, bh = maxy - miny + 1;
      if (Math.min(bw, bh) < 3 || n < 8 || sum / n < boxThr) continue;
      const d = (bw * bh * ratio) / (2 * (bw + bh));
      const x0 = Math.max(0, (minx - d) * sx), y0 = Math.max(0, (miny - d) * sy);
      const x1 = Math.min(W, (maxx + 1 + d) * sx), y1 = Math.min(H, (maxy + 1 + d) * sy);
      if (x1 - x0 < 10 || y1 - y0 < 10 || (x1 - x0) * (y1 - y0) < 220) continue;   // lọc hạt / nền chấm (screentone)
      boxes.push({ x0, y0, x1, y1, score: sum / n });
    }
    if (boxes.length > MAX_BOXES) { boxes.sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0)); boxes.length = MAX_BOXES; }
    return boxes;
  }

  // ------------------------------------------------------------ nhận dạng (CTC)
  /** Dựng ảnh đầu vào cho một khối: ngang -> cao 48; cột dọc (vertical) -> cắt ô vuông xếp ngang. */
  function recInput(rgba, W, H, b, vertCells) {
    const bx0 = Math.max(0, Math.floor(b.x0)), by0 = Math.max(0, Math.floor(b.y0));
    const bx1 = Math.min(W, Math.ceil(b.x1)), by1 = Math.min(H, Math.ceil(b.y1));
    const w = Math.max(1, bx1 - bx0), h = Math.max(1, by1 - by0);
    if (vertCells) {
      // hộp DB nới ~0.27w quanh chữ: w ~ 1.37 cỡ chữ, h ~ n*cỡ + 0.27w
      const n = Math.max(1, Math.round(h / (0.73 * w) - 0.37));
      const pitch = Math.max(4, (h - 0.27 * w) / n);
      return { n, w: Math.min(MAX_REC_W, REC_H * n), cells: n, pitch, top: by0 + 0.135 * w, bx0, by0, bx1, by1 };
    }
    // hộp DB nới rộng: thu vào ~0.14*cạnh ngắn mỗi phía cho chữ to hơn trong ô cao 48 (rec đọc dấu cách / dấu câu tốt hơn)
    const e = 0.14 * Math.min(w, h);
    const cx0 = bx0 + e, cy0 = by0 + e, cx1 = bx1 - e, cy1 = by1 - e;
    const rw = Math.max(8, Math.min(MAX_REC_W, Math.ceil((REC_H * (cx1 - cx0)) / (cy1 - cy0))));
    return { n: 1, w: rw, cells: 0, bx0: cx0, by0: cy0, bx1: cx1, by1: cy1 };
  }

  async function recognize(rec, rgba, W, H, lines) {
    const inputs = lines.map((l) => recInput(rgba, W, H, l, l.cells));
    const order = lines.map((_, i) => i).sort((a, b) => inputs[a].w - inputs[b].w);
    const MEAN = [0.5, 0.5, 0.5], STD = [0.5, 0.5, 0.5];
    const dict = rec.dict;
    for (let s = 0; s < order.length; s += BATCH) {
      const grp = order.slice(s, s + BATCH);
      const maxW = Math.max(...grp.map((i) => inputs[i].w));
      const data = new Float32Array(grp.length * 3 * REC_H * maxW);   // 0 = vùng đệm
      grp.forEach((li, k) => {
        const inp = inputs[li];
        const plane = REC_H * maxW;
        const tmp = new Float32Array(3 * REC_H * inp.w);
        if (inp.cells) {
          const cw = Math.floor(inp.w / inp.cells);
          for (let c = 0; c < inp.cells; c++) {
            blit(rgba, W, H, inp.bx0, inp.top + c * inp.pitch, inp.bx1, inp.top + (c + 1) * inp.pitch, cw, REC_H, tmp, inp.w, c * cw, MEAN, STD);
          }
        } else {
          blit(rgba, W, H, inp.bx0, inp.by0, inp.bx1, inp.by1, inp.w, REC_H, tmp, inp.w, 0, MEAN, STD);
        }
        for (let ch = 0; ch < 3; ch++) {
          for (let y = 0; y < REC_H; y++) {
            data.set(tmp.subarray(ch * REC_H * inp.w + y * inp.w, ch * REC_H * inp.w + (y + 1) * inp.w), k * 3 * plane + ch * plane + y * maxW);
          }
        }
      });
      if (yieldFn) await yieldFn();
      const out = await rec.sess.run({ [rec.sess.inputNames[0]]: new ort.Tensor('float32', data, [grp.length, 3, REC_H, maxW]) });
      if (yieldFn) await yieldFn();
      const o = out[rec.sess.outputNames[0]];
      const T = o.dims[1], C = o.dims[2];
      const od = o.data;
      grp.forEach((li, k) => {
        let last = 0, text = '', sum = 0, cnt = 0;
        for (let t = 0; t < T; t++) {
          const base = (k * T + t) * C;
          let bi = 0, bv = od[base];
          for (let c = 1; c < C; c++) { const v = od[base + c]; if (v > bv) { bv = v; bi = c; } }
          if (bi !== 0 && bi !== last) {
            const ch = dict[bi - 1];
            if (ch !== undefined) { text += ch; sum += bv; cnt++; }
          }
          last = bi;
        }
        lines[li].text = text;
        lines[li].score = cnt ? sum / cnt : 0;
      });
    }
  }

  // ------------------------------------------------------------ gom dòng -> khối (port app/ocr.py)
  const CJK_CLASS = '\\u2e80-\\u2fff\\u3000-\\u303f\\u3040-\\u30ff\\u31f0-\\u31ff\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff\\uff00-\\uffef';
  const CJK_RE = new RegExp('[' + CJK_CLASS + ']');
  const SPACE_BETWEEN_CJK = new RegExp('([' + CJK_CLASS + '])\\s+(?=[' + CJK_CLASS + '])', 'g');
  const SENT_END = /[。！？!?」』】）)…‥〜~♪]$/;
  const HANGUL = /[가-힣]/;

  const koTidy = (t) => t.replace(/([가-힣\]\)"'])([,.!?])(?=[가-힣A-Za-z])/g, '$1$2 ');
  const tidy0 = (t) => t.replace(SPACE_BETWEEN_CJK, '$1').replace(/\s+/g, (m) => (m.includes('\n') ? '\n' : ' ')).trim();
  const tidy = (t) => koTidy(tidy0(t));
  function cjkRatio(text) {
    const chars = [...text].filter((c) => !/\s/.test(c));
    if (!chars.length) return 0;
    return chars.filter((c) => CJK_RE.test(c) || HANGUL.test(c)).length / chars.length;
  }
  function hangulRatio(text) {
    const chars = [...text].filter((c) => !/\s/.test(c));
    return chars.length ? chars.filter((c) => HANGUL.test(c)).length / chars.length : 0;
  }
  function orient(w, h) { return h >= 1.5 * w ? true : (w >= 1.5 * h ? false : null); }

  function near(a, b) {
    if (a.vertical !== null && b.vertical !== null && a.vertical !== b.vertical) return false;
    const vertical = !!(a.vertical || b.vertical);
    const hgap = Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1);
    const vgap = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1);
    const aw = a.x1 - a.x0, bw = b.x1 - b.x0, ah = a.y1 - a.y0, bh = b.y1 - b.y0;
    if (!vertical) {
      const size = Math.min(ah, bh);
      if (a.vertical !== null && b.vertical !== null && Math.max(ah, bh) > 2.2 * size) return false;
      if (vgap < 0) return hgap <= 1.2 * size;
      return hgap < 0 && vgap <= 0.9 * size;
    }
    const size = Math.min(aw, bw);
    if (a.vertical !== null && b.vertical !== null && Math.max(aw, bw) > 2.2 * size) return false;
    if (hgap < 0) return vgap <= 1.2 * size;
    return vgap < 0 && hgap <= 0.9 * size;
  }
  function group(lines) {
    const parent = lines.map((_, i) => i);
    const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
      if (near(lines[i], lines[j])) { const ri = find(i), rj = find(j); if (ri !== rj) parent[rj] = ri; }
    }
    const m = new Map();
    lines.forEach((l, i) => { const r = find(i); if (!m.has(r)) m.set(r, []); m.get(r).push(l); });
    return [...m.values()];
  }
  function columns(g, vertical) {
    if (vertical) {
      const items = g.slice().sort((a, b) => b.x1 - a.x1);
      const cols = [];
      for (const ln of items) {
        const last = cols[cols.length - 1];
        if (last) {
          const left = Math.min(...last.map((c) => c.x0)), right = Math.max(...last.map((c) => c.x1));
          const ov = Math.min(right, ln.x1) - Math.max(left, ln.x0);
          if (ov > 0.5 * Math.min(ln.x1 - ln.x0, right - left)) { last.push(ln); continue; }
        }
        cols.push([ln]);
      }
      return cols.map((c) => c.sort((a, b) => a.y0 - b.y0));
    }
    const items = g.slice().sort((a, b) => a.y0 - b.y0);
    const rows = [];
    for (const ln of items) {
      const last = rows[rows.length - 1];
      if (last) {
        const top = Math.min(...last.map((c) => c.y0)), bottom = Math.max(...last.map((c) => c.y1));
        const ov = Math.min(bottom, ln.y1) - Math.max(top, ln.y0);
        if (ov > 0.5 * Math.min(ln.y1 - ln.y0, bottom - top)) { last.push(ln); continue; }
      }
      rows.push([ln]);
    }
    return rows.map((r) => r.sort((a, b) => a.x0 - b.x0));
  }
  function joinParts(parts, vertical) {
    parts = parts.map(tidy).filter(Boolean);
    if (!parts.length) return '';
    const joined = parts.join('');
    if (cjkRatio(joined) < 0.5) return tidy(parts.join(' '));
    let out = parts[0];
    if (hangulRatio(joined) >= 0.3) {
      for (let i = 1; i < parts.length; i++) out += (SENT_END.test(parts[i - 1]) ? '\n' : ' ') + parts[i];
      return out;
    }
    for (let i = 1; i < parts.length; i++) out += (vertical || SENT_END.test(parts[i - 1]) ? '\n' : '') + parts[i];
    return out;
  }
  function isVerticalGroup(g) {
    const votes = g.filter((l) => l.vertical !== null);
    if (!votes.length) return false;
    return votes.filter((l) => l.vertical).length > votes.length / 2;
  }
  function blockText(g, vertical) {
    const parts = []; const scores = [];
    for (const col of columns(g, vertical)) {
      const texts = col.filter((l) => l.text).map((l) => l.text);
      col.forEach((l) => { if (l.text) scores.push(l.score); });
      if (texts.length) parts.push(vertical ? texts.join('') : joinParts(texts, false));
    }
    return [joinParts(parts, vertical), scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0];
  }
  function keep(text, score) {
    const t = text.trim();
    if (!t || !/[\p{L}\p{N}]/u.test(t)) return false;
    if ([...t].length === 1 && !/[぀-ヿ㐀-鿿豈-﫿가-힯]/.test(t)) return false;
    if (score < 0.3 && [...t].length <= 2) return false;
    return true;
  }
  function orderBlocks(blocks, rtl) {
    const items = blocks.slice().sort((a, b) => (a.box[1] + a.box[3]) / 2 - (b.box[1] + b.box[3]) / 2);
    const rows = [];
    for (const b of items) {
      const last = rows[rows.length - 1];
      if (last) {
        const ry0 = Math.min(...last.map((r) => r.box[1])), ry1 = Math.max(...last.map((r) => r.box[3]));
        const ov = Math.min(ry1, b.box[3]) - Math.max(ry0, b.box[1]);
        if (ov >= 0.3 * Math.min(b.box[3] - b.box[1], ry1 - ry0)) { last.push(b); continue; }
      }
      rows.push([b]);
    }
    const out = [];
    for (const r of rows) out.push(...r.sort((a, b) => (rtl ? b.box[2] - a.box[2] : a.box[0] - b.box[0])));
    return out;
  }

  function avgScore(lines) {
    let s = 0, n = 0;
    for (const l of lines) { const w = Math.max(1, [...l.text].length); s += l.score * w; n += w; }
    return n ? s / n : 0;
  }

  function quality(lines) {
    let q = 0;
    for (const l of lines) if (l.score >= MIN_SCORE) q += [...l.text].length * l.score;
    return q;
  }

  async function ensureRec(name) { if (!recs[name]) throw new Error('chưa nạp model nhận dạng ' + name); return recs[name]; }

  return {
    async init(o) {
      if (o.yieldMain) { yieldFn = () => new Promise((r) => setTimeout(r, 0)); BATCH = 1; if (o.tile) TILE = o.tile; }   // từng dòng một: mỗi lần run ngắn, nhường luồng giữa các dòng
      if (o.mainMaxSide) mainMax = o.mainMaxSide;
      detSess = await mkSession(o.det);
      return true;
    },
    async addRec(name, buf, dictText) {
      const dict = dictText.split(/\r?\n/);
      if (dict.length && dict[dict.length - 1] === '') dict.pop();
      dict.push(' ');
      recs[name] = { sess: await mkSession(buf), dict };
      return true;
    },
    has(name) { return !!recs[name]; },
    async run(o) {
      const { rgba, w: W, h: H } = o;
      const lang = o.lang || 'auto';
      const t0 = Date.now();
      const boxes = await detect(rgba, W, H, o.maxSide || 1280);
      const t1 = Date.now();
      const allowVert = lang !== 'ko' && lang !== 'en';
      const mk = (vertOk) => boxes.map((b) => {
        const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
        return { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, text: '', score: 0, vertical: orient(bw, bh), cells: vertOk && bh >= 1.8 * bw && bh >= 40 };
      });
      const joined = (ls) => ls.filter((l) => l.score >= MIN_SCORE).map((l) => l.text).join('');
      let used = 'ch', lines;
      if (lang !== 'auto') {
        used = lang === 'ko' ? 'ko' : 'ch';
        lines = mk(allowVert);
        if (lines.length) await recognize(await ensureRec(used), rgba, W, H, lines);
      } else {
        // Chọn theo từng lát: thử model theo gợi ý; kém (điểm thấp / sai hệ chữ) thì thử model còn lại, lấy bên tốt hơn.
        const first = o.hint === 'ko' ? 'ko' : 'ch', other = first === 'ko' ? 'ch' : 'ko';
        used = first;
        lines = mk(true);
        if (lines.length) {
          await recognize(await ensureRec(first), rgba, W, H, lines);
          const txt = joined(lines);
          const chars = [...txt].length;
          const mismatch = first === 'ko' ? (chars >= 2 && hangulRatio(txt) < 0.5) : (chars >= 4 && hangulRatio(txt) > 0.6);
          const poor = avgScore(lines) < (first === 'ko' ? 0.8 : 0.75) || mismatch;
          if (poor && (lines.length >= 2 || mismatch)) {
            if (!recs[other]) return { need: other };
            const alt = mk(true);
            await recognize(recs[other], rgba, W, H, alt);
            const altTxt = joined(alt);
            const altOk = other === 'ko' ? hangulRatio(altTxt) >= 0.5 || !altTxt : true;
            // sai hệ chữ (ko đọc ra ít Hangul / ch đọc ra toàn Hangul) mà model kia đọc được lượng chữ tương đương -> theo model kia (điểm trung bình của model sai hệ chữ vẫn cao giả)
            if (altOk && (avgScore(alt) > avgScore(lines) + 0.03 || (mismatch && quality(alt) > quality(lines) * 0.8))) { lines = alt; used = other; }
          }
        }
      }
      const t2 = Date.now();
      lines = lines.filter((l) => l.text && l.score >= MIN_SCORE);
      const groups = group(lines);
      const blocks = [];
      for (const g of groups) {
        const vertical = isVerticalGroup(g);
        const [text, score] = blockText(g, vertical);
        if (!keep(text, score)) continue;
        blocks.push({ box: [Math.min(...g.map((l) => l.x0)), Math.min(...g.map((l) => l.y0)), Math.max(...g.map((l) => l.x1)), Math.max(...g.map((l) => l.y1))], text, vertical, score });
      }
      const nv = blocks.filter((b) => b.vertical).length;
      const rtl = used !== 'ko' && nv >= Math.max(1, blocks.length / 2);
      const res = orderBlocks(blocks, rtl).map((b) => {
        const x0 = Math.max(0, Math.floor(b.box[0])), y0 = Math.max(0, Math.floor(b.box[1]));
        const x1 = Math.min(W, Math.round(b.box[2])), y1 = Math.min(H, Math.round(b.box[3]));
        return { text: b.text, bbox: [x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)], vertical: b.vertical, score: Math.round(b.score * 1000) / 1000 };
      });
      return { nb: boxes.length, blocks: res, used, avg: Math.round(avgScore(lines.filter((l) => l.text && l.score >= MIN_SCORE)) * 1000) / 1000, ms: { det: t1 - t0, rec: t2 - t1 } };
    },
  };
}
if (typeof module !== 'undefined' && module.exports) module.exports = { createOcrEngine };
