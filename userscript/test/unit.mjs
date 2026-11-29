// node test/unit.mjs — kiểm hậu xử lý / glossary / tên riêng của src/translate.js (cùng ca với tests/test_translator_t24.py).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(here, '..', '..', 'data');
const { createTranslator } = createRequire(import.meta.url)('../src/translate.js');
const tr = createTranslator({
  http: async () => ({ status: 500, text: '' }),
  loadData: async (n) => JSON.parse(fs.readFileSync(path.join(dataDir, n), 'utf8')),
  loadText: async (n) => fs.readFileSync(path.join(dataDir, n), 'utf8'),
});
const M = String.fromCharCode(0xe000);
let bad = 0;
const eq = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : `got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); };
const pp = (t, src) => tr.postprocess(t, 'vi', undefined, src);
const unb = (ls) => ls.some((l) => [...l].filter((c) => c === '“').length !== [...l].filter((c) => c === '”').length);

// ngoặc
eq('q1', pp('Lục Trầm: "Ngươi có biết tội không?" ”'), 'Lục Trầm: “Ngươi có biết tội không?”');
eq('q2', pp('“Chào.” ”'), '“Chào.”');
eq('q3', pp('“Chào”.””'), '“Chào”.');
const raw = 'Lục Trầm: "Đệ tử không ăn cắp." Cuốn sách đó được trao. ”', want = 'Lục Trầm: “Đệ tử không ăn cắp. Cuốn sách đó được trao.”';
eq('q4', pp(raw), want);
eq('q5', pp(raw, '陆沉：“弟子没有偷。那卷剑诀是师父给的。”'), want);
eq('q6', pp('"Cảm ơn anh, Sebas." ...... Này, …à?"').startsWith('“Cảm ơn anh, Sebas…') && pp('"Cảm ơn anh, Sebas." ...... Này, …à?"').endsWith('à?”'), true);
eq('q7', pp('Anh nói “đi” rồi.”'), 'Anh nói “đi” rồi.');
eq('q8', pp('“A” và “B”'), '“A” và “B”');
eq('q9', pp('“A,” hắn nói. Rồi tôi đi.”', '「A」と彼は言った。「もう行く」'), '“A,” hắn nói. “Rồi tôi đi.”');
eq('q10', pp('Cô ấy nói: “Xin chào'), 'Cô ấy nói: “Xin chào”');
eq('q11', pp('“Chào, “Đây là gì?”'), '“Chào, Đây là gì?”');
eq('q12', pp("“Đi đâu đó?'"), '“Đi đâu đó?”');
eq('q13', pp('“A “B” C”'), '“A “B” C”');
eq('q14', pp("Cô nói: “Anh hỏi 'Thanh Vân' rồi đi.”"), 'Cô nói: “Anh hỏi ‘Thanh Vân’ rồi đi.”');
eq('q15', pp("Wan'er và Lin's"), "Wan'er và Lin's");
const raws = ['“Sao anh dám!” Zhou Jing hét lên: "Sư phụ của ngươi chỉ là kẻ thua cuộc." Thái Hư. Theo tôi, nó nên bị trục xuất!”', 'Chị Hai: "Em đi đây." ”', '"Cảm ơn anh." ...... Này?"', '“… “Đây là gì?”', '“Tôi không ăn cắp.” Cuốn sách… qua đời.”', "Hắn đọc 'Thái Hư' rồi đi.”", '“Chào bạn”.”'];
eq('r2 balanced', raws.map((r) => unb([pp(r)])), raws.map(() => false));
// kính ngữ sau khi bỏ dấu glossary
eq('h1', tr.postprocess(`Hayato ${M}senpai cười`, 'vi', 'ja'), 'Hayato-senpai cười');
eq('h2', tr.postprocess(`Jin-woo ${M}ssi, chào`, 'vi', 'ko'), 'Jin-woo-ssi, chào');
eq('h3', tr.postprocess(`${M}hyung ${M}nim đâu`, 'vi', 'ko'), 'Hyung-nim đâu');
// tên Trung
const dn = (t) => tr.detectNames(t);
const n1 = await dn('“楚阳，交出剑！”\n楚阳冷笑。\n周景怒喝一声。周景退下。\n叶尘缓缓抬头。叶尘才明白。慕容雪来了。慕容雪，你好。');
eq('n1', [n1['楚阳'], n1['周景'], n1['叶尘'], n1['慕容雪']], ['Sở Dương', 'Chu Cảnh', 'Diệp Trần', 'Mộ Dung Tuyết']);
eq('n2', await dn('他曾经去过。他曾经说过。曾经的事。曾经，很好。'), {});
eq('n3', '何自己' in (await dn('何自己说。何自己看。何自己想。')), false);
eq('n4', await dn('非常高兴。非常高大。'), {});
eq('n5', await dn('陆沉默默地走。陆沉默默地来。'), {});
eq('n6', (await dn('“林动，你终于来了”'))['林动'], 'Lâm Động');
eq('n7', (await dn('林动来了'))['林动'], undefined);
const n8 = await dn('小陈来了。小陈走了。老王笑了。老王说话。');
eq('n8', [n8['小陈'], n8['老王']], ['Tiểu Trần', 'lão Vương']);
const n9 = await dn('萧大哥来了。萧大哥走了。王级强者。王级武者。');
eq('n9', ['萧大哥' in n9, '王级' in n9], [false, false]);
// lời gọi
const { makeGlossary, gProtect, gRestore, splitVocative } = tr.internals;
let g = makeGlossary({ 선배: 'sunbae', 진우: 'Jin-woo', 씨: 'ssi' }, '');
eq('v1', splitVocative('선배, 레벨이 올랐어요!', g), { rest: '레벨이 올랐어요!', voc: M + 'sunbae', close: '' });
eq('v2', splitVocative('"선배, 레벨이 올랐어요!"', g), { rest: '레벨이 올랐어요!', voc: '"' + M + 'sunbae', close: '"' });
eq('v3', splitVocative('「선배, 안녕」', g), { rest: '안녕', voc: '「' + M + 'sunbae', close: '」' });
eq('v4', splitVocative('진우 씨, 안녕', g).voc, M + 'Jin-woo ssi');
eq('v5', splitVocative('안녕, 선배', g), { rest: '안녕, 선배', voc: '', close: '' });
// katakana
const base = JSON.parse(fs.readFileSync(path.join(dataDir, 'glossary', '_base-ja.json'), 'utf8'));
g = makeGlossary(base, '');
eq('k1', gProtect(g, '床ドン'), '床ドン');
eq('k2', gProtect(g, 'ドンキホーテ'), 'ドンキホーテ');
const p = gProtect(g, 'ゴゴゴゴ！');
eq('k3', [p.endsWith('！'), gRestore(g, p, false)], [true, 'Ầm ầm！']);
eq('k4', gRestore(g, gProtect(g, 'ドンドンドン'), false), 'Đùng');
eq('k5', gRestore(g, gProtect(g, '「ドン」'), false), '「Đùng」');
eq('k6', gRestore(g, gProtect(g, 'ザッと'), false), 'Xoạtと');
g = makeGlossary({ 형: 'hyung' }, '');
eq('hg', [gProtect(g, '사형제'), gProtect(g, '형이') !== '형이', gProtect(g, '형제')], ['사형제', true, '형제']);
process.exit(bad ? 1 : 0);
