// Lái Chrome debug (9333): node tools/live-drive.mjs <url> <name> [--scroll=N] [--wait=ms] [--noopen] [--auto]
import { connect, sleep } from '../extension/test/cdp.mjs';
import fs from 'node:fs';
const PORT = 9333;
const [url, name] = process.argv.slice(2);
const opt = Object.fromEntries(process.argv.slice(4).map((a) => a.replace(/^--/, '').split('=')));
const list = async () => (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const out = (s) => `e:/translaterartsup/docs/qc/screens/live-${name}-${s}.png`;

let tab;
if (opt.noopen !== undefined) tab = (await list()).find((t) => t.type === 'page' && t.url.startsWith(url));
else { const r = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' }); tab = await r.json(); }
const page = connect(tab.webSocketDebuggerUrl, tab.id, PORT);
const t0 = Date.now();
await page.send('Page.enable'); await page.send('Runtime.enable');
const logs = []; page.on((m) => { if (m.method === 'Runtime.consoleAPICalled') logs.push(m.params.args.map((a) => a.value ?? a.description).join(' ')); });
await sleep(+(opt.wait || 6000));
await fetch(`http://127.0.0.1:${PORT}/json/activate/${tab.id}`);
if (opt.scrollto) await page.eval(`window.scrollTo(0, ${+opt.scrollto})`);
if (opt.eval) await page.eval(opt.eval);
await sleep(1500);
console.log('title:', await page.eval('document.title'), '| imgs:', await page.eval('document.images.length'));
await page.shot(out('0before'));

const findSw = async () => (await list()).find((t) => t.type === 'service_worker' && t.url.includes('/background.js') && t.url.includes('foljbdnkgnmcamgpmhonjkekakjifmlc'));
let sw = await findSw();
if (!sw) { // service worker ngủ: mở popup để đánh thức rồi đóng
  const pt = await (await fetch(`http://127.0.0.1:${PORT}/json/new?chrome-extension://foljbdnkgnmcamgpmhonjkekakjifmlc/popup.html`, { method: 'PUT' })).json();
  await sleep(2000); await fetch(`http://127.0.0.1:${PORT}/json/close/${pt.id}`); await fetch(`http://127.0.0.1:${PORT}/json/activate/${tab.id}`); await sleep(500);
  sw = await findSw();
}
const swc = connect(sw.webSocketDebuggerUrl, sw.id, PORT);
await swc.send('Network.enable');
const reqs = []; swc.on((m) => {
  if (m.method === 'Network.requestWillBeSent') reqs.push({ u: m.params.request.url, t: Date.now() });
  if (m.method === 'Network.responseReceived') reqs.push({ r: m.params.response.url, s: m.params.response.status, t: Date.now() });
});
const q = `new Promise(async (res)=>{const ts=await chrome.tabs.query({active:true}); const t=ts.find(x=>x.id!==undefined && x.url && x.url.startsWith(${JSON.stringify(url)})); try{await chrome.tabs.sendMessage(t.id,{type:'tas:trigger'}); res('sent '+t.id)}catch(e){res('ERR '+e.message)}})`;
const T = Date.now();
console.log('trigger:', await swc.eval(q));
let last = Date.now(), n = 0;
while (Date.now() - T < 90000) { await sleep(1000); if (reqs.length !== n) { n = reqs.length; last = Date.now(); } if (n && Date.now() - last > 4000) break; }
await sleep(1500);
console.log('translate_ms ~', Date.now() - T - 5500, 'reqs:', JSON.stringify(reqs.map((r) => r.u ? 'REQ ' + r.u.slice(0,60) : `RES ${r.s} ${r.r}`)));
await page.shot(out('1translated'));
if (opt.scroll) {
  await page.eval(`window.scrollBy(0, ${+opt.scroll})`); await sleep(1200);
  await page.shot(out('2scrolled'));
}
console.log('console:', logs.slice(-5).join(' || '));
console.log('TAB', tab.id);
process.exit(0);
