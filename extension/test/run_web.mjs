// Kiểm "Dịch web" (tự dịch), nội dung xuất hiện sau, bộ nhớ chữ, tắt / bật lại giữ kết quả — trên test/web.html + pagemode.html
// với shim chrome.*. Chuẩn bị như run_harness.mjs (http.server 8790 thư mục extension + Chrome headless cổng 9223):
//   node extension/test/run_web.mjs
import { openTarget, sleep } from './cdp.mjs';

const PORT = Number(process.env.CDP_PORT || 9223);
const BASE = process.env.BASE || 'http://127.0.0.1:8790/test/';
const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail !== undefined ? '  — ' + JSON.stringify(detail) : ''}`);
}

const HELPERS = `
window.T = {
  H: () => window.__TAS_HARNESS__, api: () => window.__TAS_HARNESS__.api,
  pm: () => (window.__tasInternal && window.__tasInternal.pm) || null,
  active: () => !!(T.pm() && T.pm().active),
  txt: (id) => document.getElementById(id).textContent,
  batchTexts: () => T.H().batches.flat(),
  async until(fn, ms = 4000) { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await new Promise((r) => setTimeout(r, 30)); } return false; },
};
true`;

async function main() {
  const p = await openTarget(PORT, 'about:blank');
  await p.send('Page.enable');
  await p.send('Runtime.enable');
  const errors = [];
  p.on((m) => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
  async function load(page, query = '', w = 900, h = 800) {
    await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await p.send('Page.navigate', { url: BASE + page + query });
    await sleep(900);
    await p.eval(`(async () => { await window.__TAS_HARNESS__.ready; await new Promise(r => { const t = () => window.__TAS_HARNESS__.api ? r() : setTimeout(t, 30); t(); }); return true; })()`);
    await p.eval(HELPERS);
  }
  const settings = (o) => '?settings=' + encodeURIComponent(JSON.stringify(o));
  async function tap() {
    const [x, y] = await p.eval('(() => { const r = T.api().btn.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()');
    await p.mouse('mouseMoved', x, y, 0); await p.mouse('mousePressed', x, y); await sleep(60); await p.mouse('mouseReleased', x, y, 0);
  }
  const clean = () => p.eval(`(() => { const c = document.documentElement.cloneNode(true); c.querySelectorAll('tas-floating-translator, script[src^="../content"], script[src^="../pagemode"]').forEach(e => e.remove()); return c.outerHTML; })()`);

  // ------------------------------------------------ 1. tự dịch trang ngoại ngữ (chưa bấm gì)
  await load('web.html');
  check('Dịch web: trang tiếng Trung tự bật dịch (không cần bấm), nạp phần nặng theo yêu cầu', await p.eval('T.until(() => T.active(), 4000)') && (await p.eval('T.H().loads')) === 1);
  check('tự bật: chữ trang được dịch', await p.eval(`T.until(() => T.txt('p1').startsWith('VI: '), 4000)`), await p.eval(`T.txt('p1')`));
  check('tự bật: pm.auto = true, nút ở trạng thái đã dịch', (await p.eval('T.pm().auto')) === true && await p.eval(`T.until(() => T.api().state === 'translated', 3000)`));
  check('tooltip nút ghi "Dịch web"', (await p.eval('T.api().btn.title')).startsWith('Dịch web'), await p.eval('T.api().btn.title'));

  // ------------------------------------------------ 2. bấm nút trên trang tự dịch = tắt, trả y hệt
  await tap();
  await sleep(300);
  check('bấm nút trên trang tự dịch -> tắt, chữ về nguyên văn', !(await p.eval('T.active()')) && (await p.eval(`T.txt('p1')`)).startsWith('林动站'));
  check('đã tắt tay: không tự bật lại dù trang vẫn ngoại ngữ (userOff)', (await p.eval('window.__tasInternal.userOff')) === true && (await sleep(1800), !(await p.eval('T.active()'))));
  await tap();
  check('bấm lại -> bật', await p.eval('T.until(() => T.active(), 2000)') && (await p.eval('T.pm().auto')) === false);
  await tap(); await sleep(250);

  // ------------------------------------------------ 3. các trang KHÔNG tự dịch
  await load('web.html', '?kind=vi');
  await sleep(1200);
  check('trang tiếng Việt: không tự dịch, không nạp phần nặng', !(await p.eval('T.active()')) && !(await p.eval('T.H().loads')) && (await p.eval('T.H().batches.length')) === 0);
  await load('web.html', settings({ excludeSites: ['127.0.0.1'] }));
  await sleep(1200);
  check('tên miền trong danh sách loại trừ: không tự dịch', !(await p.eval('T.active()')) && !(await p.eval('T.H().loads')));
  await load('web.html', settings({ excludeSites: ['example.com', '*.bank'] }) + '&pw=1');
  await sleep(1200);
  check('trang có ô mật khẩu đang hiện: không tự dịch', !(await p.eval('T.active()')) && !(await p.eval('T.H().loads')));
  await tap();
  check('…nhưng bấm tay vẫn dịch được', await p.eval('T.until(() => T.active(), 3000)'));
  await tap(); await sleep(250);
  await load('web.html', '?lang=en&kind=en&settings=' + encodeURIComponent(JSON.stringify({ target: 'en' })));
  await sleep(1200);
  check('<html lang> = ngôn ngữ đích (en -> en): không tự dịch', !(await p.eval('T.active()')) && !(await p.eval('T.H().loads')));
  await load('web.html', settings({ webTranslate: false }));
  await sleep(1200);
  check('tắt "Dịch web": không tự dịch', !(await p.eval('T.active()')) && !(await p.eval('T.H().loads')));
  await load('web.html', '?kind=en&lang=ja&settings=' + encodeURIComponent(JSON.stringify({ target: 'ja' })));
  await sleep(1200);
  check('đích tuỳ chọn (ja) + html lang ja: bỏ qua; mẫu chữ Hán/Latin không bị nhầm', !(await p.eval('T.active()')));

  // ------------------------------------------------ 4. trang Latin không khai báo lang: lô dịch đầu báo detected == đích -> dừng + trả
  await load('web.html', '?kind=latin&detected=vi');
  const textBefore = await p.eval('document.body.innerText');
  check('trang Latin không có lang: vẫn thử dịch (rồi kiểm detected)', await p.eval('T.until(() => T.H().batches.length >= 1 || T.active(), 3000)'));
  check('detected == đích -> tự dừng, trả nguyên văn', await p.eval('T.until(() => !T.active(), 4000)') && (await p.eval('document.body.innerText')) === textBefore, await p.eval(`T.txt('p1')`));

  // ------------------------------------------------ 5. nội dung xuất hiện SAU khi đã dịch (chỉ phần mới)
  await load('web.html', settings({ webTranslate: false }));
  const cleanBefore = await clean();
  await tap();
  await p.eval(`T.until(() => T.txt('p1').startsWith('VI: ') && T.txt('dup').startsWith('VI: '), 4000)`);
  await sleep(500);
  const nb0 = await p.eval('T.H().batches.length');
  await p.eval(`openModal('弹出窗口里的新文字：欢迎回来')`);
  await p.eval(`T.until(() => T.txt('modal').startsWith('VI: '), 4000)`);
  const sent = await p.eval('T.H().batches.slice(' + nb0 + ').flat()');
  check('popup mở sau khi dịch được dịch', (await p.eval(`T.txt('modal')`)).startsWith('VI: 弹出'), await p.eval(`T.txt('modal')`));
  check('chỉ gửi đúng phần mới (không dịch lại cả trang)', sent.length === 1 && sent[0].includes('弹出窗口'), sent);
  const nb1 = await p.eval('T.H().batches.length');
  await p.eval(`closeModal(); openModal('弹出窗口里的新文字：欢迎回来')`);
  await p.eval(`T.until(() => T.txt('modal').startsWith('VI: '), 4000)`);
  check('chuỗi lặp lại (mở popup lần 2) lấy từ bộ nhớ, không gọi máy chủ', (await p.eval('T.H().batches.length')) === nb1 && (await p.eval(`T.txt('modal')`)).startsWith('VI: 弹出'));
  const nb2 = await p.eval('T.H().batches.length');
  await p.eval(`document.getElementById('p2').firstChild.data = '他抬头望向天空，乌云正在慢慢聚集，一场暴风雨即将来临。'; true`);   // React vẽ lại chữ gốc
  check('nút bị trang vẽ lại về chữ gốc -> dịch lại', await p.eval(`T.until(() => T.txt('p2').startsWith('VI: '), 3000)`));
  check('…và lấy từ bộ nhớ (không gọi máy chủ)', (await p.eval('T.H().batches.length')) === nb2);
  await p.eval(`(() => { const p = document.createElement('p'); p.id = 'late'; p.textContent = '无限滚动加载出来的评论：写得真好'; document.getElementById('main').appendChild(p); return true; })()`);
  check('bình luận / danh sách tải thêm được dịch', await p.eval(`T.until(() => T.txt('late').startsWith('VI: '), 3000)`));
  await p.eval(`(() => { const p = document.createElement('p'); p.id = 'clone'; p.textContent = document.getElementById('p0').textContent; document.getElementById('main').appendChild(p); return true; })()`);
  await sleep(900);
  check('nội dung nhân bản từ chữ đã dịch không bị dịch đôi', !(await p.eval(`T.txt('clone')`)).startsWith('VI: VI: '), await p.eval(`T.txt('clone')`));
  await tap();
  await sleep(300);
  await p.eval(`closeModal(); document.getElementById('late').remove(); document.getElementById('clone').remove(); true`);
  const cleanAfter = await clean();
  check('tắt: trả nguyên văn mọi nút, kể cả nút dịch dần', !(await p.eval('T.active()')) && cleanAfter === cleanBefore, cleanAfter === cleanBefore ? '' : { a: cleanBefore.length, b: cleanAfter.length, diff: (() => { let i = 0; while (i < cleanBefore.length && cleanBefore[i] === cleanAfter[i]) i++; return [cleanBefore.slice(i - 40, i + 60), cleanAfter.slice(i - 40, i + 60)]; })() });

  // ------------------------------------------------ 6. tắt giữa chừng rồi bật lại: giữ kết quả, đếm tiếp (pagemode.html: 7 ảnh)
  await load('pagemode.html', settings({ webTranslate: false, tapMode: 'page' }), 900, 800);
  await p.eval('window.__tasInternal.ensureEngine().then(() => true)');
  await tap();
  await p.eval(`T.until(() => T.pm().stats.done >= 3, 15000)`);
  const log0 = await p.eval('T.H().pmLog.length');
  const done0 = await p.eval('T.pm().stats.done');
  await tap();                                       // tắt khi mới dịch xong vài ảnh
  await sleep(300);
  check('tắt giữa chừng: lớp phủ biến mất, hàng đợi dừng (không gọi thêm)', !(await p.eval('T.active()')) && (await p.eval('T.H().pmLog.length')) <= log0 + 2);
  await sleep(1500);                                 // cho các yêu cầu đang chạy kịp về bộ nhớ
  const logOff = await p.eval('T.H().pmLog.length');
  check('tắt: không có yêu cầu mới trong lúc dừng', logOff === (await p.eval('T.H().pmLog.length')));
  await tap();
  const resumed = await p.eval(`(async () => { await T.until(() => T.active(), 2000); return T.pm().stats.done; })()`);
  check('bật lại: bộ đếm tiếp tục từ số đã dịch (không về 0)', resumed >= done0, { done0, resumed });
  const urlsDone = await p.eval(`T.H().pmLog.slice(0, ${logOff}).map(l => l.url)`);
  await p.eval(`T.until(() => T.pm().stats.done >= 6, 15000)`);
  const after = await p.eval('T.H().pmLog.slice(' + logOff + ').map(l => l.url)');
  const finishedBefore = await p.eval(`T.pm().stats.done`);
  check('bật lại: ảnh đã dịch không bị gọi lại', after.every((u, i) => after.indexOf(u) === i) && urlsDone.filter((u) => after.includes(u)).length <= 2, { after: after.map((u) => u.split('/').pop()), before: urlsDone.map((u) => u.split('/').pop()) });
  check('bật lại: dịch tiếp phần còn thiếu', finishedBefore >= 6, finishedBefore);
  await tap(); await sleep(200);

  // ------------------------------------------------ 7. ảnh dài hiện dần theo từng lát
  await load('pagemode.html', settings({ webTranslate: false, tapMode: 'page', imageMode: true, textMode: false }));
  await p.eval(`T.H().progressive = true; T.H().pmDelay = 1200; window.__tasInternal.ensureEngine().then(() => true)`);
  await tap();
  const early = await p.eval(`(async () => { const t0 = performance.now(); while (performance.now() - t0 < 4000) { const n = window.__tasInternal.shadow.querySelectorAll('.pm-layer .box').length; if (n > 0) return { n, ms: Math.round(performance.now() - t0), done: T.pm().stats.done }; await new Promise(r => setTimeout(r, 20)); } return null; })()`);
  check('ảnh dài: khung của lát đầu hiện TRƯỚC khi cả ảnh xong', early && early.n > 0 && early.done === 0 && early.ms < 1000, early);
  await tap(); await sleep(200);

  // ------------------------------------------------ 8. kéo nút vào ⓧ để ẩn
  await load('web.html', settings({ webTranslate: false }));
  const bodyClean = () => p.eval(`(() => { const c = document.body.cloneNode(true); c.querySelectorAll('tas-floating-translator, script').forEach(e => e.remove()); return c.innerHTML; })()`);
  const orig8 = await bodyClean();
  const ctr = (expr) => p.eval(`(() => { const r = ${expr}.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  async function dragBtn(to, mid) {
    const [x, y] = await ctr('T.api().btn');
    await p.mouse('mouseMoved', x, y, 0); await p.mouse('mousePressed', x, y);
    for (let i = 1; i <= 12; i++) { await p.mouse('mouseMoved', x + (to[0] - x) * i / 12, y + (to[1] - y) * i / 12); await sleep(15); }
    await sleep(200);
    if (mid) await mid();
    await p.mouse('mouseReleased', to[0], to[1], 0); await sleep(300);
  }
  await tap();
  await p.eval('T.until(() => T.active() && T.api().state === "translated", 4000)');
  check('ⓧ có aria-label "Ẩn nút dịch"', (await p.eval(`T.api().xEl.getAttribute('aria-label')`)) === 'Ẩn nút dịch');
  let nearInfo = null;
  await dragBtn(await ctr('T.api().xEl'), async () => { nearInfo = await p.eval(`({ on: T.api().xEl.classList.contains('on'), near: T.api().xEl.classList.contains('near') })`); });
  check('đang kéo: ⓧ hiện + phóng to khi nút ở gần', nearInfo && nearInfo.on && nearInfo.near, nearInfo);
  const after8 = await bodyClean();
  check('thả vào ⓧ: tắt dịch, nút ẩn, DOM trang y hệt bản gốc',
    !(await p.eval('T.active()')) && (await p.eval('T.api().dismissed')) && (await p.eval('T.api().btn.hidden')) && after8 === orig8
  );
  const toastTxt = await p.eval('T.api().toastEl && T.api().toastEl.textContent');
  check('toast "Đã ẩn nút dịch — tải lại trang để hiện lại" + Hoàn tác', /Đã ẩn nút dịch — tải lại trang để hiện lại/.test(toastTxt || '') && /Hoàn tác/.test(toastTxt || ''), toastTxt);
  await sleep(1500);
  check('đã ẩn: không tự dịch lại', !(await p.eval('T.active()')));
  const [ux, uy] = await ctr(`T.api().toastEl.querySelector('button')`);
  await p.mouse('mouseMoved', ux, uy, 0); await p.mouse('mousePressed', ux, uy); await sleep(50); await p.mouse('mouseReleased', ux, uy, 0);
  check('Hoàn tác: nút hiện lại và dịch lại trang', await p.eval('T.until(() => !T.api().dismissed && !T.api().btn.hidden && T.active(), 3000)'));
  await p.eval(`T.until(() => T.txt('p1').startsWith('VI: '), 4000)`);
  await dragBtn([200, 200]);
  check('kéo ra chỗ khác (xa ⓧ): chỉ đổi vị trí, không ẩn, vẫn đang dịch', !(await p.eval('T.api().dismissed')) && (await p.eval('T.active()')) && !(await p.eval('T.api().btn.hidden')));
  await dragBtn(await ctr('T.api().xEl'));
  await sleep(3300);
  check('hết 3 giây toast tự mất, host gỡ khỏi DOM', !(await p.eval('T.api().toastEl')) && !(await p.eval(`!!document.querySelector('tas-floating-translator')`)));
  await p.eval(`T.H().command('tas:show')`); await sleep(300);
  check('lệnh "Hiện nút dịch" (menu / popup) hiện lại nút, chưa dịch', !(await p.eval('T.api().dismissed')) && !(await p.eval('T.api().btn.hidden')) && !(await p.eval('T.active()')) && (await p.eval(`!!document.querySelector('tas-floating-translator')`)));
  await dragBtn(await ctr('T.api().xEl')); await sleep(300);
  await p.eval(`T.H().command('tas:trigger')`);
  check('Alt+T khi đang ẩn: hiện lại nút và dịch', await p.eval('T.until(() => !T.api().dismissed && T.active(), 4000)'));
  await tap(); await sleep(200);

  // ------------------------------------------------ 9. T26: Hoàn tác giữ phiên tự bật; đổi cài đặt khi đang ẩn không gỡ toast
  await load('web.html');
  await p.eval('T.until(() => T.active() && T.pm().auto, 5000)');
  await dragBtn(await ctr('T.api().xEl'));
  await p.eval(`T.H().fireChanged({ opacity: { newValue: 0.5 } })`); await sleep(200);
  check('T26: đổi cài đặt khi đang ẩn: toast Hoàn tác còn, nút vẫn ẩn', !!(await p.eval('T.api().toastEl')) && (await p.eval('T.api().btn.hidden')) && (await p.eval('T.api().dismissed')));
  const [ux2, uy2] = await ctr(`T.api().toastEl.querySelector('button')`);
  await p.mouse('mouseMoved', ux2, uy2, 0); await p.mouse('mousePressed', ux2, uy2); await sleep(50); await p.mouse('mouseReleased', ux2, uy2, 0);
  check('T26: Hoàn tác phiên tự bật: pm.auto vẫn true', await p.eval('T.until(() => T.active() && T.pm().auto === true, 3000)'));
  await tap(); await sleep(200);

  check('không có lỗi JS', errors.length === 0, errors);
  await p.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} PASS`);
  await sleep(200);
  process.exit(failed.length ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
