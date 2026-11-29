// Ghép src/*.js + onnxruntime-web (ort.wasm.min.js) thành userscript/translaterartsup.user.js (một file, tự chứa).
// Dùng: node build.mjs [--repo owner/repo] [--ref main] [--ort path/to/ort.wasm.min.js]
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
const ort = rd(ortPath).replace(/\/\/# sourceMappingURL=.*$/m, '');
const order = ['slices', 'ocr', 'translate', 'core', 'ui', 'main'];
let body = order.map((n) => `// ---- ${n}.js ----\n` + rd(path.join(here, 'src', n + '.js')).replace(/\r\n/g, '\n').replace(/^if \(typeof module[^\n]*\n/gm, '')).join('\n');
body = body.replace("'https://cdn.jsdelivr.net/gh/OWNER/REPO@main/userscript/'", `'https://cdn.jsdelivr.net/gh/${repo}@${ref}/userscript/'`);
const header = `// ==UserScript==
// @name         TranslaterArtSup — Dịch trang & truyện (điện thoại)
// @namespace    translaterartsup
// @version      0.1.3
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
const ORT_SRC = ${JSON.stringify(ort)};
const ort = (function () { var module = { exports: {} }, exports = module.exports, define = undefined; ${ort}
;return (typeof ort !== "undefined" && ort) || module.exports; }).call(globalThis);
${body}
})();
`;
fs.writeFileSync(path.join(here, 'translaterartsup.user.js'), out);
// dữ liệu cho CDN
const dst = path.join(here, 'data');
fs.mkdirSync(path.join(dst, 'glossary'), { recursive: true });
const src = path.join(here, '..', 'data');
for (const f of ['hanviet.json', 'hanviet_overrides.json', 'hanviet_phrases.json', 'hanviet_phrases_auto.json', 'zh_surnames.json', 'zh_name_stoplist.json']) fs.copyFileSync(path.join(src, f), path.join(dst, f));
for (const f of ['_base-ja.json', '_base-ko.json', 'tien-hiep.json', 'murim.json']) fs.copyFileSync(path.join(src, 'glossary', f), path.join(dst, 'glossary', f));
console.log('built', (out.length / 1024).toFixed(0) + ' KB');
