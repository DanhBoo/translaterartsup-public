// Ghép src/*.js + onnxruntime-web (ort.wasm.min.js) thành userscript/translaterartsup.user.js (một file, tự chứa).
// Dùng: node build.mjs [--repo owner/repo] [--ref main] [--ort path/to/ort.wasm.min.js] [--test]
//   --test: xuất translaterartsup.test.user.js có móc kiểm thử (window.__TAS_HARNESS__.api) và cho phép http://127.0.0.1 làm nguồn model. Bản phát hành KHÔNG có hai thứ này.
//   --repo/--ref: ghi vào CDN_BASE_DEFAULT (jsDelivr). Mặc định DanhBoo/translaterartsup-public@main (đổi @main thành @<tag> khi phát hành để tránh cache 12 h của jsDelivr).
// Đồng thời sao chép data/ (glossary + Hán-Việt) từ ../data vào userscript/data/ để CDN phục vụ.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const repo = arg('repo', 'DanhBoo/translaterartsup-public');
const ref = arg('ref', 'main');
const ortPath = arg('ort', path.join(here, 'vendor', 'ort.wasm.min.js'));
const rd = (p) => fs.readFileSync(p, 'utf8');
const TEST = process.argv.includes('--test');
let ort = rd(ortPath).replace(/\/\/# sourceMappingURL=.*$/m, '');
// H1: onnxruntime-web nạp "glue" emscripten bằng import(<blob:>) -> chết trên trang có CSP không cho blob: / trong content script Firefox.
// Nhúng glue vào script (hàm __tasOrtFactory) và thay import() bằng lời gọi hàm đó.
const IMPORT_CALL = 'Mn=async e=>(await import(/*webpackIgnore:true*/e)).default';
if (!ort.includes(IMPORT_CALL)) throw new Error('ort.wasm.min.js: không thấy chỗ import() cần thay (phiên bản ORT khác?)');
ort = ort.replace(IMPORT_CALL, 'Mn=async e=>__tasOrtFactory()');
let glue = rd(path.join(here, 'vendor', 'ort', 'ort-wasm-simd-threaded.mjs'));
const cut = glue.indexOf('var isPthread');
if (cut < 0 || !/export default ortWasmThreaded;/.test(glue)) throw new Error('ort-wasm-simd-threaded.mjs: cấu trúc lạ');
glue = glue.slice(0, cut).replace(/export default ortWasmThreaded;\s*/, '').replace(/import\.meta\.url/g, '"https://tas.invalid/ort.js"');   // chỉ dùng để dựng đường dẫn; wasm đưa qua wasmBinary nên không bao giờ được tải
if (/import\.meta/.test(glue)) throw new Error('glue còn import.meta');
const order = ['slices', 'ocr', 'translate', 'core', 'ui', 'main'];
let body = order.map((n) => `// ---- ${n}.js ----\n` + rd(path.join(here, 'src', n + '.js')).replace(/\r\n/g, '\n').replace(/^if \(typeof module[^\n]*\n/gm, '')).join('\n');
body = body.replace(/\/\*TEST\*\/[\s\S]*?\/\*\/TEST\*\//g, (m) => (TEST ? m : ''));
body = body.replace('const TAS_TEST = false;', `const TAS_TEST = ${TEST};`);
body = body.replace("'https://cdn.jsdelivr.net/gh/OWNER/REPO@main/userscript/'", `'https://cdn.jsdelivr.net/gh/${repo}@${ref}/userscript/'`);
const header = `// ==UserScript==
// @name         TranslaterArtSup — Dịch trang & truyện (điện thoại)
// @namespace    translaterartsup
// @version      0.1.4
// @description  Dịch chữ trên trang + dịch ảnh truyện (OCR ngay trên điện thoại, onnxruntime-web) sang tiếng Việt. Không cần máy chủ.
// @author       TranslaterArtSup
// @match        http://*/*
// @match        https://*/*
// @run-at       document-idle
// @inject-into  content
// @noframes
// @connect      *
// @downloadURL  https://raw.githubusercontent.com/${repo}/${ref}/userscript/translaterartsup.user.js
// @updateURL    https://raw.githubusercontent.com/${repo}/${ref}/userscript/translaterartsup.user.js
// @grant        GM.xmlHttpRequest
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM.registerMenuCommand
// @grant        GM_registerMenuCommand
// ==/UserScript==
`;
const out = `${header}
(function () {
'use strict';
if (window.__TAS_MOBILE__) return;
window.__TAS_MOBILE__ = true;
// onnxruntime-web nằm trong MỘT hàm để Web Worker dựng lại từ toString() (không nhúng hai lần).
function __tasOrtFactory() {
${glue}
return ortWasmThreaded;
}
function __tasOrt() { var module = { exports: {} }, exports = module.exports, define = undefined; ${ort}
;return (typeof ort !== "undefined" && ort) || module.exports; }
const ort = __tasOrt.call(globalThis);
${body}
})();
`;
fs.writeFileSync(path.join(here, TEST ? 'translaterartsup.test.user.js' : 'translaterartsup.user.js'), out);
// dữ liệu cho CDN
const dst = path.join(here, 'data');
fs.mkdirSync(path.join(dst, 'glossary'), { recursive: true });
const src = path.join(here, '..', 'data');
for (const f of ['hanviet.json', 'hanviet_overrides.json', 'hanviet_phrases.json', 'hanviet_phrases_auto.json', 'zh_surnames.json', 'zh_name_stoplist.json']) fs.copyFileSync(path.join(src, f), path.join(dst, f));
for (const f of ['_base-ja.json', '_base-ko.json', 'tien-hiep.json', 'murim.json']) fs.copyFileSync(path.join(src, 'glossary', f), path.join(dst, 'glossary', f));
console.log('built', TEST ? 'TEST' : 'release', (out.length / 1024).toFixed(0) + ' KB');
