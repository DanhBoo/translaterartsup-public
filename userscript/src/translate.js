/* TranslaterArtSup mobile — dịch trực tiếp từ trình duyệt: Google web (gtx / dict-chrome-ex) -> Microsoft Edge,
 * glossary (mã giữ chỗ ZX<n>Z), Hán-Việt + tự nhận tên riêng, hậu xử lý tiếng Việt.
 * Port rút gọn từ app/translator.py, app/hanviet.py, app/engines/{google,microsoft}.py.
 * KHÔNG dùng lookbehind (Safari < 16.4 không parse nổi và làm hỏng cả script).
 *
 * createTranslator({ http, loadData }):
 *   http({method,url,headers,data}) -> Promise<{status, text, type}>   (qua GM.xmlHttpRequest)
 *   loadData(name) -> Promise<object|null>                             (JSON từ CDN, đã cache)
 */
function createTranslator(env) {
  'use strict';
  const GOOGLE = [
    ['https://translate.googleapis.com/translate_a/single', 'gtx'],
    ['https://clients5.google.com/translate_a/single', 'dict-chrome-ex'],
  ];
  const EDGE_URL = 'https://edge.microsoft.com/translate/translatetext';
  const COOLDOWN_MS = 120000;
  const GLOSS_MARK = '';
  const cool = {};                     // url -> thời điểm hết nguội
  const dataCache = {};

  // ------------------------------------------------------------ nhận diện ngôn ngữ (như app/langs.detect_lang)
  const HAN_RE = /[㐀-䶿一-鿿豈-﫿]/g;
  const KANA_RE = /[぀-ゟ゠-ヿㇰ-ㇿｦ-ﾝ]/g;
  const HANGUL_RE = /[가-힯ᄀ-ᇿ㄰-㆏]/g;
  const LATIN_RE = /[A-Za-zÀ-ɏḀ-ỿ]/g;
  const VI_ONLY = 'ăắằẳẵặấầẩẫậđếềểễệốồổỗộơớờởỡợưứừửữựạảẹẻẽịỉĩọỏụủũỵỷỹỳĂẮẰẲẴẶẤẦẨẪẬĐẾỀỂỄỆỐỒỔỖỘƠỚỜỞỠỢƯỨỪỬỮỰẠẢẸẺẼỊỈĨỌỎỤỦŨỴỶỸỲ';
  const cnt = (s, re) => (s.match(re) || []).length;

  function detectLang(text) {
    const s = String(text || '').slice(0, 3000);
    const kana = cnt(s, KANA_RE), hangul = cnt(s, HANGUL_RE), han = cnt(s, HAN_RE), latin = cnt(s, LATIN_RE);
    if (kana && kana * 10 >= kana + han) return 'ja';
    if (hangul && hangul >= kana && hangul * 2 >= han) return 'ko';
    if (han && han * 3 >= latin) return 'zh';
    if (kana) return 'ja';
    let vi = 0;
    for (const ch of s) if (VI_ONLY.indexOf(ch) >= 0) vi++;
    if (vi && vi * 50 >= latin) return 'vi';
    return 'en';
  }

  // ------------------------------------------------------------ engine
  class RateLimited extends Error {}

  async function googleOne(text, sl, tl) {
    const now = Date.now();
    const eps = GOOGLE.filter((e) => (cool[e[0]] || 0) <= now);
    if (!eps.length) throw new Error('Google đang bị giới hạn tốc độ, tạm nghỉ');
    const errs = [];
    for (const [url, cl] of eps) {
      let r;
      try {
        r = await env.http({
          method: 'POST',
          url: `${url}?client=${cl}&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&dt=t`,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          data: 'q=' + encodeURIComponent(text),
        });
      } catch (e) { errs.push('mạng: ' + e.message); continue; }
      if (r.status === 429 || r.status === 503 || (r.status === 200 && /html/i.test(r.type || ''))) {
        cool[url] = Date.now() + COOLDOWN_MS;
        errs.push('HTTP ' + r.status);
        continue;
      }
      if (r.status !== 200) { errs.push('HTTP ' + r.status); continue; }
      let data;
      try { data = JSON.parse(r.text); } catch (e) { errs.push('không phải JSON'); continue; }
      if (!Array.isArray(data) || !Array.isArray(data[0])) { errs.push('phản hồi lạ'); continue; }
      delete cool[url];
      return data[0].filter((s) => Array.isArray(s) && typeof s[0] === 'string').map((s) => s[0]).join('');
    }
    throw new Error('Google: ' + errs.slice(-2).join('; '));
  }

  const MS_MAP = { zh: 'zh-Hans', 'zh-CN': 'zh-Hans', 'zh-TW': 'zh-Hant' };
  async function msBatch(texts, sl, tl) {
    const frm = sl === 'auto' ? '' : (MS_MAP[sl] || sl);
    const to = MS_MAP[tl] || tl;
    const r = await env.http({
      method: 'POST',
      url: `${EDGE_URL}?from=${encodeURIComponent(frm)}&to=${encodeURIComponent(to)}&isEnterpriseClient=false`,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      data: JSON.stringify(texts),
    });
    if (r.status === 429) throw new Error('Microsoft: bị giới hạn tốc độ');
    if (r.status !== 200) throw new Error('Microsoft: HTTP ' + r.status);
    let d;
    try { d = JSON.parse(r.text); } catch (e) { throw new Error('Microsoft: không phải JSON'); }
    if (!Array.isArray(d) || d.length !== texts.length) throw new Error('Microsoft: phản hồi lạ');
    return d.map((it) => {
      const t = it && it.translations && it.translations[0] && it.translations[0].text;
      if (typeof t !== 'string') throw new Error('Microsoft: thiếu bản dịch');
      return t;
    });
  }

  /** Cắt đoạn dài thành mảnh <= max ký tự, ưu tiên cắt sau dấu kết câu. */
  function splitLimit(text, max) {
    if (text.length <= max) return [text];
    const out = [];
    let s = text;
    while (s.length > max) {
      let cut = -1;
      const win = s.slice(0, max);
      const m = win.match(/[\s\S]*[。！？!?.…\n]/);
      if (m && m[0].length > max * 0.4) cut = m[0].length;
      if (cut < 0) cut = max;
      out.push(s.slice(0, cut));
      s = s.slice(cut);
    }
    if (s) out.push(s);
    return out;
  }

  function splitResult(out, n) {
    const parts = out.replace(/^\n+|\n+$/g, '').split('\n');
    if (parts.length === n) return parts;
    const ne = parts.filter((p) => p.trim());
    if (ne.length === n) return ne;
    if (n === 1) return [ne.join(' ')];
    return null;
  }

  /** Dịch nhiều đoạn (không rỗng, không chứa \n) bằng một engine. Trả mảng cùng độ dài. */
  async function runEngine(engine, units, sl, tl) {
    const MAX = engine === 'microsoft' ? 4500 : 4000;
    const pieces = [];     // {i, t}
    units.forEach((u, i) => { for (const p of splitLimit(u, MAX)) if (p.trim()) pieces.push({ i, t: p.trim() }); });
    const outPieces = new Array(pieces.length).fill('');
    if (engine === 'microsoft') {
      let cur = [], size = 0;
      const groups = [];
      pieces.forEach((p, j) => {
        if (cur.length && (size + p.t.length > 20000 || cur.length >= 100)) { groups.push(cur); cur = []; size = 0; }
        cur.push(j); size += p.t.length;
      });
      if (cur.length) groups.push(cur);
      for (const g of groups) {
        const res = await msBatch(g.map((j) => pieces[j].t), sl, tl);
        g.forEach((j, k) => { outPieces[j] = res[k].trim(); });
      }
    } else {
      let cur = [], size = 0;
      const chunks = [];
      pieces.forEach((p, j) => {
        const add = p.t.length + (cur.length ? 1 : 0);
        if (cur.length && (size + add > MAX || cur.length >= 60)) { chunks.push(cur); cur = []; size = 0; }
        cur.push(j); size += p.t.length + 1;
      });
      if (cur.length) chunks.push(cur);
      for (const c of chunks) {
        const out = await googleOne(c.map((j) => pieces[j].t).join('\n'), sl, tl);
        let parts = splitResult(out, c.length);
        if (!parts) {   // engine gộp / tách dòng: dịch lẻ để giữ đúng số đoạn
          parts = [];
          for (const j of c) parts.push((await googleOne(pieces[j].t, sl, tl)).split('\n').join(' ').trim());
        }
        c.forEach((j, k) => { outPieces[j] = parts[k].trim(); });
      }
    }
    const joiner = (tl === 'zh' || tl === 'zh-CN' || tl === 'zh-TW' || tl === 'ja') ? '' : ' ';
    const res = units.map(() => []);
    pieces.forEach((p, j) => { if (outPieces[j]) res[p.i].push(outPieces[j]); });
    return res.map((r) => r.join(joiner));
  }

  async function translateUnits(units, sl, tl, engine) {
    const chain = engine === 'microsoft' ? ['microsoft', 'google'] : ['google', 'microsoft'];
    const errs = [];
    for (const eng of chain) {
      try {
        return await runEngine(eng, units, sl, tl);
      } catch (e) { errs.push(e.message || String(e)); }
    }
    throw new Error('Mọi engine dịch đều lỗi: ' + errs.join('; '));
  }

  // ------------------------------------------------------------ dữ liệu (glossary, Hán-Việt)
  async function data(name) {
    if (!(name in dataCache)) {
      dataCache[name] = env.loadData(name).catch(() => null);
    }
    return dataCache[name];
  }

  // ------------------------------------------------------------ Hán-Việt
  const TONES = '̣̀́̉̃';
  function oldStyle(syl) {
    const d = syl.normalize('NFD');
    const marks = [...d].filter((c) => TONES.includes(c));
    if (!marks.length) return syl;
    const base = [...d].filter((c) => !TONES.includes(c)).join('').normalize('NFC');
    if (base.startsWith('qu') || !/(oa|oe|uy)$/.test(base)) return syl;
    return (base.slice(0, -2) + base.slice(-2, -1) + marks[0] + base.slice(-1)).normalize('NFC');
  }
  const norm = (s) => oldStyle(String(s).trim().toLowerCase().normalize('NFC'));
  const asList = (v) => (typeof v === 'string' ? (v.trim() ? [norm(v)] : []) : Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).map(norm) : []);
  const isHan = (ch) => { const c = ch.codePointAt(0); return (c >= 0x4e00 && c <= 0x9fff) || (c >= 0x3400 && c <= 0x4dbf) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0x20000 && c <= 0x3134f) || c === 0x3007; };
  const HAN_CLS = '一-鿿';
  const HAN_RUN = new RegExp('[' + HAN_CLS + ']+', 'g');

  let hv = null;
  async function loadHanViet() {
    if (hv) return hv;
    const [base, ov, ph, auto] = await Promise.all([data('hanviet.json'), data('hanviet_overrides.json'), data('hanviet_phrases.json'), data('hanviet_phrases_auto.json')]);
    const chars = {};
    for (const [k, v] of Object.entries(base || {})) if ([...k].length === 1) chars[k] = asList(v);
    const over = {};
    const ovc = (ov && ov.chars) || {};
    for (const [k, v] of Object.entries(ovc)) { const l = asList(v); if ([...k].length === 1 && l.length) over[k] = l; }
    const phraseMap = (raw) => {
      const o = {};
      let max = 0;
      for (const [k, v] of Object.entries(raw || {})) {
        if (k.startsWith('_')) continue;
        const syl = (typeof v === 'string' ? v.split(/\s+/) : asList(v)).map(norm);
        const ks = [...k];
        if (ks.length >= 2 && syl.length === ks.length && ks.every(isHan)) { o[k] = syl; if (ks.length > max) max = ks.length; }
      }
      return [o, max];
    };
    let [hand, mh] = phraseMap(ov && ov.phrases);
    const [h2] = phraseMap(ph && ph.phrases);
    Object.assign(hand, h2);
    mh = Math.min(6, Math.max(mh, ...Object.keys(hand).map((k) => [...k].length), 0));
    const [au0, ma] = phraseMap(auto && auto.phrases);
    const au = {};
    for (const k of Object.keys(au0)) if (!(k in hand)) au[k] = au0[k];
    hv = { chars, over, hand, auto: au, mh, ma };
    return hv;
  }

  function readings(ch) { const r = [];
    for (const l of [hv.over[ch], hv.chars[ch]]) if (l) for (const s of l) if (!r.includes(s)) r.push(s);
    return r; }

  function forward(s, table, maxlen) {
    const segs = []; let i = 0; const n = s.length;
    while (i < n) {
      let hit = false;
      for (let ln = Math.min(maxlen, n - i); ln > 1; ln--) {
        if (s.substr(i, ln) in table) { segs.push([i, i + ln]); i += ln; hit = true; break; }
      }
      if (!hit) i++;
    }
    return segs;
  }
  function backward(s, table, maxlen) {
    const segs = []; let j = s.length;
    while (j > 0) {
      let hit = false;
      for (let ln = Math.min(maxlen, j); ln > 1; ln--) {
        if (s.substr(j - ln, ln) in table) { segs.push([j - ln, j]); j -= ln; hit = true; break; }
      }
      if (!hit) j--;
    }
    return segs.reverse();
  }
  const score = (segs, n) => { const cov = segs.reduce((a, [x, y]) => a + y - x, 0); const sg = n - cov; return [segs.length + sg, sg]; };
  function bimm(s, table, maxlen) {
    if (maxlen < 2 || s.length < 2) return [];
    const fw = forward(s, table, maxlen), bw = backward(s, table, maxlen);
    const a = score(fw, s.length), b = score(bw, s.length);
    return (a[0] < b[0] || (a[0] === b[0] && a[1] < b[1])) ? fw : bw;
  }
  function runSyllables(run) {
    const out = new Array(run.length).fill(null);
    const done = new Array(run.length).fill(false);
    if (run.length >= 2) {
      if (hv.mh >= 2) for (const [a, b] of forward(run, hv.hand, hv.mh)) { const sy = hv.hand[run.slice(a, b)]; for (let k = a; k < b; k++) { out[k] = sy[k - a]; done[k] = true; } }
      if (hv.ma >= 2) {
        let i = 0;
        while (i < run.length) {
          if (done[i]) { i++; continue; }
          let j = i;
          while (j < run.length && !done[j]) j++;
          for (const [a, b] of bimm(run.slice(i, j), hv.auto, hv.ma)) { const sy = hv.auto[run.slice(i + a, i + b)]; for (let k = i + a; k < i + b; k++) { out[k] = sy[k - i - a]; done[k] = true; } }
          i = j;
        }
      }
    }
    for (let k = 0; k < run.length; k++) if (!done[k]) { const r = readings(run[k]); out[k] = r.length ? r[0] : null; }
    return out;
  }
  /** "林动" -> "Lâm Động" (cần loadHanViet() trước). BMP + chữ ngoài BMP tính theo code point. */
  function toHanViet(text) {
    const cs = [...text];
    const out = [];
    let prevHan = false;
    let i = 0;
    while (i < cs.length) {
      if (isHan(cs[i])) {
        let j = i;
        while (j < cs.length && isHan(cs[j])) j++;
        const run = cs.slice(i, j);
        const syl = runSyllables(run.join(''));   // chữ ngoài BMP hiếm; lệch chỉ số có thể xảy ra -> dùng run mảng bên dưới
        run.forEach((c, k) => {
          const piece = syl[k] ? syl[k][0].toUpperCase() + syl[k].slice(1) : c;
          if (out.length && (prevHan || /[\p{L}\p{N}]$/u.test(out[out.length - 1]))) out.push(' ');
          out.push(piece);
          prevHan = true;
        });
        i = j; continue;
      }
      if (prevHan && /[\p{L}\p{N}]/u.test(cs[i])) out.push(' ');
      out.push(cs[i]);
      prevHan = false;
      i++;
    }
    return out.join('');
  }

  // ------------------------------------------------------------ tự nhận tên riêng (zh)
  const NAME_CTX = new Set([...'说道笑看问的和与对把被']);
  const NAME_CTX_ALL = new Set([...NAME_CTX, ...'：，。！？']);
  const SUFFIXES = ['学院', '宗', '门', '派', '谷', '峰', '山', '城', '殿', '阁', '宫', '楼', '崖', '台', '府', '岛', '国'];
  const FUNC_FIRST = new Set([...'的了在是入进去到从被把和与对也都就还又']);

  async function detectNames(text, userKeys) {
    const sn = await data('zh_surnames.json');
    const stop = new Set((await data('zh_name_stoplist.json')) || []);
    if (!sn) return {};
    const single = new Set(sn.single || []), dbl = new Set(sn.double || []);
    const total = {}, ctx = {};
    const found = new Set();
    const runs = [];
    HAN_RUN.lastIndex = 0;
    let m;
    while ((m = HAN_RUN.exec(text))) runs.push([m[0], m.index + m[0].length]);
    for (const [run, end] of runs) {
      const n = run.length;
      for (let i = 0; i < n; i++) {
        const sl = dbl.has(run.slice(i, i + 2)) ? 2 : (single.has(run[i]) ? 1 : 0);
        if (!sl) continue;
        for (const g of [1, 2]) {
          const j = i + sl + g;
          if (j > n) break;
          const cand = run.slice(i, j);
          if (NAME_CTX.has(cand[cand.length - 1]) || stop.has(cand) || (cand.length === 3 && stop.has(cand.slice(0, 2)))) continue;
          total[cand] = (total[cand] || 0) + 1;
          const nxt = j < n ? run[j] : (end < text.length ? text[end] : '');
          if (nxt && NAME_CTX_ALL.has(nxt)) ctx[cand] = (ctx[cand] || 0) + 1;
        }
      }
    }
    for (const [cand, t] of Object.entries(total)) if (t >= 3 || (ctx[cand] || 0) >= 2) found.add(cand);
    for (const cand of [...found].sort((a, b) => b.length - a.length)) {
      for (const other of [...found]) {
        if (other !== cand && other.length < cand.length && cand.startsWith(other) && total[cand] >= 0.8 * total[other]) found.delete(other);
      }
    }
    for (const mm of text.matchAll(new RegExp('《([' + HAN_CLS + ']{2,10})》', 'g'))) if (!stop.has(mm[1])) found.add(mm[1]);
    const sfx = {};
    for (const [run] of runs) {
      for (const s of SUFFIXES) {
        let st = run.indexOf(s);
        while (st !== -1) {
          for (const k of [2, 3, 4]) {
            if (st - k < 0) break;
            const pre = run.slice(st - k, st);
            const key = pre + s;
            if (FUNC_FIRST.has(pre[0]) || [...pre].some((c) => NAME_CTX.has(c)) || stop.has(key)) continue;
            sfx[key] = (sfx[key] || 0) + 1;
          }
          st = run.indexOf(s, st + 1);
        }
      }
    }
    const good = {};
    for (const [k, c] of Object.entries(sfx)) if (c >= 2) good[k] = c;
    for (const [k, c] of Object.entries(good)) {
      if (!Object.keys(good).some((o) => o !== k && o.endsWith(k) && good[o] >= 0.8 * c)) found.add(k);
    }
    await loadHanViet();
    const out = {};
    for (const cand of [...found].sort()) {
      if (userKeys && userKeys.has(cand)) continue;
      const v = toHanViet(cand);
      if (v && !new RegExp('[' + HAN_CLS + ']').test(v)) out[cand] = v;
    }
    return out;
  }

  // ------------------------------------------------------------ glossary (mã giữ chỗ)
  const KO_SUFFIX = '에게서|에게|에서|한테|으로|부터|까지|처럼|보다|이다|입니다|은|는|이|가|을|를|도|의|아|야|께|와|과|랑|만|로|에|씨|님|군|양';
  const LATIN_CH = /[A-Za-zÀ-ɏḀ-ỿ0-9]/;
  const HANGUL_CH = /[가-힣ᄀ-ᇿ]/;
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const TOKEN_FORMS = [['Z', 'X', 'Z'], ['Q', 'J', 'Q'], ['X', 'Q', 'X'], ['V', 'K', 'V'], ['J', 'Z', 'J'], ['K', 'Q', 'K']];
  const tokenRe = (f) => new RegExp(`(^|[^A-Za-z])${f[0]}\\s?${f[1]}\\s?(\\d+)\\s?${f[2]}(?![A-Za-z])`, 'gi');

  function boundaryOk(key, str, off) {
    const first = key[0], last = key[key.length - 1];
    if (/[A-Za-zÀ-ɏḀ-ỿ]/.test(first) && off > 0 && LATIN_CH.test(str[off - 1])) return false;
    if (HANGUL_CH.test(first) && off > 0 && HANGUL_CH.test(str[off - 1])) return false;
    const after = str.slice(off + key.length);
    if (/[A-Za-zÀ-ɏḀ-ỿ]/.test(last) && after && LATIN_CH.test(after[0])) return false;
    if (HANGUL_CH.test(last)) return new RegExp('^(?:' + KO_SUFFIX + ')?(?![가-힣ᄀ-ᇿ])').test(after);
    return true;
  }

  function makeGlossary(entries, sourceText) {
    const keys = Object.keys(entries).filter((k) => k.trim() && String(entries[k]).trim()).sort((a, b) => b.length - a.length);
    const g = { keys, entries };
    if (!keys.length) return g;
    g.index = {};
    keys.forEach((k, i) => { g.index[k] = i; });
    g.rx = new RegExp(keys.map(reEsc).join('|'), 'g');
    g.form = TOKEN_FORMS[0];
    for (const f of TOKEN_FORMS) { if (!tokenRe(f).test(sourceText || '')) { g.form = f; break; } }
    g.tokRe = tokenRe(g.form);
    g.tok = (i) => g.form[0] + g.form[1] + i + g.form[2];
    return g;
  }
  function gProtect(g, text) {
    if (!g.rx) return text;
    return text.replace(g.rx, (m, off, str) => (boundaryOk(m, str, off) ? g.tok(g.index[m]) : m));
  }
  function gRestore(g, text, mark) {
    if (!g.rx) return text;
    g.tokRe.lastIndex = 0;
    return text.replace(g.tokRe, (m, pre, n) => {
      const k = g.keys[+n];
      return k === undefined ? m : pre + (mark ? GLOSS_MARK : '') + g.entries[k];
    });
  }
  function gSpace(g, text) {
    if (!g.rx) return text;
    const [a, b, c] = g.form;
    const tok = `${a}${b}\\d+${c}`;
    return text.replace(new RegExp(`(${tok})(?=[A-Za-zÀ-ɏḀ-ỿ])`, 'gi'), '$1 ')
      .replace(new RegExp(`([A-Za-zÀ-ɏḀ-ỿ])(${tok})`, 'gi'), '$1 $2');
  }
  function gSecondPass(g, text, mark) {   // khoá không phải chữ Latin còn sót trong bản dịch
    if (!g.rx) return text;
    const ks = g.keys.filter((k) => !/[A-Za-zÀ-ɏḀ-ỿ]/.test(k[0]) && !/[A-Za-zÀ-ɏḀ-ỿ]/.test(k[k.length - 1]));
    if (!ks.length) return text;
    const rx = new RegExp(ks.map(reEsc).join('|'), 'g');
    return text.replace(rx, (m, off, str) => (boundaryOk(m, str, off) ? (mark ? GLOSS_MARK : '') + g.entries[m] : m));
  }
  function gTokens(g, text) {
    const s = new Set();
    if (!g.rx) return s;
    g.tokRe.lastIndex = 0;
    let m;
    while ((m = g.tokRe.exec(text))) s.add(m[2]);
    return s;
  }

  // ------------------------------------------------------------ hậu xử lý tiếng Việt (app/translator.postprocess)
  const FW = { '，': ', ', '。': '. ', '！': '! ', '？': '? ', '：': ': ', '；': '; ', '、': ', ', '（': ' (', '）': ') ', '【': ' [', '】': '] ', '～': '~' };
  const FW_RE = new RegExp(Object.keys(FW).join('|'), 'g');
  const OPEN_CTX = new Set([...' \t ([{“‘«—–-:/']);
  const W = '[\\p{L}\\p{M}]';

  function straightQuotes(text) {
    if (!text.includes('"')) return text;
    const out = []; let depth = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch !== '"') { out.push(ch); continue; }
      const prev = i > 0 ? text[i - 1] : '', nxt = i + 1 < text.length ? text[i + 1] : '';
      const prevOpen = prev === '' || OPEN_CTX.has(prev) || prev === GLOSS_MARK;
      const nextSpace = nxt === '' || /\s/.test(nxt);
      let open;
      if (prevOpen && !nextSpace) open = true;
      else if (!prevOpen && (nextSpace || !/[\p{L}\p{N}]/u.test(nxt))) open = false;
      else open = depth === 0;
      if (open) { depth++; out.push('“'); } else { depth = Math.max(0, depth - 1); out.push('”'); }
    }
    return out.join('');
  }
  function dropDoubledClosers(text) {
    if (!text.includes('”')) return text;
    const out = []; let depth = 0;
    for (const ch of text) {
      if (ch === '“') depth++;
      else if (ch === '”') {
        if (depth === 0 && out.length && '”.!?…,;:'.includes(out[out.length - 1])) continue;
        depth = Math.max(0, depth - 1);
      }
      out.push(ch);
    }
    return out.join('');
  }
  const capWord = (w) => (!/\p{Ll}/u.test(w[0]) || /\p{Lu}/u.test(w.slice(1)) ? w : w[0].toUpperCase() + w.slice(1));

  function postprocess(text, target, source) {
    if (target === 'zh' || target === 'zh-CN' || target === 'zh-TW' || target === 'ja' || target === 'ko') return text.split(GLOSS_MARK).join('').trim();
    if (target === 'vi') {
      text = text.replace(/[「『]/g, '“').replace(/[」』]/g, '”').replace(/``|‘‘|„/g, '“').replace(/''|’’/g, '”');
      text = dropDoubledClosers(straightQuotes(text));
      text = text.replace(/…{2,}/g, '…').replace(/\.{3,}/g, '…').replace(/[.。]\s*…/g, '…');
      text = text.replace(FW_RE, (m) => FW[m]);
      text = text.replace(/[ \t ]+([,.!?;:…%)\]}”’])/g, '$1').replace(/([(\[{“‘])[ \t ]+/g, '$1');
      text = dropDoubledClosers(text);   // engine hay tra `."` + khoang trang + `”`: bo khoang trang xong moi thay ” thua
      text = text.replace(new RegExp(`(${W})([,;!?])(?=${W})`, 'gu'), '$1$2 ');
      text = text.replace(/([^\s“‘(\[])…(?=[\p{L}])/gu, '$1… ');
      text = text.replace(/(”)(?=[\p{L}\p{M}])/gu, '$1 ').replace(new RegExp(`(${W})(“)`, 'gu'), '$1 $2').replace(/”“/g, '” “');
      if (text.includes(GLOSS_MARK)) {
        text = text.replace(new RegExp('(^\\s*|[.!?…]["”’)]?\\s+|[“‘(]\\s*)' + GLOSS_MARK + '([\\p{L}\\p{M}\\p{N}_]+)', 'gu'), (m, a, w) => a + capWord(w));
      }
      if (source === 'ja') text = text.replace(/\b([A-ZÀ-Ỹ][\p{L}]*) (san|kun|chan|sama|senpai|sensei|dono)\b/gu, '$1-$2');
      else if (source === 'ko') {
        text = text.replace(/\b([A-ZÀ-Ỹ][\p{L}]*(?:-[\p{L}]+)*) (ssi|nim)\b/gu, (m, a, b) => a + '-' + b.toLowerCase());
        text = text.replace(/\b(hyung|noona|unnie|oppa|sunbae|hoobae) nim\b/g, '$1-nim');
      }
    }
    text = text.split(GLOSS_MARK).join('').replace(/[ \t ]{2,}/g, ' ').trim();
    if (target === 'vi') {
      const m = text.match(/^(["“‘'«-]*\s*)([\p{L}\p{N}_]+)/u);
      if (m) { const w = m[2]; if (/\p{Ll}/u.test(w[0]) && !/\p{Lu}/u.test(w.slice(1))) text = text.slice(0, m[1].length) + w[0].toUpperCase() + text.slice(m[1].length + 1); }
    }
    return text;
  }

  const LEAD_LOWER = new Set(['tôi', 'tớ', 'tao', 'mình', 'ta', 'anh', 'em', 'chị', 'cậu', 'bạn', 'ông', 'bà', 'cô', 'chú', 'người', 'chúng', 'các', 'đây', 'đó', 'này', 'kia', 'ai', 'gì', 'sao', 'làm', 'đã', 'đang', 'sẽ', 'không', 'có', 'là', 'thật', 'xin', 'hãy', 'cảm', 'chào', 'cuối', 'đừng', 'mau']);
  function lowerLead(text) {
    if (text.startsWith(GLOSS_MARK)) return text;
    const m = text.match(/^(["“‘(«\s]*)([\p{L}\p{M}]+)/u);
    if (m && /\p{Lu}/u.test(m[2][0]) && LEAD_LOWER.has(m[2].toLowerCase())) return m[1] + m[2][0].toLowerCase() + m[2].slice(1) + text.slice(m[0].length);
    return text;
  }

  // ------------------------------------------------------------ điểm vào
  const LEAD_RE = /^([ \t　]*)/;

  /**
   * lines: mảng chuỗi (mỗi phần tử một đoạn, có thể rỗng). opts {target, engine, source:'auto'|mã, glossary: slug|''}.
   * Trả mảng bản dịch cùng độ dài ('' nếu nguồn rỗng; bằng nguồn nếu nguồn = đích).
   */
  async function translateLines(lines, opts) {
    const tl = opts.target || 'vi';
    const out = lines.map((l) => (l.trim() ? l : ''));
    const idx = lines.map((l, i) => (l.trim() ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return out;
    // nhóm theo ngôn ngữ nguồn từng dòng (OCR / trang lẫn nhiều thứ tiếng)
    const bySrc = {};
    for (const i of idx) {
      const sl = opts.source && opts.source !== 'auto' ? opts.source : detectLang(lines[i]);
      (bySrc[sl] = bySrc[sl] || []).push(i);
    }
    for (const [sl, ids] of Object.entries(bySrc)) {
      if (sl === tl || (tl === 'vi' && sl === 'vi')) { for (const i of ids) out[i] = lines[i]; continue; }
      const joined = ids.map((i) => lines[i]).join('\n');
      let eff = {};
      if (tl === 'vi') {
        if (sl === 'ja' || sl === 'ko') { const b = await data(`glossary/_base-${sl}.json`); if (b) Object.assign(eff, b); }
        if (opts.glossary) { const u = await data(`glossary/${opts.glossary}.json`); if (u) Object.assign(eff, u); }
        if (sl === 'zh' && opts.autoNames !== false) {
          try { Object.assign(eff, await detectNames(joined, new Set(Object.keys(eff)))); } catch (e) { /* bỏ qua */ }
        }
      }
      const g = makeGlossary(eff, joined);
      const vocs = {};
      const units = ids.map((i) => {
        let text = lines[i].trim();
        if (g.rx && tl === 'vi' && (sl === 'ko' || sl === 'ja')) {   // "선배, 레벨이…" -> lời gọi dịch riêng, ghép lại sau
          const m = text.match(/^([^\s,、，]{1,12})\s*[,、，]\s*(\S[\s\S]*)$/);
          if (m && g.entries[m[1]] !== undefined && gProtect(g, m[2]) !== m[2]) { vocs[i] = g.entries[m[1]]; text = m[2]; }
        }
        return gProtect(g, text).split('\n').map((x) => x.trim()).join(' ');
      });
      const forced = opts.source && opts.source !== 'auto';
      const engSl = sl === 'zh' ? 'zh-CN' : (sl === 'en' && !forced ? 'auto' : sl);   // chữ Latin có thể là Pháp / Đức…
      const tr = await translateUnits(units, engSl, tl, opts.engine || 'google');
      // mã glossary bị engine làm mất -> dịch lại đoạn đó với mục glossary viết thẳng
      const lost = [];
      ids.forEach((i, k) => {
        if (g.rx) {
          const want = gTokens(g, units[k]);
          const have = gTokens(g, tr[k]);
          if ([...want].some((x) => !have.has(x))) lost.push(k);
        }
      });
      if (lost.length) {
        const redo = await translateUnits(lost.map((k) => gRestore(g, units[k], false)), engSl, tl, opts.engine || 'google');
        lost.forEach((k, j) => { tr[k] = redo[j]; });
      }
      ids.forEach((i, k) => {
        let t = tr[k];
        if (g.rx) {
          t = gSpace(g, t);
          t = gSecondPass(g, gRestore(g, t, true), true);
        }
        if (vocs[i] !== undefined && t) t = GLOSS_MARK + vocs[i] + ', ' + lowerLead(t);
        t = postprocess(t, tl, sl);
        const lead = tl === 'vi' ? (lines[i].match(LEAD_RE)[1] || '').replace(/　/g, '') : '';
        out[i] = t ? lead + t : '';
      });
    }
    return out;
  }

  return { translateLines, detectLang, postprocess, toHanViet, loadHanViet, detectNames, cool };
}
if (typeof module !== 'undefined' && module.exports) module.exports = { createTranslator };
