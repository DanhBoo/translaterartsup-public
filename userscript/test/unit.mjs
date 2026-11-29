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
eq('n9', ['萧大哥' in n9, '王级' in n9, '萧' in n9], [false, false, false]);   // (mục gộp 萧大哥 chỉ có khi FLAGS.titleCompounds)
// lời gọi
const { makeGlossary, gProtect, gRestore, splitVocative, sfxKeys, lowerLead, pronPre, pronPost, enLeftFix, FLAGS } = tr.internals;
let g = makeGlossary({ 선배: 'sunbae', 진우: 'Jin-woo', 씨: 'ssi' }, '');
eq('v1', splitVocative('선배, 레벨이 올랐어요!', g), { rest: '레벨이 올랐어요!', voc: M + 'sunbae', close: '' });
eq('v2', splitVocative('"선배, 레벨이 올랐어요!"', g), { rest: '레벨이 올랐어요!', voc: '"' + M + 'sunbae', close: '"' });
eq('v3', splitVocative('「선배, 안녕」', g), { rest: '안녕', voc: '「' + M + 'sunbae', close: '」' });
eq('v4', splitVocative('진우 씨, 안녕', g).voc, M + 'Jin-woo ssi');
eq('v5', splitVocative('안녕, 선배', g), { rest: '안녕, 선배', voc: '', close: '' });
// katakana
const base = JSON.parse(fs.readFileSync(path.join(dataDir, 'glossary', '_base-ja.json'), 'utf8'));
const sfx = sfxKeys(base);
g = makeGlossary(base, '', sfx);
eq('k1', gProtect(g, '床ドン'), '床ドン');
eq('k2', gProtect(g, 'ドンキホーテ'), 'ドンキホーテ');
const p = gProtect(g, 'ゴゴゴゴ！');
eq('k3', [p.endsWith('！'), gRestore(g, p, false)], [true, 'Ầm ầm！']);
eq('k4', gRestore(g, gProtect(g, 'ドンドンドン'), false), 'Đùng');
eq('k5', gRestore(g, gProtect(g, '「ドン」'), false), '「Đùng」');
eq('k6', gRestore(g, gProtect(g, 'ザッと'), false), 'ザッと');   // kana thuần: chỉ khớp khi đứng riêng
g = makeGlossary({ 형: 'hyung' }, '');
eq('hg', [gProtect(g, '사형제'), gProtect(g, '형이') !== '형이', gProtect(g, '형제')], ['사형제', true, '형제']);
{ const gj = makeGlossary(base, '', sfx); eq('k7', gRestore(gj, gProtect(gj, 'ザッ！'), false), 'Xoạt！'); }
// ---- QC r3 (mirror tests/test_translator_r3.py)
{
  const gl = makeGlossary({ ガサッ: 'Sột soạt', どさっ: 'Phịch', ドン: 'Đùng', ゴゴゴ: 'Ầm', リナ: 'Lina' }, '', sfxKeys({ ガサッ: 1, どさっ: 1, ドン: 1, ゴゴゴ: 1 }));
  const f = (t) => gRestore(gl, gProtect(gl, t), false);
  eq('r4a', f('背後で、ガサッと茂みが揺れた'), '背後で、ガサッと茂みが揺れた');
  eq('r4b', f('机にどさっと置いた'), '机にどさっと置いた');
  eq('r4c', f('ガサッ！茂み'), 'Sột soạt！茂み');
  eq('r4d', f('「どさっ」'), '「Phịch」');
  eq('r4e', f('ゴゴゴゴ…'), 'Ầm…');
  eq('r4f', f('床ドン'), '床ドン');
  eq('r4g', f('リナが来た'), 'Linaが来た');
}
FLAGS.lowerLeadNames = FLAGS.titleCompounds = true;   // bật để kiểm logic (mặc định tắt chờ bản sửa server QC r4)
eq('r6a', lowerLead('Trà đã sẵn sàng.'), 'trà đã sẵn sàng.');
eq('r6b', lowerLead('Hôm nay anh bận.'), 'hôm nay anh bận.');
eq('r6c', lowerLead('Chưa thấy gì.'), 'chưa thấy gì.');
eq('r6d', lowerLead('Hayato đâu rồi?'), 'Hayato đâu rồi?');
eq('r6e', lowerLead('Sunbae đây rồi'), 'Sunbae đây rồi');
eq('r6f', lowerLead('Linh đâu?', new Set(['Linh'])), 'Linh đâu?');
eq('r6g', lowerLead('OK rồi'), 'OK rồi');
eq('r6h', lowerLead('Mizuki-chan đến'), 'Mizuki-chan đến');
FLAGS.lowerLeadNames = false;
eq('r7a', enLeftFix('Thanh Kiếm Cửu Tribulation'), 'Thanh Kiếm Cửu Kiếp');
eq('r7b', enLeftFix('Triple Tribulation Heart-Extinction Slash'), 'Tam Kiếp Diệt Tình Trảm');
{
  const bz = JSON.parse(fs.readFileSync(path.join(dataDir, 'glossary', '_base-zh.json'), 'utf8'));
  eq('r7c', [bz['九劫剑'], bz['还魂丹'], '擂台' in bz], ['Cửu Kiếp Kiếm', 'Hoàn Hồn Đan', false]);
}
eq('r3a', pronPre('他在下面', { 在下: 'tại hạ' }), ['他在下面', '']);
eq('r3b', pronPre('在下告辞', { 在下: 'tại hạ' }), ['我告辞', 'tại hạ']);
eq('r3c', pronPre('本座和我', { 本座: 'bổn tọa' })[1], '');
eq('r3d', pronPost('Tôi đến. Chúng ta đi. Ta nói', 'bổn tọa'), `${M}bổn tọa đến. Chúng ta đi. ${M}bổn tọa nói`);
{
  const n = await tr.detectNames('台下哗然。“那可是金丹期的王腾长老！”“王长老，承让了。”赵管事来了。', new Set(['长老', '金丹']));
  eq('r1', [n['王腾长老'], n['王长老'], n['赵管事']], ['trưởng lão Vương Đằng', 'trưởng lão Vương', 'Triệu quản sự']);
  const n2 = await tr.detectNames('执法长老来了。宗门长老来了。', new Set(['执法长老', '长老']));
  eq('r1b', Object.keys(n2).filter((k) => k.endsWith('长老')), []);
  const n3 = await tr.detectNames('陈嘉豪说，走吧。“小林，你来。”');
  eq('so1', [n3['陈嘉豪'], n3['小林']], ['Trần Gia Hào', 'Tiểu Lâm']);
  eq('so2', await tr.detectNames('他高兴地说：好。张开嘴说话。我们都说好。白天说了很多。高手说道。'), {});
}
FLAGS.titleCompounds = false;
eq('still', [tr.stillSource('你好，世界', '你好，世界'), tr.stillSource('你好', 'Xin chào')], [true, false]);
process.exit(bad ? 1 : 0);
