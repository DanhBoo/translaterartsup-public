// ==UserScript==
// @name         TranslaterArtSup — Dịch trang & truyện (điện thoại)
// @namespace    translaterartsup
// @version      0.1.6
// @description  Dịch chữ trên trang + dịch ảnh truyện (OCR ngay trên điện thoại, onnxruntime-web) sang tiếng Việt. Không cần máy chủ.
// @author       TranslaterArtSup
// @match        http://*/*
// @match        https://*/*
// @run-at       document-idle
// @inject-into  content
// @noframes
// @connect      *
// @downloadURL  https://raw.githubusercontent.com/DanhBoo/translaterartsup-public/main/userscript/translaterartsup.user.js
// @updateURL    https://raw.githubusercontent.com/DanhBoo/translaterartsup-public/main/userscript/translaterartsup.user.js
// @grant        GM.xmlHttpRequest
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM.registerMenuCommand
// @grant        GM_registerMenuCommand
// ==/UserScript==

(function () {
'use strict';
if (window.__TAS_MOBILE__) return;
window.__TAS_MOBILE__ = true;
// onnxruntime-web nằm trong MỘT hàm để Web Worker dựng lại từ toString() (không nhúng hai lần).
function __tasOrtFactory() {
var ortWasmThreaded = (() => {
  var _scriptName = "https://tas.invalid/ort.js";
  
  return (
async function(moduleArg = {}) {
  var moduleRtn;

var f=moduleArg,aa,ba,ca=new Promise((a,b)=>{aa=a;ba=b}),da="object"==typeof window,k="undefined"!=typeof WorkerGlobalScope,l="object"==typeof process&&"object"==typeof process.versions&&"string"==typeof process.versions.node&&"renderer"!=process.type,m=k&&self.name?.startsWith("em-pthread");if(l){const {createRequire:a}=await import("module");var require=a("https://tas.invalid/ort.js"),n=require("worker_threads");global.Worker=n.Worker;m=(k=!n.jb)&&"em-pthread"==n.workerData}
f.mountExternalData=(a,b)=>{a.startsWith("./")&&(a=a.substring(2));(f.Sa||(f.Sa=new Map)).set(a,b)};f.unmountExternalData=()=>{delete f.Sa};var SharedArrayBuffer=globalThis.SharedArrayBuffer??(new WebAssembly.Memory({initial:0,maximum:0,lb:!0})).buffer.constructor,ea=Object.assign({},f),fa="./this.program",q=(a,b)=>{throw b;},r="",ha,t;
if(l){var fs=require("fs"),ia=require("path");"https://tas.invalid/ort.js".startsWith("data:")||(r=ia.dirname(require("url").fileURLToPath("https://tas.invalid/ort.js"))+"/");t=a=>{a=u(a)?new URL(a):a;return fs.readFileSync(a)};ha=async a=>{a=u(a)?new URL(a):a;return fs.readFileSync(a,void 0)};!f.thisProgram&&1<process.argv.length&&(fa=process.argv[1].replace(/\\/g,"/"));process.argv.slice(2);q=(a,b)=>{process.exitCode=a;throw b;}}else if(da||k)k?r=self.location.href:"undefined"!=typeof document&&document.currentScript&&
(r=document.currentScript.src),_scriptName&&(r=_scriptName),r.startsWith("blob:")?r="":r=r.slice(0,r.replace(/[?#].*/,"").lastIndexOf("/")+1),l||(k&&(t=a=>{var b=new XMLHttpRequest;b.open("GET",a,!1);b.responseType="arraybuffer";b.send(null);return new Uint8Array(b.response)}),ha=async a=>{if(u(a))return new Promise((c,d)=>{var e=new XMLHttpRequest;e.open("GET",a,!0);e.responseType="arraybuffer";e.onload=()=>{200==e.status||0==e.status&&e.response?c(e.response):d(e.status)};e.onerror=d;e.send(null)});
var b=await fetch(a,{credentials:"same-origin"});if(b.ok)return b.arrayBuffer();throw Error(b.status+" : "+b.url);});var ja=console.log.bind(console),ka=console.error.bind(console);l&&(ja=(...a)=>fs.writeSync(1,a.join(" ")+"\n"),ka=(...a)=>fs.writeSync(2,a.join(" ")+"\n"));var la=ja,w=ka;Object.assign(f,ea);ea=null;var x=f.wasmBinary,y,ma,z=!1,A,B,na,oa,pa,qa,ra,C,sa,u=a=>a.startsWith("file://");function D(){y.buffer!=B.buffer&&E();return B}function F(){y.buffer!=B.buffer&&E();return na}
function ta(){y.buffer!=B.buffer&&E();return oa}function G(){y.buffer!=B.buffer&&E();return pa}function H(){y.buffer!=B.buffer&&E();return qa}function va(){y.buffer!=B.buffer&&E();return ra}function I(){y.buffer!=B.buffer&&E();return sa}
if(m){var wa;if(l){var xa=n.parentPort;xa.on("message",b=>onmessage({data:b}));Object.assign(globalThis,{self:global,postMessage:b=>xa.postMessage(b)})}var ya=!1;w=function(...b){b=b.join(" ");l?fs.writeSync(2,b+"\n"):console.error(b)};self.alert=function(...b){postMessage({Ra:"alert",text:b.join(" "),eb:J()})};self.onunhandledrejection=b=>{throw b.reason||b;};function a(b){try{var c=b.data,d=c.Ra;if("load"===d){let e=[];self.onmessage=g=>e.push(g);self.startWorker=()=>{postMessage({Ra:"loaded"});
for(let g of e)a(g);self.onmessage=a};for(const g of c.Za)if(!f[g]||f[g].proxy)f[g]=(...h)=>{postMessage({Ra:"callHandler",Ya:g,args:h})},"print"==g&&(la=f[g]),"printErr"==g&&(w=f[g]);y=c.gb;E();wa(c.hb)}else if("run"===d){za(c.Qa);Aa(c.Qa,0,0,1,0,0);Ba();Ca(c.Qa);ya||=!0;try{Da(c.bb,c.Va)}catch(e){if("unwind"!=e)throw e;}}else"setimmediate"!==c.target&&("checkMailbox"===d?ya&&K():d&&(w(`worker: received unknown command ${d}`),w(c)))}catch(e){throw Ea(),e;}}self.onmessage=a}
function E(){var a=y.buffer;f.HEAP8=B=new Int8Array(a);f.HEAP16=oa=new Int16Array(a);f.HEAPU8=na=new Uint8Array(a);f.HEAPU16=new Uint16Array(a);f.HEAP32=pa=new Int32Array(a);f.HEAPU32=qa=new Uint32Array(a);f.HEAPF32=ra=new Float32Array(a);f.HEAPF64=sa=new Float64Array(a);f.HEAP64=C=new BigInt64Array(a);f.HEAPU64=new BigUint64Array(a)}m||(y=new WebAssembly.Memory({initial:256,maximum:65536,shared:!0}),E());function Fa(){m?startWorker(f):L.$()}var M=0,N=null;
function Ga(){M--;if(0==M&&N){var a=N;N=null;a()}}function O(a){a="Aborted("+a+")";w(a);z=!0;a=new WebAssembly.RuntimeError(a+". Build with -sASSERTIONS for more info.");ba(a);throw a;}var Ha;async function Ia(a){if(!x)try{var b=await ha(a);return new Uint8Array(b)}catch{}if(a==Ha&&x)a=new Uint8Array(x);else if(t)a=t(a);else throw"both async and sync fetching of the wasm failed";return a}
async function Ja(a,b){try{var c=await Ia(a);return await WebAssembly.instantiate(c,b)}catch(d){w(`failed to asynchronously prepare wasm: ${d}`),O(d)}}async function Ka(a){var b=Ha;if(!x&&"function"==typeof WebAssembly.instantiateStreaming&&!u(b)&&!l)try{var c=fetch(b,{credentials:"same-origin"});return await WebAssembly.instantiateStreaming(c,a)}catch(d){w(`wasm streaming compile failed: ${d}`),w("falling back to ArrayBuffer instantiation")}return Ja(b,a)}
function La(){Ma={j:Na,b:Oa,E:Pa,f:Qa,U:Ra,A:Sa,C:Ta,V:Ua,S:Va,L:Wa,R:Xa,n:Ya,B:Za,y:$a,T:ab,z:bb,_:cb,O:db,w:eb,F:fb,t:gb,i:hb,N:Ca,X:ib,I:jb,J:kb,K:lb,G:mb,H:nb,u:ob,q:pb,Z:qb,o:rb,k:sb,Y:tb,d:ub,W:vb,x:wb,c:xb,e:yb,h:zb,v:Ab,s:Bb,r:Cb,P:Db,Q:Eb,D:Fb,g:Gb,m:Hb,M:Ib,l:Jb,a:y,p:Kb};return{a:Ma}}
var Mb={802156:(a,b,c,d,e)=>{if("undefined"==typeof f||!f.Sa)return 1;a=Lb(Number(a>>>0));a.startsWith("./")&&(a=a.substring(2));a=f.Sa.get(a);if(!a)return 2;b=Number(b>>>0);c=Number(c>>>0);d=Number(d>>>0);if(b+c>a.byteLength)return 3;try{const g=a.subarray(b,b+c);switch(e){case 0:F().set(g,d>>>0);break;case 1:f.ib?f.ib(d,g):f.kb(d,g);break;default:return 4}return 0}catch{return 4}},802980:()=>"undefined"!==typeof wasmOffsetConverter};function Na(){return"undefined"!==typeof wasmOffsetConverter}
class Nb{name="ExitStatus";constructor(a){this.message=`Program terminated with exit(${a})`;this.status=a}}
var Ob=a=>{a.terminate();a.onmessage=()=>{}},Pb=[],Sb=a=>{0==Q.length&&(Qb(),Rb(Q[0]));var b=Q.pop();if(!b)return 6;R.push(b);S[a.Qa]=b;b.Qa=a.Qa;var c={Ra:"run",bb:a.ab,Va:a.Va,Qa:a.Qa};l&&b.unref();b.postMessage(c,a.Xa);return 0},T=0,V=(a,b,...c)=>{for(var d=2*c.length,e=Tb(),g=Ub(8*d),h=g>>>3,p=0;p<c.length;p++){var v=c[p];"bigint"==typeof v?(C[h+2*p]=1n,C[h+2*p+1]=v):(C[h+2*p]=0n,I()[h+2*p+1>>>0]=v)}a=Vb(a,0,d,g,b);U(e);return a};
function Kb(a){if(m)return V(0,1,a);A=a;if(!(0<T)){for(var b of R)Ob(b);for(b of Q)Ob(b);Q=[];R=[];S={};z=!0}q(a,new Nb(a))}function Wb(a){if(m)return V(1,0,a);Fb(a)}var Fb=a=>{A=a;if(m)throw Wb(a),"unwind";Kb(a)},Q=[],R=[],Xb=[],S={};function Yb(){for(var a=f.numThreads-1;a--;)Qb();Pb.unshift(()=>{M++;Zb(()=>Ga())})}var ac=a=>{var b=a.Qa;delete S[b];Q.push(a);R.splice(R.indexOf(a),1);a.Qa=0;$b(b)};function Ba(){Xb.forEach(a=>a())}
var Rb=a=>new Promise(b=>{a.onmessage=g=>{g=g.data;var h=g.Ra;if(g.Ta&&g.Ta!=J()){var p=S[g.Ta];p?p.postMessage(g,g.Xa):w(`Internal error! Worker sent a message "${h}" to target pthread ${g.Ta}, but that thread no longer exists!`)}else if("checkMailbox"===h)K();else if("spawnThread"===h)Sb(g);else if("cleanupThread"===h)ac(S[g.cb]);else if("loaded"===h)a.loaded=!0,l&&!a.Qa&&a.unref(),b(a);else if("alert"===h)alert(`Thread ${g.eb}: ${g.text}`);else if("setimmediate"===g.target)a.postMessage(g);else if("callHandler"===
h)f[g.Ya](...g.args);else h&&w(`worker sent an unknown command ${h}`)};a.onerror=g=>{w(`${"worker sent an error!"} ${g.filename}:${g.lineno}: ${g.message}`);throw g;};l&&(a.on("message",g=>a.onmessage({data:g})),a.on("error",g=>a.onerror(g)));var c=[],d=[],e;for(e of d)f.propertyIsEnumerable(e)&&c.push(e);a.postMessage({Ra:"load",Za:c,gb:y,hb:ma})});function Zb(a){m?a():Promise.all(Q.map(Rb)).then(a)}
function Qb(){var a=new Worker(new URL("https://tas.invalid/ort.js"),{type:"module",workerData:"em-pthread",name:"em-pthread"});Q.push(a)}var za=a=>{E();var b=H()[a+52>>>2>>>0];a=H()[a+56>>>2>>>0];bc(b,b-a);U(b)},W=[],cc,Da=(a,b)=>{T=0;var c=W[a];c||(a>=W.length&&(W.length=a+1),W[a]=c=cc.get(a));a=c(b);0<T?A=a:dc(a)};class ec{constructor(a){this.Ua=a-24}}var fc=0,gc=0;
function Oa(a,b,c){a>>>=0;var d=new ec(a);b>>>=0;c>>>=0;H()[d.Ua+16>>>2>>>0]=0;H()[d.Ua+4>>>2>>>0]=b;H()[d.Ua+8>>>2>>>0]=c;fc=a;gc++;throw fc;}function hc(a,b,c,d){return m?V(2,1,a,b,c,d):Pa(a,b,c,d)}function Pa(a,b,c,d){a>>>=0;b>>>=0;c>>>=0;d>>>=0;if("undefined"==typeof SharedArrayBuffer)return 6;var e=[];if(m&&0===e.length)return hc(a,b,c,d);a={ab:c,Qa:a,Va:d,Xa:e};return m?(a.Ra="spawnThread",postMessage(a,e),0):Sb(a)}
var ic="undefined"!=typeof TextDecoder?new TextDecoder:void 0,jc=(a,b=0,c=NaN)=>{b>>>=0;var d=b+c;for(c=b;a[c]&&!(c>=d);)++c;if(16<c-b&&a.buffer&&ic)return ic.decode(a.buffer instanceof ArrayBuffer?a.subarray(b,c):a.slice(b,c));for(d="";b<c;){var e=a[b++];if(e&128){var g=a[b++]&63;if(192==(e&224))d+=String.fromCharCode((e&31)<<6|g);else{var h=a[b++]&63;e=224==(e&240)?(e&15)<<12|g<<6|h:(e&7)<<18|g<<12|h<<6|a[b++]&63;65536>e?d+=String.fromCharCode(e):(e-=65536,d+=String.fromCharCode(55296|e>>10,56320|
e&1023))}}else d+=String.fromCharCode(e)}return d},Lb=(a,b)=>(a>>>=0)?jc(F(),a,b):"";function Qa(a,b,c){return m?V(3,1,a,b,c):0}function Ra(a,b){if(m)return V(4,1,a,b)}
var X=(a,b,c)=>{var d=F();b>>>=0;if(0<c){var e=b;c=b+c-1;for(var g=0;g<a.length;++g){var h=a.charCodeAt(g);if(55296<=h&&57343>=h){var p=a.charCodeAt(++g);h=65536+((h&1023)<<10)|p&1023}if(127>=h){if(b>=c)break;d[b++>>>0]=h}else{if(2047>=h){if(b+1>=c)break;d[b++>>>0]=192|h>>6}else{if(65535>=h){if(b+2>=c)break;d[b++>>>0]=224|h>>12}else{if(b+3>=c)break;d[b++>>>0]=240|h>>18;d[b++>>>0]=128|h>>12&63}d[b++>>>0]=128|h>>6&63}d[b++>>>0]=128|h&63}}d[b>>>0]=0;a=b-e}else a=0;return a};
function Sa(a,b){if(m)return V(5,1,a,b)}function Ta(a,b,c){if(m)return V(6,1,a,b,c)}function Ua(a,b,c){return m?V(7,1,a,b,c):0}function Va(a,b){if(m)return V(8,1,a,b)}function Wa(a,b,c){if(m)return V(9,1,a,b,c)}function Xa(a,b,c,d){if(m)return V(10,1,a,b,c,d)}function Ya(a,b,c,d){if(m)return V(11,1,a,b,c,d)}function Za(a,b,c,d){if(m)return V(12,1,a,b,c,d)}function $a(a){if(m)return V(13,1,a)}function ab(a,b){if(m)return V(14,1,a,b)}function bb(a,b,c){if(m)return V(15,1,a,b,c)}var cb=()=>O("");
function db(a){Aa(a>>>0,!k,1,!da,131072,!1);Ba()}var kc=a=>{if(!z)try{if(a(),!(0<T))try{m?dc(A):Fb(A)}catch(b){b instanceof Nb||"unwind"==b||q(1,b)}}catch(b){b instanceof Nb||"unwind"==b||q(1,b)}};function Ca(a){a>>>=0;"function"===typeof Atomics.fb&&(Atomics.fb(G(),a>>>2,a).value.then(K),a+=128,Atomics.store(G(),a>>>2,1))}var K=()=>{var a=J();a&&(Ca(a),kc(lc))};function eb(a,b){a>>>=0;a==b>>>0?setTimeout(K):m?postMessage({Ta:a,Ra:"checkMailbox"}):(a=S[a])&&a.postMessage({Ra:"checkMailbox"})}
var mc=[];function fb(a,b,c,d,e){b>>>=0;d/=2;mc.length=d;c=e>>>0>>>3;for(e=0;e<d;e++)mc[e]=C[c+2*e]?C[c+2*e+1]:I()[c+2*e+1>>>0];return(b?Mb[b]:nc[a])(...mc)}var gb=()=>{T=0};function hb(a){a>>>=0;m?postMessage({Ra:"cleanupThread",cb:a}):ac(S[a])}function ib(a){l&&S[a>>>0].ref()}
function jb(a,b){a=-9007199254740992>a||9007199254740992<a?NaN:Number(a);b>>>=0;a=new Date(1E3*a);G()[b>>>2>>>0]=a.getUTCSeconds();G()[b+4>>>2>>>0]=a.getUTCMinutes();G()[b+8>>>2>>>0]=a.getUTCHours();G()[b+12>>>2>>>0]=a.getUTCDate();G()[b+16>>>2>>>0]=a.getUTCMonth();G()[b+20>>>2>>>0]=a.getUTCFullYear()-1900;G()[b+24>>>2>>>0]=a.getUTCDay();a=(a.getTime()-Date.UTC(a.getUTCFullYear(),0,1,0,0,0,0))/864E5|0;G()[b+28>>>2>>>0]=a}
var oc=a=>0===a%4&&(0!==a%100||0===a%400),pc=[0,31,60,91,121,152,182,213,244,274,305,335],qc=[0,31,59,90,120,151,181,212,243,273,304,334];
function kb(a,b){a=-9007199254740992>a||9007199254740992<a?NaN:Number(a);b>>>=0;a=new Date(1E3*a);G()[b>>>2>>>0]=a.getSeconds();G()[b+4>>>2>>>0]=a.getMinutes();G()[b+8>>>2>>>0]=a.getHours();G()[b+12>>>2>>>0]=a.getDate();G()[b+16>>>2>>>0]=a.getMonth();G()[b+20>>>2>>>0]=a.getFullYear()-1900;G()[b+24>>>2>>>0]=a.getDay();var c=(oc(a.getFullYear())?pc:qc)[a.getMonth()]+a.getDate()-1|0;G()[b+28>>>2>>>0]=c;G()[b+36>>>2>>>0]=-(60*a.getTimezoneOffset());c=(new Date(a.getFullYear(),6,1)).getTimezoneOffset();
var d=(new Date(a.getFullYear(),0,1)).getTimezoneOffset();a=(c!=d&&a.getTimezoneOffset()==Math.min(d,c))|0;G()[b+32>>>2>>>0]=a}
function lb(a){a>>>=0;var b=new Date(G()[a+20>>>2>>>0]+1900,G()[a+16>>>2>>>0],G()[a+12>>>2>>>0],G()[a+8>>>2>>>0],G()[a+4>>>2>>>0],G()[a>>>2>>>0],0),c=G()[a+32>>>2>>>0],d=b.getTimezoneOffset(),e=(new Date(b.getFullYear(),6,1)).getTimezoneOffset(),g=(new Date(b.getFullYear(),0,1)).getTimezoneOffset(),h=Math.min(g,e);0>c?G()[a+32>>>2>>>0]=Number(e!=g&&h==d):0<c!=(h==d)&&(e=Math.max(g,e),b.setTime(b.getTime()+6E4*((0<c?h:e)-d)));G()[a+24>>>2>>>0]=b.getDay();c=(oc(b.getFullYear())?pc:qc)[b.getMonth()]+
b.getDate()-1|0;G()[a+28>>>2>>>0]=c;G()[a>>>2>>>0]=b.getSeconds();G()[a+4>>>2>>>0]=b.getMinutes();G()[a+8>>>2>>>0]=b.getHours();G()[a+12>>>2>>>0]=b.getDate();G()[a+16>>>2>>>0]=b.getMonth();G()[a+20>>>2>>>0]=b.getYear();a=b.getTime();return BigInt(isNaN(a)?-1:a/1E3)}function mb(a,b,c,d,e,g,h){return m?V(16,1,a,b,c,d,e,g,h):-52}function nb(a,b,c,d,e,g){if(m)return V(17,1,a,b,c,d,e,g)}var Y={},xb=()=>performance.timeOrigin+performance.now();
function ob(a,b){if(m)return V(18,1,a,b);Y[a]&&(clearTimeout(Y[a].id),delete Y[a]);if(!b)return 0;var c=setTimeout(()=>{delete Y[a];kc(()=>rc(a,performance.timeOrigin+performance.now()))},b);Y[a]={id:c,mb:b};return 0}
function pb(a,b,c,d){a>>>=0;b>>>=0;c>>>=0;d>>>=0;var e=(new Date).getFullYear(),g=(new Date(e,0,1)).getTimezoneOffset();e=(new Date(e,6,1)).getTimezoneOffset();var h=Math.max(g,e);H()[a>>>2>>>0]=60*h;G()[b>>>2>>>0]=Number(g!=e);b=p=>{var v=Math.abs(p);return`UTC${0<=p?"-":"+"}${String(Math.floor(v/60)).padStart(2,"0")}${String(v%60).padStart(2,"0")}`};a=b(g);b=b(e);e<g?(X(a,c,17),X(b,d,17)):(X(a,d,17),X(b,c,17))}var tb=()=>Date.now(),sc=1;
function qb(a,b,c){if(!(0<=a&&3>=a))return 28;if(0===a)a=Date.now();else if(sc)a=performance.timeOrigin+performance.now();else return 52;C[c>>>0>>>3]=BigInt(Math.round(1E6*a));return 0}var tc=[];function rb(a,b,c){a>>>=0;b>>>=0;c>>>=0;tc.length=0;for(var d;d=F()[b++>>>0];){var e=105!=d;e&=112!=d;c+=e&&c%8?4:0;tc.push(112==d?H()[c>>>2>>>0]:106==d?C[c>>>3]:105==d?G()[c>>>2>>>0]:I()[c>>>3>>>0]);c+=e?8:4}return Mb[a](...tc)}var sb=()=>{};function ub(a,b){return w(Lb(a>>>0,b>>>0))}
var vb=()=>{T+=1;throw"unwind";};function wb(){return 4294901760}var yb=()=>l?require("os").cpus().length:navigator.hardwareConcurrency;function zb(){O("Cannot use emscripten_pc_get_function without -sUSE_OFFSET_CONVERTER");return 0}
function Ab(a){a>>>=0;var b=F().length;if(a<=b||4294901760<a)return!1;for(var c=1;4>=c;c*=2){var d=b*(1+.2/c);d=Math.min(d,a+100663296);a:{d=(Math.min(4294901760,65536*Math.ceil(Math.max(a,d)/65536))-y.buffer.byteLength+65535)/65536|0;try{y.grow(d);E();var e=1;break a}catch(g){}e=void 0}if(e)return!0}return!1}var uc=()=>{O("Cannot use convertFrameToPC (needed by __builtin_return_address) without -sUSE_OFFSET_CONVERTER");return 0},Z={},vc=a=>{a.forEach(b=>{var c=uc();c&&(Z[c]=b)})};
function Bb(){var a=Error().stack.toString().split("\n");"Error"==a[0]&&a.shift();vc(a);Z.Wa=uc();Z.$a=a;return Z.Wa}function Cb(a,b,c){a>>>=0;b>>>=0;if(Z.Wa==a)var d=Z.$a;else d=Error().stack.toString().split("\n"),"Error"==d[0]&&d.shift(),vc(d);for(var e=3;d[e]&&uc()!=a;)++e;for(a=0;a<c&&d[a+e];++a)G()[b+4*a>>>2>>>0]=uc();return a}
var wc={},yc=()=>{if(!xc){var a={USER:"web_user",LOGNAME:"web_user",PATH:"/",PWD:"/",HOME:"/home/web_user",LANG:("object"==typeof navigator&&navigator.languages&&navigator.languages[0]||"C").replace("-","_")+".UTF-8",_:fa||"./this.program"},b;for(b in wc)void 0===wc[b]?delete a[b]:a[b]=wc[b];var c=[];for(b in a)c.push(`${b}=${a[b]}`);xc=c}return xc},xc;
function Db(a,b){if(m)return V(19,1,a,b);a>>>=0;b>>>=0;var c=0;yc().forEach((d,e)=>{var g=b+c;e=H()[a+4*e>>>2>>>0]=g;for(g=0;g<d.length;++g)D()[e++>>>0]=d.charCodeAt(g);D()[e>>>0]=0;c+=d.length+1});return 0}function Eb(a,b){if(m)return V(20,1,a,b);a>>>=0;b>>>=0;var c=yc();H()[a>>>2>>>0]=c.length;var d=0;c.forEach(e=>d+=e.length+1);H()[b>>>2>>>0]=d;return 0}function Gb(a){return m?V(21,1,a):52}function Hb(a,b,c,d){return m?V(22,1,a,b,c,d):52}function Ib(a,b,c,d){return m?V(23,1,a,b,c,d):70}
var zc=[null,[],[]];function Jb(a,b,c,d){if(m)return V(24,1,a,b,c,d);b>>>=0;c>>>=0;d>>>=0;for(var e=0,g=0;g<c;g++){var h=H()[b>>>2>>>0],p=H()[b+4>>>2>>>0];b+=8;for(var v=0;v<p;v++){var P=F()[h+v>>>0],ua=zc[a];0===P||10===P?((1===a?la:w)(jc(ua)),ua.length=0):ua.push(P)}e+=p}H()[d>>>2>>>0]=e;return 0}m||Yb();var nc=[Kb,Wb,hc,Qa,Ra,Sa,Ta,Ua,Va,Wa,Xa,Ya,Za,$a,ab,bb,mb,nb,ob,Db,Eb,Gb,Hb,Ib,Jb],Ma,L;
(async function(){function a(d,e){L=d.exports;L=Ac();Xb.push(L.Da);cc=L.Ea;ma=e;Ga();return L}M++;var b=La();if(f.instantiateWasm)return new Promise(d=>{f.instantiateWasm(b,(e,g)=>{a(e,g);d(e.exports)})});if(m)return new Promise(d=>{wa=e=>{var g=new WebAssembly.Instance(e,La());d(a(g,e))}});Ha??=f.locateFile?f.locateFile?f.locateFile("ort-wasm-simd-threaded.wasm",r):r+"ort-wasm-simd-threaded.wasm":(new URL("ort-wasm-simd-threaded.wasm","https://tas.invalid/ort.js")).href;try{var c=await Ka(b);return a(c.instance,
c.module)}catch(d){return ba(d),Promise.reject(d)}})();f._OrtInit=(a,b)=>(f._OrtInit=L.aa)(a,b);f._OrtGetLastError=(a,b)=>(f._OrtGetLastError=L.ba)(a,b);f._OrtCreateSessionOptions=(a,b,c,d,e,g,h,p,v,P)=>(f._OrtCreateSessionOptions=L.ca)(a,b,c,d,e,g,h,p,v,P);f._OrtAppendExecutionProvider=(a,b,c,d,e)=>(f._OrtAppendExecutionProvider=L.da)(a,b,c,d,e);f._OrtAddFreeDimensionOverride=(a,b,c)=>(f._OrtAddFreeDimensionOverride=L.ea)(a,b,c);
f._OrtAddSessionConfigEntry=(a,b,c)=>(f._OrtAddSessionConfigEntry=L.fa)(a,b,c);f._OrtReleaseSessionOptions=a=>(f._OrtReleaseSessionOptions=L.ga)(a);f._OrtCreateSession=(a,b,c)=>(f._OrtCreateSession=L.ha)(a,b,c);f._OrtReleaseSession=a=>(f._OrtReleaseSession=L.ia)(a);f._OrtGetInputOutputCount=(a,b,c)=>(f._OrtGetInputOutputCount=L.ja)(a,b,c);f._OrtGetInputOutputMetadata=(a,b,c,d)=>(f._OrtGetInputOutputMetadata=L.ka)(a,b,c,d);f._OrtFree=a=>(f._OrtFree=L.la)(a);
f._OrtCreateTensor=(a,b,c,d,e,g)=>(f._OrtCreateTensor=L.ma)(a,b,c,d,e,g);f._OrtGetTensorData=(a,b,c,d,e)=>(f._OrtGetTensorData=L.na)(a,b,c,d,e);f._OrtReleaseTensor=a=>(f._OrtReleaseTensor=L.oa)(a);f._OrtCreateRunOptions=(a,b,c,d)=>(f._OrtCreateRunOptions=L.pa)(a,b,c,d);f._OrtAddRunConfigEntry=(a,b,c)=>(f._OrtAddRunConfigEntry=L.qa)(a,b,c);f._OrtReleaseRunOptions=a=>(f._OrtReleaseRunOptions=L.ra)(a);f._OrtCreateBinding=a=>(f._OrtCreateBinding=L.sa)(a);
f._OrtBindInput=(a,b,c)=>(f._OrtBindInput=L.ta)(a,b,c);f._OrtBindOutput=(a,b,c,d)=>(f._OrtBindOutput=L.ua)(a,b,c,d);f._OrtClearBoundOutputs=a=>(f._OrtClearBoundOutputs=L.va)(a);f._OrtReleaseBinding=a=>(f._OrtReleaseBinding=L.wa)(a);f._OrtRunWithBinding=(a,b,c,d,e)=>(f._OrtRunWithBinding=L.xa)(a,b,c,d,e);f._OrtRun=(a,b,c,d,e,g,h,p)=>(f._OrtRun=L.ya)(a,b,c,d,e,g,h,p);f._OrtEndProfiling=a=>(f._OrtEndProfiling=L.za)(a);var J=()=>(J=L.Aa)();f._free=a=>(f._free=L.Ba)(a);f._malloc=a=>(f._malloc=L.Ca)(a);
var Aa=(a,b,c,d,e,g)=>(Aa=L.Fa)(a,b,c,d,e,g),Ea=()=>(Ea=L.Ga)(),Vb=(a,b,c,d,e)=>(Vb=L.Ha)(a,b,c,d,e),$b=a=>($b=L.Ia)(a),dc=a=>(dc=L.Ja)(a),rc=(a,b)=>(rc=L.Ka)(a,b),lc=()=>(lc=L.La)(),bc=(a,b)=>(bc=L.Ma)(a,b),U=a=>(U=L.Na)(a),Ub=a=>(Ub=L.Oa)(a),Tb=()=>(Tb=L.Pa)();function Ac(){var a=L;a=Object.assign({},a);var b=d=>()=>d()>>>0,c=d=>e=>d(e)>>>0;a.Aa=b(a.Aa);a.Ca=c(a.Ca);a.Oa=c(a.Oa);a.Pa=b(a.Pa);a.__cxa_get_exception_ptr=c(a.__cxa_get_exception_ptr);return a}f.stackSave=()=>Tb();f.stackRestore=a=>U(a);
f.stackAlloc=a=>Ub(a);f.setValue=function(a,b,c="i8"){c.endsWith("*")&&(c="*");switch(c){case "i1":D()[a>>>0]=b;break;case "i8":D()[a>>>0]=b;break;case "i16":ta()[a>>>1>>>0]=b;break;case "i32":G()[a>>>2>>>0]=b;break;case "i64":C[a>>>3]=BigInt(b);break;case "float":va()[a>>>2>>>0]=b;break;case "double":I()[a>>>3>>>0]=b;break;case "*":H()[a>>>2>>>0]=b;break;default:O(`invalid type for setValue: ${c}`)}};
f.getValue=function(a,b="i8"){b.endsWith("*")&&(b="*");switch(b){case "i1":return D()[a>>>0];case "i8":return D()[a>>>0];case "i16":return ta()[a>>>1>>>0];case "i32":return G()[a>>>2>>>0];case "i64":return C[a>>>3];case "float":return va()[a>>>2>>>0];case "double":return I()[a>>>3>>>0];case "*":return H()[a>>>2>>>0];default:O(`invalid type for getValue: ${b}`)}};f.UTF8ToString=Lb;f.stringToUTF8=X;
f.lengthBytesUTF8=a=>{for(var b=0,c=0;c<a.length;++c){var d=a.charCodeAt(c);127>=d?b++:2047>=d?b+=2:55296<=d&&57343>=d?(b+=4,++c):b+=3}return b};function Bc(){if(0<M)N=Bc;else if(m)aa(f),Fa();else{for(;0<Pb.length;)Pb.shift()(f);0<M?N=Bc:(f.calledRun=!0,z||(Fa(),aa(f)))}}Bc();f.PTR_SIZE=4;moduleRtn=ca;


  return moduleRtn;
}
);
})();

return ortWasmThreaded;
}
function __tasOrt() { var module = { exports: {} }, exports = module.exports, define = undefined; /*!
 * ONNX Runtime Web v1.22.0
 * Copyright (c) Microsoft Corporation. All rights reserved.
 * Licensed under the MIT License.
 */
"use strict";var ort=(()=>{var je=Object.defineProperty;var An=Object.getOwnPropertyDescriptor;var On=Object.getOwnPropertyNames;var In=Object.prototype.hasOwnProperty;var Ve=(e=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(e,{get:(t,n)=>(typeof require<"u"?require:t)[n]}):e)(function(e){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+e+'" is not supported')});var E=(e,t)=>()=>(e&&(t=e(e=0)),t);var be=(e,t)=>{for(var n in t)je(e,n,{get:t[n],enumerable:!0})},Pn=(e,t,n,o)=>{if(t&&typeof t=="object"||typeof t=="function")for(let r of On(t))!In.call(e,r)&&r!==n&&je(e,r,{get:()=>t[r],enumerable:!(o=An(t,r))||o.enumerable});return e};var Ye=e=>Pn(je({},"__esModule",{value:!0}),e);var ge,J,re,Ln,mt,qe=E(()=>{"use strict";ge=new Map,J=[],re=(e,t,n)=>{if(t&&typeof t.init=="function"&&typeof t.createInferenceSessionHandler=="function"){let o=ge.get(e);if(o===void 0)ge.set(e,{backend:t,priority:n});else{if(o.priority>n)return;if(o.priority===n&&o.backend!==t)throw new Error(`cannot register backend "${e}" using priority ${n}`)}if(n>=0){let r=J.indexOf(e);r!==-1&&J.splice(r,1);for(let i=0;i<J.length;i++)if(ge.get(J[i]).priority<=n){J.splice(i,0,e);return}J.push(e)}return}throw new TypeError("not a valid backend")},Ln=async e=>{let t=ge.get(e);if(!t)return"backend not found.";if(t.initialized)return t.backend;if(t.aborted)return t.error;{let n=!!t.initPromise;try{return n||(t.initPromise=t.backend.init(e)),await t.initPromise,t.initialized=!0,t.backend}catch(o){return n||(t.error=`${o}`,t.aborted=!0),t.error}finally{delete t.initPromise}}},mt=async e=>{let t=e.executionProviders||[],n=t.map(u=>typeof u=="string"?u:u.name),o=n.length===0?J:n,r,i=[],a=new Set;for(let u of o){let f=await Ln(u);typeof f=="string"?i.push({name:u,err:f}):(r||(r=f),r===f&&a.add(u))}if(!r)throw new Error(`no available backend found. ERR: ${i.map(u=>`[${u.name}] ${u.err}`).join(", ")}`);for(let{name:u,err:f}of i)n.includes(u)&&console.warn(`removing requested execution provider "${u}" from session options because it is not available: ${f}`);let s=t.filter(u=>a.has(typeof u=="string"?u:u.name));return[r,new Proxy(e,{get:(u,f)=>f==="executionProviders"?s:Reflect.get(u,f)})]}});var wt=E(()=>{"use strict";qe()});var ht,yt=E(()=>{"use strict";ht="1.22.0"});var bt,C,Je=E(()=>{"use strict";yt();bt="warning",C={wasm:{},webgl:{},webgpu:{},versions:{common:ht},set logLevel(e){if(e!==void 0){if(typeof e!="string"||["verbose","info","warning","error","fatal"].indexOf(e)===-1)throw new Error(`Unsupported logging level: ${e}`);bt=e}},get logLevel(){return bt}};Object.defineProperty(C,"logLevel",{enumerable:!0})});var O,gt=E(()=>{"use strict";Je();O=C});var Et,Tt,St=E(()=>{"use strict";Et=(e,t)=>{let n=typeof document<"u"?document.createElement("canvas"):new OffscreenCanvas(1,1);n.width=e.dims[3],n.height=e.dims[2];let o=n.getContext("2d");if(o!=null){let r,i;t?.tensorLayout!==void 0&&t.tensorLayout==="NHWC"?(r=e.dims[2],i=e.dims[3]):(r=e.dims[3],i=e.dims[2]);let a=t?.format!==void 0?t.format:"RGB",s=t?.norm,u,f;s===void 0||s.mean===void 0?u=[255,255,255,255]:typeof s.mean=="number"?u=[s.mean,s.mean,s.mean,s.mean]:(u=[s.mean[0],s.mean[1],s.mean[2],0],s.mean[3]!==void 0&&(u[3]=s.mean[3])),s===void 0||s.bias===void 0?f=[0,0,0,0]:typeof s.bias=="number"?f=[s.bias,s.bias,s.bias,s.bias]:(f=[s.bias[0],s.bias[1],s.bias[2],0],s.bias[3]!==void 0&&(f[3]=s.bias[3]));let c=i*r,l=0,d=c,p=c*2,w=-1;a==="RGBA"?(l=0,d=c,p=c*2,w=c*3):a==="RGB"?(l=0,d=c,p=c*2):a==="RBG"&&(l=0,p=c,d=c*2);for(let b=0;b<i;b++)for(let I=0;I<r;I++){let m=(e.data[l++]-f[0])*u[0],h=(e.data[d++]-f[1])*u[1],P=(e.data[p++]-f[2])*u[2],g=w===-1?255:(e.data[w++]-f[3])*u[3];o.fillStyle="rgba("+m+","+h+","+P+","+g+")",o.fillRect(I,b,1,1)}if("toDataURL"in n)return n.toDataURL();throw new Error("toDataURL is not supported")}else throw new Error("Can not access image data")},Tt=(e,t)=>{let n=typeof document<"u"?document.createElement("canvas").getContext("2d"):new OffscreenCanvas(1,1).getContext("2d"),o;if(n!=null){let r,i,a;t?.tensorLayout!==void 0&&t.tensorLayout==="NHWC"?(r=e.dims[2],i=e.dims[1],a=e.dims[3]):(r=e.dims[3],i=e.dims[2],a=e.dims[1]);let s=t!==void 0&&t.format!==void 0?t.format:"RGB",u=t?.norm,f,c;u===void 0||u.mean===void 0?f=[255,255,255,255]:typeof u.mean=="number"?f=[u.mean,u.mean,u.mean,u.mean]:(f=[u.mean[0],u.mean[1],u.mean[2],255],u.mean[3]!==void 0&&(f[3]=u.mean[3])),u===void 0||u.bias===void 0?c=[0,0,0,0]:typeof u.bias=="number"?c=[u.bias,u.bias,u.bias,u.bias]:(c=[u.bias[0],u.bias[1],u.bias[2],0],u.bias[3]!==void 0&&(c[3]=u.bias[3]));let l=i*r;if(t!==void 0&&(t.format!==void 0&&a===4&&t.format!=="RGBA"||a===3&&t.format!=="RGB"&&t.format!=="BGR"))throw new Error("Tensor format doesn't match input tensor dims");let d=4,p=0,w=1,b=2,I=3,m=0,h=l,P=l*2,g=-1;s==="RGBA"?(m=0,h=l,P=l*2,g=l*3):s==="RGB"?(m=0,h=l,P=l*2):s==="RBG"&&(m=0,P=l,h=l*2),o=n.createImageData(r,i);for(let S=0;S<i*r;p+=d,w+=d,b+=d,I+=d,S++)o.data[p]=(e.data[m++]-c[0])*f[0],o.data[w]=(e.data[h++]-c[1])*f[1],o.data[b]=(e.data[P++]-c[2])*f[2],o.data[I]=g===-1?255:(e.data[g++]-c[3])*f[3]}else throw new Error("Can not access image data");return o}});var Ze,At,Ot,It,Pt,Lt,xt=E(()=>{"use strict";Ee();Ze=(e,t)=>{if(e===void 0)throw new Error("Image buffer must be defined");if(t.height===void 0||t.width===void 0)throw new Error("Image height and width must be defined");if(t.tensorLayout==="NHWC")throw new Error("NHWC Tensor layout is not supported yet");let{height:n,width:o}=t,r=t.norm??{mean:255,bias:0},i,a;typeof r.mean=="number"?i=[r.mean,r.mean,r.mean,r.mean]:i=[r.mean[0],r.mean[1],r.mean[2],r.mean[3]??255],typeof r.bias=="number"?a=[r.bias,r.bias,r.bias,r.bias]:a=[r.bias[0],r.bias[1],r.bias[2],r.bias[3]??0];let s=t.format!==void 0?t.format:"RGBA",u=t.tensorFormat!==void 0&&t.tensorFormat!==void 0?t.tensorFormat:"RGB",f=n*o,c=u==="RGBA"?new Float32Array(f*4):new Float32Array(f*3),l=4,d=0,p=1,w=2,b=3,I=0,m=f,h=f*2,P=-1;s==="RGB"&&(l=3,d=0,p=1,w=2,b=-1),u==="RGBA"?P=f*3:u==="RBG"?(I=0,h=f,m=f*2):u==="BGR"&&(h=0,m=f,I=f*2);for(let S=0;S<f;S++,d+=l,w+=l,p+=l,b+=l)c[I++]=(e[d]+a[0])/i[0],c[m++]=(e[p]+a[1])/i[1],c[h++]=(e[w]+a[2])/i[2],P!==-1&&b!==-1&&(c[P++]=(e[b]+a[3])/i[3]);return u==="RGBA"?new U("float32",c,[1,4,n,o]):new U("float32",c,[1,3,n,o])},At=async(e,t)=>{let n=typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement,o=typeof ImageData<"u"&&e instanceof ImageData,r=typeof ImageBitmap<"u"&&e instanceof ImageBitmap,i=typeof e=="string",a,s=t??{},u=()=>{if(typeof document<"u")return document.createElement("canvas");if(typeof OffscreenCanvas<"u")return new OffscreenCanvas(1,1);throw new Error("Canvas is not supported")},f=c=>typeof HTMLCanvasElement<"u"&&c instanceof HTMLCanvasElement||c instanceof OffscreenCanvas?c.getContext("2d"):null;if(n){let c=u();c.width=e.width,c.height=e.height;let l=f(c);if(l!=null){let d=e.height,p=e.width;if(t!==void 0&&t.resizedHeight!==void 0&&t.resizedWidth!==void 0&&(d=t.resizedHeight,p=t.resizedWidth),t!==void 0){if(s=t,t.tensorFormat!==void 0)throw new Error("Image input config format must be RGBA for HTMLImageElement");s.tensorFormat="RGBA",s.height=d,s.width=p}else s.tensorFormat="RGBA",s.height=d,s.width=p;l.drawImage(e,0,0),a=l.getImageData(0,0,p,d).data}else throw new Error("Can not access image data")}else if(o){let c,l;if(t!==void 0&&t.resizedWidth!==void 0&&t.resizedHeight!==void 0?(c=t.resizedHeight,l=t.resizedWidth):(c=e.height,l=e.width),t!==void 0&&(s=t),s.format="RGBA",s.height=c,s.width=l,t!==void 0){let d=u();d.width=l,d.height=c;let p=f(d);if(p!=null)p.putImageData(e,0,0),a=p.getImageData(0,0,l,c).data;else throw new Error("Can not access image data")}else a=e.data}else if(r){if(t===void 0)throw new Error("Please provide image config with format for Imagebitmap");let c=u();c.width=e.width,c.height=e.height;let l=f(c);if(l!=null){let d=e.height,p=e.width;return l.drawImage(e,0,0,p,d),a=l.getImageData(0,0,p,d).data,s.height=d,s.width=p,Ze(a,s)}else throw new Error("Can not access image data")}else{if(i)return new Promise((c,l)=>{let d=u(),p=f(d);if(!e||!p)return l();let w=new Image;w.crossOrigin="Anonymous",w.src=e,w.onload=()=>{d.width=w.width,d.height=w.height,p.drawImage(w,0,0,d.width,d.height);let b=p.getImageData(0,0,d.width,d.height);s.height=d.height,s.width=d.width,c(Ze(b.data,s))}});throw new Error("Input data provided is not supported - aborted tensor creation")}if(a!==void 0)return Ze(a,s);throw new Error("Input data provided is not supported - aborted tensor creation")},Ot=(e,t)=>{let{width:n,height:o,download:r,dispose:i}=t,a=[1,o,n,4];return new U({location:"texture",type:"float32",texture:e,dims:a,download:r,dispose:i})},It=(e,t)=>{let{dataType:n,dims:o,download:r,dispose:i}=t;return new U({location:"gpu-buffer",type:n??"float32",gpuBuffer:e,dims:o,download:r,dispose:i})},Pt=(e,t)=>{let{dataType:n,dims:o,download:r,dispose:i}=t;return new U({location:"ml-tensor",type:n??"float32",mlTensor:e,dims:o,download:r,dispose:i})},Lt=(e,t,n)=>new U({location:"cpu-pinned",type:e,data:t,dims:n??[t.length]})});var Z,de,vt,Bt,Ut=E(()=>{"use strict";Z=new Map([["float32",Float32Array],["uint8",Uint8Array],["int8",Int8Array],["uint16",Uint16Array],["int16",Int16Array],["int32",Int32Array],["bool",Uint8Array],["float64",Float64Array],["uint32",Uint32Array],["int4",Uint8Array],["uint4",Uint8Array]]),de=new Map([[Float32Array,"float32"],[Uint8Array,"uint8"],[Int8Array,"int8"],[Uint16Array,"uint16"],[Int16Array,"int16"],[Int32Array,"int32"],[Float64Array,"float64"],[Uint32Array,"uint32"]]),vt=!1,Bt=()=>{if(!vt){vt=!0;let e=typeof BigInt64Array<"u"&&BigInt64Array.from,t=typeof BigUint64Array<"u"&&BigUint64Array.from,n=globalThis.Float16Array,o=typeof n<"u"&&n.from;e&&(Z.set("int64",BigInt64Array),de.set(BigInt64Array,"int64")),t&&(Z.set("uint64",BigUint64Array),de.set(BigUint64Array,"uint64")),o?(Z.set("float16",n),de.set(n,"float16")):Z.set("float16",Uint16Array)}}});var _t,Mt,Dt=E(()=>{"use strict";Ee();_t=e=>{let t=1;for(let n=0;n<e.length;n++){let o=e[n];if(typeof o!="number"||!Number.isSafeInteger(o))throw new TypeError(`dims[${n}] must be an integer, got: ${o}`);if(o<0)throw new RangeError(`dims[${n}] must be a non-negative integer, got: ${o}`);t*=o}return t},Mt=(e,t)=>{switch(e.location){case"cpu":return new U(e.type,e.data,t);case"cpu-pinned":return new U({location:"cpu-pinned",data:e.data,type:e.type,dims:t});case"texture":return new U({location:"texture",texture:e.texture,type:e.type,dims:t});case"gpu-buffer":return new U({location:"gpu-buffer",gpuBuffer:e.gpuBuffer,type:e.type,dims:t});case"ml-tensor":return new U({location:"ml-tensor",mlTensor:e.mlTensor,type:e.type,dims:t});default:throw new Error(`tensorReshape: tensor location ${e.location} is not supported`)}}});var U,Ee=E(()=>{"use strict";St();xt();Ut();Dt();U=class{constructor(t,n,o){Bt();let r,i;if(typeof t=="object"&&"location"in t)switch(this.dataLocation=t.location,r=t.type,i=t.dims,t.location){case"cpu-pinned":{let s=Z.get(r);if(!s)throw new TypeError(`unsupported type "${r}" to create tensor from pinned buffer`);if(!(t.data instanceof s))throw new TypeError(`buffer should be of type ${s.name}`);this.cpuData=t.data;break}case"texture":{if(r!=="float32")throw new TypeError(`unsupported type "${r}" to create tensor from texture`);this.gpuTextureData=t.texture,this.downloader=t.download,this.disposer=t.dispose;break}case"gpu-buffer":{if(r!=="float32"&&r!=="float16"&&r!=="int32"&&r!=="int64"&&r!=="uint32"&&r!=="uint8"&&r!=="bool"&&r!=="uint4"&&r!=="int4")throw new TypeError(`unsupported type "${r}" to create tensor from gpu buffer`);this.gpuBufferData=t.gpuBuffer,this.downloader=t.download,this.disposer=t.dispose;break}case"ml-tensor":{if(r!=="float32"&&r!=="float16"&&r!=="int32"&&r!=="int64"&&r!=="uint32"&&r!=="uint64"&&r!=="int8"&&r!=="uint8"&&r!=="bool"&&r!=="uint4"&&r!=="int4")throw new TypeError(`unsupported type "${r}" to create tensor from MLTensor`);this.mlTensorData=t.mlTensor,this.downloader=t.download,this.disposer=t.dispose;break}default:throw new Error(`Tensor constructor: unsupported location '${this.dataLocation}'`)}else{let s,u;if(typeof t=="string")if(r=t,u=o,t==="string"){if(!Array.isArray(n))throw new TypeError("A string tensor's data must be a string array.");s=n}else{let f=Z.get(t);if(f===void 0)throw new TypeError(`Unsupported tensor type: ${t}.`);if(Array.isArray(n)){if(t==="float16"&&f===Uint16Array||t==="uint4"||t==="int4")throw new TypeError(`Creating a ${t} tensor from number array is not supported. Please use ${f.name} as data.`);t==="uint64"||t==="int64"?s=f.from(n,BigInt):s=f.from(n)}else if(n instanceof f)s=n;else if(n instanceof Uint8ClampedArray)if(t==="uint8")s=Uint8Array.from(n);else throw new TypeError("A Uint8ClampedArray tensor's data must be type of uint8");else if(t==="float16"&&n instanceof Uint16Array&&f!==Uint16Array)s=new globalThis.Float16Array(n.buffer,n.byteOffset,n.length);else throw new TypeError(`A ${r} tensor's data must be type of ${f}`)}else if(u=n,Array.isArray(t)){if(t.length===0)throw new TypeError("Tensor type cannot be inferred from an empty array.");let f=typeof t[0];if(f==="string")r="string",s=t;else if(f==="boolean")r="bool",s=Uint8Array.from(t);else throw new TypeError(`Invalid element type of data array: ${f}.`)}else if(t instanceof Uint8ClampedArray)r="uint8",s=Uint8Array.from(t);else{let f=de.get(t.constructor);if(f===void 0)throw new TypeError(`Unsupported type for tensor data: ${t.constructor}.`);r=f,s=t}if(u===void 0)u=[s.length];else if(!Array.isArray(u))throw new TypeError("A tensor's dims must be a number array");i=u,this.cpuData=s,this.dataLocation="cpu"}let a=_t(i);if(this.cpuData&&a!==this.cpuData.length&&!((r==="uint4"||r==="int4")&&Math.ceil(a/2)===this.cpuData.length))throw new Error(`Tensor's size(${a}) does not match data length(${this.cpuData.length}).`);this.type=r,this.dims=i,this.size=a}static async fromImage(t,n){return At(t,n)}static fromTexture(t,n){return Ot(t,n)}static fromGpuBuffer(t,n){return It(t,n)}static fromMLTensor(t,n){return Pt(t,n)}static fromPinnedBuffer(t,n,o){return Lt(t,n,o)}toDataURL(t){return Et(this,t)}toImageData(t){return Tt(this,t)}get data(){if(this.ensureValid(),!this.cpuData)throw new Error("The data is not on CPU. Use `getData()` to download GPU data to CPU, or use `texture` or `gpuBuffer` property to access the GPU data directly.");return this.cpuData}get location(){return this.dataLocation}get texture(){if(this.ensureValid(),!this.gpuTextureData)throw new Error("The data is not stored as a WebGL texture.");return this.gpuTextureData}get gpuBuffer(){if(this.ensureValid(),!this.gpuBufferData)throw new Error("The data is not stored as a WebGPU buffer.");return this.gpuBufferData}get mlTensor(){if(this.ensureValid(),!this.mlTensorData)throw new Error("The data is not stored as a WebNN MLTensor.");return this.mlTensorData}async getData(t){switch(this.ensureValid(),this.dataLocation){case"cpu":case"cpu-pinned":return this.data;case"texture":case"gpu-buffer":case"ml-tensor":{if(!this.downloader)throw new Error("The current tensor is not created with a specified data downloader.");if(this.isDownloading)throw new Error("The current tensor is being downloaded.");try{this.isDownloading=!0;let n=await this.downloader();return this.downloader=void 0,this.dataLocation="cpu",this.cpuData=n,t&&this.disposer&&(this.disposer(),this.disposer=void 0),n}finally{this.isDownloading=!1}}default:throw new Error(`cannot get data from location: ${this.dataLocation}`)}}dispose(){if(this.isDownloading)throw new Error("The current tensor is being downloaded.");this.disposer&&(this.disposer(),this.disposer=void 0),this.cpuData=void 0,this.gpuTextureData=void 0,this.gpuBufferData=void 0,this.mlTensorData=void 0,this.downloader=void 0,this.isDownloading=void 0,this.dataLocation="none"}ensureValid(){if(this.dataLocation==="none")throw new Error("The tensor is disposed.")}reshape(t){if(this.ensureValid(),this.downloader||this.disposer)throw new Error("Cannot reshape a tensor that owns GPU resource.");return Mt(this,t)}}});var N,Xe=E(()=>{"use strict";Ee();N=U});var Ke,Ct,Y,q,Qe=E(()=>{"use strict";Je();Ke=(e,t)=>{(typeof C.trace>"u"?!C.wasm.trace:!C.trace)||console.timeStamp(`${e}::ORT::${t}`)},Ct=(e,t)=>{let n=new Error().stack?.split(/\r\n|\r|\n/g)||[],o=!1;for(let r=0;r<n.length;r++){if(o&&!n[r].includes("TRACE_FUNC")){let i=`FUNC_${e}::${n[r].trim().split(" ")[1]}`;t&&(i+=`::${t}`),Ke("CPU",i);return}n[r].includes("TRACE_FUNC")&&(o=!0)}},Y=e=>{(typeof C.trace>"u"?!C.wasm.trace:!C.trace)||Ct("BEGIN",e)},q=e=>{(typeof C.trace>"u"?!C.wasm.trace:!C.trace)||Ct("END",e)}});var Te,Rt=E(()=>{"use strict";qe();Xe();Qe();Te=class e{constructor(t){this.handler=t}async run(t,n,o){Y();let r={},i={};if(typeof t!="object"||t===null||t instanceof N||Array.isArray(t))throw new TypeError("'feeds' must be an object that use input names as keys and OnnxValue as corresponding values.");let a=!0;if(typeof n=="object"){if(n===null)throw new TypeError("Unexpected argument[1]: cannot be null.");if(n instanceof N)throw new TypeError("'fetches' cannot be a Tensor");if(Array.isArray(n)){if(n.length===0)throw new TypeError("'fetches' cannot be an empty array.");a=!1;for(let f of n){if(typeof f!="string")throw new TypeError("'fetches' must be a string array or an object.");if(this.outputNames.indexOf(f)===-1)throw new RangeError(`'fetches' contains invalid output name: ${f}.`);r[f]=null}if(typeof o=="object"&&o!==null)i=o;else if(typeof o<"u")throw new TypeError("'options' must be an object.")}else{let f=!1,c=Object.getOwnPropertyNames(n);for(let l of this.outputNames)if(c.indexOf(l)!==-1){let d=n[l];(d===null||d instanceof N)&&(f=!0,a=!1,r[l]=d)}if(f){if(typeof o=="object"&&o!==null)i=o;else if(typeof o<"u")throw new TypeError("'options' must be an object.")}else i=n}}else if(typeof n<"u")throw new TypeError("Unexpected argument[1]: must be 'fetches' or 'options'.");for(let f of this.inputNames)if(typeof t[f]>"u")throw new Error(`input '${f}' is missing in 'feeds'.`);if(a)for(let f of this.outputNames)r[f]=null;let s=await this.handler.run(t,r,i),u={};for(let f in s)if(Object.hasOwnProperty.call(s,f)){let c=s[f];c instanceof N?u[f]=c:u[f]=new N(c.type,c.data,c.dims)}return q(),u}async release(){return this.handler.dispose()}static async create(t,n,o,r){Y();let i,a={};if(typeof t=="string"){if(i=t,typeof n=="object"&&n!==null)a=n;else if(typeof n<"u")throw new TypeError("'options' must be an object.")}else if(t instanceof Uint8Array){if(i=t,typeof n=="object"&&n!==null)a=n;else if(typeof n<"u")throw new TypeError("'options' must be an object.")}else if(t instanceof ArrayBuffer||typeof SharedArrayBuffer<"u"&&t instanceof SharedArrayBuffer){let c=t,l=0,d=t.byteLength;if(typeof n=="object"&&n!==null)a=n;else if(typeof n=="number"){if(l=n,!Number.isSafeInteger(l))throw new RangeError("'byteOffset' must be an integer.");if(l<0||l>=c.byteLength)throw new RangeError(`'byteOffset' is out of range [0, ${c.byteLength}).`);if(d=t.byteLength-l,typeof o=="number"){if(d=o,!Number.isSafeInteger(d))throw new RangeError("'byteLength' must be an integer.");if(d<=0||l+d>c.byteLength)throw new RangeError(`'byteLength' is out of range (0, ${c.byteLength-l}].`);if(typeof r=="object"&&r!==null)a=r;else if(typeof r<"u")throw new TypeError("'options' must be an object.")}else if(typeof o<"u")throw new TypeError("'byteLength' must be a number.")}else if(typeof n<"u")throw new TypeError("'options' must be an object.");i=new Uint8Array(c,l,d)}else throw new TypeError("Unexpected argument[0]: must be 'path' or 'buffer'.");let[s,u]=await mt(a),f=await s.createInferenceSessionHandler(i,u);return q(),new e(f)}startProfiling(){this.handler.startProfiling()}endProfiling(){this.handler.endProfiling()}get inputNames(){return this.handler.inputNames}get outputNames(){return this.handler.outputNames}get inputMetadata(){return this.handler.inputMetadata}get outputMetadata(){return this.handler.outputMetadata}}});var Ft,kt=E(()=>{"use strict";Rt();Ft=Te});var Nt=E(()=>{"use strict"});var Wt=E(()=>{"use strict"});var Gt=E(()=>{"use strict"});var $t=E(()=>{"use strict"});var et={};be(et,{InferenceSession:()=>Ft,TRACE:()=>Ke,TRACE_FUNC_BEGIN:()=>Y,TRACE_FUNC_END:()=>q,Tensor:()=>N,env:()=>O,registerBackend:()=>re});var X=E(()=>{"use strict";wt();gt();kt();Xe();Nt();Wt();Qe();Gt();$t()});var Se=E(()=>{"use strict"});var Vt={};be(Vt,{default:()=>xn});var Ht,jt,xn,Yt=E(()=>{"use strict";tt();K();Ae();Ht="ort-wasm-proxy-worker",jt=globalThis.self?.name===Ht;jt&&(self.onmessage=e=>{let{type:t,in:n}=e.data;try{switch(t){case"init-wasm":Oe(n.wasm).then(()=>{Ie(n).then(()=>{postMessage({type:t})},o=>{postMessage({type:t,err:o})})},o=>{postMessage({type:t,err:o})});break;case"init-ep":{let{epName:o,env:r}=n;Pe(r,o).then(()=>{postMessage({type:t})},i=>{postMessage({type:t,err:i})});break}case"copy-from":{let{buffer:o}=n,r=le(o);postMessage({type:t,out:r});break}case"create":{let{model:o,options:r}=n;Le(o,r).then(i=>{postMessage({type:t,out:i})},i=>{postMessage({type:t,err:i})});break}case"release":xe(n),postMessage({type:t});break;case"run":{let{sessionId:o,inputIndices:r,inputs:i,outputIndices:a,options:s}=n;ve(o,r,i,a,new Array(a.length).fill(null),s).then(u=>{u.some(f=>f[3]!=="cpu")?postMessage({type:t,err:"Proxy does not support non-cpu tensor location."}):postMessage({type:t,out:u},Ue([...i,...u]))},u=>{postMessage({type:t,err:u})});break}case"end-profiling":Be(n),postMessage({type:t});break;default:}}catch(o){postMessage({type:t,err:o})}});xn=jt?null:e=>new Worker(e??R,{type:"classic",name:Ht})});var vn,Bn,R,_e,nt,Un,_n,Zt,Mn,qt,Xt,Jt,Kt,Ae=E(()=>{"use strict";Se();vn=typeof location>"u"?void 0:location.origin,Bn=()=>{if(!!1)return typeof document<"u"?document.currentScript?.src:typeof self<"u"?self.location?.href:void 0},R=Bn(),_e=()=>{if(R&&!R.startsWith("blob:"))return R.substring(0,R.lastIndexOf("/")+1)},nt=(e,t)=>{try{let n=t??R;return(n?new URL(e,n):new URL(e)).origin===vn}catch{return!1}},Un=(e,t)=>{let n=t??R;try{return(n?new URL(e,n):new URL(e)).href}catch{return}},_n=(e,t)=>`${t??"./"}${e}`,Zt=async e=>{let n=await(await fetch(e,{credentials:"same-origin"})).blob();return URL.createObjectURL(n)},Mn=async e=>__tasOrtFactory(),qt=(Yt(),Ye(Vt)).default,Xt=async()=>{if(!R)throw new Error("Failed to load proxy worker: cannot determine the script source URL.");if(nt(R))return[void 0,qt()];let e=await Zt(R);return[e,qt(e)]},Jt=void 0,Kt=async(e,t,n)=>{if(!e&&!t&&Jt&&R&&nt(R))return[void 0,Jt];{let o="ort-wasm-simd-threaded.mjs",r=e??Un(o,t),i=!!1&&n&&r&&!nt(r,t),a=i?await Zt(r):r??_n(o,t);return[i?a:void 0,await Mn(a)]}}});var rt,ot,Me,Qt,Dn,Cn,Rn,Oe,A,K=E(()=>{"use strict";Ae();ot=!1,Me=!1,Qt=!1,Dn=()=>{if(typeof SharedArrayBuffer>"u")return!1;try{return typeof MessageChannel<"u"&&new MessageChannel().port1.postMessage(new SharedArrayBuffer(1)),WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,5,4,1,3,1,1,10,11,1,9,0,65,0,254,16,2,0,26,11]))}catch{return!1}},Cn=()=>{try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,30,1,28,0,65,0,253,15,253,12,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,253,186,1,26,11]))}catch{return!1}},Rn=()=>{try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,19,1,17,0,65,1,253,15,65,2,253,15,65,3,253,15,253,147,2,11]))}catch{return!1}},Oe=async e=>{if(ot)return Promise.resolve();if(Me)throw new Error("multiple calls to 'initializeWebAssembly()' detected.");if(Qt)throw new Error("previous call to 'initializeWebAssembly()' failed.");Me=!0;let t=e.initTimeout,n=e.numThreads;if(e.simd!==!1){if(e.simd==="relaxed"){if(!Rn())throw new Error("Relaxed WebAssembly SIMD is not supported in the current environment.")}else if(!Cn())throw new Error("WebAssembly SIMD is not supported in the current environment.")}let o=Dn();n>1&&!o&&(typeof self<"u"&&!self.crossOriginIsolated&&console.warn("env.wasm.numThreads is set to "+n+", but this will not work unless you enable crossOriginIsolated mode. See https://web.dev/cross-origin-isolation-guide/ for more info."),console.warn("WebAssembly multi-threading is not supported in the current environment. Falling back to single-threading."),e.numThreads=n=1);let r=e.wasmPaths,i=typeof r=="string"?r:void 0,a=r?.mjs,s=a?.href??a,u=r?.wasm,f=u?.href??u,c=e.wasmBinary,[l,d]=await Kt(s,i,n>1),p=!1,w=[];if(t>0&&w.push(new Promise(b=>{setTimeout(()=>{p=!0,b()},t)})),w.push(new Promise((b,I)=>{let m={numThreads:n};if(c)m.wasmBinary=c;else if(f||i)m.locateFile=h=>f??i+h;else if(s&&s.indexOf("blob:")!==0)m.locateFile=h=>new URL(h,s).href;else if(l){let h=_e();h&&(m.locateFile=P=>h+P)}d(m).then(h=>{Me=!1,ot=!0,rt=h,b(),l&&URL.revokeObjectURL(l)},h=>{Me=!1,Qt=!0,I(h)})})),await Promise.race(w),p)throw new Error(`WebAssembly backend initializing failed due to timeout: ${t}ms`)},A=()=>{if(ot&&rt)return rt;throw new Error("WebAssembly is not initialized yet.")}});var F,pe,T,De=E(()=>{"use strict";K();F=(e,t)=>{let n=A(),o=n.lengthBytesUTF8(e)+1,r=n._malloc(o);return n.stringToUTF8(e,r,o),t.push(r),r},pe=(e,t,n,o)=>{if(typeof e=="object"&&e!==null){if(n.has(e))throw new Error("Circular reference in options");n.add(e)}Object.entries(e).forEach(([r,i])=>{let a=t?t+r:r;if(typeof i=="object")pe(i,a+".",n,o);else if(typeof i=="string"||typeof i=="number")o(a,i.toString());else if(typeof i=="boolean")o(a,i?"1":"0");else throw new Error(`Can't handle extra config type: ${typeof i}`)})},T=e=>{let t=A(),n=t.stackSave();try{let o=t.PTR_SIZE,r=t.stackAlloc(2*o);t._OrtGetLastError(r,r+o);let i=Number(t.getValue(r,o===4?"i32":"i64")),a=t.getValue(r+o,"*"),s=a?t.UTF8ToString(a):"";throw new Error(`${e} ERROR_CODE: ${i}, ERROR_MESSAGE: ${s}`)}finally{t.stackRestore(n)}}});var en,tn=E(()=>{"use strict";K();De();en=e=>{let t=A(),n=0,o=[],r=e||{};try{if(e?.logSeverityLevel===void 0)r.logSeverityLevel=2;else if(typeof e.logSeverityLevel!="number"||!Number.isInteger(e.logSeverityLevel)||e.logSeverityLevel<0||e.logSeverityLevel>4)throw new Error(`log serverity level is not valid: ${e.logSeverityLevel}`);if(e?.logVerbosityLevel===void 0)r.logVerbosityLevel=0;else if(typeof e.logVerbosityLevel!="number"||!Number.isInteger(e.logVerbosityLevel))throw new Error(`log verbosity level is not valid: ${e.logVerbosityLevel}`);e?.terminate===void 0&&(r.terminate=!1);let i=0;return e?.tag!==void 0&&(i=F(e.tag,o)),n=t._OrtCreateRunOptions(r.logSeverityLevel,r.logVerbosityLevel,!!r.terminate,i),n===0&&T("Can't create run options."),e?.extra!==void 0&&pe(e.extra,"",new WeakSet,(a,s)=>{let u=F(a,o),f=F(s,o);t._OrtAddRunConfigEntry(n,u,f)!==0&&T(`Can't set a run config entry: ${a} - ${s}.`)}),[n,o]}catch(i){throw n!==0&&t._OrtReleaseRunOptions(n),o.forEach(a=>t._free(a)),i}}});var Fn,kn,Nn,Ce,Wn,nn,rn=E(()=>{"use strict";K();De();Fn=e=>{switch(e){case"disabled":return 0;case"basic":return 1;case"extended":return 2;case"all":return 99;default:throw new Error(`unsupported graph optimization level: ${e}`)}},kn=e=>{switch(e){case"sequential":return 0;case"parallel":return 1;default:throw new Error(`unsupported execution mode: ${e}`)}},Nn=e=>{e.extra||(e.extra={}),e.extra.session||(e.extra.session={});let t=e.extra.session;t.use_ort_model_bytes_directly||(t.use_ort_model_bytes_directly="1"),e.executionProviders&&e.executionProviders.some(n=>(typeof n=="string"?n:n.name)==="webgpu")&&(e.enableMemPattern=!1)},Ce=(e,t,n,o)=>{let r=F(t,o),i=F(n,o);A()._OrtAddSessionConfigEntry(e,r,i)!==0&&T(`Can't set a session config entry: ${t} - ${n}.`)},Wn=async(e,t,n)=>{for(let o of t){let r=typeof o=="string"?o:o.name,i=[];switch(r){case"webnn":if(r="WEBNN",typeof o!="string"){let l=o?.deviceType;l&&Ce(e,"deviceType",l,n)}break;case"webgpu":if(r="JS",typeof o!="string"){let c=o;if(c?.preferredLayout){if(c.preferredLayout!=="NCHW"&&c.preferredLayout!=="NHWC")throw new Error(`preferredLayout must be either 'NCHW' or 'NHWC': ${c.preferredLayout}`);Ce(e,"preferredLayout",c.preferredLayout,n)}}break;case"wasm":case"cpu":continue;default:throw new Error(`not supported execution provider: ${r}`)}let a=F(r,n),s=i.length,u=0,f=0;if(s>0){u=A()._malloc(s*A().PTR_SIZE),n.push(u),f=A()._malloc(s*A().PTR_SIZE),n.push(f);for(let c=0;c<s;c++)A().setValue(u+c*A().PTR_SIZE,i[c][0],"*"),A().setValue(f+c*A().PTR_SIZE,i[c][1],"*")}await A()._OrtAppendExecutionProvider(e,a,u,f,s)!==0&&T(`Can't append execution provider: ${r}.`)}},nn=async e=>{let t=A(),n=0,o=[],r=e||{};Nn(r);try{let i=Fn(r.graphOptimizationLevel??"all"),a=kn(r.executionMode??"sequential"),s=typeof r.logId=="string"?F(r.logId,o):0,u=r.logSeverityLevel??2;if(!Number.isInteger(u)||u<0||u>4)throw new Error(`log serverity level is not valid: ${u}`);let f=r.logVerbosityLevel??0;if(!Number.isInteger(f)||f<0||f>4)throw new Error(`log verbosity level is not valid: ${f}`);let c=typeof r.optimizedModelFilePath=="string"?F(r.optimizedModelFilePath,o):0;if(n=t._OrtCreateSessionOptions(i,!!r.enableCpuMemArena,!!r.enableMemPattern,a,!!r.enableProfiling,0,s,u,f,c),n===0&&T("Can't create session options."),r.executionProviders&&await Wn(n,r.executionProviders,o),r.enableGraphCapture!==void 0){if(typeof r.enableGraphCapture!="boolean")throw new Error(`enableGraphCapture must be a boolean value: ${r.enableGraphCapture}`);Ce(n,"enableGraphCapture",r.enableGraphCapture.toString(),o)}if(r.freeDimensionOverrides)for(let[l,d]of Object.entries(r.freeDimensionOverrides)){if(typeof l!="string")throw new Error(`free dimension override name must be a string: ${l}`);if(typeof d!="number"||!Number.isInteger(d)||d<0)throw new Error(`free dimension override value must be a non-negative integer: ${d}`);let p=F(l,o);t._OrtAddFreeDimensionOverride(n,p,d)!==0&&T(`Can't set a free dimension override: ${l} - ${d}.`)}return r.extra!==void 0&&pe(r.extra,"",new WeakSet,(l,d)=>{Ce(n,l,d,o)}),[n,o]}catch(i){throw n!==0&&t._OrtReleaseSessionOptions(n)!==0&&T("Can't release session options."),o.forEach(a=>t._free(a)),i}}});var oe,Re,se,on,sn,Fe,ke,an,st=E(()=>{"use strict";oe=e=>{switch(e){case"int8":return 3;case"uint8":return 2;case"bool":return 9;case"int16":return 5;case"uint16":return 4;case"int32":return 6;case"uint32":return 12;case"float16":return 10;case"float32":return 1;case"float64":return 11;case"string":return 8;case"int64":return 7;case"uint64":return 13;case"int4":return 22;case"uint4":return 21;default:throw new Error(`unsupported data type: ${e}`)}},Re=e=>{switch(e){case 3:return"int8";case 2:return"uint8";case 9:return"bool";case 5:return"int16";case 4:return"uint16";case 6:return"int32";case 12:return"uint32";case 10:return"float16";case 1:return"float32";case 11:return"float64";case 8:return"string";case 7:return"int64";case 13:return"uint64";case 22:return"int4";case 21:return"uint4";default:throw new Error(`unsupported data type: ${e}`)}},se=(e,t)=>{let n=[-1,4,1,1,2,2,4,8,-1,1,2,8,4,8,-1,-1,-1,-1,-1,-1,-1,.5,.5][e],o=typeof t=="number"?t:t.reduce((r,i)=>r*i,1);return n>0?Math.ceil(o*n):void 0},on=e=>{switch(e){case"float16":return typeof Float16Array<"u"&&Float16Array.from?Float16Array:Uint16Array;case"float32":return Float32Array;case"uint8":return Uint8Array;case"int8":return Int8Array;case"uint16":return Uint16Array;case"int16":return Int16Array;case"int32":return Int32Array;case"bool":return Uint8Array;case"float64":return Float64Array;case"uint32":return Uint32Array;case"int64":return BigInt64Array;case"uint64":return BigUint64Array;default:throw new Error(`unsupported type: ${e}`)}},sn=e=>{switch(e){case"verbose":return 0;case"info":return 1;case"warning":return 2;case"error":return 3;case"fatal":return 4;default:throw new Error(`unsupported logging level: ${e}`)}},Fe=e=>e==="float32"||e==="float16"||e==="int32"||e==="int64"||e==="uint32"||e==="uint8"||e==="bool"||e==="uint4"||e==="int4",ke=e=>e==="float32"||e==="float16"||e==="int32"||e==="int64"||e==="uint32"||e==="uint64"||e==="int8"||e==="uint8"||e==="bool"||e==="uint4"||e==="int4",an=e=>{switch(e){case"none":return 0;case"cpu":return 1;case"cpu-pinned":return 2;case"texture":return 3;case"gpu-buffer":return 4;case"ml-tensor":return 5;default:throw new Error(`unsupported data location: ${e}`)}}});var me,at=E(()=>{"use strict";Se();me=async e=>{if(typeof e=="string")if(!1)try{let{readFile:t}=Ve("node:fs/promises");return new Uint8Array(await t(e))}catch(t){if(t.code==="ERR_FS_FILE_TOO_LARGE"){let{createReadStream:n}=Ve("node:fs"),o=n(e),r=[];for await(let i of o)r.push(i);return new Uint8Array(Buffer.concat(r))}throw t}else{let t=await fetch(e);if(!t.ok)throw new Error(`failed to load external data file: ${e}`);let n=t.headers.get("Content-Length"),o=n?parseInt(n,10):0;if(o<1073741824)return new Uint8Array(await t.arrayBuffer());{if(!t.body)throw new Error(`failed to load external data file: ${e}, no response body.`);let r=t.body.getReader(),i;try{i=new ArrayBuffer(o)}catch(s){if(s instanceof RangeError){let u=Math.ceil(o/65536);i=new WebAssembly.Memory({initial:u,maximum:u}).buffer}else throw s}let a=0;for(;;){let{done:s,value:u}=await r.read();if(s)break;let f=u.byteLength;new Uint8Array(i,a,f).set(u),a+=f}return new Uint8Array(i,0,o)}}else return e instanceof Blob?new Uint8Array(await e.arrayBuffer()):e instanceof Uint8Array?e:new Uint8Array(e)}});var Gn,Ie,Pe,ae,$n,un,le,Le,xe,fn,ve,Be,Ue,tt=E(()=>{"use strict";tn();rn();st();K();De();at();Gn=(e,t)=>{A()._OrtInit(e,t)!==0&&T("Can't initialize onnxruntime.")},Ie=async e=>{Gn(e.wasm.numThreads,sn(e.logLevel))},Pe=async(e,t)=>{A().asyncInit?.()},ae=new Map,$n=e=>{let t=A(),n=t.stackSave();try{let o=t.PTR_SIZE,r=t.stackAlloc(2*o);t._OrtGetInputOutputCount(e,r,r+o)!==0&&T("Can't get session input/output count.");let a=o===4?"i32":"i64";return[Number(t.getValue(r,a)),Number(t.getValue(r+o,a))]}finally{t.stackRestore(n)}},un=(e,t)=>{let n=A(),o=n.stackSave(),r=0;try{let i=n.PTR_SIZE,a=n.stackAlloc(2*i);n._OrtGetInputOutputMetadata(e,t,a,a+i)!==0&&T("Can't get session input/output metadata.");let u=Number(n.getValue(a,"*"));r=Number(n.getValue(a+i,"*"));let f=n.HEAP32[r/4];if(f===0)return[u,0];let c=n.HEAPU32[r/4+1],l=[];for(let d=0;d<c;d++){let p=Number(n.getValue(r+8+d*i,"*"));l.push(p!==0?n.UTF8ToString(p):Number(n.getValue(r+8+(d+c)*i,"*")))}return[u,f,l]}finally{n.stackRestore(o),r!==0&&n._OrtFree(r)}},le=e=>{let t=A(),n=t._malloc(e.byteLength);if(n===0)throw new Error(`Can't create a session. failed to allocate a buffer of size ${e.byteLength}.`);return t.HEAPU8.set(e,n),[n,e.byteLength]},Le=async(e,t)=>{let n,o,r=A();Array.isArray(e)?[n,o]=e:e.buffer===r.HEAPU8.buffer?[n,o]=[e.byteOffset,e.byteLength]:[n,o]=le(e);let i=0,a=0,s=0,u=[],f=[],c=[];try{if([a,u]=await nn(t),t?.externalData&&r.mountExternalData){let g=[];for(let S of t.externalData){let B=typeof S=="string"?S:S.path;g.push(me(typeof S=="string"?S:S.data).then(D=>{r.mountExternalData(B,D)}))}await Promise.all(g)}for(let g of t?.executionProviders??[])if((typeof g=="string"?g:g.name)==="webnn"){if(r.shouldTransferToMLTensor=!1,typeof g!="string"){let B=g,D=B?.context,_=B?.gpuDevice,te=B?.deviceType,fe=B?.powerPreference;D?r.currentContext=D:_?r.currentContext=await r.webnnCreateMLContext(_):r.currentContext=await r.webnnCreateMLContext({deviceType:te,powerPreference:fe})}else r.currentContext=await r.webnnCreateMLContext();break}i=await r._OrtCreateSession(n,o,a),r.webgpuOnCreateSession?.(i),i===0&&T("Can't create a session."),r.jsepOnCreateSession?.(),r.currentContext&&(r.webnnRegisterMLContext(i,r.currentContext),r.currentContext=void 0,r.shouldTransferToMLTensor=!0);let[l,d]=$n(i),p=!!t?.enableGraphCapture,w=[],b=[],I=[],m=[],h=[];for(let g=0;g<l;g++){let[S,B,D]=un(i,g);S===0&&T("Can't get an input name."),f.push(S);let _=r.UTF8ToString(S);w.push(_),I.push(B===0?{name:_,isTensor:!1}:{name:_,isTensor:!0,type:Re(B),shape:D})}for(let g=0;g<d;g++){let[S,B,D]=un(i,g+l);S===0&&T("Can't get an output name."),c.push(S);let _=r.UTF8ToString(S);b.push(_),m.push(B===0?{name:_,isTensor:!1}:{name:_,isTensor:!0,type:Re(B),shape:D})}return ae.set(i,[i,f,c,null,p,!1]),[i,w,b,I,m]}catch(l){throw f.forEach(d=>r._OrtFree(d)),c.forEach(d=>r._OrtFree(d)),s!==0&&r._OrtReleaseBinding(s)!==0&&T("Can't release IO binding."),i!==0&&r._OrtReleaseSession(i)!==0&&T("Can't release session."),l}finally{r._free(n),a!==0&&r._OrtReleaseSessionOptions(a)!==0&&T("Can't release session options."),u.forEach(l=>r._free(l)),r.unmountExternalData?.()}},xe=e=>{let t=A(),n=ae.get(e);if(!n)throw new Error(`cannot release session. invalid session id: ${e}`);let[o,r,i,a,s]=n;a&&(s&&t._OrtClearBoundOutputs(a.handle)!==0&&T("Can't clear bound outputs."),t._OrtReleaseBinding(a.handle)!==0&&T("Can't release IO binding.")),t.jsepOnReleaseSession?.(e),t.webnnOnReleaseSession?.(e),t.webgpuOnReleaseSession?.(e),r.forEach(u=>t._OrtFree(u)),i.forEach(u=>t._OrtFree(u)),t._OrtReleaseSession(o)!==0&&T("Can't release session."),ae.delete(e)},fn=async(e,t,n,o,r,i,a=!1)=>{if(!e){t.push(0);return}let s=A(),u=s.PTR_SIZE,f=e[0],c=e[1],l=e[3],d=l,p,w;if(f==="string"&&(l==="gpu-buffer"||l==="ml-tensor"))throw new Error("String tensor is not supported on GPU.");if(a&&l!=="gpu-buffer")throw new Error(`External buffer must be provided for input/output index ${i} when enableGraphCapture is true.`);if(l==="gpu-buffer"){let m=e[2].gpuBuffer;w=se(oe(f),c);{let h=s.jsepRegisterBuffer;if(!h)throw new Error('Tensor location "gpu-buffer" is not supported without using WebGPU.');p=h(o,i,m,w)}}else if(l==="ml-tensor"){let m=e[2].mlTensor;w=se(oe(f),c);let h=s.webnnRegisterMLTensor;if(!h)throw new Error('Tensor location "ml-tensor" is not supported without using WebNN.');p=h(o,m,oe(f),c)}else{let m=e[2];if(Array.isArray(m)){w=u*m.length,p=s._malloc(w),n.push(p);for(let h=0;h<m.length;h++){if(typeof m[h]!="string")throw new TypeError(`tensor data at index ${h} is not a string`);s.setValue(p+h*u,F(m[h],n),"*")}}else{let h=s.webnnIsGraphInput,P=s.webnnIsGraphOutput;if(f!=="string"&&h&&P){let g=s.UTF8ToString(r);if(h(o,g)||P(o,g)){let S=oe(f);w=se(S,c),d="ml-tensor";let B=s.webnnCreateTemporaryTensor,D=s.webnnUploadTensor;if(!B||!D)throw new Error('Tensor location "ml-tensor" is not supported without using WebNN.');let _=await B(o,S,c);D(_,new Uint8Array(m.buffer,m.byteOffset,m.byteLength)),p=_}else w=m.byteLength,p=s._malloc(w),n.push(p),s.HEAPU8.set(new Uint8Array(m.buffer,m.byteOffset,w),p)}else w=m.byteLength,p=s._malloc(w),n.push(p),s.HEAPU8.set(new Uint8Array(m.buffer,m.byteOffset,w),p)}}let b=s.stackSave(),I=s.stackAlloc(4*c.length);try{c.forEach((h,P)=>s.setValue(I+P*u,h,u===4?"i32":"i64"));let m=s._OrtCreateTensor(oe(f),p,w,I,c.length,an(d));m===0&&T(`Can't create tensor for input/output. session=${o}, index=${i}.`),t.push(m)}finally{s.stackRestore(b)}},ve=async(e,t,n,o,r,i)=>{let a=A(),s=a.PTR_SIZE,u=ae.get(e);if(!u)throw new Error(`cannot run inference. invalid session id: ${e}`);let f=u[0],c=u[1],l=u[2],d=u[3],p=u[4],w=u[5],b=t.length,I=o.length,m=0,h=[],P=[],g=[],S=[],B=a.stackSave(),D=a.stackAlloc(b*s),_=a.stackAlloc(b*s),te=a.stackAlloc(I*s),fe=a.stackAlloc(I*s);try{[m,h]=en(i);for(let y=0;y<b;y++)await fn(n[y],P,S,e,c[t[y]],t[y],p);for(let y=0;y<I;y++)await fn(r[y],g,S,e,l[o[y]],b+o[y],p);for(let y=0;y<b;y++)a.setValue(D+y*s,P[y],"*"),a.setValue(_+y*s,c[t[y]],"*");for(let y=0;y<I;y++)a.setValue(te+y*s,g[y],"*"),a.setValue(fe+y*s,l[o[y]],"*");a.jsepOnRunStart?.(f),a.webnnOnRunStart?.(f);let k;k=await a._OrtRun(f,_,D,b,fe,I,te,m),k!==0&&T("failed to call OrtRun().");let $=[],ct=[];for(let y=0;y<I;y++){let z=Number(a.getValue(te+y*s,"*"));if(z===g[y]){$.push(r[y]);continue}let dt=a.stackSave(),G=a.stackAlloc(4*s),ne=!1,x,M=0;try{a._OrtGetTensorData(z,G,G+s,G+2*s,G+3*s)!==0&&T(`Can't access output tensor data on index ${y}.`);let He=s===4?"i32":"i64",he=Number(a.getValue(G,He));M=a.getValue(G+s,"*");let lt=a.getValue(G+s*2,"*"),Sn=Number(a.getValue(G+s*3,He)),H=[];for(let v=0;v<Sn;v++)H.push(Number(a.getValue(lt+v*s,He)));a._OrtFree(lt)!==0&&T("Can't free memory for tensor dims.");let j=H.reduce((v,L)=>v*L,1);x=Re(he);let ce=d?.outputPreferredLocations[o[y]];if(x==="string"){if(ce==="gpu-buffer"||ce==="ml-tensor")throw new Error("String tensor is not supported on GPU.");let v=[];for(let L=0;L<j;L++){let V=a.getValue(M+L*s,"*"),ye=a.getValue(M+(L+1)*s,"*"),pt=L===j-1?void 0:ye-V;v.push(a.UTF8ToString(V,pt))}$.push([x,H,v,"cpu"])}else if(ce==="gpu-buffer"&&j>0){let v=a.jsepGetBuffer;if(!v)throw new Error('preferredLocation "gpu-buffer" is not supported without using WebGPU.');let L=v(M),V=se(he,j);if(V===void 0||!Fe(x))throw new Error(`Unsupported data type: ${x}`);ne=!0,$.push([x,H,{gpuBuffer:L,download:a.jsepCreateDownloader(L,V,x),dispose:()=>{a._OrtReleaseTensor(z)!==0&&T("Can't release tensor.")}},"gpu-buffer"])}else if(ce==="ml-tensor"&&j>0){let v=a.webnnEnsureTensor,L=a.webnnIsGraphInputOutputTypeSupported;if(!v||!L)throw new Error('preferredLocation "ml-tensor" is not supported without using WebNN.');if(se(he,j)===void 0||!ke(x))throw new Error(`Unsupported data type: ${x}`);if(!L(e,x,!1))throw new Error(`preferredLocation "ml-tensor" for ${x} output is not supported by current WebNN Context.`);let ye=await v(e,M,he,H,!1);ne=!0,$.push([x,H,{mlTensor:ye,download:a.webnnCreateMLTensorDownloader(M,x),dispose:()=>{a.webnnReleaseTensorId(M),a._OrtReleaseTensor(z)}},"ml-tensor"])}else if(ce==="ml-tensor-cpu-output"&&j>0){let v=a.webnnCreateMLTensorDownloader(M,x)(),L=$.length;ne=!0,ct.push((async()=>{let V=[L,await v];return a.webnnReleaseTensorId(M),a._OrtReleaseTensor(z),V})()),$.push([x,H,[],"cpu"])}else{let v=on(x),L=new v(j);new Uint8Array(L.buffer,L.byteOffset,L.byteLength).set(a.HEAPU8.subarray(M,M+L.byteLength)),$.push([x,H,L,"cpu"])}}finally{a.stackRestore(dt),x==="string"&&M&&a._free(M),ne||a._OrtReleaseTensor(z)}}d&&!p&&(a._OrtClearBoundOutputs(d.handle)!==0&&T("Can't clear bound outputs."),ae.set(e,[f,c,l,d,p,!1]));for(let[y,z]of await Promise.all(ct))$[y][2]=z;return $}finally{a.webnnOnRunEnd?.(f),a.stackRestore(B),P.forEach(k=>a._OrtReleaseTensor(k)),g.forEach(k=>a._OrtReleaseTensor(k)),S.forEach(k=>a._free(k)),m!==0&&a._OrtReleaseRunOptions(m),h.forEach(k=>a._free(k))}},Be=e=>{let t=A(),n=ae.get(e);if(!n)throw new Error("invalid session id");let o=n[0],r=t._OrtEndProfiling(o);r===0&&T("Can't get an profile file name."),t._OrtFree(r)},Ue=e=>{let t=[];for(let n of e){let o=n[2];!Array.isArray(o)&&"buffer"in o&&t.push(o.buffer)}return t}});var ee,W,we,We,Ge,Ne,it,ut,ie,ue,Hn,cn,dn,ln,pn,mn,wn,hn,ft=E(()=>{"use strict";X();tt();K();Ae();ee=()=>!!O.wasm.proxy&&typeof document<"u",we=!1,We=!1,Ge=!1,ut=new Map,ie=(e,t)=>{let n=ut.get(e);n?n.push(t):ut.set(e,[t])},ue=()=>{if(we||!We||Ge||!W)throw new Error("worker not ready")},Hn=e=>{switch(e.data.type){case"init-wasm":we=!1,e.data.err?(Ge=!0,it[1](e.data.err)):(We=!0,it[0]()),Ne&&(URL.revokeObjectURL(Ne),Ne=void 0);break;case"init-ep":case"copy-from":case"create":case"release":case"run":case"end-profiling":{let t=ut.get(e.data.type);e.data.err?t.shift()[1](e.data.err):t.shift()[0](e.data.out);break}default:}},cn=async()=>{if(!We){if(we)throw new Error("multiple calls to 'initWasm()' detected.");if(Ge)throw new Error("previous call to 'initWasm()' failed.");if(we=!0,ee())return new Promise((e,t)=>{W?.terminate(),Xt().then(([n,o])=>{try{W=o,W.onerror=i=>t(i),W.onmessage=Hn,it=[e,t];let r={type:"init-wasm",in:O};if(!r.in.wasm.wasmPaths&&n){let i=_e();i&&(r.in.wasm.wasmPaths=i)}W.postMessage(r),Ne=n}catch(r){t(r)}},t)});try{await Oe(O.wasm),await Ie(O),We=!0}catch(e){throw Ge=!0,e}finally{we=!1}}},dn=async e=>{if(ee())return ue(),new Promise((t,n)=>{ie("init-ep",[t,n]);let o={type:"init-ep",in:{epName:e,env:O}};W.postMessage(o)});await Pe(O,e)},ln=async e=>ee()?(ue(),new Promise((t,n)=>{ie("copy-from",[t,n]);let o={type:"copy-from",in:{buffer:e}};W.postMessage(o,[e.buffer])})):le(e),pn=async(e,t)=>{if(ee()){if(t?.preferredOutputLocation)throw new Error('session option "preferredOutputLocation" is not supported for proxy.');return ue(),new Promise((n,o)=>{ie("create",[n,o]);let r={type:"create",in:{model:e,options:{...t}}},i=[];e instanceof Uint8Array&&i.push(e.buffer),W.postMessage(r,i)})}else return Le(e,t)},mn=async e=>{if(ee())return ue(),new Promise((t,n)=>{ie("release",[t,n]);let o={type:"release",in:e};W.postMessage(o)});xe(e)},wn=async(e,t,n,o,r,i)=>{if(ee()){if(n.some(a=>a[3]!=="cpu"))throw new Error("input tensor on GPU is not supported for proxy.");if(r.some(a=>a))throw new Error("pre-allocated output tensor is not supported for proxy.");return ue(),new Promise((a,s)=>{ie("run",[a,s]);let u=n,f={type:"run",in:{sessionId:e,inputIndices:t,inputs:u,outputIndices:o,options:i}};W.postMessage(f,Ue(u))})}else return ve(e,t,n,o,r,i)},hn=async e=>{if(ee())return ue(),new Promise((t,n)=>{ie("end-profiling",[t,n]);let o={type:"end-profiling",in:e};W.postMessage(o)});Be(e)}});var yn,jn,$e,bn=E(()=>{"use strict";X();ft();st();Se();at();yn=(e,t)=>{switch(e.location){case"cpu":return[e.type,e.dims,e.data,"cpu"];case"gpu-buffer":return[e.type,e.dims,{gpuBuffer:e.gpuBuffer},"gpu-buffer"];case"ml-tensor":return[e.type,e.dims,{mlTensor:e.mlTensor},"ml-tensor"];default:throw new Error(`invalid data location: ${e.location} for ${t()}`)}},jn=e=>{switch(e[3]){case"cpu":return new N(e[0],e[2],e[1]);case"gpu-buffer":{let t=e[0];if(!Fe(t))throw new Error(`not supported data type: ${t} for deserializing GPU tensor`);let{gpuBuffer:n,download:o,dispose:r}=e[2];return N.fromGpuBuffer(n,{dataType:t,dims:e[1],download:o,dispose:r})}case"ml-tensor":{let t=e[0];if(!ke(t))throw new Error(`not supported data type: ${t} for deserializing MLTensor tensor`);let{mlTensor:n,download:o,dispose:r}=e[2];return N.fromMLTensor(n,{dataType:t,dims:e[1],download:o,dispose:r})}default:throw new Error(`invalid data location: ${e[3]}`)}},$e=class{async fetchModelAndCopyToWasmMemory(t){return ln(await me(t))}async loadModel(t,n){Y();let o;typeof t=="string"?o=await this.fetchModelAndCopyToWasmMemory(t):o=t,[this.sessionId,this.inputNames,this.outputNames,this.inputMetadata,this.outputMetadata]=await pn(o,n),q()}async dispose(){return mn(this.sessionId)}async run(t,n,o){Y();let r=[],i=[];Object.entries(t).forEach(d=>{let p=d[0],w=d[1],b=this.inputNames.indexOf(p);if(b===-1)throw new Error(`invalid input '${p}'`);r.push(w),i.push(b)});let a=[],s=[];Object.entries(n).forEach(d=>{let p=d[0],w=d[1],b=this.outputNames.indexOf(p);if(b===-1)throw new Error(`invalid output '${p}'`);a.push(w),s.push(b)});let u=r.map((d,p)=>yn(d,()=>`input "${this.inputNames[i[p]]}"`)),f=a.map((d,p)=>d?yn(d,()=>`output "${this.outputNames[s[p]]}"`):null),c=await wn(this.sessionId,i,u,s,f,o),l={};for(let d=0;d<c.length;d++)l[this.outputNames[s[d]]]=a[d]??jn(c[d]);return q(),l}startProfiling(){}endProfiling(){hn(this.sessionId)}}});var En={};be(En,{OnnxruntimeWebAssemblyBackend:()=>ze,initializeFlags:()=>gn,wasmBackend:()=>Vn});var gn,ze,Vn,Tn=E(()=>{"use strict";X();ft();bn();gn=()=>{(typeof O.wasm.initTimeout!="number"||O.wasm.initTimeout<0)&&(O.wasm.initTimeout=0);let e=O.wasm.simd;if(typeof e!="boolean"&&e!==void 0&&e!=="fixed"&&e!=="relaxed"&&(console.warn(`Property "env.wasm.simd" is set to unknown value "${e}". Reset it to \`false\` and ignore SIMD feature checking.`),O.wasm.simd=!1),typeof O.wasm.proxy!="boolean"&&(O.wasm.proxy=!1),typeof O.wasm.trace!="boolean"&&(O.wasm.trace=!1),typeof O.wasm.numThreads!="number"||!Number.isInteger(O.wasm.numThreads)||O.wasm.numThreads<=0)if(typeof self<"u"&&!self.crossOriginIsolated)O.wasm.numThreads=1;else{let t=typeof navigator>"u"?Ve("node:os").cpus().length:navigator.hardwareConcurrency;O.wasm.numThreads=Math.min(4,Math.ceil((t||1)/2))}},ze=class{async init(t){gn(),await cn(),await dn(t)}async createInferenceSessionHandler(t,n){let o=new $e;return await o.loadModel(t,n),o}},Vn=new ze});var qn={};be(qn,{InferenceSession:()=>Ft,TRACE:()=>Ke,TRACE_FUNC_BEGIN:()=>Y,TRACE_FUNC_END:()=>q,Tensor:()=>N,default:()=>Yn,env:()=>O,registerBackend:()=>re});X();X();X();var zt="1.22.0";var Yn=et;{let e=(Tn(),Ye(En)).wasmBackend;re("cpu",e,10),re("wasm",e,10)}Object.defineProperty(O.versions,"web",{value:zt,enumerable:!0});return Ye(qn);})();
typeof exports=="object"&&typeof module=="object"&&(module.exports=ort);


;return (typeof ort !== "undefined" && ort) || module.exports; }
const ort = __tasOrt.call(globalThis);
// ---- slices.js ----
/* TranslaterArtSup mobile — kế hoạch cắt lát ảnh dài + gộp khối OCR (thuần tính toán). Sao từ extension/slices.js. */
const TASSlices = (function () {
  'use strict';
  const MIN_GAP = 40;

  function planSlices(len, sliceH, overlap) {
    const out = [];
    let y = 0;
    for (;;) {
      const h = Math.min(sliceH, len - y);
      out.push({ y, h });
      if (y + h >= len) break;
      let ny = y + sliceH - overlap;
      if (len - ny < 400) ny = Math.max(0, len - sliceH);
      y = ny;
    }
    return out;
  }
  function mergeRanges(ranges) {
    const r = ranges.map((x) => [x[0], x[1]]).sort((p, q) => p[0] - q[0]);
    const out = [];
    for (const x of r) {
      const last = out[out.length - 1];
      if (last && x[0] <= last[1]) last[1] = Math.max(last[1], x[1]); else out.push(x);
    }
    return out;
  }
  function gaps(H, done) {
    const out = [];
    let y = 0;
    for (const [a, b] of mergeRanges(done)) {
      if (a - y >= MIN_GAP) out.push([y, a]);
      y = Math.max(y, b);
    }
    if (H - y >= MIN_GAP) out.push([y, H]);
    return out;
  }
  /** Lát CẦN dịch cho ảnh cao H; view=[y0,y1] (px nguồn) -> lát phủ vùng đang xem chạy trước, rồi gần -> xa. */
  function planWork(H, sliceH, overlap, done, view) {
    const slices = [];
    const mid = view ? (view[0] + view[1]) / 2 : -1;
    for (const [a, b] of gaps(H, done || [])) {
      const a2 = a > 0 ? Math.max(0, a - overlap) : 0;
      const b2 = b < H ? Math.min(H, b + overlap) : H;
      const len = b2 - a2;
      if (view && mid >= a2 && mid <= b2 && len > sliceH) {
        const vh = Math.min(sliceH, len);
        const vy = Math.max(a2, Math.min(b2 - vh, Math.round(mid - vh / 2)));
        slices.push({ y: vy, h: vh });
        if (vy - a2 > overlap + MIN_GAP) for (const s of planSlices(vy + overlap - a2, sliceH, overlap)) slices.push({ y: a2 + s.y, h: s.h });
        const rs = vy + vh - overlap;
        if (b2 - rs > overlap + MIN_GAP) for (const s of planSlices(b2 - rs, sliceH, overlap)) slices.push({ y: rs + s.y, h: s.h });
      } else {
        for (const s of planSlices(len, sliceH, overlap)) slices.push({ y: a2 + s.y, h: s.h });
      }
    }
    if (!view) return slices;
    const dist = (s) => (s.y <= mid && mid <= s.y + s.h ? -1 : (mid < s.y ? s.y - mid : mid - (s.y + s.h)));
    const first = slices.findIndex((s) => s.y <= mid && mid <= s.y + s.h);
    return slices.map((s, i) => ({ s, i, k: i === first ? -2 : dist(s) })).sort((p, q) => p.k - q.k || p.i - q.i).map((x) => x.s);
  }
  const areaOf = (b) => b.bbox[2] * b.bbox[3];
  /** Gộp khối của một lát vào `all` (chồng > 40% hoặc cùng chữ -> giữ bản lớn hơn). Khối bị thay mất `tr` nếu bản mới lớn hơn. */
  function mergeBlocks(all, blocks) {
    for (const nb of blocks) {
      const [x, y, w, h] = nb.bbox;
      let dup = -1;
      for (let i = 0; i < all.length; i++) {
        const [ox, oy, ow, oh] = all[i].bbox;
        const ix = Math.max(0, Math.min(ox + ow, x + w) - Math.max(ox, x));
        const iy = Math.max(0, Math.min(oy + oh, y + h) - Math.max(oy, y));
        if ((ix * iy) / Math.max(1, Math.min(ow * oh, w * h)) > 0.4 || (all[i].text && all[i].text === nb.text && iy > 0)) { dup = i; break; }
      }
      if (dup < 0) all.push(nb);
      else if (areaOf(nb) > areaOf(all[dup]) * 1.05) all[dup] = nb;
    }
    return all;
  }
  return { planSlices, mergeRanges, gaps, planWork, mergeBlocks };
})();

// ---- ocr.js ----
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

// ---- translate.js ----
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

// ---- core.js ----
/* TranslaterArtSup mobile — hạ tầng: GM wrapper, cài đặt, IndexedDB, tải model / dữ liệu từ CDN, OCR host (Web Worker -> luồng chính). */
const TAS_VERSION = '0.1.6';
const TAS_TEST = false;       // build.mjs --test đổi thành true (cho phép nguồn http://127.0.0.1 + móc kiểm thử)
const UPDATE_URL = 'https://raw.githubusercontent.com/DanhBoo/translaterartsup-public/main/userscript/translaterartsup.user.js';
// Repo công khai. Giữ @main (SHA commit của kho công khai khác kho riêng); file model/dữ liệu gắn thêm ?v=<phiên bản> để bust cache. Đổi tay: Cài đặt > Nâng cao > Nguồn (chỉ https://).
const CDN_BASE_DEFAULT = 'https://cdn.jsdelivr.net/gh/DanhBoo/translaterartsup-public@main/userscript/';
const ORT_BASE_DEFAULT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
const DATA_VERSION = 'd2';
const MODEL_VERSION = 'm1';
// SHA-256 của onnxruntime-web@1.22.0/dist/ort-wasm-simd-threaded.wasm: kiểm trước khi dùng (nguồn ortBase bị thay / mirror hỏng thì từ chối).
const ORT_WASM_SHA256 = '71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4';

// Không tự dịch các trang này (luôn áp dụng cho chế độ tự động; bấm nút tay vẫn dùng được). Danh sách riêng của người dùng nằm ở Settings.v.excludeSites.
const BUILTIN_EXCLUDE = ['mail.google.com', 'accounts.google.com', 'docs.google.com', 'drive.google.com', 'myaccount.google.com', '*.bank',
  'vietcombank.com.vn', 'techcombank.com.vn', 'mbbank.com.vn', 'tpb.vn', 'vpbank.com.vn', 'acb.com.vn', 'bidv.com.vn', 'vietinbank.vn',
  'momo.vn', 'zalopay.vn', 'paypal.com', 'stripe.com', 'outlook.live.com', 'outlook.office.com', 'outlook.office365.com', 'mail.yahoo.com',
  'proton.me', 'protonmail.com', 'web.whatsapp.com', 'messenger.com', 'discord.com', 'app.slack.com', 'web.telegram.org',
  'localhost', '*.local', '*.lan', '*.internal', '*.home.arpa'];
const isPrivateHost = (host) => {
  host = String(host || '').toLowerCase().replace(/^\[|\]$/g, '');
  if (host === '::1' || /^f[cd][0-9a-f]{2}:/.test(host) || /^fe80:/.test(host)) return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const a = +m[1], b = +m[2];
  return a === 10 || a === 127 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254) || a === 0;
};
/** Nguồn model/dữ liệu chỉ nhận https:// (bản test thêm http://127.0.0.1). Sai -> trả '' (dùng mặc định). */
function safeBase(b) {
  b = String(b || '').trim();
  if (/^https:\/\/[^\s/]+/i.test(b)) return b;
  if (TAS_TEST && /^http:\/\/127\.0\.0\.1(:\d+)?\//.test(b)) return b;
  return '';
}

const DEFAULTS = {
  source: 'auto',              // ngôn ngữ nguồn của chữ trang; 'auto' = tự phát hiện
  target: 'vi',
  engine: 'google',
  ocrLang: 'auto',
  webTranslate: true,          // tự dịch chữ trang không phải ngôn ngữ đích
  autoImages: false,           // tự dịch cả ảnh khi tự dịch (nặng: tải model ~25 MB lần đầu)
  imageMode: true,             // bấm nút = dịch cả ảnh truyện
  glossary: '',
  opacity: 0.96,
  maxSide: 1280,               // cạnh dài lớn nhất đưa vào bộ phát hiện chữ
  noWorker: false,             // true: chạy OCR trên luồng chính (khi Web Worker bị trang chặn)
  storeModels: false,          // true: lưu model vào IndexedDB của TRANG NÀY (mỗi trang một bản ~30 MB; mặc định dựa vào cache HTTP của trình duyệt)
  excludeBuiltin: true,        // false: tắt danh sách loại trừ có sẵn (chỉ để kiểm thử)
  cdnBase: '',
  ortBase: '',
  excludeSites: [],            // danh sách riêng của người dùng (thêm vào BUILTIN_EXCLUDE)
};

// ------------------------------------------------------------------ GM
const GMX = (() => {
  const g = typeof GM !== 'undefined' ? GM : null;
  const legacy = {
    xhr: typeof GM_xmlhttpRequest === 'function' ? GM_xmlhttpRequest : null,
    get: typeof GM_getValue === 'function' ? GM_getValue : null,
    set: typeof GM_setValue === 'function' ? GM_setValue : null,
  };
  const xhr = (g && typeof g.xmlHttpRequest === 'function') ? (d) => g.xmlHttpRequest(d) : legacy.xhr;
  return {
    xhr,
    async get(k, d) {
      try {
        if (g && g.getValue) return await g.getValue(k, d);
        if (legacy.get) return legacy.get(k, d);
      } catch (e) { /* rơi xuống localStorage */ }
      try { const v = localStorage.getItem('tas:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    async set(k, v) {
      try {
        if (g && g.setValue) return await g.setValue(k, v);
        if (legacy.set) return legacy.set(k, v);
      } catch (e) { /* rơi xuống localStorage */ }
      try { localStorage.setItem('tas:' + k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ }
    },
  };
})();

function parseHeaders(s) {
  const o = {};
  String(s || '').split(/\r?\n/).forEach((l) => { const i = l.indexOf(':'); if (i > 0) o[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim(); });
  return o;
}

const tagOf = (v) => Object.prototype.toString.call(v);
/** ArrayBuffer có thể đến từ "realm" khác (iOS Userscripts / Firefox Xray) -> không dùng instanceof. */
function toArrayBuffer(v) {
  if (!v || typeof v !== 'object') return null;
  const t = tagOf(v);
  if (t === '[object ArrayBuffer]') return v;
  if (ArrayBuffer.isView(v) || (typeof v.byteLength === 'number' && v.buffer && tagOf(v.buffer) === '[object ArrayBuffer]')) return v.buffer.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
  return null;
}
const isBlob = (v) => !!v && typeof v === 'object' && /^\[object (Blob|File)\]$/.test(tagOf(v));

/** Gọi mạng qua GM.xmlHttpRequest (bỏ qua CORS). rt: '' | 'arraybuffer' | 'blob'. Trả {status, text, response, type, headers, url}.
 *  Có đồng hồ canh riêng (timeout + 5 s): trình quản lý không gọi lại thì vẫn thoát, hàng đợi không treo. */
function gmHttp(o) {
  return new Promise((resolve, reject) => {
    let settled = false, req = null, wd = 0;
    const timeout = o.timeout || 30000;
    const fin = (fn, v) => { if (settled) return; settled = true; clearTimeout(wd); fn(v); };
    const abort = () => { try { if (req && typeof req.abort === 'function') req.abort(); } catch (e) { /* bỏ qua */ } };
    // Có onprogress (tải file lớn): đồng hồ canh theo TIẾN ĐỘ (đứng hình `timeout` ms mới huỷ), không phải tổng thời gian.
    const arm = () => { clearTimeout(wd); wd = setTimeout(() => { abort(); fin(reject, new Error('quá thời gian')); }, timeout + 5000); };
    arm();
    if (o.signal) {
      if (o.signal.aborted) { fin(reject, new Error('đã huỷ')); return; }
      o.signal.addEventListener('abort', () => { abort(); fin(reject, new Error('đã huỷ')); }, { once: true });
    }
    const done = (r) => {
      const headers = parseHeaders(r.responseHeaders);
      fin(resolve, { status: r.status, text: r.responseText, response: r.response, type: headers['content-type'] || '', headers, url: r.finalUrl || o.url });
    };
    const d = {
      method: o.method || 'GET', url: o.url, headers: o.headers || {}, data: o.data, timeout: o.onprogress ? 0 : timeout,
      responseType: o.rt || undefined, anonymous: !!o.anonymous,
      onload: done, onerror: () => fin(reject, new Error('lỗi mạng')), ontimeout: () => fin(reject, new Error('quá thời gian')),
      onabort: () => fin(reject, new Error('đã huỷ')),
    };
    if (o.onprogress) d.onprogress = (p) => { if (!settled) { arm(); o.onprogress(p.loaded, p.total || p.totalSize || 0); } };
    if (!GMX.xhr) {   // chạy ngoài trình quản lý userscript (test): fetch thẳng
      fetch(o.url, { method: d.method, headers: d.headers, body: d.data }).then(async (r) => {
        const rt = o.rt === 'arraybuffer' ? await r.arrayBuffer() : o.rt === 'blob' ? await r.blob() : null;
        const text = o.rt ? undefined : await r.text();
        fin(resolve, { status: r.status, text, response: rt === null ? text : rt, type: r.headers.get('content-type') || '', headers: {}, url: r.url });
      }, (e) => fin(reject, e));
      return;
    }
    try { req = GMX.xhr(d); } catch (e) { fin(reject, e); }
  });
}

// ------------------------------------------------------------------ cài đặt
const Settings = {
  v: Object.assign({}, DEFAULTS),
  listeners: [],
  async load() {
    const got = await GMX.get('settings', null);
    let s = {};
    try { s = typeof got === 'string' ? JSON.parse(got) : (got || {}); } catch (e) { s = {}; }
    this.v = Object.assign({}, DEFAULTS, s);
    if (!Array.isArray(this.v.excludeSites)) this.v.excludeSites = [];
    this.v.cdnBase = safeBase(this.v.cdnBase); this.v.ortBase = safeBase(this.v.ortBase);
    const op = Number(this.v.opacity);
    this.v.opacity = Number.isFinite(op) ? Math.min(1, Math.max(0.3, op)) : DEFAULTS.opacity;
    return this.v;
  },
  async save(patch) {
    const prev = this.v;
    patch = Object.assign({}, patch);
    if ('cdnBase' in patch) patch.cdnBase = safeBase(patch.cdnBase);
    if ('ortBase' in patch) patch.ortBase = safeBase(patch.ortBase);
    this.v = Object.assign({}, prev, patch);
    await GMX.set('settings', JSON.stringify(this.v));
    this.listeners.forEach((f) => { try { f(this.v, prev); } catch (e) { console.warn('[TAS]', e); } });
  },
  onChange(f) { this.listeners.push(f); },
  cdn() { const b = safeBase(this.v.cdnBase) || CDN_BASE_DEFAULT; return b.endsWith('/') ? b : b + '/'; },
  ort() { const b = safeBase(this.v.ortBase) || ORT_BASE_DEFAULT; return b.endsWith('/') ? b : b + '/'; },
};

/** Trang bị loại khỏi chế độ TỰ dịch: danh sách có sẵn (thư/ngân hàng/thanh toán/chat, IP nội bộ, .local...) + danh sách của người dùng. */
function autoExcluded(host) {
  const u = Settings.v.excludeSites;
  if (hostMatches(host, u)) return true;
  if (Settings.v.excludeBuiltin === false) return false;
  return isPrivateHost(host) || hostMatches(host, BUILTIN_EXCLUDE);
}
function hostMatches(host, list) {
  host = String(host || '').toLowerCase();
  return (list || []).some((raw) => {
    const e = String(raw || '').trim().toLowerCase();
    if (!e) return false;
    if (e.startsWith('*.')) return host.endsWith(e.slice(1)) || host === e.slice(2);
    return host === e || host.endsWith('.' + e);
  });
}

// ------------------------------------------------------------------ IndexedDB
const IDB = (() => {
  let p = null;
  const STORES = ['models', 'img', 'txt', 'data'];
  function open() {
    if (!p) {
      p = new Promise((res, rej) => {
        try {
          const r = indexedDB.open('tas-mobile', 2);
          let bt = 0;
          r.onupgradeneeded = () => {
            for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s);
            for (const s of ['img', 'txt']) { const os = r.transaction.objectStore(s); if (!os.indexNames.contains('ts')) os.createIndex('ts', 'ts'); }   // LRU: quét theo lần dùng cuối
          };
          r.onsuccess = () => { clearTimeout(bt); const db = r.result; db.onversionchange = () => { db.close(); p = null; }; res(db); };
          r.onerror = () => { clearTimeout(bt); rej(r.error); };
          r.onblocked = () => { bt = setTimeout(() => rej(new Error('IDB blocked')), 4000); };   // tab bản cũ còn giữ kết nối v1: chờ chút rồi bỏ
        } catch (e) { rej(e); }
      });
      p.catch(() => { p = null; });
    }
    return p;
  }
  const tx = (store, mode, fn) => open().then((db) => new Promise((res, rej) => {
    const t = db.transaction(store, mode);
    const out = fn(t.objectStore(store));
    t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  }));
  return {
    async get(s, k) { try { return await tx(s, 'readonly', (o) => o.get(k)); } catch (e) { return undefined; } },
    async set(s, k, v) { try { await tx(s, 'readwrite', (o) => o.put(v, k)); return true; } catch (e) { return false; } },
    async setMany(s, pairs) { try { await tx(s, 'readwrite', (o) => { for (const [k, v] of pairs) o.put(v, k); }); return true; } catch (e) { return false; } },
    async del(s, k) { try { await tx(s, 'readwrite', (o) => o.delete(k)); } catch (e) { /* bỏ qua */ } },
    async clear(s) { try { await tx(s, 'readwrite', (o) => o.clear()); } catch (e) { /* bỏ qua */ } },
    async count(s) { try { return await tx(s, 'readonly', (o) => o.count()); } catch (e) { return 0; } },
    /** Làm mới `ts` của mục vừa đọc (tối đa 1 lần / 6 giờ) để quét theo LRU thật; mục bản cũ (chuỗi trần) được nâng thành {t, ts}. */
    touch(s, k, v) {
      const now = Date.now(), ts = v && typeof v === 'object' && v.ts ? v.ts : 0;
      if (ts && now - ts < 6 * 3600e3) return;
      this.set(s, k, typeof v === 'string' ? { t: v, ts: now } : Object.assign({}, v, { ts: now }));
    },
    /** Giữ kho `s` dưới maxN mục và maxBytes (ước lượng từ mẫu 40 mục mới nhất): xoá mục lâu không dùng nhất (theo .ts) tới 80% hạn mức.
     *  Không giải mã cả kho: đếm + duyệt khoá của chỉ mục ts. Mục không có ts (bản cũ) bị xoá trước. */
    async sweep(s, maxN, maxBytes) {
      try {
        let removed = 0;
        const total = await tx(s, 'readonly', (o) => o.count());
        let n = await tx(s, 'readonly', (o) => o.index('ts').count());
        if (total > n) {
          await tx(s, 'readwrite', (o) => {
            const req = o.openCursor();
            req.onsuccess = () => { const c = req.result; if (!c) return; const v = c.value; if (!(v && typeof v === 'object' && v.ts)) { c.delete(); removed++; } c.continue(); };
          });
          n = await tx(s, 'readonly', (o) => o.index('ts').count());
        }
        const sizeOf = (v) => (v && v.t ? v.t.length * 2 + 40 : JSON.stringify(v || '').length * 2);
        let sum = 0, cnt = 0;
        await tx(s, 'readonly', (o) => {
          const req = o.index('ts').openCursor(null, 'prev');
          req.onsuccess = () => { const c = req.result; if (!c || cnt >= 40) return; sum += sizeOf(c.value); cnt++; c.continue(); };
        });
        const avg = cnt ? sum / cnt : 0;
        let keep = n;
        if (n > maxN) keep = Math.floor(maxN * 0.8);
        if (avg && n * avg > maxBytes) keep = Math.min(keep, Math.floor((maxBytes * 0.8) / avg));
        if (keep >= n) return removed;
        const kill = [];
        await tx(s, 'readonly', (o) => {
          const req = o.index('ts').openKeyCursor();
          req.onsuccess = () => { const c = req.result; if (!c || kill.length >= n - keep) return; kill.push(c.primaryKey); c.continue(); };
        });
        await tx(s, 'readwrite', (o) => { for (const k of kill) o.delete(k); });
        return removed + kill.length;
      } catch (e) { return 0; }
    },
    /** Kho models / data: xoá mục của phiên bản cũ (khoá bắt đầu bằng "<phiên bản>:"). */
    async sweepVersions() {
      let n = 0;
      for (const [s, ver] of [['data', DATA_VERSION], ['models', MODEL_VERSION]]) {
        try {
          const stale = [];
          await tx(s, 'readonly', (o) => {
            const req = o.openKeyCursor();
            req.onsuccess = () => { const c = req.result; if (!c) return; if (!String(c.key).startsWith(ver + ':')) stale.push(c.key); c.continue(); };
          });
          if (stale.length) { await tx(s, 'readwrite', (o) => { for (const k of stale) o.delete(k); }); n += stale.length; }
        } catch (e) { /* bỏ qua */ }
      }
      return n;
    },
  };
})();

function hash53(str) {   // cyrb53 — khoá ngắn cho bộ nhớ chữ
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

// ------------------------------------------------------------------ tải dữ liệu / model
const inflight = {};
const withV = (url, v) => url + (url.includes('?') ? '&' : '?') + 'v=' + v;

const hexOf = (words) => Array.from(words, (x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
/** SHA-256 của ArrayBuffer. crypto.subtle chỉ có ở trang https (secure context); trang http dùng bản JS, nhường luồng mỗi 1 MB. */
async function sha256Hex(buf) {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buf)), (b) => b.toString(16).padStart(2, '0')).join('');
  } catch (e) { /* rơi xuống bản JS */ }
  const P = []; for (let c = 2; P.length < 64; c++) { let ok = true; for (const q of P) { if (q * q > c) break; if (c % q === 0) { ok = false; break; } } if (ok) P.push(c); }
  const fr = (x) => Math.floor((x - Math.floor(x)) * 4294967296) >>> 0;
  const K = Uint32Array.from(P, (p) => fr(Math.cbrt(p)));
  const Hh = Uint32Array.from(P.slice(0, 8), (p) => fr(Math.sqrt(p)));
  const W = new Uint32Array(64);
  const rr = (x, n) => (x >>> n) | (x << (32 - n));
  const block = (u, o) => {
    for (let i = 0; i < 16; i++) W[i] = (u[o + 4 * i] << 24) | (u[o + 4 * i + 1] << 16) | (u[o + 4 * i + 2] << 8) | u[o + 4 * i + 3];
    for (let i = 16; i < 64; i++) {
      const a = W[i - 15], b = W[i - 2];
      W[i] = (W[i - 16] + (rr(a, 7) ^ rr(a, 18) ^ (a >>> 3)) + W[i - 7] + (rr(b, 17) ^ rr(b, 19) ^ (b >>> 10))) >>> 0;
    }
    let a = Hh[0], b = Hh[1], c = Hh[2], d = Hh[3], e = Hh[4], f = Hh[5], g = Hh[6], hh = Hh[7];
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) >>> 0;
      const t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    Hh[0] += a; Hh[1] += b; Hh[2] += c; Hh[3] += d; Hh[4] += e; Hh[5] += f; Hh[6] += g; Hh[7] += hh;
  };
  const u8 = new Uint8Array(buf), n = u8.length, full = n - (n % 64), r = n - full;
  for (let o = 0; o < full; o += 64) { block(u8, o); if (o && (o & 0xfffff) === 0) await new Promise((res) => setTimeout(res, 0)); }
  const tail = new Uint8Array(r + 9 <= 64 ? 64 : 128);
  tail.set(u8.subarray(full)); tail[r] = 0x80;
  const dv = new DataView(tail.buffer);
  dv.setUint32(tail.length - 8, Math.floor((n * 8) / 4294967296)); dv.setUint32(tail.length - 4, (n * 8) >>> 0);
  for (let o = 0; o < tail.length; o += 64) block(tail, o);
  return hexOf(Hh);
}

/** fetch thường (jsDelivr trả ACAO *): không cookie, không Referer, đọc dần để báo tiến độ, tự huỷ nếu đứng hình 30 s hoặc khi `signal` huỷ. */
async function fetchBuf(url, as, onprogress, signal) {
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  if (signal) { if (signal.aborted) throw new Error('đã huỷ'); signal.addEventListener('abort', () => { if (ac) ac.abort(); }, { once: true }); }
  let stall = 0;
  const arm = () => { clearTimeout(stall); stall = setTimeout(() => { if (ac) ac.abort(); }, 30000); };
  arm();
  try {
    const r = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ac ? ac.signal : undefined });
    if (r.status !== 200) throw new Error('HTTP ' + r.status);
    if (as === 'text') return await r.text();
    const total = Number(r.headers.get('content-length')) || 0;
    if (!r.body || !r.body.getReader || !onprogress) return await r.arrayBuffer();
    const rd = r.body.getReader();
    const parts = []; let got = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      parts.push(value); got += value.length; arm();
      onprogress(got, total);
    }
    const out = new Uint8Array(got); let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out.buffer;
  } finally { clearTimeout(stall); }
}

/** kind: 'models' | 'data'. as: 'buf' | 'text'. Trả ArrayBuffer / string. opt: {signal, sha256}.
 *  Thứ tự: IndexedDB của trang (data luôn; models chỉ khi bật "storeModels") -> fetch thường -> GM.xmlHttpRequest
 *  (fetch bị CSP connect-src của trang chặn / lỗi mạng -> tự sang GM, cho cả data/*.json). sha256: kiểm trước khi lưu / dùng. */
async function cachedGet(kind, name, url, as, onprogress, opt) {
  opt = opt || {};
  const signal = opt.signal;
  const key = (kind === 'models' ? MODEL_VERSION : DATA_VERSION) + ':' + name;
  const persist = kind !== 'models' || !!Settings.v.storeModels;
  if (persist) {
    const hit = await IDB.get(kind, key);
    if (hit !== undefined && hit !== null) return hit;
  }
  const fk = kind + key;
  if (inflight[fk]) return inflight[fk];
  const pr = (async () => {
    let v = null, lastErr = null;
    try { v = await fetchBuf(url, as, onprogress, signal); } catch (e) { lastErr = e; v = null; }
    if (signal && signal.aborted) throw new Error('đã huỷ');
    if (v === null || v === undefined) {
      const r = await gmHttp({ url, rt: as === 'buf' ? 'arraybuffer' : undefined, timeout: 60000, onprogress, anonymous: true, signal });
      if (r.status !== 200) throw new Error(`tải ${name}: HTTP ${r.status}${lastErr ? ' (fetch: ' + lastErr.message + ')' : ''}`);
      v = as === 'buf' ? r.response : r.text;
      if (as === 'buf') {
        const ab = toArrayBuffer(v);
        if (!ab) throw new Error(`tải ${name}: trình quản lý userscript không trả dữ liệu nhị phân`);
        v = ab;
      }
    }
    if (as === 'buf' && v.byteLength < 1000) throw new Error(`tải ${name}: file quá nhỏ (${v.byteLength} B)`);
    if (opt.sha256 && as === 'buf') {
      const got = await sha256Hex(v);
      if (got !== opt.sha256) throw new Error(`tải ${name}: mã SHA-256 không khớp (${got.slice(0, 12)}…) — nguồn bị thay đổi, từ chối dùng`);
    }
    if (signal && signal.aborted) throw new Error('đã huỷ');
    if (persist) await IDB.set(kind, key, v);
    return v;
  })();
  inflight[fk] = pr;
  const clear = () => { if (inflight[fk] === pr) delete inflight[fk]; };
  pr.then(clear, clear);
  if (signal) signal.addEventListener('abort', clear, { once: true });   // huỷ rồi nạp lại ngay: không dính lời hứa cũ
  return pr;
}

const loadData = (name) => cachedGet('data', name, withV(Settings.cdn() + 'data/' + name, DATA_VERSION), 'text').then((t) => JSON.parse(t));
const loadText = (name) => cachedGet('data', name, withV(Settings.cdn() + 'data/' + name, DATA_VERSION), 'text');

// ------------------------------------------------------------------ OCR host
// Web Worker chỉ là tối ưu (cuộn mượt hơn): dựng từ blob nên có thể bị CSP / trình quản lý chặn -> phải báo "hello" trong 4 s, không thì
// chuyển sang luồng chính (nhường luồng giữa các bước). onnxruntime-web đã nhúng glue (không import()), wasm đưa qua wasmBinary.
const WORKER_GLUE = `
postMessage({ hello: true });
self.addEventListener('unhandledrejection', (ev) => postMessage({ log: 'unhandledrejection ' + String(ev.reason && (ev.reason.stack || ev.reason)) }));
let eng = null, last = null;
onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.t === 'init') {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;
      ort.env.wasm.wasmBinary = new Uint8Array(m.wasm);
      eng = createOcrEngine(ort);
      await eng.init({ det: m.det });
      postMessage({ id: m.id, ok: true });
    } else if (m.t === 'rec') {
      await eng.addRec(m.name, m.buf, m.dict);
      postMessage({ id: m.id, ok: true });
    } else if (m.t === 'run') {
      if (!m.again) last = { rgba: new Uint8ClampedArray(m.rgba), w: m.w, h: m.h, lang: m.lang, hint: m.hint, maxSide: m.maxSide };
      const r = await eng.run(last);
      postMessage({ id: m.id, ok: true, r });
    }
  } catch (err) { postMessage({ id: m.id, ok: false, err: String((err && err.message) || err) }); }
};`;

const Ocr = (() => {
  let backend = null;        // {mode, call(t, payload, transfer)}
  let booting = null, gen = 0, ac = null, idleTimer = 0;
  const loaded = { ch: false, ko: false };
  let status = () => {};

  function mkWorker() {
    const src = __tasOrtFactory.toString() + '\n' + __tasOrt.toString() + '\nconst ort = __tasOrt.call(globalThis);\n' + createOcrEngine.toString() + '\n' + WORKER_GLUE;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const w = new Worker(url);
    const pending = new Map();
    let seq = 0, helloRes = null;
    const hello = new Promise((res) => { helloRes = res; });
    w.onmessage = (e) => {
      if (e.data && e.data.hello) { helloRes(true); return; }
      if (e.data && e.data.log) { console.warn('[TAS] worker:', e.data.log); return; }
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.ok) p.res(e.data); else p.rej(new Error(e.data.err));
    };
    w.onerror = (e) => { const err = new Error('worker: ' + (e.message || 'lỗi')); for (const p of pending.values()) p.rej(err); pending.clear(); helloRes(false); };
    const failAll = (msg) => { for (const p of pending.values()) p.rej(new Error(msg)); pending.clear(); helloRes(false); };
    return {
      mode: 'worker',
      alive: (ms) => Promise.race([hello, new Promise((r) => setTimeout(() => r(false), ms))]),
      call(t, payload, transfer) {
        return new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); w.postMessage(Object.assign({ t, id }, payload), transfer || []); });
      },
      kill() { try { w.terminate(); URL.revokeObjectURL(url); } catch (e) { /* bỏ qua */ } failAll('đã huỷ'); },
    };
  }

  function mkInline() {
    let eng = null, last = null;
    return {
      mode: 'main',
      async call(t, p) {
        if (t === 'init') {
          ort.env.wasm.numThreads = 1;
          ort.env.wasm.proxy = false;
          ort.env.wasm.wasmBinary = new Uint8Array(p.wasm);
          eng = createOcrEngine(ort);
          await eng.init({ det: p.det, yieldMain: true, mainMaxSide: p.mainMaxSide, tile: p.tile });
          return {};
        }
        if (t === 'rec') { await eng.addRec(p.name, p.buf, p.dict); return {}; }
        if (t === 'run') {
          if (!p.again) last = { rgba: new Uint8ClampedArray(p.rgba), w: p.w, h: p.h, lang: p.lang, hint: p.hint, maxSide: p.maxSide };
          return { r: await eng.run(last) };
        }
        throw new Error('lệnh lạ');
      },
    };
  }

  const pct = (label) => (l, t) => status(`${label}${t ? ' ' + Math.round((100 * l) / t) + '%' : ''}`);
  const abortErr = () => new Error('đã huỷ');
  const chk = (g) => { if (g !== gen) throw abortErr(); };

  async function boot(g, signal) {
    const base = Settings.cdn(), ob = Settings.ort();
    status('Tải bộ chạy OCR…');
    const wasmBuf = await cachedGet('models', 'ort-wasm-simd-threaded.wasm', ob + 'ort-wasm-simd-threaded.wasm', 'buf', pct('Tải bộ chạy OCR'), { signal, sha256: ORT_WASM_SHA256 });
    chk(g);
    status('Tải model phát hiện chữ…');
    const det = await cachedGet('models', 'det_ppocrv5_mobile.onnx', withV(base + 'models/det_ppocrv5_mobile.onnx', MODEL_VERSION), 'buf', pct('Tải model phát hiện chữ'), { signal });
    chk(g);
    let be = null;
    if (typeof Worker === 'function' && !Settings.v.noWorker) {
      try {
        be = mkWorker();
        if (!(await be.alive(4000))) throw new Error('worker không khởi động');
        chk(g);
        const w2 = wasmBuf.slice(0), d2 = det.slice(0);
        await Promise.race([be.call('init', { wasm: w2, det: d2 }, [w2, d2]), new Promise((_, rej) => setTimeout(() => rej(new Error('worker quá chậm')), 60000))]);
      } catch (e) {
        if (g !== gen) { if (be && be.kill) be.kill(); throw abortErr(); }
        console.warn('[TAS] OCR worker lỗi, chuyển sang luồng chính:', e && e.message);
        if (be && be.kill) be.kill();
        be = null;
      }
    }
    chk(g);
    if (!be) { be = mkInline(); await be.call('init', { wasm: wasmBuf, det, mainMaxSide: Settings.v.mainMaxSide, tile: Settings.v.mainTile }); }
    if (g !== gen) { if (be.kill) be.kill(); throw abortErr(); }
    backend = be;
    return be;
  }

  async function ensureRec(name, g, signal) {
    if (loaded[name]) return;
    const base = Settings.cdn();
    const lab = name === 'ko' ? 'Tải model đọc chữ Hàn' : 'Tải model đọc chữ Trung/Nhật/Anh';
    status(lab + '…');
    const [buf, dict] = await Promise.all([
      cachedGet('models', `rec_${name}_ppocrv5_mobile.onnx`, withV(`${base}models/rec_${name}_ppocrv5_mobile.onnx`, MODEL_VERSION), 'buf', pct(lab), { signal }),
      cachedGet('models', `dict_${name}_ppocrv5.txt`, withV(`${base}models/dict_${name}_ppocrv5.txt`, MODEL_VERSION), 'text', null, { signal }),
    ]);
    chk(g);
    const be = backend;
    await be.call('rec', { name, buf, dict }, be.mode === 'worker' ? [buf] : []);
    if (g === gen && be === backend) loaded[name] = true;
  }

  /** Bỏ bộ chạy OCR (kill worker / thả phiên ORT) -> lần dùng sau dựng lại. */
  function shutdown() {
    clearTimeout(idleTimer); idleTimer = 0;
    const be = backend;
    backend = null; booting = null; loaded.ch = loaded.ko = false;
    if (be && be.kill) be.kill();
  }
  const armIdle = () => { clearTimeout(idleTimer); idleTimer = setTimeout(shutdown, 90000); };   // 90 s không dùng: nhả bộ nhớ wasm

  return {
    setStatus(f) { status = f || (() => {}); },
    get mode() { return backend ? backend.mode : ''; },
    /** Huỷ việc đang tải model / khởi động / chờ kết quả (đã dừng dịch). kill: dừng luôn worker (dismiss) -> dựng lại khi cần. */
    abort(kill) {
      gen++;
      if (ac) { try { ac.abort(); } catch (e) { /* bỏ qua */ } ac = null; }
      booting = null; status = () => {};
      if (kill) shutdown();
    },
    shutdown,
    async ready(lang) {
      const g = gen;
      if (!ac && typeof AbortController === 'function') ac = new AbortController();
      const signal = ac ? ac.signal : undefined;
      if (!backend) { if (!booting) booting = boot(g, signal).catch((e) => { if (g === gen) booting = null; throw e; }); await booting; }
      chk(g);
      await ensureRec(lang === 'ko' ? 'ko' : 'ch', g, signal);
      status('');
    },
    /** rgba: Uint8ClampedArray (chuyển sang worker). lang: 'auto' | 'ko' | 'zh' | 'ja' | 'en';
     *  hint: 'ko' | 'ch' | '' — chỉ là gợi ý model thử trước, mỗi lát vẫn tự kiểm lại. Trả {blocks, used, avg, ms}. */
    async run(rgba, w, h, lang, maxSide, hint) {
      const g = gen;
      clearTimeout(idleTimer);
      try {
        await this.ready(lang === 'auto' ? (hint === 'ko' ? 'ko' : 'ch') : lang);
        const l2 = (lang === 'ko' || lang === 'auto' || lang === 'en') ? lang : 'zh';
        const buf = rgba.buffer;
        let again = false;
        for (let attempt = 0; attempt < 3; attempt++) {
          chk(g);
          const be = backend;
          if (!be) throw abortErr();
          const res = await be.call('run', again ? { again: true } : { rgba: buf, w, h, lang: l2, hint: hint || '', maxSide }, !again && be.mode === 'worker' ? [buf] : []);
          chk(g);
          if (res.r && res.r.need) { await ensureRec(res.r.need, g, ac ? ac.signal : undefined); status(''); again = true; continue; }
          return res.r;
        }
        throw new Error('OCR không ra kết quả');
      } finally { if (g === gen) armIdle(); }
    },
  };
})();

// ---- ui.js ----
/* TranslaterArtSup mobile — giao diện: nút nổi kéo được (shadow DOM kín), bảng cài đặt, thông báo. Không dùng innerHTML. */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
  return el;
}

const LANG_NAMES = [['vi', 'Tiếng Việt'], ['en', 'Tiếng Anh (English)'], ['zh-CN', 'Tiếng Trung giản thể (中文)'],
  ['zh-TW', 'Tiếng Trung phồn thể (中文)'], ['ja', 'Tiếng Nhật (日本語)'], ['ko', 'Tiếng Hàn (한국어)'], ['fr', 'Tiếng Pháp (Français)'],
  ['de', 'Tiếng Đức (Deutsch)'], ['es', 'Tiếng Tây Ban Nha (Español)'], ['ru', 'Tiếng Nga (Русский)'], ['th', 'Tiếng Thái (ไทย)'],
  ['id', 'Tiếng Indonesia'], ['pt', 'Tiếng Bồ Đào Nha (Português)'], ['it', 'Tiếng Ý (Italiano)']];

const UI_CSS = `
:host { all: initial; }
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.root { --bg: #fff; --fg: #1c1c1e; --mut: #6b7280; --line: rgba(0,0,0,.12); --acc: #2563eb; --card: #f3f4f6;
  --btn: rgba(255,255,255,.92); --btnfg: #1c1c1e;
  font: 14px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--fg); }
@media (prefers-color-scheme: dark) { .root { --bg: #1c1c1e; --fg: #f2f2f7; --mut: #9ca3af; --line: rgba(255,255,255,.16);
  --acc: #60a5fa; --card: #2c2c2e; --btn: rgba(44,44,46,.94); --btnfg: #f2f2f7; } }
.fab { position: fixed; z-index: 2147483647; width: var(--fs, 52px); height: var(--fs, 52px); border-radius: 14px; color: #fff;
  background: rgba(30,30,30,.55); box-shadow: 0 2px 8px rgba(0,0,0,.25), inset 0 0 0 1px rgba(255,255,255,.16), 0 0 0 1px rgba(0,0,0,.16);
  display: flex; align-items: center; justify-content: center; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; touch-action: none; cursor: pointer;
  opacity: 1; transition: opacity .35s, transform .15s; }
@supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .fab, .gear { background: rgba(30,30,30,.38); -webkit-backdrop-filter: blur(12px) saturate(140%); backdrop-filter: blur(12px) saturate(140%); } }
.fab.dim, .gear.dim { opacity: .45; }
.fab::before { content: ''; position: absolute; inset: 22%; border-radius: 50%; border: 2px solid rgba(255,255,255,.6); pointer-events: none; transition: box-shadow .25s; }
.fab .core { position: relative; width: 38%; height: 38%; border-radius: 50%; background: rgba(255,255,255,.85); color: rgba(20,20,22,.85);
  display: flex; align-items: center; justify-content: center; font: 700 10px/1 system-ui, -apple-system, sans-serif; pointer-events: none; overflow: hidden; }
.fab.translated::before { box-shadow: 0 0 10px 1px rgba(255,255,255,.55), inset 0 0 6px rgba(255,255,255,.35); }
.fab.working .core { width: 70%; height: 70%; background: transparent; color: #fff; font-size: 11px; }
.fab.working::before { border-color: rgba(255,255,255,.18); }
.fab.working::after { content: ''; position: absolute; inset: 3px; border-radius: 50%; border: 2px solid rgba(255,255,255,.95); border-top-color: transparent; border-right-color: transparent; animation: sp .9s linear infinite; pointer-events: none; }
.fab .dot { position: absolute; right: -2px; top: -2px; width: 11px; height: 11px; border-radius: 50%; background: #ef4444; box-shadow: 0 0 0 2px rgba(255,255,255,.9); display: none; pointer-events: none; }
.fab.error .dot { display: block; }
.fab.drag { transition: none; transform: scale(1.06); }
.fab.peeking::before { border-color: #fff; box-shadow: 0 0 12px 2px rgba(255,255,255,.8); }
@keyframes sp { to { transform: rotate(360deg); } }
.gear { position: fixed; z-index: 2147483647; width: 24px; height: 24px; border-radius: 8px; background: rgba(30,30,30,.55); color: #fff; font-size: 13px;
  display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(0,0,0,.25), inset 0 0 0 1px rgba(255,255,255,.16), 0 0 0 1px rgba(0,0,0,.16);
  opacity: 1; transition: opacity .35s; cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.toast { position: fixed; z-index: 2147483647; left: 50%; bottom: calc(18px + env(safe-area-inset-bottom)); transform: translateX(-50%); max-width: 88vw;
  background: rgba(20,20,22,.92); color: #fff; padding: 9px 14px; border-radius: 14px; font-size: 13px; text-align: center; pointer-events: none;
  box-shadow: 0 2px 12px rgba(0,0,0,.4); }
.scrim { position: fixed; inset: 0; z-index: 2147483647; background: rgba(0,0,0,.35); }
.dscrim { position: fixed; z-index: 2147483646; left: 0; right: 0; bottom: 0; height: 200px; pointer-events: none; opacity: 0; transition: opacity .18s;
  background: linear-gradient(to top, rgba(0,0,0,.45), rgba(0,0,0,0)); }
.dscrim.on { opacity: 1; }
.xt { position: fixed; z-index: 2147483646; width: 64px; height: 64px; border-radius: 50%; left: 50%; margin-left: -32px; bottom: calc(32px + env(safe-area-inset-bottom));
  display: flex; align-items: center; justify-content: center; font-size: 26px; color: #fff; background: rgba(28,28,30,.78); box-shadow: 0 2px 12px rgba(0,0,0,.4);
  pointer-events: none; opacity: 0; transform: scale(.7); transition: transform .15s, opacity .15s, background .15s; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.xt.on { opacity: 1; transform: scale(1); } .xt.on.near { transform: scale(1.3); background: rgba(220,38,38,.92); }
.toast.st { bottom: calc(66px + env(safe-area-inset-bottom)); }
.toast.act { pointer-events: auto; display: flex; gap: 14px; align-items: center; }
.toast.act button { all: unset; cursor: pointer; font-weight: 700; color: #93c5fd; padding: 4px 6px; }
.sheet { position: fixed; z-index: 2147483647; left: 0; right: 0; bottom: 0; max-height: 82vh; max-height: 82dvh; overflow-y: auto; -webkit-overflow-scrolling: touch;
  background: var(--bg); color: var(--fg); border-radius: 18px 18px 0 0; padding: 14px 16px calc(20px + env(safe-area-inset-bottom));
  box-shadow: 0 -4px 24px rgba(0,0,0,.35); max-width: 560px; margin: 0 auto; }
.sheet h2 { margin: 0 0 4px; font-size: 17px; }
.sheet .sub { color: var(--mut); font-size: 12px; margin-bottom: 10px; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid var(--line); }
.row .lbl { flex: 1; min-width: 0; } .lbl small { display: block; display: block; color: var(--mut); font-size: 12px; }
select, input[type=text], textarea { font: inherit; font-size: 16px; color: var(--fg); background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 7px 8px; max-width: 52%; }
textarea { width: 100%; max-width: 100%; min-height: 70px; } .block { display: block; padding: 10px 0; border-top: 1px solid var(--line); } .block .lbl { margin-bottom: 6px; }
input[type=range] { width: 46%; }
.sw { position: relative; width: 46px; height: 28px; flex: none; }
.sw input { opacity: 0; position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; }
.sw i { position: absolute; inset: 0; border-radius: 14px; background: var(--line); transition: background .2s; pointer-events: none; }
.sw i::after { content: ''; position: absolute; left: 3px; top: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; transition: transform .2s; box-shadow: 0 1px 3px rgba(0,0,0,.4); }
.sw input:checked + i { background: var(--acc); } .sw input:checked + i::after { transform: translateX(18px); }
.btns { display: flex; gap: 8px; flex-wrap: wrap; padding: 10px 0 2px; border-top: 1px solid var(--line); }
button.b { font: inherit; font-weight: 600; border: 0; border-radius: 12px; padding: 10px 14px; background: var(--card); color: var(--fg); }
button.b.pri { background: var(--acc); color: #fff; }
details { border-top: 1px solid var(--line); padding: 8px 0; } summary { font-weight: 600; color: var(--mut); }
.credits { font-size: 11.5px; color: var(--mut); line-height: 1.5; } .credits a { color: var(--acc); }
`;

const UI = (() => {
  let FS = 52, GS = 24, dimTimer = 0;
  let host = null, root = null, wrap = null, fab = null, core = null, gear = null, xt = null, dscrim = null, near = false, hidden = false, sheetEl = null, scrim = null, toastEl = null, toastTimer = 0, statusEl = null;
  const cb = { tap: () => {}, dismiss: () => {}, peek: () => {}, imagesNow: () => {}, clear: async () => '' };
  let pos = { side: 'r', y: 0.7 };
  const POS_KEY = 'pos:' + location.hostname;
  let state = 'idle';
  let info = { engine: '', ocr: '', mode: '' };

  function place() {
    const W = window.innerWidth, Hh = window.innerHeight, S = FS;
    const y = Math.min(Hh - S - 8, Math.max(8, pos.y * Hh));
    fab.style.top = y + 'px';
    fab.style.left = pos.side === 'l' ? '6px' : (W - S - 6) + 'px';
    gear.style.top = (y - 20) + 'px';
    gear.style.left = pos.side === 'l' ? '18px' : (W - GS - 18) + 'px';
  }

  function mount() {
    if (host) return;
    host = document.createElement('div');
    host.setAttribute('data-tas', 'ui');
    host.style.cssText = 'all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;';
    root = host.attachShadow({ mode: 'closed' });
    wrap = h('div', { class: 'root' });
    try { FS = window.matchMedia('(pointer: coarse)').matches ? 52 : 44; } catch (_) { FS = 52; }
    core = h('div', { class: 'core', text: '' });
    fab = h('div', { class: 'fab', role: 'button', 'aria-label': 'Dịch trang', style: `--fs:${FS}px` }, core, h('i', { class: 'dot' }));
    gear = h('div', { class: 'gear', role: 'button', 'aria-label': 'Cài đặt dịch', text: '⚙' });
    dscrim = h('div', { class: 'dscrim' });
    xt = h('div', { class: 'xt', role: 'button', 'aria-label': 'Ẩn nút dịch', text: '✕' });
    wrap.append(h('style', { text: UI_CSS }), dscrim, xt, fab, gear);
    root.append(wrap);
    (document.documentElement || document.body).append(host);
    place();
    window.addEventListener('resize', place);
    window.addEventListener('orientationchange', () => setTimeout(place, 300));
    bindDrag();
    for (const el of [fab, gear]) { el.addEventListener('pointerenter', () => undim()); el.addEventListener('pointerdown', () => undim()); el.addEventListener('pointerleave', () => undim()); }
    undim();
    gear.addEventListener('click', (e) => { e.stopPropagation(); openSheet(); });
    GMX.get(POS_KEY, null).then((p) => { if (p && (p.side === 'l' || p.side === 'r') && p.y > 0 && p.y < 1) { pos = p; place(); } });
  }

  /** Nút mờ dần (0.45) sau 3 s không chạm; chạm / rê chuột / kéo là rõ lại. */
  function undim() {
    if (!fab) return;
    fab.classList.remove('dim'); gear.classList.remove('dim');
    clearTimeout(dimTimer);
    dimTimer = setTimeout(() => { if (!sheetEl && !fab.classList.contains('drag') && !fab.classList.contains('peeking')) { fab.classList.add('dim'); gear.classList.add('dim'); } else undim(); }, 3000);
  }

  function bindDrag() {
    let sx = 0, sy = 0, ox = 0, oy = 0, moved = false, down = false, peeking = false, timer = 0, pid = -1;
    fab.addEventListener('pointerdown', (e) => {
      down = true; moved = false; peeking = false; pid = e.pointerId;
      sx = e.clientX; sy = e.clientY;
      const r = fab.getBoundingClientRect(); ox = r.left; oy = r.top;
      try { fab.setPointerCapture(pid); } catch (_) { /* bỏ qua */ }
      timer = setTimeout(() => { if (down && !moved) { peeking = true; fab.classList.add('peeking'); cb.peek(true); } }, 450);
      e.preventDefault();
    });
    fab.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) > 9) {
        moved = true; clearTimeout(timer); fab.classList.add('drag'); showX(true);
        if (peeking) { peeking = false; fab.classList.remove('peeking'); cb.peek(false); }   // đang giữ xem bản gốc mà kéo: trả bản dịch ngay
      }
      if (moved) {
        fab.style.left = (ox + dx) + 'px'; fab.style.top = (oy + dy) + 'px';
        gear.style.left = (ox + dx + (FS - GS) / 2) + 'px'; gear.style.top = (oy + dy - 20) + 'px';
        updateNear();
      }
    });
    const end = (e) => {
      if (!down) return;
      down = false; clearTimeout(timer);
      try { fab.releasePointerCapture(pid); } catch (_) { /* bỏ qua */ }
      fab.classList.remove('drag');
      const wasPeek = peeking;
      if (peeking) { peeking = false; fab.classList.remove('peeking'); cb.peek(false); }   // luôn tắt peek TRƯỚC khi ẩn / lưu vị trí (H-A)
      const hit = moved && near && e.type === 'pointerup';
      showX(false);
      if (hit) { cb.dismiss(); return; }
      if (moved && e.type === 'pointerup') {
        const r = fab.getBoundingClientRect();
        pos = { side: r.left + FS / 2 < window.innerWidth / 2 ? 'l' : 'r', y: Math.min(0.95, Math.max(0.03, r.top / window.innerHeight)) };
        place(); GMX.set(POS_KEY, pos);
      } else if (wasPeek) { /* thả sau khi giữ: chỉ xem bản gốc, không phải bấm */ }
      else if (!moved && e.type === 'pointerup') cb.tap();
      else place();
    };
    fab.addEventListener('pointerup', end);
    fab.addEventListener('pointercancel', end);
    fab.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  function showX(on) {
    if (!xt) return;
    xt.classList.toggle('on', on); dscrim.classList.toggle('on', on);
    if (!on) { near = false; xt.classList.remove('near'); }
  }
  function updateNear() {
    const a = fab.getBoundingClientRect(), b = xt.getBoundingClientRect();
    const n = Math.hypot(a.left + a.width / 2 - (b.left + b.width / 2), a.top + a.height / 2 - (b.top + b.height / 2)) <= 70;
    if (n === near) return;
    near = n; xt.classList.toggle('near', n);
    if (n) { try { if (navigator.vibrate) navigator.vibrate(15); } catch (_) { /* bỏ qua */ } }
  }
  /** Ẩn / hiện nút + bánh răng (sau khi kéo vào ⓧ). */
  function setHidden(v) {
    hidden = !!v;
    if (hidden) status('');
    if (!fab) return;
    fab.style.display = gear.style.display = hidden ? 'none' : '';
    if (!hidden) place();
  }
  function toastAction(msg, label, onAction, ms) {
    toast(msg, ms);
    if (!toastEl) return;
    toastEl.classList.add('act');
    const b = h('button', { text: label });
    b.addEventListener('click', (e) => { e.stopPropagation(); toast('', 1); onAction(); });
    toastEl.append(b);
  }

  function setState(s, label) {
    state = s;
    if (!fab) return;
    fab.classList.remove('working', 'translated', 'error');
    if (s !== 'idle') fab.classList.add(s);
    core.textContent = label || (s === 'translated' ? 'Vi' : '');
    undim();
  }
  function setTitle(t) { if (fab) fab.title = t; }

  function toast(msg, ms) {
    if (!wrap) return;
    if (toastEl) toastEl.remove();
    clearTimeout(toastTimer);
    if (!msg) { toastEl = null; return; }
    toastEl = h('div', { class: 'toast', text: msg });
    wrap.append(toastEl);
    if (ms !== 0) toastTimer = setTimeout(() => { if (toastEl) toastEl.remove(); toastEl = null; }, ms || 3200);
  }

  /** Dòng tiến độ (tải model...) ở khe riêng, KHÔNG đè thông báo / nút Hoàn tác. msg rỗng = xoá. */
  function status(msg) {
    if (!wrap) return;
    if (!msg) { if (statusEl) statusEl.remove(); statusEl = null; return; }
    if (hidden) return;                       // nút đang ẩn: không hiện tiến độ
    if (!statusEl) { statusEl = h('div', { class: 'toast st' }); wrap.append(statusEl); }
    statusEl.textContent = msg;
  }

  function closeSheet() { if (sheetEl) { sheetEl.remove(); scrim.remove(); sheetEl = scrim = null; } }

  function sw(key, label, sub) {
    const inp = h('input', { type: 'checkbox' });
    inp.checked = !!Settings.v[key];
    inp.addEventListener('change', () => Settings.save({ [key]: inp.checked }));
    return h('div', { class: 'row' }, h('div', { class: 'lbl' }, label, sub && h('small', { text: sub })), h('label', { class: 'sw' }, inp, h('i')));
  }
  function sel(key, label, opts, sub) {
    const s = h('select', {}, opts.map(([v, t]) => h('option', { value: v, text: t })));
    s.value = String(Settings.v[key]);
    s.addEventListener('change', () => Settings.save({ [key]: key === 'maxSide' ? Number(s.value) : s.value }));
    return h('div', { class: 'row' }, h('div', { class: 'lbl' }, label, sub && h('small', { text: sub })), s);
  }

  function openSheet() {
    if (sheetEl) { closeSheet(); return; }
    scrim = h('div', { class: 'scrim', onclick: closeSheet });
    const op = h('input', { type: 'range', min: '0.3', max: '1', step: '0.02' });
    op.value = String(Settings.v.opacity);
    op.addEventListener('input', () => Settings.save({ opacity: Number(op.value) }));
    const ex = h('textarea', { spellcheck: 'false' });
    ex.value = (Settings.v.excludeSites || []).join('\n');
    ex.addEventListener('change', () => Settings.save({ excludeSites: ex.value.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean) }));
    const cdn = h('input', { type: 'text', placeholder: CDN_BASE_DEFAULT, style: 'max-width:100%;width:100%' });
    cdn.value = Settings.v.cdnBase || '';
    cdn.addEventListener('change', async () => {
      const v = cdn.value.trim();
      if (v && !safeBase(v)) { cdn.value = ''; toast('Nguồn chỉ nhận địa chỉ https://', 3500); }
      await Settings.save({ cdnBase: v });
    });
    const clearBtn = h('button', { class: 'b', text: 'Xoá bộ nhớ dịch' });
    clearBtn.addEventListener('click', async () => { clearBtn.textContent = 'Đang xoá…'; clearBtn.textContent = await cb.clear(); });
    const updBtn = h('button', { class: 'b', text: 'Kiểm tra cập nhật' });
    updBtn.addEventListener('click', async () => {
      if (updBtn.dataset.url) { window.open(updBtn.dataset.url, '_blank'); return; }
      updBtn.textContent = 'Đang kiểm…';
      try {
        const r = await gmHttp({ url: UPDATE_URL + '?t=' + Date.now(), timeout: 15000 });
        const m = /@version\s+([\d.]+)/.exec(r.text || '');
        const newer = m && m[1].split('.').map(Number).reduce((acc, n, i) => acc || Math.sign(n - (TAS_VERSION.split('.').map(Number)[i] || 0)), 0) > 0;
        if (newer) { updBtn.dataset.url = UPDATE_URL; updBtn.textContent = `Có bản ${m[1]} — bấm để cập nhật`; updBtn.classList.add('pri'); }
        else updBtn.textContent = `Đã là bản mới nhất (v${TAS_VERSION})`;
      } catch (e) { updBtn.textContent = 'Không kiểm được — thử lại'; }
    });
    const imgBtn = h('button', { class: 'b pri', text: 'Dịch ảnh truyện trên trang này' });
    imgBtn.addEventListener('click', () => { closeSheet(); cb.imagesNow(); });
    sheetEl = h('div', { class: 'sheet' },
      h('h2', { text: 'Dịch trang — TranslaterArtSup' }),
      h('div', { class: 'sub', text: `v${TAS_VERSION} · ${info.mode ? 'OCR: ' + info.mode : 'OCR chưa nạp'}${info.engine ? ' · ' + info.engine : ''}` }),
      sel('source', 'Dịch từ', [['auto', 'Tự phát hiện ngôn ngữ'], ...LANG_NAMES]),
      sel('target', 'Dịch sang', LANG_NAMES),
      sw('webTranslate', 'Dịch web', 'Tự dịch chữ trang khi không phải ngôn ngữ đích'),
      sw('imageMode', 'Dịch cả ảnh truyện khi bấm nút', 'Đọc chữ trong ảnh bằng OCR ngay trên điện thoại'),
      sw('autoImages', 'Tự dịch cả ảnh khi tự dịch', 'Tốn pin và ~30 MB tải lần đầu cho mỗi trang web'),
      sel('engine', 'Máy dịch', [['google', 'Google Dịch'], ['microsoft', 'Microsoft (Edge)']]),
      sel('ocrLang', 'Ngôn ngữ chữ trong ảnh', [['auto', 'Tự nhận diện'], ['ja', 'Nhật'], ['zh', 'Trung'], ['ko', 'Hàn'], ['en', 'Anh']]),
      sel('glossary', 'Bộ thuật ngữ', [['', 'Không'], ['tien-hiep', 'Tiên hiệp'], ['murim', 'Võ lâm (Hàn)']], 'Tên riêng Trung tự đổi sang Hán-Việt'),
      sel('maxSide', 'Chất lượng OCR', [['960', 'Nhanh (960 px)'], ['1280', 'Cân bằng (1280 px)'], ['1600', 'Chính xác (1600 px)']]),
      h('div', { class: 'row' }, h('div', { class: 'lbl', text: 'Độ đục khung dịch' }), op),
      h('div', { class: 'block' }, h('div', { class: 'lbl' }, 'Không tự dịch các trang', h('small', { text: 'Thêm vào danh sách có sẵn (thư, ngân hàng, thanh toán, chat, IP nội bộ, .local). Mỗi dòng một tên miền. Bấm nút tay vẫn dùng được.' })), ex),
      h('div', { class: 'btns' }, imgBtn, clearBtn, updBtn),
      h('details', {}, h('summary', { text: 'Nâng cao' }),
        sw('storeModels', 'Lưu model trong trang này', 'Dùng offline, nhưng mỗi trang web giữ một bản ~30 MB. Tắt: dựa vào bộ nhớ đệm của trình duyệt'),
        sw('noWorker', 'OCR trên luồng chính', 'Tự chuyển khi trang chặn Web Worker (OCR nhường luồng từng bước)'),
        h('div', { class: 'block' }, h('div', { class: 'lbl' }, 'Nguồn model & dữ liệu', h('small', { text: 'Thư mục chứa models/ và data/ (mặc định jsDelivr từ kho GitHub). Đổi rồi tải lại trang.' })), cdn)),
      h('details', {}, h('summary', { text: 'Ghi công & quyền riêng tư' }),
        h('div', { class: 'credits' },
          h('p', { text: 'OCR chạy ngay trên máy bạn (onnxruntime-web, MIT; model PP-OCRv5 của PaddleOCR, Apache-2.0). Ảnh không bị gửi đi để đọc chữ.' }),
          h('p', { text: 'Chữ đã đọc / chữ trên trang được gửi tới Google Dịch hoặc Microsoft (Edge) để dịch. Không có máy chủ riêng.' }),
          h('p', { text: 'Dữ liệu: hanviet-pinyin-wordlist (MIT), Wiktionary qua kaikki.org (CC BY-SA 4.0), CC-CEDICT (CC BY-SA 4.0), Unihan (Unicode License) — dữ liệu phái sinh dùng lại theo CC BY-SA 4.0.' }))),
    );
    wrap.append(scrim, sheetEl);
  }

  return {
    mount, setState, setTitle, toast, status, toastAction, setHidden, openSheet, closeSheet,
    on(o) { Object.assign(cb, o); },
    setInfo(i) { Object.assign(info, i); },
    get state() { return state; },
    get host() { return host; },
    el() { return { fab, core, gear, xt, get toastEl() { return toastEl; }, get statusEl() { return statusEl; } }; },
    get hidden() { return hidden; },
  };
})();

// ---- main.js ----
/* TranslaterArtSup mobile — dịch chữ trên trang, dịch ảnh truyện (OCR trong trình duyệt), điều khiển. */
const SK_NOSPACE = new Set(['zh', 'zh-CN', 'zh-TW', 'ja']);
const RE_LETTER = /\p{L}/u;
const RE_CJK = /[぀-ヿ㐀-鿿가-힯豈-﫿]/;
const RE_VI = /[ơưđĩũạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'CODE', 'PRE', 'KBD', 'SAMP', 'VAR', 'SVG', 'MATH',
  'IFRAME', 'OBJECT', 'TEMPLATE', 'CANVAS', 'VIDEO', 'AUDIO']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Dịch chữ: không cookie (anonymous) để Google/Microsoft không gắn chữ với tài khoản đang đăng nhập; không gửi Referer.
const Tr = createTranslator({ http: (o) => gmHttp(Object.assign({ anonymous: true }, o)), loadData, loadText });

// ===================================================================== bộ nhớ dịch chữ
const MEM_MAX = 6000;
const TCache = {
  mem: new Map(),
  key(t) { const s = Settings.v; return hash53(`${s.engine}|${s.target}|${s.glossary}|${t}`); },
  async get(texts) {
    const out = new Array(texts.length);
    await Promise.all(texts.map(async (t, i) => {
      const k = this.key(t);
      let v = this.mem.get(k);
      if (v === undefined) {
        const r = await IDB.get('txt', k);
        v = typeof r === 'string' ? r : (r && typeof r.t === 'string' ? r.t : undefined);   // bản cũ lưu chuỗi trần
        if (v !== undefined) { this.memSet(k, v); IDB.touch('txt', k, r); }   // LRU thật: lần dùng cuối
      }
      out[i] = v;
    }));
    return out;
  },
  memSet(k, v) {
    this.mem.delete(k); this.mem.set(k, v);                         // LRU: mục mới ở cuối
    while (this.mem.size > MEM_MAX) this.mem.delete(this.mem.keys().next().value);
  },
  put(pairs) {
    const rows = [], ts = Date.now();
    for (const [t, tr] of pairs) { const k = this.key(t); this.memSet(k, tr); rows.push([k, { t: tr, ts }]); }
    return IDB.setMany('txt', rows);
  },
  clearMem() { this.mem.clear(); },
};

function trOpts(extra) {
  const s = Settings.v;
  return Object.assign({ target: s.target, engine: s.engine, glossary: s.glossary, source: s.source || 'auto', autoNames: true }, extra || {});
}

// ===================================================================== chữ trên trang
const TextTr = (() => {
  const entries = new Map();          // node -> {original, translated, parent}
  let attempted = new WeakSet();
  let fonts = new Map();
  let mo = null;
  let pend = new Set();
  let flushTimer = 0;
  let epoch = 0;
  let running = false;
  let backoff = 0;
  let active = false;
  let peeking = false;
  let queued = new Set(), wantFull = false, retryTimer = 0, retryPass = 0, failed = 0;   // failed: số nút chữ của lô lỗi chưa dịch lại được
  const blockCache = new WeakMap();
  const hiddenBy = new Map();         // phần tử cha đang ẩn/không có khung -> các node chữ chờ hiện (IntersectionObserver, không quét định kỳ)
  const hideCount = new WeakMap();
  let io = null, moreTimer = 0;
  const churn = new WeakMap();
  const own = (n) => { const e = entries.get(n); return !!e && n.data === e.translated; };

  function skipEl(el, cache) {
    for (let n = el; n; n = n.parentElement) {
      if (cache.has(n)) return cache.get(n);
      if (n === UI.host) return true;
      if (SKIP_TAGS.has(String(n.tagName).toUpperCase()) || n.isContentEditable) return true;
      if (n.getAttribute && (n.getAttribute('translate') === 'no' || n.classList.contains('notranslate'))) return true;
      if (n.tagName === 'BODY') break;
    }
    return false;
  }

  function watchHidden(n, parent) {
    if (!io) return;
    const c = (hideCount.get(n) || 0) + 1; hideCount.set(n, c);
    if (c > 3) return;
    let set = hiddenBy.get(parent);
    if (!set) { set = new Set(); hiddenBy.set(parent, set); io.observe(parent); }
    if (set.size < 60) set.add(n);
  }
  function onIntersect(entries) {
    let any = false;
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const set = hiddenBy.get(e.target);
      if (!set) continue;
      hiddenBy.delete(e.target); io.unobserve(e.target);
      for (const n of set) if (n.isConnected && !own(n) && pend.size < 300) { pend.add(n); any = true; }
    }
    if (any) schedFlush();
  }

  function collect(roots, max) {
    const H = window.innerHeight;
    const range = document.createRange();
    const out = [];
    const cache = new Map();
    const tgt = Settings.v.target;
    const visit = (n) => {
      if (attempted.has(n) || own(n)) return;
      const raw = n.data;
      const text = raw.trim();
      if ((text.length < 2 && !RE_CJK.test(text)) || !RE_LETTER.test(text)) return;
      if (tgt === 'vi' && RE_VI.test(text) && !RE_CJK.test(text)) return;
      const parent = n.parentElement;
      if (!parent) return;
      let sk = cache.get(parent);
      if (sk === undefined) { sk = skipEl(parent, cache); cache.set(parent, sk); }
      if (sk) return;
      range.selectNodeContents(n);
      const rs = range.getClientRects();
      if (!rs.length) { watchHidden(n, parent); return; }
      const r = rs[0];
      if (r.width <= 0 || r.height <= 0) { watchHidden(n, parent); return; }
      const cs = getComputedStyle(parent);
      if (cs.visibility === 'hidden' || cs.display === 'none') { watchHidden(n, parent); return; }
      const lead = raw.match(/^\s*/)[0];
      const mid = r.top + r.height / 2;
      const dist = mid < 0 ? -mid * 1.6 : (mid > H ? mid - H : 0);   // gần khung nhìn trước; phía trên xa hơn một chút
      out.push({ node: n, original: raw, text, lead, trail: raw.slice(lead.length + text.length), dist });
    };
    const walk = (root) => {
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n && out.length < max; n = w.nextNode()) visit(n);
    };
    for (const r of roots) {
      if (out.length >= max) break;
      if (!r.isConnected) continue;
      if (r.nodeType === 3) visit(r); else if (r.nodeType === 1 && r !== UI.host) walk(r);
    }
    out.sort((a, b) => a.dist - b.dist);
    return out;
  }

  function blockOf(el) {
    let n = el;
    while (n && n !== document.body) {
      if (blockCache.has(n)) return blockCache.get(n);
      const d = getComputedStyle(n).display;
      if (!d.startsWith('inline') && d !== 'contents') break;
      n = n.parentElement;
    }
    const b = n || document.body;
    blockCache.set(el, b);
    return b;
  }
  function neighbourChar(node, dir) {
    const block = blockOf(node.parentElement);
    const w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    w.currentNode = node;
    for (let k = 0; k < 4; k++) {
      const m = dir < 0 ? w.previousNode() : w.nextNode();
      if (!m) return '';
      if (!m.data.length) continue;
      if (blockOf(m.parentElement) !== block) return '';
      return dir < 0 ? m.data[m.data.length - 1] : m.data[0];
    }
    return '';
  }
  function spacing(it, tr) {
    let { lead, trail } = it;
    if (SK_NOSPACE.has(Settings.v.target) || !RE_CJK.test(it.text)) return [lead, trail];
    if (!lead && !/^[)\]}”’,.;:!?、。，）」』]/.test(tr) && /[\p{L}\p{N})\]”"'’:;,.!?]/u.test(neighbourChar(it.node, -1))) lead = ' ';
    if (!trail && !/[(\[{“‘（「『]$/.test(tr) && /[\p{L}\p{N}(\[“"‘]/u.test(neighbourChar(it.node, 1))) trail = ' ';
    return [lead, trail];
  }
  // Font Nhật/Trung của trang hay thiếu glyph Việt chồng dấu -> đặt font đủ glyph lên trước.
  function fontFix(el) {
    if (!el || Settings.v.target !== 'vi' || fonts.has(el)) return;
    const f = { orig: el.getAttribute('style'), applied: null };
    fonts.set(el, f);
    el.style.setProperty('font-family', '"Noto Sans", Roboto, "Segoe UI", Arial, ' + getComputedStyle(el).fontFamily, 'important');
    f.applied = el.getAttribute('style');
  }

  function apply(items) {
    let n = 0;
    for (const it of items) {
      if (it.node.data !== it.original || !it.node.isConnected || !it.tr || it.tr === it.text) continue;
      const [lead, trail] = spacing(it, it.tr);
      const translated = lead + it.tr + trail;
      it.node.data = translated;
      fontFix(it.node.parentElement);
      entries.set(it.node, { original: it.original, translated, parent: it.node.parentElement });
      n++;
    }
    return n;
  }

  async function translateBatch(items) {
    const uniq = [...new Set(items.map((i) => i.text))];
    const cached = await TCache.get(uniq);
    const map = new Map();
    const miss = [];
    uniq.forEach((t, i) => { if (cached[i] !== undefined) map.set(t, cached[i]); else miss.push(t); });
    if (miss.length) {
      const res = await Tr.translateLines(miss, trOpts());
      const pairs = [];
      miss.forEach((t, i) => { map.set(t, res[i]); if (res[i] && !Tr.stillSource(t, res[i])) pairs.push([t, res[i]]); });   // còn nguyên văn nguồn: không cache
      TCache.put(pairs);
    }
    for (const it of items) it.tr = map.get(it.text) || '';
    return items;
  }

  /** Quét + dịch. roots: danh sách node cần xét (mặc định cả body). Gần khung nhìn trước, rồi cả trang.
   *  Mỗi lô kiểm `live()` (còn bật + cùng đời epoch) trước khi gửi và trước khi áp dụng: dừng / ẩn là dừng gửi ngay. */
  async function tick(roots) {
    if (!active || peeking) return;
    if (running) {            // đang chạy: ghi nhớ phần cần quét, chạy tiếp ngay khi xong (không mất DOM mới)
      if (roots && queued.size < 300) for (const r of roots) queued.add(r); else wantFull = true;
      return;
    }
    if (Date.now() < backoff) return;
    if (Ctl.autoStarted && Ctl.passwordVisible()) { Ctl.stop(false); return; }   // trang đăng nhập hiện ra sau khi đã tự dịch
    running = true;
    const my = epoch;
    const live = () => active && my === epoch;
    let ok = true;
    try {
      for (let round = 0; round < 8 && live(); round++) {
        const found = collect(roots || [document.body || document.documentElement], 500);
        if (!found.length) break;
        UI.setTitle('Đang dịch chữ trên trang…');
        let batch = [], chars = 0;
        const flush = async () => {
          if (!batch.length) return;
          const cur = batch; batch = []; chars = 0;
          if (!live()) return;
          for (const f of cur) attempted.add(f.node);
          let err = null;
          for (let attempt = 0; attempt < 3 && live(); attempt++) {     // lỗi mạng / 429: thử lại 3 lần (chờ 1,5 s rồi 4 s)
            try { await translateBatch(cur); err = null; break; } catch (e) { err = e; if (attempt < 2) await sleep(attempt === 0 ? 1500 : 4000); }
          }
          if (!live()) return;                                          // đã dừng giữa chừng: không báo lỗi, không áp dụng
          if (err) {
            for (const f of cur) attempted.delete(f.node);              // đánh dấu CHƯA dịch: lượt quét sau (bấm lại / DOM đổi / hẹn giờ) thử lại
            failed += cur.length; ok = false;
            backoff = Date.now() + 12000;
            Ctl.onError('Không dịch được chữ: ' + (err.message || err));
            if (retryPass < 3 && !retryTimer) { retryPass++; retryTimer = setTimeout(() => { retryTimer = 0; tick(null); }, 12500 + Math.random() * 2500); }
            throw err;
          }
          apply(cur);
        };
        for (const f of found) {
          if (!live()) break;
          if (batch.length >= 50 || chars + f.text.length > 4500) await flush();
          if (!live()) break;
          batch.push(f); chars += f.text.length;
        }
        if (live()) await flush();
        if (roots) break;
        if (round === 7 && live() && !moreTimer) moreTimer = setTimeout(() => { moreTimer = 0; tick(null); }, 1200);   // trang dài: tiếp tục phần còn lại
        await sleep(60);
      }
      if (ok && live() && !roots) { failed = 0; retryPass = 0; }
    } catch (e) { /* đã báo */ } finally {
      running = false;
      if (active && my !== epoch) setTimeout(() => tick(null), 0);       // tắt rồi bật lại (Hoàn tác / bấm 2 lần) lúc lô còn chạy: quét lại toàn bộ
      else if (active && (queued.size || wantFull)) { const r = wantFull ? null : [...queued]; queued = new Set(); wantFull = false; setTimeout(() => tick(r), 50); }
      Ctl.refresh();
    }
  }

  function onMutations(recs) {
    if (peeking) return;
    for (const r of recs) {
      if (r.type === 'characterData') {
        const n = r.target;
        if (own(n)) continue;
        attempted.delete(n);
        const c = (churn.get(n) || 0) + 1; churn.set(n, c);
        if (c <= 5) pend.add(n);
      } else if (r.type === 'childList') {
        for (const a of r.addedNodes) if ((a.nodeType === 1 || a.nodeType === 3) && a !== UI.host && pend.size < 300) pend.add(a);
      }
    }
    schedFlush();
  }
  function schedFlush() {
    if (!flushTimer && pend.size) flushTimer = setTimeout(() => {
      flushTimer = 0;
      const roots = [...pend]; pend = new Set();
      tick(failed > 0 ? null : roots);     // còn nút lỗi: quét cả trang để thử lại luôn
    }, 450);
  }

  function restoreAll() {
    for (const [node, e] of entries) {
      if (node.data === e.translated) node.data = e.original;
    }
    entries.clear();
    for (const [el, f] of fonts) {
      if (el.getAttribute('style') === f.applied) { if (f.orig === null) el.removeAttribute('style'); else el.setAttribute('style', f.orig); }
      else el.style.removeProperty('font-family');
    }
    fonts.clear();
    attempted = new WeakSet();
    queued = new Set(); wantFull = false;
  }

  return {
    get active() { return active; },
    get count() { return entries.size; },
    get busy() { return running || pend.size > 0; },
    get failed() { return failed; },
    get peeking() { return peeking; },
    start() {
      if (active) return;
      active = true; epoch++; backoff = 0; peeking = false; failed = 0; retryPass = 0;
      mo = new MutationObserver(onMutations);
      mo.observe(document.body || document.documentElement, { childList: true, subtree: true, characterData: true });
      if (typeof IntersectionObserver === 'function') io = new IntersectionObserver(onIntersect, { rootMargin: '300px 0px' });
      tick(null);
    },
    stop() {
      active = false; epoch++; peeking = false; failed = 0;
      if (mo) mo.disconnect(); mo = null;
      clearTimeout(flushTimer); flushTimer = 0; clearTimeout(moreTimer); moreTimer = 0; clearTimeout(retryTimer); retryTimer = 0; pend = new Set();
      if (io) io.disconnect(); io = null; hiddenBy.clear();
      restoreAll();
    },
    peek(on) {
      peeking = on;
      for (const [node, e] of entries) {
        if (on) { if (node.data === e.translated) node.data = e.original; } else if (node.data === e.original) node.data = e.translated;
      }
      if (!on && active) setTimeout(() => tick(null), 250);     // DOM đổi lúc đang xem bản gốc: dịch bù
    },
    tick,
    resetCache() { attempted = new WeakSet(); },
  };
})();

// ===================================================================== ảnh truyện
const IMG_SLICE = 1600, IMG_OVERLAP = 120, OCR_MAX_W = 1100, MIN_W = 200, MIN_H = 150;
const LAZY_SRC = ['data-src', 'data-original', 'data-lazy-src', 'data-actualsrc', 'data-url', 'data-echo', 'data-lazy', 'data-hi-res-src'];
const LAZY_SET = ['data-srcset', 'data-lazy-srcset'];
const BAD_RE = /(^|[\s_-])(avatar|logo|icon|emoji|sprite|advert|ads?|banner|badge|profile|favicon)([\s_-]|$)/i;

function imageSize(u8) {   // [w,h] từ đầu file PNG / JPEG / GIF / WebP, hoặc null
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.length > 24 && u8[0] === 0x89 && u8[1] === 0x50) return [dv.getUint32(16), dv.getUint32(20)];
  if (u8.length > 10 && u8[0] === 0x47 && u8[1] === 0x49) return [dv.getUint16(6, true), dv.getUint16(8, true)];
  if (u8.length > 30 && u8[0] === 0x52 && u8[8] === 0x57) {
    const t = String.fromCharCode(u8[12], u8[13], u8[14], u8[15]);
    if (t === 'VP8X') return [1 + (u8[24] | (u8[25] << 8) | (u8[26] << 16)), 1 + (u8[27] | (u8[28] << 8) | (u8[29] << 16))];
    if (t === 'VP8L') { const b = dv.getUint32(21, true); return [1 + (b & 0x3fff), 1 + ((b >> 14) & 0x3fff)]; }
    if (t === 'VP8 ') return [dv.getUint16(26, true) & 0x3fff, dv.getUint16(28, true) & 0x3fff];
  }
  if (u8.length > 32 && u8[4] === 0x66 && u8[5] === 0x74 && u8[6] === 0x79 && u8[7] === 0x70) {   // ISO-BMFF (AVIF / HEIF): hộp 'ispe'
    for (let i = 8; i + 20 < u8.length; i++) {
      if (u8[i] === 0x69 && u8[i + 1] === 0x73 && u8[i + 2] === 0x70 && u8[i + 3] === 0x65) { const w = dv.getUint32(i + 8), hh = dv.getUint32(i + 12); if (w > 0 && hh > 0) return [w, hh]; }
    }
  }
  if (u8[0] === 0xff && u8[1] === 0xd8) {
    let i = 2;
    while (i + 9 < u8.length) {
      if (u8[i] !== 0xff) { i++; continue; }
      const m = u8[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [dv.getUint16(i + 7), dv.getUint16(i + 5)];
      i += 2 + dv.getUint16(i + 2);
    }
  }
  return null;
}

const abs = (u) => { try { return new URL(u, location.href).href; } catch (e) { return ''; } };
function bestOfSrcset(v) {
  let best = '', bw = -1;
  for (const part of String(v).split(/\s*,\s+|,$/)) {
    const p = part.trim().split(/\s+/);
    if (!p[0]) continue;
    const w = parseFloat(p[1]) || 1;
    if (w > bw) { bw = w; best = p[0]; }
  }
  return best;
}
const okScheme = (u) => /^https?:/i.test(u) || /^blob:/i.test(u) || /^data:image\//i.test(u);
function imgSrc(img) {
  if (img.currentSrc && img.complete && img.naturalWidth >= 32) return abs(img.currentSrc);
  for (const a of LAZY_SET) { const v = img.getAttribute(a); if (v) { const u = abs(bestOfSrcset(v)); if (okScheme(u)) return u; } }
  for (const a of LAZY_SRC) { const v = img.getAttribute(a); if (v && !/^data:image\/(gif|svg)/i.test(v)) { const u = abs(v.trim()); if (okScheme(u)) return u; } }
  const ss = img.getAttribute('srcset');
  if (ss) { const u = abs(bestOfSrcset(ss)); if (okScheme(u)) return u; }
  const src = img.getAttribute('src') || '';
  if (src && !(src.startsWith('data:') && src.length < 600)) { const u = abs(src); if (okScheme(u)) return u; }
  return '';
}
function visibleOk(el) {
  if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
  const cs = getComputedStyle(el);
  return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) !== 0;
}

async function loadImageBlob(src) {
  if (/^(blob|data):/i.test(src)) { const r = await fetch(src); return r.blob(); }
  // Không gửi AVIF (không đọc được kích thước -> phải giải mã cả ảnh). Referer chỉ là gốc trang (không lộ đường dẫn / query).
  const headers = { Accept: 'image/webp,image/apng,image/jpeg,image/png,image/*;q=0.8,*/*;q=0.5', Referer: location.origin + '/' };
  let sameOrigin = false;
  try { sameOrigin = new URL(src).origin === location.origin; } catch (e) { /* bỏ qua */ }
  if (sameOrigin) {
    try { const r = await fetch(src, { credentials: 'include' }); if (r.ok) return await r.blob(); } catch (e) { /* thử GM */ }
  }
  let lastErr = null;
  for (const rt of ['arraybuffer', 'blob']) {
    try {
      const r = await gmHttp({ url: src, headers, rt, timeout: 45000 });
      if (r.status !== 200) { lastErr = new Error('HTTP ' + r.status); if (r.status >= 400 && r.status < 500) break; continue; }
      const v = r.response;
      const type = (r.type || '').split(';')[0] || 'image/jpeg';
      if (isBlob(v)) return v.type ? v : new Blob([v], { type });
      const ab = toArrayBuffer(v);
      if (ab) return new Blob([ab], { type });
      lastErr = new Error('không nhận được dữ liệu ảnh');
    } catch (e) { lastErr = e; }
  }
  try { const r = await fetch(src, { credentials: 'include' }); if (r.ok) return await r.blob(); } catch (e) { /* bỏ qua */ }
  throw lastErr || new Error('không tải được ảnh');
}

const FULL_PX_CAP = 12e6;   // bitmap giữ lại tối đa ~48 MB RGBA
class Slicer {
  constructor(blob) { this.blob = blob; this.full = null; this.sf = 1; this.W = 0; this.H = 0; }
  /** Giải mã cả ảnh, thu nhỏ ngay khi giải mã (createImageBitmap resize) nếu quá lớn / rộng hơn mức OCR cần. */
  async makeFull() {
    const W = this.W, H = this.H;
    const sf = Math.min(1, OCR_MAX_W / W, Math.sqrt(FULL_PX_CAP / Math.max(1, W * H)));
    let bmp = null;
    if (sf < 0.999) {
      try { bmp = await createImageBitmap(this.blob, { resizeWidth: Math.max(8, Math.round(W * sf)), resizeHeight: Math.max(8, Math.round(H * sf)), resizeQuality: 'high' }); } catch (e) { bmp = null; }
    }
    if (!bmp) bmp = await createImageBitmap(this.blob);
    this.sf = bmp.width / W;
    return bmp;
  }
  async init() {
    const head = new Uint8Array(await this.blob.slice(0, 65536).arrayBuffer());
    let sz = imageSize(head);
    if (!sz) {   // định dạng lạ: giải mã một lần để biết kích thước; ảnh quá lớn thì giải mã lại ở cỡ nhỏ
      const b = await createImageBitmap(this.blob);
      sz = [b.width, b.height];
      this.W = sz[0]; this.H = sz[1];
      if (b.width * b.height > FULL_PX_CAP || b.width > OCR_MAX_W) { b.close && b.close(); this.full = await this.makeFull(); } else { this.full = b; this.sf = 1; }
    }
    [this.W, this.H] = sz;
    if (!(this.W > 0 && this.H > 0)) throw new Error('ảnh không đọc được');
    return this;
  }
  /** Cắt hàng [sy, sy+sh) rộng hết ảnh, thu nhỏ theo `scale` -> {rgba, w, h}. */
  async slice(sy, sh, scale) {
    const ow = Math.max(8, Math.round(this.W * scale)), oh = Math.max(8, Math.round(sh * scale));
    let bmp = null, own = false;
    try {
      if (this.full) { bmp = this.full; } else { bmp = await createImageBitmap(this.blob, 0, sy, this.W, sh); own = true; }
    } catch (e) {
      if (!this.full) this.full = await this.makeFull();
      bmp = this.full; own = false;
    }
    const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(ow, oh) : Object.assign(document.createElement('canvas'), { width: ow, height: oh });
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, ow, oh);
    if (own) g.drawImage(bmp, 0, 0, bmp.width, bmp.height, 0, 0, ow, oh);
    else { const f = this.sf; g.drawImage(bmp, 0, sy * f, this.W * f, sh * f, 0, 0, ow, oh); }
    if (own && bmp.close) bmp.close();
    const d = g.getImageData(0, 0, ow, oh);
    return { rgba: d.data, w: ow, h: oh };
  }
  /** Nhả bitmap đã giải mã (giữ blob; lần cắt sau giải mã lại). */
  release() { if (this.full && this.full.close) this.full.close(); this.full = null; this.sf = 1; }
  close() { this.release(); }
}

const Imgs = (() => {
  const items = new Map();      // element -> item
  const results = new Map();    // key -> blocks (xong hẳn)
  let active = false, epoch = 0, running = false, pausedUntil = 0;
  let layerHost = null, layerRoot = null, layerWrap = null, styleEl = null;
  let ro = null, io = null, mo = null, scanTimer = 0, posTimer = 0, rafId = 0, retryTimer = 0;
  let lastOcr = '';             // model OCR vừa cho kết quả tốt (ch | ko): chỉ là GỢI Ý model thử trước; mỗi lát vẫn tự kiểm lại
  const pageHint = () => (/[가-힯]/.test((document.body && document.body.innerText || '').slice(0, 4000)) ? 'ko' : '');
  const RES_MAX = 300;          // kết quả ảnh giữ trong bộ nhớ (LRU)
  const resSet = (k, v) => { results.delete(k); results.set(k, v); while (results.size > RES_MAX) results.delete(results.keys().next().value); };
  const persistable = (src) => !/^(blob|data):/i.test(src);   // blob:/data: đổi mỗi lần tải trang -> không lưu IDB

  function ensureLayer() {
    if (layerHost) return;
    layerHost = document.createElement('div');
    layerHost.setAttribute('data-tas', 'layer');
    layerHost.style.cssText = 'all:initial;position:absolute;left:0;top:0;width:0;height:0;overflow:visible;z-index:2147483000;pointer-events:none;';
    layerRoot = layerHost.attachShadow({ mode: 'closed' });
    styleEl = h('style', { text: `
      .img { position: absolute; overflow: hidden; pointer-events: none; }
      .box { position: absolute; box-sizing: border-box; display: flex; align-items: center; justify-content: center; text-align: center; padding: 1px 3px;
        border-radius: 7px; overflow: hidden; background: rgba(255,255,255,var(--op,.96)); color: #111; line-height: 1.15; overflow-wrap: anywhere; white-space: pre-wrap;
        font-family: "Noto Sans", Roboto, "Segoe UI", system-ui, Arial, sans-serif; font-weight: 600; box-shadow: 0 0 0 1px rgba(0,0,0,.08); }
      .bd { position: absolute; left: 6px; top: 6px; min-width: 12px; height: 12px; border-radius: 6px; background: rgba(120,120,128,.6); opacity: .85; }
      .bd.run { background: transparent; border: 2px solid #2563eb; border-top-color: transparent; width: 14px; height: 14px; animation: sp .8s linear infinite; }
      .bd.done { display: none; }
      .bd.err { width: 24px; height: 24px; background: #dc2626; color: #fff; font: 700 15px/24px system-ui, sans-serif; text-align: center; pointer-events: auto; border-radius: 12px; opacity: 1; }
      @keyframes sp { to { transform: rotate(360deg); } }
      .hide { visibility: hidden; }` });
    layerWrap = h('div', {});
    layerRoot.append(styleEl, layerWrap);
    (document.documentElement).append(layerHost);
    layerWrap.style.setProperty('--op', String(Settings.v.opacity));
  }

  const keyOf = (it) => `${it.src.startsWith('data:') ? 'data:' + it.src.length + ':' + it.src.slice(-40) : it.src}|${Settings.v.target}|${Settings.v.engine}|${Settings.v.ocrLang}|${Settings.v.glossary}`;

  // ------------------------------------------------------------ quét ảnh
  function scan() {
    const found = [];
    for (const img of document.images) {
      const r = img.getBoundingClientRect();
      if (r.width < MIN_W || r.height < MIN_H || BAD_RE.test(`${img.className || ''} ${img.id || ''} ${img.getAttribute('alt') || ''}`) || !visibleOk(img)) continue;
      const src = imgSrc(img);
      if (src) found.push({ el: img, src, w: r.width });
    }
    const big = found.filter((c) => c.w >= 280).map((c) => c.w).sort((a, b) => a - b);
    const list = big.length >= 3 ? found.filter((c) => c.w >= big[big.length >> 1] * 0.4) : found;
    const seen = new Set();
    for (const c of list) {
      seen.add(c.el);
      let it = items.get(c.el);
      if (it && it.src !== c.src) { dropItem(it); it = null; }
      if (!it) {
        it = { el: c.el, src: c.src, status: 'idle', all: [], done: [], cont: null, badge: null, boxes: [], lw: -1, lh: -1, W: 0, H: 0, blob: null, slicer: null, err: '', retryAt: 0, fails: 0, step: 0 };
        it.key = keyOf(it);
        items.set(c.el, it);
        if (ro) ro.observe(c.el);
        if (io) io.observe(c.el);
        const hit = results.get(it.key);
        if (hit) { it.all = hit.blocks.map((b) => Object.assign({}, b)); it.W = hit.W; it.H = hit.H; it.status = 'done'; render(it); }
      }
    }
    for (const [el, it] of items) if (!seen.has(el) && !el.isConnected) dropItem(it);
  }

  function dropItem(it) {
    items.delete(it.el);
    if (ro) ro.unobserve(it.el);
    if (io) io.unobserve(it.el);
    if (it.cont) it.cont.remove();
    if (it.slicer) it.slicer.close();
  }

  // ------------------------------------------------------------ ưu tiên
  function rectOf(it) { return it.el.getBoundingClientRect(); }
  function prio(it, r) {
    const H = window.innerHeight;
    if (r.bottom > 0 && r.top < H) return 0 + Math.max(0, r.top) / 10000;
    if (r.top >= H) return 1 + (r.top - H) / 100000;
    return 2 + (-r.bottom) / 100000;
  }
  function pickNext() {
    let best = null, bp = 1e9;
    const now = Date.now();
    for (const it of items.values()) {
      if (it.status === 'done' || it.status === 'running' || (it.status === 'error' && it.retryAt > now)) continue;
      const p = prio(it, rectOf(it));
      if (p < bp) { bp = p; best = it; }
    }
    return best;
  }

  // ------------------------------------------------------------ xử lý
  async function ensureSource(it) {
    if (it.slicer) return;
    const base = keyOf(it);
    const hint = await IDB.get('img', 's:' + hash53(base));     // kích thước đã biết -> tra cache khỏi tải lại ảnh
    if (hint && hint.W) {
      const k = base + '|' + hint.W + 'x' + hint.H;
      let hit = results.get(k);
      const fromDb = !hit;
      if (!hit) hit = await IDB.get('img', 'k:' + hash53(k));
      if (hit && Array.isArray(hit.blocks)) {
        if (fromDb) { IDB.touch('img', 'k:' + hash53(k), hit); IDB.touch('img', 's:' + hash53(base), hint); }   // LRU thật
        it.key = k; it.W = hit.W; it.H = hit.H; it.all = hit.blocks.map((b) => Object.assign({}, b)); it.status = 'done'; it.done = [[0, it.H]];
        resSet(k, hit);
        return;
      }
    }
    if (!it.blob) it.blob = await loadImageBlob(it.src);
    it.slicer = await new Slicer(it.blob).init();
    it.W = it.slicer.W; it.H = it.slicer.H;
    it.key = base + '|' + it.W + 'x' + it.H;
  }

  function viewOf(it) {
    const r = rectOf(it);
    if (!(r.bottom > 0 && r.top < window.innerHeight) || r.height < 1) return null;
    const k = it.H / r.height;
    return [Math.max(0, -r.top) * k, Math.min(r.height, window.innerHeight - r.top) * k];
  }

  function releaseItem(it) { if (it.slicer) { try { it.slicer.close(); } catch (e) { /* bỏ qua */ } it.slicer = null; } it.blob = null; }

  /** Chỉ giữ MỘT bitmap đã giải mã (ảnh đang xử lý): ảnh khác dở dang nhả bitmap để không đầy RAM. */
  function releaseOthers(cur) {
    for (const o of items.values()) if (o !== cur && o.slicer) o.slicer.release();
  }

  async function step(it) {
    const my = epoch;
    const stale = () => !active || my !== epoch;
    const bail = () => { releaseItem(it); if (it.status === 'running') it.status = 'idle'; };     // đã dừng: nhả ảnh đã giải mã + blob
    it.status = 'running'; paint(it);
    try {
      releaseOthers(it);
      await ensureSource(it);
      if (stale()) { bail(); return; }
      if (it.status === 'done') { render(it); return; }
      const scale = Math.min(1, OCR_MAX_W / it.W);
      const sliceH = Math.max(400, Math.round(IMG_SLICE / scale));
      const plan = TASSlices.planWork(it.H, sliceH, Math.round(IMG_OVERLAP / scale), it.done, viewOf(it));
      if (!plan.length) { await translateBlocks(it); finish(it); return; }
      const s = plan[0];
      const { rgba, w, h } = await it.slicer.slice(s.y, s.h, scale);
      if (stale()) { bail(); return; }
      const forced = Settings.v.ocrLang;
      const auto = forced === 'auto';
      const t0 = Date.now();
      const res = await Ocr.run(rgba, w, h, forced, Settings.v.maxSide, auto ? (lastOcr || pageHint()) : '');
      it.ocrMs = (it.ocrMs || 0) + (Date.now() - t0);
      (it.sl = it.sl || []).push({ w, h, det: res.ms.det, rec: res.ms.rec, wall: Date.now() - t0, used: res.used, avg: res.avg });
      (it.langs = it.langs || []).push(res.used);
      if (stale()) { bail(); return; }
      if (auto && res.blocks.length >= 2 && res.avg >= 0.8) lastOcr = res.used;
      const src = forced === 'ja' ? 'ja' : forced === 'zh' ? 'zh' : forced === 'ko' ? 'ko' : forced === 'en' ? 'en' : 'auto';
      const nb = res.blocks.map((b) => ({
        text: b.text, vertical: b.vertical, score: b.score, src,
        bbox: [b.bbox[0] / scale, s.y + b.bbox[1] / scale, b.bbox[2] / scale, b.bbox[3] / scale],
      }));
      TASSlices.mergeBlocks(it.all, nb);
      it.done.push([s.y, s.y + s.h]);
      await translateBlocks(it);
      if (stale()) { bail(); return; }
      it.step++;
      it.fails = 0;
      const left = TASSlices.planWork(it.H, sliceH, Math.round(IMG_OVERLAP / scale), it.done, null);
      if (!left.length) finish(it); else { it.status = 'idle'; render(it); }
    } catch (e) {
      if (stale()) { bail(); return; }                // lỗi do đã huỷ (dừng / ẩn): không tính là ảnh lỗi
      console.warn('[TAS] ảnh lỗi', it.src, e);
      it.fails = (it.fails || 0) + 1;
      it.status = 'error'; it.err = (e && e.message) || String(e);
      // tự thử lại tối đa 2 lần (chờ 6 s rồi 25 s); sau đó chờ người dùng bấm vào dấu đỏ
      it.retryAt = it.fails <= 2 ? Date.now() + (it.fails === 1 ? 6000 : 25000) : Infinity;
      if (it.fails > 2) Ctl.onError('Ảnh lỗi: ' + it.err);
      scheduleRetry();
    }
    paint(it); Ctl.refresh();
  }

  function scheduleRetry() {
    clearTimeout(retryTimer); retryTimer = 0;
    let at = Infinity;
    for (const it of items.values()) if (it.status === 'error' && it.retryAt < at) at = it.retryAt;
    if (at !== Infinity && active) retryTimer = setTimeout(() => { retryTimer = 0; pump(); }, Math.max(100, at - Date.now() + 50));
  }

  async function translateBlocks(it) {
    const todo = it.all.filter((b) => b.tr === undefined);
    if (!todo.length) { render(it); return; }
    const texts = todo.map((b) => b.text.replace(/\s*\n\s*/g, b.vertical ? '' : ' ').trim());
    const cached = await TCache.get(texts);
    const need = [];
    todo.forEach((b, i) => { if (cached[i] !== undefined) b.tr = cached[i]; else need.push(i); });
    if (need.length) {
      try {
        const first = todo[need[0]];
        const res = await Tr.translateLines(need.map((i) => texts[i]), trOpts({ source: first.src }));
        const pairs = [];
        need.forEach((i, k) => { todo[i].tr = res[k] || ''; if (res[k] && !Tr.stillSource(texts[i], res[k])) pairs.push([texts[i], res[k]]); });
        TCache.put(pairs);
      } catch (e) {
        pausedUntil = Date.now() + 10000;
        Ctl.onError('Không dịch được: ' + (e.message || e));
        throw e;
      }
    }
    render(it);
  }

  function finish(it) {
    it.status = 'done';
    it.all = it.all.filter(keepBlock);
    const rec = { W: it.W, H: it.H, blocks: it.all.map((b) => ({ text: b.text, tr: b.tr, bbox: b.bbox, vertical: b.vertical, score: b.score })), ts: Date.now() };
    resSet(it.key, rec);
    if (persistable(it.src)) {
      IDB.set('img', 'k:' + hash53(it.key), rec);
      IDB.set('img', 's:' + hash53(keyOf(it)), { W: it.W, H: it.H, ts: rec.ts });
    }
    if (it.slicer) { it.slicer.close(); it.slicer = null; }
    it.blob = null;
    render(it);
  }

  function keepBlock(b) {
    const tr = typeof b.tr === 'string' ? b.tr.trim() : '';
    if (!tr || b.score < 0.5) return false;
    if (tr.replace(/\s+/g, '') === String(b.text || '').replace(/\s+/g, '')) return false;
    return b.bbox[2] > 2 && b.bbox[3] > 2;
  }

  async function pump() {
    if (running || !active || Date.now() < pausedUntil) return;
    running = true;
    try {
      for (let n = 0; n < 1000 && active; n++) {
        if (Date.now() < pausedUntil) { await sleep(pausedUntil - Date.now()); }
        const it = pickNext();
        if (!it) break;
        await step(it);
        await sleep(0);
      }
    } finally { running = false; scheduleRetry(); Ctl.refresh(); }
  }

  // ------------------------------------------------------------ vẽ
  function ensureCont(it) {
    if (it.cont || !active) return;
    ensureLayer();
    it.cont = h('div', { class: 'img', style: 'display:none' });
    it.badge = h('div', { class: 'bd' });
    it.badge.addEventListener('click', (e) => { e.stopPropagation(); if (it.status === 'error') { it.status = 'idle'; it.err = ''; it.fails = 0; it.retryAt = 0; paint(it); pausedUntil = 0; pump(); } });
    it.cont.append(it.badge);
    layerWrap.append(it.cont);
  }
  function paint(it) {
    ensureCont(it);
    if (!it.badge) return;
    const dead = it.status === 'error' && it.fails > 2;     // còn đang tự thử lại thì chưa hiện dấu đỏ
    const c = it.status === 'running' ? 'run' : dead ? 'err' : it.status === 'done' ? 'done' : '';
    it.badge.className = 'bd ' + c;
    it.badge.textContent = dead ? '!' : '';
    it.badge.title = dead ? (it.err || 'Lỗi') + ' — bấm để thử lại' : '';
  }
  function render(it) {
    ensureCont(it);
    if (!it.cont) return;
    for (const b of it.boxes) b.div.remove();
    it.boxes = [];
    for (const b of it.all.filter(keepBlock)) {
      const div = h('div', { class: 'box', text: b.tr.trim().normalize('NFC') });
      it.cont.append(div);
      it.boxes.push({ div, b });
    }
    it.lw = -1;
    paint(it);
    schedPos();
  }
  const widen = (w, hgt, vertical) => {
    if (!(vertical || w < 56)) return { w, dx: 0 };
    const nw = Math.min(Math.max(w * 2.4, 72), Math.max(w, 200), Math.max(w, hgt * 1.2));
    return { w: nw, dx: -(nw - w) / 2 };
  };
  function fitBox(div, w, hh) {
    div.style.width = w + 'px'; div.style.height = hh + 'px'; div.style.minHeight = '';
    const len = Math.max(1, div.textContent.length);
    let fs = Math.floor(Math.min(24, Math.max(8, Math.sqrt((w * hh) / len) * 0.95)));
    div.style.fontSize = fs + 'px';
    const fits = () => div.scrollHeight <= div.clientHeight + 1 && div.scrollWidth <= div.clientWidth + 1;
    while (fs > 8 && !fits()) { fs -= 1; div.style.fontSize = fs + 'px'; }
    if (!fits()) { div.style.height = 'auto'; div.style.minHeight = hh + 'px'; }
  }
  function reposition() {
    rafId = 0;
    if (!active || !layerHost) return;
    const H = window.innerHeight, Wd = window.innerWidth;
    const o = layerHost.getBoundingClientRect();     // gốc toạ độ của lớp phủ (tuyệt đối theo tài liệu)
    for (const it of items.values()) {
      if (!it.cont) continue;
      const r = rectOf(it);
      const far = r.bottom < -H || r.top > 2 * H || r.right < -50 || r.left > Wd + 50;
      if (far || !it.el.isConnected || r.width < 1 || r.height < 1) { if (it.cont.style.display !== 'none') it.cont.style.display = 'none'; continue; }
      if (it.boxes.length === 0 && it.status === 'done') { it.cont.style.display = 'none'; continue; }
      it.cont.style.display = '';
      it.cont.style.left = (r.left - o.left) + 'px';
      it.cont.style.top = (r.top - o.top) + 'px';
      if (Math.abs(r.width - it.lw) > 0.5 || Math.abs(r.height - it.lh) > 0.5) {
        it.lw = r.width; it.lh = r.height;
        it.cont.style.width = r.width + 'px'; it.cont.style.height = r.height + 'px';
        for (const { div, b } of it.boxes) {
          let fw = b.bbox[2] / it.W * r.width, fh = b.bbox[3] / it.H * r.height;
          const pad = Math.min(8, 0.12 * Math.min(fw, fh));      // phủ rộng hơn khung OCR một chút (che hết nét chữ gốc)
          const wd = widen(fw + 2 * pad, fh + 2 * pad, b.vertical);
          div.style.left = (b.bbox[0] / it.W * r.width - pad + wd.dx) + 'px';
          div.style.top = (b.bbox[1] / it.H * r.height - pad) + 'px';
          fitBox(div, wd.w, fh + 2 * pad);
        }
      }
    }
  }
  function schedPos() { if (!rafId && active) rafId = requestAnimationFrame(reposition); }
  function rescan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => { if (!active) return; scan(); schedPos(); pump(); Ctl.refresh(); }, 300);
  }

  function counts() {
    let total = 0, done = 0, run = 0, err = 0;
    for (const it of items.values()) { total++; if (it.status === 'done') done++; else if (it.status === 'error' && it.fails > 2) err++; else if (it.status === 'running') run++; }
    return { total, done, run, err, queued: total - done - run - err };
  }

  return {
    get active() { return active; },
    counts,
    get items() { return items; },
    start() {
      if (active) return;
      active = true; epoch++; pausedUntil = 0;
      ensureLayer();
      layerWrap.classList.remove('hide');
      layerWrap.style.setProperty('--op', String(Settings.v.opacity));
      ro = new ResizeObserver(schedPos);
      // Không quét định kỳ: MutationObserver (đổi DOM / src), sự kiện load của ảnh, IntersectionObserver (ảnh lười tải vào gần khung nhìn), cuộn.
      mo = new MutationObserver(rescan);
      mo.observe(document.body || document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset', 'data-src', 'data-srcset', 'data-original', 'data-lazy-src'] });
      if (typeof IntersectionObserver === 'function') io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) rescan(); }, { rootMargin: '150% 0px' });
      document.addEventListener('load', rescan, true);
      window.addEventListener('scroll', this.onScroll, { passive: true });
      window.addEventListener('resize', schedPos);
      scan();
      for (const it of items.values()) { ensureCont(it); if (ro) ro.observe(it.el); if (io) io.observe(it.el); if (it.status === 'done' || it.all.length) render(it); }
      schedPos(); pump();
    },
    onScroll() { clearTimeout(posTimer); posTimer = setTimeout(() => { schedPos(); rescan(); }, 120); },
    kick() { pump(); },
    stop() {
      active = false; epoch++;
      clearTimeout(scanTimer); clearTimeout(posTimer); clearTimeout(retryTimer); retryTimer = 0;
      if (mo) mo.disconnect(); mo = null;
      if (ro) ro.disconnect(); ro = null;
      if (io) io.disconnect(); io = null;
      document.removeEventListener('load', rescan, true);
      window.removeEventListener('scroll', this.onScroll);
      window.removeEventListener('resize', schedPos);
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      // nhả hết: ảnh đã giải mã, blob, lớp phủ khỏi DOM (kết quả đã đọc vẫn giữ trong it.all -> bật lại là vẽ lại ngay)
      for (const it of items.values()) { if (it.status === 'running') it.status = 'idle'; releaseItem(it); it.cont = null; it.badge = null; it.boxes = []; it.lw = -1; }
      if (layerHost) layerHost.remove();
      layerHost = layerRoot = layerWrap = styleEl = null;
    },
    resume() { if (layerHost) layerHost.style.display = ''; },
    get hasLayer() { return !!layerHost && layerHost.isConnected; },
    peek(on) { if (layerWrap) layerWrap.classList.toggle('hide', on); },
    setOpacity(v) { if (layerWrap) layerWrap.style.setProperty('--op', String(v)); },
    sweep() { return Promise.all([IDB.sweep('img', 3000, 200 * 1024 * 1024), IDB.sweep('txt', 20000, 40 * 1024 * 1024), IDB.sweepVersions()]); },
    reset() {   // đổi cài đặt dịch: bỏ kết quả cũ
      for (const it of [...items.values()]) dropItem(it);
      items.clear(); results.clear(); lastOcr = '';
    },
    async clearCache() { results.clear(); await IDB.clear('img'); },
    fitProbe: fitBox,
  };
})();

// ===================================================================== điều khiển
function registerMenu(label, fn) {
  try {
    if (typeof GM !== 'undefined' && GM && typeof GM.registerMenuCommand === 'function') GM.registerMenuCommand(label, fn);
    else if (typeof GM_registerMenuCommand === 'function') GM_registerMenuCommand(label, fn);
  } catch (e) { /* trình quản lý không hỗ trợ menu */ }
}

const Ctl = (() => {
  let active = false, imagesOn = false, userOff = false, errAt = 0, autoDeciding = false, dismissed = false, wasOn = false, wasImgs = false, wasAuto = false, autoStarted = false;
  const SITE = location.hostname;
  const OFF_KEY = 'tas:off:' + SITE;

  function sample() {
    let s = '';
    const w = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
    let seen = 0;
    for (let n = w.nextNode(); n && s.length < 1500 && seen < 800; n = w.nextNode(), seen++) {
      const t = n.data.trim();
      if (t.length < 2 || /^(SCRIPT|STYLE|NOSCRIPT|CODE|PRE|TEXTAREA|TEMPLATE)$/.test(n.parentElement ? n.parentElement.tagName : '')) continue;
      s += t + ' ';
    }
    return s;
  }
  function pageLang() {
    const html = (document.documentElement.lang || '').toLowerCase();
    const s = sample();
    const c = (re) => (s.match(re) || []).length;
    const kana = c(/[぀-ヿ]/g), han = c(/[㐀-鿿]/g), hangul = c(/[가-힯]/g), cyr = c(/[Ѐ-ӿ]/g), thai = c(/[฀-๿]/g);
    const latin = c(/[A-Za-zÀ-ɏḀ-ỿ]/g), vi = c(/[ơưđĩũạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/gi);
    const letters = kana + han + hangul + cyr + thai + latin;
    if (letters < 30) return { code: html.slice(0, 2), small: true };
    const sh = (n) => n / letters;
    if (sh(kana) > 0.08) return { code: 'ja' };
    if (sh(hangul) > 0.3) return { code: 'ko' };
    if (sh(han) > 0.3) return { code: 'zh' };
    if (sh(cyr) > 0.3) return { code: 'ru' };
    if (sh(thai) > 0.3) return { code: 'th' };
    if (latin && vi / latin >= 0.02) return { code: 'vi' };
    return { code: html.slice(0, 2) || 'en' };
  }
  function passwordVisible() {
    for (const el of document.querySelectorAll('input[type="password"], input[autocomplete="one-time-code"]')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return true;
    }
    return false;
  }
  const sameLang = (a, b) => String(a).slice(0, 2).toLowerCase() === String(b).slice(0, 2).toLowerCase();

  function refresh() {
    if (!active) { UI.setState('idle'); UI.setTitle('Bấm: dịch trang · Giữ: xem bản gốc'); return; }
    const c = Imgs.counts();
    const working = TextTr.busy || (imagesOn && (c.run + c.queued > 0));
    const label = imagesOn && c.total ? `${c.done}/${c.total}` : '';
    const errNote = c.err ? ` (${c.err} ảnh lỗi — bấm dấu đỏ để thử lại)` : '';
    const textErr = TextTr.failed > 0;                          // còn chữ chưa dịch được (lỗi mạng...): chấm đỏ tới khi dịch bù xong
    const showErr = textErr || Date.now() - errAt < 4000;
    UI.setState(showErr ? 'error' : working ? 'working' : 'translated', showErr ? '!' : label);
    UI.setTitle(textErr ? `Còn ${TextTr.failed} đoạn chữ chưa dịch được — sẽ tự thử lại; tắt rồi bật nút để thử ngay.` : imagesOn ? `Dịch web: ${c.done}/${c.total} ảnh${errNote}. Bấm để tắt.` : 'Đã dịch chữ trang. Bấm để tắt.');
    UI.setInfo({ mode: Ocr.mode === 'worker' ? 'Web Worker' : Ocr.mode === 'main' ? 'luồng chính' : '', engine: Settings.v.engine });
  }

  function onError(msg) { errAt = Date.now(); UI.toast(msg, 4500); refresh(); setTimeout(refresh, 4200); }

  async function start(opts) {
    if (active) { if (opts.images && !imagesOn) startImages(); return; }
    active = true; imagesOn = false; userOff = false; autoStarted = !!opts.auto;
    try { sessionStorage.removeItem(OFF_KEY); } catch (e) { /* bỏ qua */ }
    TextTr.start();
    if (opts.images) startImages();
    refresh();
  }
  function startImages() {
    imagesOn = true;
    Ocr.setStatus((m) => UI.status(m));      // khe riêng: không đè thông báo / nút Hoàn tác
    Imgs.resume(); Imgs.start();
    refresh();
  }
  /** hard: ẩn nút (dismiss) -> dừng luôn worker OCR (dựng lại khi cần). Dừng thường chỉ huỷ việc đang tải / chờ. */
  function stop(byUser, hard) {
    if (!active) return;
    active = false; imagesOn = false;
    TextTr.stop(); Imgs.stop(); Ocr.abort(!!hard); UI.status('');
    autoStarted = false;
    if (byUser) { userOff = true; try { sessionStorage.setItem(OFF_KEY, '1'); } catch (e) { /* bỏ qua */ } }
    UI.toast('', 1);
    refresh();
  }

  async function autoDecide(retry) {
    const s = Settings.v;
    if (dismissed || autoDeciding || active || userOff || !s.webTranslate || autoExcluded(SITE)) return;
    try { if (sessionStorage.getItem(OFF_KEY) === '1') { userOff = true; return; } } catch (e) { /* bỏ qua */ }
    if (document.hidden) { document.addEventListener('visibilitychange', () => autoDecide(0), { once: true }); return; }
    if (passwordVisible()) return;
    const r = pageLang();
    if (r.code && sameLang(r.code, s.target)) return;
    if (r.small) { if ((retry || 0) < 3) setTimeout(() => autoDecide((retry || 0) + 1), [1500, 3000, 6000][retry || 0]); return; }
    autoDeciding = true;
    try { await start({ images: !!s.autoImages, auto: true }); } finally { autoDeciding = false; }
  }

  /** Kéo nút vào ⓧ: tắt dịch (trả y hệt), ẩn nút + bánh răng, dừng tự dịch tới khi tải lại / Hoàn tác / menu. */
  function dismiss() {
    if (dismissed) return;
    wasOn = active; wasImgs = imagesOn; wasAuto = autoStarted;
    if (active) stop(false, true);              // false: không ghi cờ "người dùng tắt" vào sessionStorage — tải lại là có nút lại
    dismissed = true; userOff = true;
    UI.closeSheet(); UI.setHidden(true); UI.status('');
    UI.toastAction('Đã ẩn nút dịch — tải lại trang để hiện lại', 'Hoàn tác', () => reshow(true), 3000);
  }
  function reshow(retranslate) {
    if (!dismissed) return false;
    dismissed = false; userOff = false;
    try { sessionStorage.removeItem(OFF_KEY); } catch (e) { /* bỏ qua */ }
    UI.toast('', 1); UI.setHidden(false);
    if (retranslate && wasOn) start({ images: wasImgs, auto: wasAuto });
    wasOn = false; wasAuto = false;
    refresh();
    return true;
  }
  /** Menu userscript "Dịch trang này": hiện nút (nếu đang ẩn) rồi bật dịch. */
  function translateNow() {
    reshow(false);
    if (!active) start({ images: Settings.v.imageMode });
  }

  async function init() {
    await Settings.load();
    if (window.top !== window.self) return;                     // không chạy trong iframe
    UI.mount();
    UI.on({
      dismiss,
      tap() { if (active) stop(true); else start({ images: Settings.v.imageMode }); },
      peek(on) { TextTr.peek(on); Imgs.peek(on); },
      imagesNow() { start({ images: true }); },
      async clear() {
        TCache.clearMem(); await IDB.clear('txt'); await Imgs.clearCache();
        if (active) { TextTr.stop(); Imgs.reset(); TextTr.start(); if (imagesOn) Imgs.start(); }
        return 'Đã xoá bộ nhớ dịch';
      },
    });
    Settings.onChange((s, prev) => {
      if (dismissed) return;
      if (s.target !== prev.target || s.engine !== prev.engine || s.glossary !== prev.glossary || s.ocrLang !== prev.ocrLang) {
        if (active) { const im = imagesOn, au = autoStarted; stop(false); Imgs.reset(); start({ images: im, auto: au }); }
      }
      if (s.webTranslate && !prev.webTranslate) autoDecide(0);
      if (s.opacity !== prev.opacity) Imgs.setOpacity(s.opacity);
      if (!s.webTranslate && active && autoStarted) stop(false);
    });
    registerMenu('Hiện nút dịch', () => { reshow(false); });
    registerMenu('Dịch trang này', translateNow);
    refresh();
    autoDecide(0);
    let last = location.href;
    const urlChanged = () => { if (location.href !== last) { last = location.href; if (active) { stop(false); Imgs.reset(); } setTimeout(() => autoDecide(0), 800); } };
    window.addEventListener('popstate', urlChanged); window.addEventListener('hashchange', urlChanged);
    if (typeof navigation !== 'undefined' && navigation.addEventListener) navigation.addEventListener('navigatesuccess', urlChanged);
    else setInterval(() => { if (!document.hidden) urlChanged(); }, 1500);   // trình duyệt chưa có Navigation API: đường dẫn SPA đổi bằng pushState
    setTimeout(() => { Imgs.sweep().catch(() => {}); }, 20000);                // dọn cache IndexedDB (giới hạn 3000 ảnh / 200 MB)
  }

  return { init, start, stop, dismiss, reshow, translateNow, passwordVisible, get autoStarted() { return autoStarted; }, get dismissed() { return dismissed; }, refresh, onError, get active() { return active; }, get imagesOn() { return imagesOn; } };
})();

if (typeof window !== 'undefined') {
  
  const go = () => Ctl.init().catch((e) => console.error('[TAS] init', e));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true }); else go();
}

})();
