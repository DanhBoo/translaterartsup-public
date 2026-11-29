// Kiểm lập kế hoạch cắt lát (slices.js): lát đang hiện chạy trước, tiếp tục ảnh dịch dở chỉ làm phần thiếu, gộp khối.
//   node extension/test/run_slices.mjs
import { createRequire } from 'node:module';
const SL = createRequire(import.meta.url)('../slices.js');
let fail = 0;
const check = (name, ok, detail) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  — ' + JSON.stringify(detail) : ''}`); };
const cover = (slices) => SL.mergeRanges(slices.map((s) => [s.y, s.y + s.h]));

const H = 14000; const SH = 1600; const OV = 120;
const full = SL.planWork(H, SH, OV, [], null);
check('không có vùng nhìn: lát đi từ trên xuống, phủ kín ảnh', cover(full).length === 1 && cover(full)[0][0] === 0 && cover(full)[0][1] === H, full.length);

const view = [6000, 6850];
const w1 = SL.planWork(H, SH, OV, [], view);
check('lát đầu tiên phủ trọn vùng đang hiện (không cắt đôi vùng nhìn)', w1[0].y <= view[0] && w1[0].y + w1[0].h >= view[1], w1[0]);
check('có vùng nhìn: vẫn phủ kín cả ảnh', cover(w1).length === 1 && cover(w1)[0][1] === H && cover(w1)[0][0] === 0);
const d = (s) => Math.abs(s.y + s.h / 2 - 6425);
check('các lát sau đi từ gần tới xa vùng nhìn', d(w1[1]) <= d(w1[2]) + 700 && d(w1[1]) < d(w1[w1.length - 1]));

// Ảnh dịch dở: đã xong 0..3080 -> chỉ lập lát cho phần thiếu
const done = [[0, 1600], [1480, 3080]];
const w2 = SL.planWork(H, SH, OV, done, null);
check('tiếp tục ảnh dịch dở: không dịch lại phần đã xong', w2.every((s) => s.y >= 3080 - OV - 1), w2[0]);
check('…và vẫn phủ hết phần còn lại', cover(w2).at(-1)[1] === H && cover(w2)[0][0] <= 3080 - OV);
check('đã xong hết -> không còn lát nào', SL.planWork(H, SH, OV, [[0, H]], view).length === 0);
const hole = SL.planWork(H, SH, OV, [[0, 5000], [7000, H]], null);
check('lỗ hổng ở giữa: chỉ lập lát trong lỗ (kèm lề chồng)', hole.length >= 1 && hole.every((s) => s.y >= 5000 - OV && s.y + s.h <= 7000 + OV), hole);
check('ảnh thấp (800px) = 1 lát', SL.planWork(800, SH, OV, [], [0, 800]).length === 1);

const all = SL.mergeBlocks([], [{ bbox: [10, 100, 200, 50], text: 'a' }]);
SL.mergeBlocks(all, [{ bbox: [12, 102, 200, 50], text: 'a' }, { bbox: [10, 900, 200, 50], text: 'b' }]);
check('gộp khối: trùng vùng chồng giữ một bản, khối khác thêm vào', all.length === 2, all.length);
console.log(`\n${fail ? 'FAIL' : 'OK'}`);
process.exit(fail ? 1 : 0);
