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

  async function dataText(name) {   // file văn bản (data/zh_words.txt ~430 KB): tải 1 lần, cache IndexedDB của trang
    const k = 'text:' + name;
    if (!(k in dataCache)) dataCache[k] = (env.loadText ? env.loadText(name) : Promise.resolve('')).catch(() => '');
    return dataCache[k];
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

  // ------------------------------------------------------------ tự nhận tên riêng (zh) — port app/translator.detect_names
  const NAME_CTX = new Set([...'说道笑看问的和与对把被']);
  const NAME_CTX_ALL = new Set([...NAME_CTX, ...'：，。！？']);
  const SUFFIXES = ['学院', '宗', '门', '派', '谷', '峰', '山', '城', '殿', '阁', '宫', '楼', '崖', '台', '府', '岛', '国', '镇', '村', '寺', '庙', '堂', '洞', '诀', '丹', '功'];
  const SFX_CHARS = SUFFIXES.join('');
  const SFX_LONG = new Set(['诀', '丹', '功']);   // hậu tố dễ trùng từ thường: cần >= 3 chữ đứng trước
  const FUNC_FIRST = new Set([...'的了在是入进去到从被把和与对也都就还又']);
  const WEAK_GIVEN = new Set([...'经自是不的了在有也都就还又和与对把被说道笑看问为之而以其此这那他她它你我着过吗呢吧啊么什者上下中里内外前后']);
  const PRON = new Set([...'他她它你我']);
  const TERM_END = new Set([...'级阶尊境层重界']);   // 王级 / 武尊 / 筑基境: thuật ngữ, để preset xử lý
  const TITLES = ['大哥', '管事', '大叔', '大爷', '哥哥', '姐姐', '弟弟', '妹妹', '师兄', '师姐', '师弟', '师妹', '师父', '师尊', '长老', '公子', '小姐', '少爷', '掌门', '宗主', '将军',
    '大人', '姑娘', '道友', '前辈', '先生', '老师', '夫人', '老板', '总裁', '队长', '同学', '医生'];
  const PREFIX_NICK = { 小: 'Tiểu', 老: 'lão', 阿: 'A' };
  // QC r3: tên chỉ xuất hiện 1 lần vẫn nhận khi liền sau là động từ nói / "：“"; họ + chức danh gộp thành một mục.
  // QC r4: ba quy tắc server đang được sửa (在下 khớp 正在下雨, 向前辈 -> tên giả, hà Nội) -> tắt tới khi có bản sửa.
  const FLAGS = { pronounClass: false, titleCompounds: false, lowerLeadNames: false };
  const SINGLE_CTX = new Set([...'说道笑问']);
  const NOT_NAME_END = new Set([...'地得']);
  const TITLE_VI = {
    长老: ['trưởng lão', true], 掌门: ['chưởng môn', true], 宗主: ['tông chủ', true], 将军: ['tướng quân', true], 队长: ['đội trưởng', true],
    医生: ['bác sĩ', true], 先生: ['ông', true], 管事: ['quản sự', false], 大哥: ['đại ca', false], 师兄: ['sư huynh', false], 师姐: ['sư tỷ', false],
    师弟: ['sư đệ', false], 师妹: ['sư muội', false], 师父: ['sư phụ', false], 师尊: ['sư tôn', false], 公子: ['công tử', false], 小姐: ['tiểu thư', false],
    少爷: ['thiếu gia', false], 大人: ['đại nhân', false], 夫人: ['phu nhân', false], 前辈: ['tiền bối', false], 道友: ['đạo hữu', false], 姑娘: ['cô nương', false],
  };
  const VOC_OPEN = new Set([...'“「『"']);
  const vocCtx = (text, start, end) => start > 0 && VOC_OPEN.has(text[start - 1]) && (text[end] === '，' || text[end] === ',');
  const singleCtx = (text, end) => {
    const nxt = end < text.length ? text[end] : '';
    return (nxt !== '' && SINGLE_CTX.has(nxt)) || (nxt === '：' && VOC_OPEN.has(text[end + 1] || '') || (nxt === '：' && text[end + 1] === '‘'));
  };
  const HAN_FULL = new RegExp('^[' + HAN_CLS + ']+$');
  function titleCompounds(text, single, dbl, stop, words, skip) {
    const out = {};
    for (const [title, [vi, prefix]] of Object.entries(TITLE_VI)) {
      let at = text.indexOf(title);
      for (; at !== -1; at = text.indexOf(title, at + 1)) {
        const p = at, endp = at + title.length;
        if ([...skip].some((k) => k.length > title.length && k.endsWith(title) && text.slice(0, endp).endsWith(k))) continue;
        for (const L of [3, 2, 1]) {
          if (p - L < 0) continue;
          const cand = text.slice(p - L, p);
          if (!HAN_FULL.test(cand)) continue;
          const sl = dbl.has(cand.slice(0, 2)) ? 2 : (single.has(cand[0]) ? 1 : 0);
          if (!sl || (L - sl) > 2) continue;
          const given = cand.slice(sl);
          if (stop.has(cand) || (L === 2 && words.has(cand)) || (L === 3 && words.has(cand.slice(0, 2)))) continue;
          if ([...given].some((c) => WEAK_GIVEN.has(c) || TERM_END.has(c) || NOT_NAME_END.has(c))) continue;
          if (p - L > 0 && words.has(text[p - L - 1] + cand[0])) continue;
          const hv = toHanViet(cand);
          if (!hv || new RegExp('[' + HAN_CLS + ']').test(hv)) continue;
          out[cand + title] = prefix ? vi + ' ' + hv : hv + ' ' + vi;
          break;
        }
      }
    }
    return out;
  }
  const countOcc = (text, sub) => (sub ? text.split(sub).length - 1 : 0);
  let wordsSet = null;
  async function zhWords() {
    if (!wordsSet) wordsSet = new Set(String((await dataText('zh_words.txt')) || '').split(/\s+/).filter(Boolean));
    return wordsSet;
  }

  async function detectNames(text, userKeys) {
    const sn = await data('zh_surnames.json');
    const stop = new Set((await data('zh_name_stoplist.json')) || []);
    if (!sn) return {};
    const words = await zhWords();
    const single = new Set(sn.single || []), dbl = new Set(sn.double || []);
    const total = new Map(), strong = new Map(), voc = new Set(), singleOk = new Set();
    const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
    const runs = [];
    HAN_RUN.lastIndex = 0;
    let m;
    while ((m = HAN_RUN.exec(text))) runs.push([m[0], m.index, m.index + m[0].length]);
    for (const [run, start, end] of runs) {
      const n = run.length;
      const before = start > 0 ? text[start - 1] : '';
      for (let i = 0; i < n; i++) {
        const sl = dbl.has(run.slice(i, i + 2)) ? 2 : (single.has(run[i]) ? 1 : 0);
        if (!sl) continue;
        if (i > 0 && words.has(run[i - 1] + run[i])) continue;   // họ dính chữ trước thành từ: 非常高 -> 常高
        const prev2 = run.slice(Math.max(0, i - 2), i);
        for (const g of [1, 2]) {
          const j = i + sl + g;
          if (j > n) break;
          const cand = run.slice(i, j), given = cand.slice(sl);
          if (NAME_CTX.has(cand[cand.length - 1]) || stop.has(cand) || (cand.length === 3 && stop.has(cand.slice(0, 2)))) continue;
          if ([...given].some((c) => WEAK_GIVEN.has(c) || TERM_END.has(c)) || (cand.length === 2 && words.has(cand))) continue;
          if (TITLES.some((t) => cand.endsWith(t))) continue;
          const inside = j < n;
          const nxt = inside ? run[j] : (end < text.length ? text[end] : '');
          if (inside && words.has(cand[cand.length - 1] + nxt)) continue;   // 陆沉 + 默 -> 沉默
          inc(total, cand);
          const nxt2 = run.slice(j, j + 2);
          if ((nxt && NAME_CTX_ALL.has(nxt)) || i === 0 || TITLES.includes(prev2) || TITLES.includes(nxt2)) inc(strong, cand);
          if (i === 0 && '“「『"'.includes(before) && !inside && '，：,'.includes(nxt)) voc.add(cand);   // “林动，你终于来了”
          if ((inside ? (nxt !== '' && SINGLE_CTX.has(nxt)) : singleCtx(text, end)) && ![...given].some((c) => NOT_NAME_END.has(c))
            && !(cand.length === 4 && words.has(cand.slice(0, 2))) && !(cand.length === 3 && sl === 1 && words.has(cand.slice(0, 2)))) singleOk.add(cand);   // 1 lần nhưng ngay trước 说 / 道 / 笑 / ：“
        }
      }
    }
    const found = new Set();
    for (const [cand, t] of total) {
      if (t >= 2 || voc.has(cand) || singleOk.has(cand)) {
        if (cand.length === 3 && words.has(cand.slice(1)) && !voc.has(cand) && !singleOk.has(cand) && (strong.get(cand) || 0) < 2 && t < 3) continue;   // 天明: chỉ nhận khi >= 3 lần
        found.add(cand);
      }
    }
    for (const cand of [...found].sort((a, b) => b.length - a.length)) {   // 萧炎 vs 萧炎儿
      for (const other of [...found]) {
        if (other !== cand && other.length < cand.length && cand.startsWith(other) && total.get(cand) >= 0.8 * total.get(other)) found.delete(other);
      }
    }
    for (const cand of [...found]) {   // tên không họ: 莫轻舞 -> 轻舞 khi 2 chữ cuối xuất hiện riêng >= 2 lần
      if (cand.length === 3 && single.has(cand[0]) && !dbl.has(cand.slice(0, 2))) {
        const g2 = cand.slice(1);
        if (!stop.has(g2) && !words.has(g2) && !WEAK_GIVEN.has(g2[0]) && countOcc(text, g2) - countOcc(text, cand) >= 2) found.add(g2);
      }
    }
    for (const mm of text.matchAll(new RegExp('《([' + HAN_CLS + ']{2,10})》', 'g'))) if (!stop.has(mm[1])) found.add(mm[1]);
    for (const mm of text.matchAll(new RegExp('([小老阿])([' + HAN_CLS + '])([' + HAN_CLS + ']?)', 'g'))) {   // 小 / 老 / 阿 + họ (+ 1 chữ): >= 2 lần
      const [, pre, sname, gv] = mm;
      if (!single.has(sname)) continue;
      for (const nm of [gv ? sname + gv : sname, sname]) {
        const key = pre + nm;
        if ((countOcc(text, key) >= 2 || singleCtx(text, mm.index + key.length) || vocCtx(text, mm.index, mm.index + key.length)) && !stop.has(key) && !words.has(key) && !WEAK_GIVEN.has(nm[nm.length - 1])) { found.add(key); break; }
      }
    }
    const sfx = new Map();   // địa danh / môn phái: 2–4 chữ + hậu tố, >= 2 lần
    for (const [run] of runs) {
      for (const sf of SUFFIXES) {
        let st = run.indexOf(sf);
        while (st !== -1) {
          for (const k of [2, 3, 4]) {
            if (st - k < 0) break;
            const pre = run.slice(st - k, st), key = pre + sf;
            if (FUNC_FIRST.has(pre[0]) || [...pre].some((c) => NAME_CTX.has(c) || PRON.has(c)) || stop.has(key)) continue;
            if (SFX_LONG.has(sf) && k < 3) continue;
            inc(sfx, key);
          }
          st = run.indexOf(sf, st + 1);
        }
      }
    }
    const good = new Map([...sfx].filter(([, c]) => c >= 2));
    for (const [k, c] of good) {   // trong các chuỗi cùng đuôi, giữ bản dài nhất còn đủ số lần
      if (![...good].some(([o, oc]) => o !== k && o.endsWith(k) && oc >= 0.8 * c)) found.add(k);
    }
    for (const k of [...found]) {
      if ([...found].some((o) => o !== k && o.length > k.length && o.endsWith(k) && SFX_CHARS.includes(o[o.length - 1]))) found.delete(k);
    }
    await loadHanViet();
    const out = {};
    if (FLAGS.titleCompounds) Object.assign(out, titleCompounds(text, single, dbl, stop, words, userKeys || new Set()));
    for (const cand of [...found].sort()) {
      if (userKeys && userKeys.has(cand)) continue;
      let v;
      if (PREFIX_NICK[cand[0]] && cand.length <= 3) { const h = toHanViet(cand.slice(1)); v = h ? PREFIX_NICK[cand[0]] + ' ' + h : h; } else v = toHanViet(cand);
      if (v && !new RegExp('[' + HAN_CLS + ']').test(v)) out[cand] = v;
    }
    return out;
  }

  // ------------------------------------------------------------ glossary (mã giữ chỗ)
  const KO_SUFFIX = '에게서|에게|에서|한테|으로|부터|까지|처럼|보다|이다|입니다|은|는|이|가|을|를|도|의|아|야|께|와|과|랑|만|로|에|씨|님|군|양';
  const LATIN_C = 'A-Za-z0-9À-ɏḀ-ỿ';
  const HANGUL_C = '가-힯';
  const LATIN_START = new RegExp('[' + LATIN_C + ']');
  const HANGUL_START = new RegExp('[' + HANGUL_C + ']');
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const TOKEN_FORMS = [['Z', 'X', 'Z'], ['Q', 'J', 'Q'], ['X', 'Q', 'X'], ['V', 'K', 'V'], ['J', 'Z', 'J'], ['K', 'Q', 'K']];
  const tokenRe = (f) => new RegExp(`(^|[^A-Za-z])${f[0]}\\s?${f[1]}\\s?(\\d+)\\s?${f[2]}(?![A-Za-z])`, 'gi');
  const KATA = 'ァ-ヺーヽヾ';
  const KATA_SFX = new RegExp('^[' + KATA + ']{1,4}$');
  const LEFT_BLOCK = KATA + HAN_CLS;
  const isLatinKey = (k) => LATIN_START.test(k[0]) || LATIN_START.test(k[k.length - 1]);

  /** Đơn vị lặp nhỏ nhất của khoá katakana: "ゴゴゴ" -> ["ゴ", 3], "ドン" -> ["ドン", 1]. */
  function kataUnit(key) {
    const n = key.length;
    for (let p = 1; p <= n; p++) if (n % p === 0 && key === key.slice(0, p).repeat(n / p)) return [key.slice(0, p), n / p];
    return [key, 1];
  }
  /** Khoá Latin: ranh giới từ ("Lin" không khớp "Linda"); Hán: chuỗi con; Hangul: theo từ (+ trợ từ); katakana <= 4 ký tự (tượng thanh):
   *  trước không phải katakana / Hán (床ドン), sau không phải katakana, nuốt cả đoạn lặp (ゴゴゴゴ, ドンドン). */
  // Không dùng lookbehind (Safari < 16.4 không phân tích nổi): điều kiện "ký tự đứng trước" kiểm tay trong gReplace.
  const PRE_LATIN = new RegExp('[' + LATIN_C + ']'), PRE_HANGUL = new RegExp('[' + HANGUL_C + ']'), PRE_LEFT = new RegExp('[' + LEFT_BLOCK + ']');
  const SFX_EDGE = '\\s「『（(\\[【“"\'、。！？!?…・―—:：,，」』）)\\]】”';
  const PRE_EDGE = new RegExp('[' + SFX_EDGE + ']');
  const KANA_ONLY = /^[ぁ-ゟァ-ヺー]{2,6}$/;
  const NOT_SFX = new Set(['ハロワ', 'ハローワーク']);
  /** Khoá tượng thanh kana thuần của preset nền ja (trừ ハロワ, お…): chỉ khớp khi đứng riêng (trước: đầu / dấu câu / khoảng trắng; sau: tương tự). */
  const sfxKeys = (base) => new Set(Object.keys(base || {}).filter((k) => KANA_ONLY.test(k) && !NOT_SFX.has(k) && !k.startsWith('お')));
  function gPreBlocked(g, text, idx, m) {
    if (idx === 0) return false;
    const prev = text[idx - 1];
    if (g.sfx && g.sfx.size) { const ck = gCanon(g, m); if (ck !== undefined && g.sfx.has(ck)) return !PRE_EDGE.test(prev); }
    if (LATIN_START.test(m[0])) return PRE_LATIN.test(prev);
    if (HANGUL_START.test(m[0])) return PRE_HANGUL.test(prev);
    if (KATA_SFX.test(gCanon(g, m) || '')) return PRE_LEFT.test(prev);
    return false;
  }
  function gReplace(g, rx, text, fn) {
    rx.lastIndex = 0;
    let out = '', last = 0, m;
    while ((m = rx.exec(text))) {
      if (m[0] === '') { rx.lastIndex++; continue; }
      if (gPreBlocked(g, text, m.index, m[0])) { rx.lastIndex = m.index + 1; continue; }
      out += text.slice(last, m.index) + fn(m[0]);
      last = m.index + m[0].length;
    }
    return out + text.slice(last);
  }
  function keyRegex(key, sfx) {
    if (sfx && sfx.has(key)) { const [u, k] = kataUnit(key); return `(?:${reEsc(u)}){${k},}(?=[${SFX_EDGE}]|$)`; }
    if (KATA_SFX.test(key)) { const [u, k] = kataUnit(key); return `(?:${reEsc(u)}){${k},}(?![${KATA}])`; }
    let rx = reEsc(key);
    const last = key[key.length - 1];
    if (LATIN_START.test(last)) rx += `(?![${LATIN_C}])`;
    else if (HANGUL_START.test(last)) rx += `(?=(?:${KO_SUFFIX})?(?![${HANGUL_C}]))`;
    return rx;
  }
  /** Tra khoá gốc cho đoạn khớp (đoạn lặp ゴゴゴゴ -> khoá ゴゴゴ). */
  function gCanon(g, t) {
    if (Object.prototype.hasOwnProperty.call(g.entries, t)) return t;
    for (const [unit, k, key] of g.rep) {
      const n = t.length / unit.length;
      if (Number.isInteger(n) && n >= k && t === unit.repeat(n)) return key;
    }
    return undefined;
  }

  function makeGlossary(entries, sourceText, sfx) {
    const keys = Object.keys(entries).filter((k) => k.trim() && String(entries[k]).trim()).sort((a, b) => b.length - a.length);
    const ent = {};
    for (const k of keys) ent[k] = String(entries[k]).trim();
    const g = { keys, entries: ent };
    if (!keys.length) return g;
    g.index = {};
    keys.forEach((k, i) => { g.index[k] = i; });
    g.sfx = sfx || null;
    g.rep = keys.filter((k) => KATA_SFX.test(k) || (sfx && sfx.has(k))).map((k) => [...kataUnit(k), k]);
    g.rx = new RegExp(keys.map((k) => keyRegex(k, sfx)).join('|'), 'g');
    const k2 = keys.filter((k) => !isLatinKey(k));
    g.rx2 = k2.length ? new RegExp(k2.map((k) => keyRegex(k, sfx)).join('|'), 'g') : null;   // lượt 2 trên bản dịch: không áp khoá Latin lên chữ Việt
    g.form = TOKEN_FORMS[0];
    for (const f of TOKEN_FORMS) { if (!tokenRe(f).test(sourceText || '')) { g.form = f; break; } }
    g.tokRe = tokenRe(g.form);
    g.tok = (i) => g.form[0] + g.form[1] + i + g.form[2];
    return g;
  }
  function gProtect(g, text) {
    if (!g.rx) return text;
    return gReplace(g, g.rx, text, (m) => { const k = gCanon(g, m); return k === undefined ? m : g.tok(g.index[k]); });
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
    if (!g.rx2) return text;
    return gReplace(g, g.rx2, text, (m) => { const k = gCanon(g, m); return k === undefined ? m : (mark ? GLOSS_MARK : '') + g.entries[k]; });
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
  const SENT_END_PUNCT = '.!?…,;:';
  /** Số cặp ngoặc kép của dòng nguồn (「 『 “ mở + nửa số " thẳng); null khi không biết nguồn. */
  function countSrcPairs(src) {
    if (!src) return null;
    return (src.match(/[「『“]/g) || []).length + Math.floor(((src.split('"').length - 1) + 1) / 2);
  }
  const isSp = (c) => c !== undefined && /^\s+$/.test(c);
  /** Cân bằng “ ” trên một dòng (port app/translator._balance_quotes): bỏ ” thừa, sửa ” đóng sớm theo số cặp của nguồn,
   *  bỏ “ lồng, thêm ” cuối dòng khi mở mà không đóng. */
  function balanceQuotes(text, srcPairs) {
    if (!text.includes('“') && !text.includes('”')) return text;
    const chars = [...text];
    const out = chars.slice();
    let excess = chars.filter((c) => c === '“').length - chars.filter((c) => c === '”').length;
    let depth = 0, lastClose = -1, lastOpen0 = -1, closedSinceOpen = true;
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch === '“') {
        if (depth >= 1 && !closedSinceOpen && excess > 0) { out[i] = ''; excess--; continue; }
        if (depth === 0) lastOpen0 = i;
        depth++; closedSinceOpen = false;
      } else if (ch === '”') {
        closedSinceOpen = true;
        if (depth > 0) { depth--; if (depth === 0) lastClose = i; continue; }
        let j = i - 1;
        while (j >= 0 && (out[j] === '' || isSp(out[j]))) j--;
        const prev = j >= 0 ? out[j] : '';
        const gap = lastClose >= 0 ? chars.slice(lastClose + 1, i).join('') : '';
        const hasWords = /[\p{L}\p{N}]/u.test(gap);
        if (prev === '”' || (lastClose >= 0 && !hasWords) || (lastClose < 0 && i === 0)) { out[i] = ''; continue; }
        if (lastClose >= 0) {
          const inner = chars.slice(lastOpen0 + 1, lastClose).join('').trimEnd();
          const early = srcPairs !== null && srcPairs !== undefined ? srcPairs === 1 : (!!inner && SENT_END_PUNCT.includes(inner[inner.length - 1]));
          if (early) { out[lastClose] = ''; lastClose = -1; }   // xoá ” đóng sớm, giữ ” hiện tại
          else if (srcPairs !== null && srcPairs !== undefined && srcPairs >= 2) {
            // nguồn nhiều cặp: ” này là thật, mất “ mở -> mở lại ở câu cuối của đoạn nằm ngoài ngoặc
            const ends = [...gap.matchAll(/[.!?…]\s+/g)].map((mm) => mm.index + mm[0].length);
            let pos = lastClose + 1 + (ends.length ? ends[ends.length - 1] : 0);
            while (pos < i && (out[pos] === '' || isSp(out[pos]))) pos++;
            out[pos] = '“' + out[pos];
          } else out[i] = '';   // “đi” rồi.” -> bỏ ” thừa
          continue;
        }
        let k = 0;   // chưa có cặp nào: thêm “ ở đầu câu
        while (k < out.length && (out[k] === '' || isSp(out[k]) || '([{'.includes(out[k]))) k++;
        if (k < i) out[k] = '“' + out[k];
      }
    }
    let res = out.join('');
    if (depth > 0) {
      const stripped = res.trimEnd();
      res = /['’]$/.test(stripped) ? stripped.slice(0, -1) + '”' : stripped + '”' + res.slice(stripped.length);
    }
    return res;
  }
  const SQ_OPEN_CTX = new Set([...' \t\u00a0([{“‘«—–-:/"', GLOSS_MARK]);
  /** '…' thẳng (Microsoft cho 《》 / 『』 lồng) -> ‘…’; dấu nháy giữa từ (Wan'er) giữ nguyên; ' lẻ giữ nguyên. */
  function singleQuotes(text) {
    if (!text.includes("'")) return text;
    const chars = [...text];
    const opens = [];
    const alnum = (c) => !!c && /[\p{L}\p{N}]/u.test(c);
    for (let i = 0; i < chars.length; i++) {
      if (chars[i] !== "'") continue;
      const prev = i > 0 ? chars[i - 1] : '', nxt = i + 1 < chars.length ? chars[i + 1] : '';
      if ((prev === '' || SQ_OPEN_CTX.has(prev)) && nxt && !/\s/.test(nxt)) opens.push(i);
      else if (opens.length && !(alnum(prev) && alnum(nxt))) { chars[opens.pop()] = '‘'; chars[i] = '’'; }
    }
    return chars.join('');
  }
  const capWord = (w) => (!/\p{Ll}/u.test(w[0]) || /\p{Lu}/u.test(w.slice(1)) ? w : w[0].toUpperCase() + w.slice(1));

  function postprocess(text, target, source, srcLine) {
    if (target === 'zh' || target === 'zh-CN' || target === 'zh-TW' || target === 'ja' || target === 'ko') return text.split(GLOSS_MARK).join('').trim();
    if (target === 'vi') {
      text = text.replace(/[「『]/g, '“').replace(/[」』]/g, '”').replace(/``|‘‘|„/g, '“').replace(/''|’’/g, '”');
      text = straightQuotes(text);
      text = text.replace(FW_RE, (m) => FW[m]);
      text = text.replace(/[ \t\u00a0]+([,.!?;:…%)\]}”’])/g, '$1').replace(/([(\[{“‘])[ \t\u00a0]+/g, '$1');
      text = balanceQuotes(text, countSrcPairs(srcLine));
      text = singleQuotes(text);
      text = text.replace(/…{2,}/g, '…').replace(/\.{3,}/g, '…').replace(/[.。]\s*…/g, '…');
      text = text.replace(new RegExp(`(${W})([,;!?])(?=${W})`, 'gu'), '$1$2 ');
      text = text.replace(/([^\s“‘(\[])…(?=[\p{L}\p{M}])/gu, '$1… ');
      text = text.replace(/(”)(?=[\p{L}\p{M}])/gu, '$1 ').replace(new RegExp(`(${W})(“)`, 'gu'), '$1 $2').replace(/”“/g, '” “');
      if (text.includes(GLOSS_MARK)) {
        text = text.replace(new RegExp('(^\\s*|[.!?…]["”’)]?\\s+|[“‘(]\\s*)' + GLOSS_MARK + '([\\p{L}\\p{M}\\p{N}_]+)', 'gu'), (m, a, w) => a + capWord(w));
      }
    }
    text = text.split(GLOSS_MARK).join('');
    if (target === 'vi') {   // kính ngữ SAU khi bỏ dấu glossary ("Hayato <mark>senpai" -> "Hayato-senpai", như app/translator.py)
      const bs = String(source || '').slice(0, 2).toLowerCase();
      if (bs === 'ja') text = text.replace(/\b([A-ZÀ-Ỹ][\p{L}]*) (san|kun|chan|sama|senpai|sensei|dono)\b/gu, '$1-$2');
      else if (bs === 'ko') {
        text = text.replace(/\b([A-ZÀ-Ỹ][\p{L}]*(?:-[\p{L}]+)*) (ssi|nim)\b/gu, (m, a, b) => a + '-' + b.toLowerCase());
        text = text.replace(/\b(hyung|noona|unnie|oppa|sunbae|hoobae) nim\b/g, '$1-nim');
      }
    }
    text = text.replace(/[ \t\u00a0]{2,}/g, ' ').trim();
    if (target === 'vi') {
      const m = text.match(/^(["“‘'«-]*\s*)([\p{L}\p{N}_]+)/u);
      if (m) { const w = m[2]; if (/\p{Ll}/u.test(w[0]) && !/\p{Lu}/u.test(w.slice(1))) text = text.slice(0, m[1].length) + w[0].toUpperCase() + text.slice(m[1].length + 1); }
    }
    return text;
  }

  const LEAD_LOWER = new Set(['tôi', 'tớ', 'tao', 'mình', 'ta', 'anh', 'em', 'chị', 'cậu', 'bạn', 'ông', 'bà', 'cô', 'chú', 'người', 'chúng', 'các', 'đây', 'đó', 'này', 'kia', 'ai', 'gì', 'sao', 'làm', 'đã', 'đang', 'sẽ', 'không', 'có', 'là', 'thật', 'xin', 'hãy', 'cảm', 'chào', 'cuối', 'đừng', 'mau']);
  const VI_SYL = /^(?:ngh|ng|nh|ph|th|tr|ch|gh|gi|kh|qu|[bcdghklmnpqrstvx])?[aeiouy]+(?:ng|nh|ch|[cmnpt])?$/;
  const viLike = (w) => { const b = w.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/\p{M}/gu, ''); return VI_SYL.test(b) && !/[fjwz]/.test(b); };
  /** Hạ chữ hoa đầu bản dịch đứng sau lời gọi ("Tiểu thư, Trà…" -> "trà…"), trừ tên đã biết (names), viết hoa toàn bộ, có gạch nối, hoặc không có dạng âm tiết Việt. */
  function lowerLead(text, names) {
    if (text.startsWith(GLOSS_MARK)) return text;
    const m = text.match(/^(["“‘(«\s]*)([\p{L}\p{M}]+)/u);
    if (!m) return text;
    const w = m[2];
    if (!FLAGS.lowerLeadNames) return /\p{Lu}/u.test(w[0]) && LEAD_LOWER.has(w.toLowerCase()) ? m[1] + w[0].toLowerCase() + w.slice(1) + text.slice(m[0].length) : text;
    if (!/\p{Lu}/u.test(w[0]) || (w.length > 1 && w === w.toUpperCase() && w !== w.toLowerCase()) || text[m[0].length] === '-') return text;
    if ((names && names.has(w)) || !viLike(w)) return text;
    return m[1] + w[0].toLowerCase() + w.slice(1) + text.slice(m[0].length);
  }
  const VOC_CLOSE = '"”’」』)）]】》';
  const VOCATIVE_RE = new RegExp('^([\\"“‘「『(（\\[【《]*)([^\\s,、，]{1,12}(?:\\s[^\\s,、，]{1,6})?)\\s*[,、，]\\s*(\\S.*)$');
  /** Dòng ko / ja "선배, 레벨이 올랐어요!" -> {rest, voc, close} khi mở đầu là mục glossary đứng riêng (kể cả 2 mục "진우 씨,") + dấu phẩy;
   *  chấp nhận ngoặc mở đứng trước; ghép lại bằng voc + ', ' + rest + close. Không áp dụng -> {rest: line, voc: '', close: ''}. */
  function splitVocative(line, g) {
    const none = { rest: line, voc: '', close: '' };
    const m = VOCATIVE_RE.exec(line);
    if (!m) return none;
    const [, opener, head] = m;
    let rest = m[3];
    const toks = head.split(/\s+/).filter(Boolean);
    if (!toks.length || !toks.every((t) => Object.prototype.hasOwnProperty.call(g.entries, t))) return none;
    let close = '';
    while (rest && VOC_CLOSE.includes(rest[rest.length - 1])) { close = rest[rest.length - 1] + close; rest = rest.slice(0, -1); }
    rest = rest.trimEnd();
    if (!rest) return none;
    return { rest, voc: opener + GLOSS_MARK + toks.map((t) => g.entries[t]).join(' '), close };
  }

  // Đại từ xưng hô của preset nền zh (本座 老夫 …): bọc mã giữ chỗ thì MT coi là danh từ ("một chiếc bổn tọa") -> thay bằng 我 trước MT,
  // rồi đổi "tôi"/"ta" MT trả về thành từ preset. Chỉ khi dòng có đúng một loại và không có 我/咱/吾/俺 thật.
  const PRON_TERMS = { 本座: '', 老夫: '(?![妻人])', 在下: '(?![面方边来去一载])', 贫僧: '', 贫道: '', 晚辈: '', 老朽: '', 本宫: '' };
  const PRON_RX = Object.fromEntries(Object.entries(PRON_TERMS).map(([k, g]) => [k, new RegExp(k + g)]));
  const RX_REAL_I = /[我咱吾俺]/;
  const RX_VI_I = /(^|[^\p{L}\p{N}_])([Cc]húng )?(tôi|Tôi|ta|Ta|tao|Tao|tớ|Tớ)(?![\p{L}\p{N}_])/gu;
  function pronPre(line, pron) {
    if (!pron || !Object.keys(pron).length || RX_REAL_I.test(line)) return [line, ''];
    const hit = Object.keys(pron).filter((k) => PRON_RX[k] && PRON_RX[k].test(line));
    if (hit.length !== 1) return [line, ''];
    return [line.replace(new RegExp(PRON_RX[hit[0]].source, 'g'), '我'), pron[hit[0]]];
  }
  const pronPost = (text, value) => (value ? text.replace(RX_VI_I, (m, a, ch) => (ch ? m : a + GLOSS_MARK + value)) : text);
  // Từ tiếng Anh MT hay để sót trong tiên hiệp (nguồn zh)
  const ZH_EN_LEFT = [[/\bTriple Tribulation\b/g, 'Tam Kiếp'], [/\bNine Tribulations?\b/gi, 'Cửu Kiếp'], [/\bHeart[- ]Extinction\b/g, 'Diệt Tình'], [/\bTribulations?\b/g, 'Kiếp'],
    [/\bFoundation Establishment\b/g, 'Trúc Cơ'], [/\bQi Condensation\b/g, 'Luyện Khí'], [/\bGolden Core\b/g, 'Kim Đan'], [/\bNascent Soul\b/g, 'Nguyên Anh'],
    [/\bSpirit Stones?\b/g, 'linh thạch'], [/\bSlash\b/g, 'Trảm']];
  const enLeftFix = (text) => ZH_EN_LEFT.reduce((t, [rx, vi]) => t.replace(rx, vi), text);
  const CJK_CHAR = /[぀-ヿ㐀-鿿가-힯]/g;
  /** Bản "dịch" vẫn là văn bản nguồn CJK / Hangul (engine trả nguyên văn). */
  function stillSource(src, out) {
    const chars = String(src).match(CJK_CHAR);
    return !!chars && chars.filter((c) => String(out).includes(c)).length >= 0.8 * chars.length;
  }
  const MAX_RETRY_LINES = 20;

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
      const pron = {};
      let eff = {}, sfx = null, baseZh = {};
      if (tl === 'vi') {
        if (sl === 'zh' || sl === 'ja' || sl === 'ko') { const b = await data(`glossary/_base-${sl}.json`); if (b) Object.assign(eff, b); if (sl === 'ja') sfx = sfxKeys(b); if (sl === 'zh') baseZh = b || {}; }   // preset nền < tên tự nhận < glossary người dùng
        const user = opts.glossary ? ((await data(`glossary/${opts.glossary}.json`)) || {}) : {};
        if (sl === 'zh' && opts.autoNames !== false) {
          try { Object.assign(eff, await detectNames(joined, new Set([...Object.keys(eff), ...Object.keys(user)]))); } catch (e) { /* bỏ qua */ }
        }
        Object.assign(eff, user);
        if (sl === 'zh' && FLAGS.pronounClass) {   // mục người dùng đặt khác preset nền giữ là mục thường; trùng giá trị preset thì theo lớp đại từ
          const ukv = {};
          for (const [k, v] of Object.entries(user)) if (typeof v === 'string') ukv[k.trim()] = v.trim();
          for (const k of Object.keys(PRON_TERMS)) {
            if (Object.prototype.hasOwnProperty.call(eff, k) && (!(k in ukv) || ukv[k] === baseZh[k])) { pron[k] = eff[k]; delete eff[k]; }
          }
        }
      }
      const g = makeGlossary(eff, joined, sfx);
      const leadNames = new Set();
      for (const v of Object.values(eff)) for (const w of String(v).match(/[\p{L}\p{M}]+/gu) || []) if (/\p{Lu}/u.test(w[0])) leadNames.add(w);
      const prons = {};
      const vocs = {}, vcloses = {};
      const units = ids.map((i) => {
        let text = lines[i].trim();
        if (g.rx && tl === 'vi' && (sl === 'ko' || sl === 'ja')) {   // "선배, 레벨이…" -> lời gọi dịch riêng, ghép lại sau
          const v = splitVocative(text, g);
          if (v.voc) { vocs[i] = v.voc; vcloses[i] = v.close; text = v.rest; }
        }
        if (sl === 'zh' && tl === 'vi') { const [t2, pv] = pronPre(text, pron); text = t2; if (pv) prons[i] = pv; }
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
        if (sl === 'zh' && tl === 'vi') t = enLeftFix(t);
        if (prons[i]) t = pronPost(t, prons[i]);
        if (g.rx) {
          t = gSpace(g, t);
          t = gSecondPass(g, gRestore(g, t, true), true);
        }
        if (vocs[i] !== undefined && t) t = vocs[i] + ', ' + lowerLead(t, leadNames) + vcloses[i];
        t = postprocess(t, tl, sl, lines[i]);
        const lead = tl === 'vi' ? (lines[i].match(LEAD_RE)[1] || '').replace(/　/g, '') : '';
        out[i] = t ? lead + t : '';
      });
    }
    // dòng CJK / Hangul còn nguyên văn (engine trả nguyên cả lô) -> thử lại riêng từng dòng, ngôn ngữ nguồn theo nhận diện của dòng (một lần)
    if (!opts.source || opts.source === 'auto') {
      const retry = idx.filter((i) => detectLang(lines[i]) !== tl && stillSource(lines[i], out[i]));
      for (const i of retry.slice(0, MAX_RETRY_LINES)) {
        try {
          const o = await translateLines([lines[i]], { ...opts, source: detectLang(lines[i]) });
          if (o[0] && !stillSource(lines[i], o[0])) out[i] = o[0];
        } catch (e) { /* giữ bản cũ */ }
      }
    }
    return out;
  }

  return { translateLines, stillSource, detectLang, postprocess, toHanViet, loadHanViet, detectNames, cool, internals: { makeGlossary, gProtect, gRestore, splitVocative, sfxKeys, lowerLead, pronPre, pronPost, enLeftFix, FLAGS } };
}
if (typeof module !== 'undefined' && module.exports) module.exports = { createTranslator };
