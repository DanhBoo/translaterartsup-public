// ==UserScript==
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
const ORT_SRC = "/*!\n * ONNX Runtime Web v1.22.0\n * Copyright (c) Microsoft Corporation. All rights reserved.\n * Licensed under the MIT License.\n */\n\"use strict\";var ort=(()=>{var je=Object.defineProperty;var An=Object.getOwnPropertyDescriptor;var On=Object.getOwnPropertyNames;var In=Object.prototype.hasOwnProperty;var Ve=(e=>typeof require<\"u\"?require:typeof Proxy<\"u\"?new Proxy(e,{get:(t,n)=>(typeof require<\"u\"?require:t)[n]}):e)(function(e){if(typeof require<\"u\")return require.apply(this,arguments);throw Error('Dynamic require of \"'+e+'\" is not supported')});var E=(e,t)=>()=>(e&&(t=e(e=0)),t);var be=(e,t)=>{for(var n in t)je(e,n,{get:t[n],enumerable:!0})},Pn=(e,t,n,o)=>{if(t&&typeof t==\"object\"||typeof t==\"function\")for(let r of On(t))!In.call(e,r)&&r!==n&&je(e,r,{get:()=>t[r],enumerable:!(o=An(t,r))||o.enumerable});return e};var Ye=e=>Pn(je({},\"__esModule\",{value:!0}),e);var ge,J,re,Ln,mt,qe=E(()=>{\"use strict\";ge=new Map,J=[],re=(e,t,n)=>{if(t&&typeof t.init==\"function\"&&typeof t.createInferenceSessionHandler==\"function\"){let o=ge.get(e);if(o===void 0)ge.set(e,{backend:t,priority:n});else{if(o.priority>n)return;if(o.priority===n&&o.backend!==t)throw new Error(`cannot register backend \"${e}\" using priority ${n}`)}if(n>=0){let r=J.indexOf(e);r!==-1&&J.splice(r,1);for(let i=0;i<J.length;i++)if(ge.get(J[i]).priority<=n){J.splice(i,0,e);return}J.push(e)}return}throw new TypeError(\"not a valid backend\")},Ln=async e=>{let t=ge.get(e);if(!t)return\"backend not found.\";if(t.initialized)return t.backend;if(t.aborted)return t.error;{let n=!!t.initPromise;try{return n||(t.initPromise=t.backend.init(e)),await t.initPromise,t.initialized=!0,t.backend}catch(o){return n||(t.error=`${o}`,t.aborted=!0),t.error}finally{delete t.initPromise}}},mt=async e=>{let t=e.executionProviders||[],n=t.map(u=>typeof u==\"string\"?u:u.name),o=n.length===0?J:n,r,i=[],a=new Set;for(let u of o){let f=await Ln(u);typeof f==\"string\"?i.push({name:u,err:f}):(r||(r=f),r===f&&a.add(u))}if(!r)throw new Error(`no available backend found. ERR: ${i.map(u=>`[${u.name}] ${u.err}`).join(\", \")}`);for(let{name:u,err:f}of i)n.includes(u)&&console.warn(`removing requested execution provider \"${u}\" from session options because it is not available: ${f}`);let s=t.filter(u=>a.has(typeof u==\"string\"?u:u.name));return[r,new Proxy(e,{get:(u,f)=>f===\"executionProviders\"?s:Reflect.get(u,f)})]}});var wt=E(()=>{\"use strict\";qe()});var ht,yt=E(()=>{\"use strict\";ht=\"1.22.0\"});var bt,C,Je=E(()=>{\"use strict\";yt();bt=\"warning\",C={wasm:{},webgl:{},webgpu:{},versions:{common:ht},set logLevel(e){if(e!==void 0){if(typeof e!=\"string\"||[\"verbose\",\"info\",\"warning\",\"error\",\"fatal\"].indexOf(e)===-1)throw new Error(`Unsupported logging level: ${e}`);bt=e}},get logLevel(){return bt}};Object.defineProperty(C,\"logLevel\",{enumerable:!0})});var O,gt=E(()=>{\"use strict\";Je();O=C});var Et,Tt,St=E(()=>{\"use strict\";Et=(e,t)=>{let n=typeof document<\"u\"?document.createElement(\"canvas\"):new OffscreenCanvas(1,1);n.width=e.dims[3],n.height=e.dims[2];let o=n.getContext(\"2d\");if(o!=null){let r,i;t?.tensorLayout!==void 0&&t.tensorLayout===\"NHWC\"?(r=e.dims[2],i=e.dims[3]):(r=e.dims[3],i=e.dims[2]);let a=t?.format!==void 0?t.format:\"RGB\",s=t?.norm,u,f;s===void 0||s.mean===void 0?u=[255,255,255,255]:typeof s.mean==\"number\"?u=[s.mean,s.mean,s.mean,s.mean]:(u=[s.mean[0],s.mean[1],s.mean[2],0],s.mean[3]!==void 0&&(u[3]=s.mean[3])),s===void 0||s.bias===void 0?f=[0,0,0,0]:typeof s.bias==\"number\"?f=[s.bias,s.bias,s.bias,s.bias]:(f=[s.bias[0],s.bias[1],s.bias[2],0],s.bias[3]!==void 0&&(f[3]=s.bias[3]));let c=i*r,l=0,d=c,p=c*2,w=-1;a===\"RGBA\"?(l=0,d=c,p=c*2,w=c*3):a===\"RGB\"?(l=0,d=c,p=c*2):a===\"RBG\"&&(l=0,p=c,d=c*2);for(let b=0;b<i;b++)for(let I=0;I<r;I++){let m=(e.data[l++]-f[0])*u[0],h=(e.data[d++]-f[1])*u[1],P=(e.data[p++]-f[2])*u[2],g=w===-1?255:(e.data[w++]-f[3])*u[3];o.fillStyle=\"rgba(\"+m+\",\"+h+\",\"+P+\",\"+g+\")\",o.fillRect(I,b,1,1)}if(\"toDataURL\"in n)return n.toDataURL();throw new Error(\"toDataURL is not supported\")}else throw new Error(\"Can not access image data\")},Tt=(e,t)=>{let n=typeof document<\"u\"?document.createElement(\"canvas\").getContext(\"2d\"):new OffscreenCanvas(1,1).getContext(\"2d\"),o;if(n!=null){let r,i,a;t?.tensorLayout!==void 0&&t.tensorLayout===\"NHWC\"?(r=e.dims[2],i=e.dims[1],a=e.dims[3]):(r=e.dims[3],i=e.dims[2],a=e.dims[1]);let s=t!==void 0&&t.format!==void 0?t.format:\"RGB\",u=t?.norm,f,c;u===void 0||u.mean===void 0?f=[255,255,255,255]:typeof u.mean==\"number\"?f=[u.mean,u.mean,u.mean,u.mean]:(f=[u.mean[0],u.mean[1],u.mean[2],255],u.mean[3]!==void 0&&(f[3]=u.mean[3])),u===void 0||u.bias===void 0?c=[0,0,0,0]:typeof u.bias==\"number\"?c=[u.bias,u.bias,u.bias,u.bias]:(c=[u.bias[0],u.bias[1],u.bias[2],0],u.bias[3]!==void 0&&(c[3]=u.bias[3]));let l=i*r;if(t!==void 0&&(t.format!==void 0&&a===4&&t.format!==\"RGBA\"||a===3&&t.format!==\"RGB\"&&t.format!==\"BGR\"))throw new Error(\"Tensor format doesn't match input tensor dims\");let d=4,p=0,w=1,b=2,I=3,m=0,h=l,P=l*2,g=-1;s===\"RGBA\"?(m=0,h=l,P=l*2,g=l*3):s===\"RGB\"?(m=0,h=l,P=l*2):s===\"RBG\"&&(m=0,P=l,h=l*2),o=n.createImageData(r,i);for(let S=0;S<i*r;p+=d,w+=d,b+=d,I+=d,S++)o.data[p]=(e.data[m++]-c[0])*f[0],o.data[w]=(e.data[h++]-c[1])*f[1],o.data[b]=(e.data[P++]-c[2])*f[2],o.data[I]=g===-1?255:(e.data[g++]-c[3])*f[3]}else throw new Error(\"Can not access image data\");return o}});var Ze,At,Ot,It,Pt,Lt,xt=E(()=>{\"use strict\";Ee();Ze=(e,t)=>{if(e===void 0)throw new Error(\"Image buffer must be defined\");if(t.height===void 0||t.width===void 0)throw new Error(\"Image height and width must be defined\");if(t.tensorLayout===\"NHWC\")throw new Error(\"NHWC Tensor layout is not supported yet\");let{height:n,width:o}=t,r=t.norm??{mean:255,bias:0},i,a;typeof r.mean==\"number\"?i=[r.mean,r.mean,r.mean,r.mean]:i=[r.mean[0],r.mean[1],r.mean[2],r.mean[3]??255],typeof r.bias==\"number\"?a=[r.bias,r.bias,r.bias,r.bias]:a=[r.bias[0],r.bias[1],r.bias[2],r.bias[3]??0];let s=t.format!==void 0?t.format:\"RGBA\",u=t.tensorFormat!==void 0&&t.tensorFormat!==void 0?t.tensorFormat:\"RGB\",f=n*o,c=u===\"RGBA\"?new Float32Array(f*4):new Float32Array(f*3),l=4,d=0,p=1,w=2,b=3,I=0,m=f,h=f*2,P=-1;s===\"RGB\"&&(l=3,d=0,p=1,w=2,b=-1),u===\"RGBA\"?P=f*3:u===\"RBG\"?(I=0,h=f,m=f*2):u===\"BGR\"&&(h=0,m=f,I=f*2);for(let S=0;S<f;S++,d+=l,w+=l,p+=l,b+=l)c[I++]=(e[d]+a[0])/i[0],c[m++]=(e[p]+a[1])/i[1],c[h++]=(e[w]+a[2])/i[2],P!==-1&&b!==-1&&(c[P++]=(e[b]+a[3])/i[3]);return u===\"RGBA\"?new U(\"float32\",c,[1,4,n,o]):new U(\"float32\",c,[1,3,n,o])},At=async(e,t)=>{let n=typeof HTMLImageElement<\"u\"&&e instanceof HTMLImageElement,o=typeof ImageData<\"u\"&&e instanceof ImageData,r=typeof ImageBitmap<\"u\"&&e instanceof ImageBitmap,i=typeof e==\"string\",a,s=t??{},u=()=>{if(typeof document<\"u\")return document.createElement(\"canvas\");if(typeof OffscreenCanvas<\"u\")return new OffscreenCanvas(1,1);throw new Error(\"Canvas is not supported\")},f=c=>typeof HTMLCanvasElement<\"u\"&&c instanceof HTMLCanvasElement||c instanceof OffscreenCanvas?c.getContext(\"2d\"):null;if(n){let c=u();c.width=e.width,c.height=e.height;let l=f(c);if(l!=null){let d=e.height,p=e.width;if(t!==void 0&&t.resizedHeight!==void 0&&t.resizedWidth!==void 0&&(d=t.resizedHeight,p=t.resizedWidth),t!==void 0){if(s=t,t.tensorFormat!==void 0)throw new Error(\"Image input config format must be RGBA for HTMLImageElement\");s.tensorFormat=\"RGBA\",s.height=d,s.width=p}else s.tensorFormat=\"RGBA\",s.height=d,s.width=p;l.drawImage(e,0,0),a=l.getImageData(0,0,p,d).data}else throw new Error(\"Can not access image data\")}else if(o){let c,l;if(t!==void 0&&t.resizedWidth!==void 0&&t.resizedHeight!==void 0?(c=t.resizedHeight,l=t.resizedWidth):(c=e.height,l=e.width),t!==void 0&&(s=t),s.format=\"RGBA\",s.height=c,s.width=l,t!==void 0){let d=u();d.width=l,d.height=c;let p=f(d);if(p!=null)p.putImageData(e,0,0),a=p.getImageData(0,0,l,c).data;else throw new Error(\"Can not access image data\")}else a=e.data}else if(r){if(t===void 0)throw new Error(\"Please provide image config with format for Imagebitmap\");let c=u();c.width=e.width,c.height=e.height;let l=f(c);if(l!=null){let d=e.height,p=e.width;return l.drawImage(e,0,0,p,d),a=l.getImageData(0,0,p,d).data,s.height=d,s.width=p,Ze(a,s)}else throw new Error(\"Can not access image data\")}else{if(i)return new Promise((c,l)=>{let d=u(),p=f(d);if(!e||!p)return l();let w=new Image;w.crossOrigin=\"Anonymous\",w.src=e,w.onload=()=>{d.width=w.width,d.height=w.height,p.drawImage(w,0,0,d.width,d.height);let b=p.getImageData(0,0,d.width,d.height);s.height=d.height,s.width=d.width,c(Ze(b.data,s))}});throw new Error(\"Input data provided is not supported - aborted tensor creation\")}if(a!==void 0)return Ze(a,s);throw new Error(\"Input data provided is not supported - aborted tensor creation\")},Ot=(e,t)=>{let{width:n,height:o,download:r,dispose:i}=t,a=[1,o,n,4];return new U({location:\"texture\",type:\"float32\",texture:e,dims:a,download:r,dispose:i})},It=(e,t)=>{let{dataType:n,dims:o,download:r,dispose:i}=t;return new U({location:\"gpu-buffer\",type:n??\"float32\",gpuBuffer:e,dims:o,download:r,dispose:i})},Pt=(e,t)=>{let{dataType:n,dims:o,download:r,dispose:i}=t;return new U({location:\"ml-tensor\",type:n??\"float32\",mlTensor:e,dims:o,download:r,dispose:i})},Lt=(e,t,n)=>new U({location:\"cpu-pinned\",type:e,data:t,dims:n??[t.length]})});var Z,de,vt,Bt,Ut=E(()=>{\"use strict\";Z=new Map([[\"float32\",Float32Array],[\"uint8\",Uint8Array],[\"int8\",Int8Array],[\"uint16\",Uint16Array],[\"int16\",Int16Array],[\"int32\",Int32Array],[\"bool\",Uint8Array],[\"float64\",Float64Array],[\"uint32\",Uint32Array],[\"int4\",Uint8Array],[\"uint4\",Uint8Array]]),de=new Map([[Float32Array,\"float32\"],[Uint8Array,\"uint8\"],[Int8Array,\"int8\"],[Uint16Array,\"uint16\"],[Int16Array,\"int16\"],[Int32Array,\"int32\"],[Float64Array,\"float64\"],[Uint32Array,\"uint32\"]]),vt=!1,Bt=()=>{if(!vt){vt=!0;let e=typeof BigInt64Array<\"u\"&&BigInt64Array.from,t=typeof BigUint64Array<\"u\"&&BigUint64Array.from,n=globalThis.Float16Array,o=typeof n<\"u\"&&n.from;e&&(Z.set(\"int64\",BigInt64Array),de.set(BigInt64Array,\"int64\")),t&&(Z.set(\"uint64\",BigUint64Array),de.set(BigUint64Array,\"uint64\")),o?(Z.set(\"float16\",n),de.set(n,\"float16\")):Z.set(\"float16\",Uint16Array)}}});var _t,Mt,Dt=E(()=>{\"use strict\";Ee();_t=e=>{let t=1;for(let n=0;n<e.length;n++){let o=e[n];if(typeof o!=\"number\"||!Number.isSafeInteger(o))throw new TypeError(`dims[${n}] must be an integer, got: ${o}`);if(o<0)throw new RangeError(`dims[${n}] must be a non-negative integer, got: ${o}`);t*=o}return t},Mt=(e,t)=>{switch(e.location){case\"cpu\":return new U(e.type,e.data,t);case\"cpu-pinned\":return new U({location:\"cpu-pinned\",data:e.data,type:e.type,dims:t});case\"texture\":return new U({location:\"texture\",texture:e.texture,type:e.type,dims:t});case\"gpu-buffer\":return new U({location:\"gpu-buffer\",gpuBuffer:e.gpuBuffer,type:e.type,dims:t});case\"ml-tensor\":return new U({location:\"ml-tensor\",mlTensor:e.mlTensor,type:e.type,dims:t});default:throw new Error(`tensorReshape: tensor location ${e.location} is not supported`)}}});var U,Ee=E(()=>{\"use strict\";St();xt();Ut();Dt();U=class{constructor(t,n,o){Bt();let r,i;if(typeof t==\"object\"&&\"location\"in t)switch(this.dataLocation=t.location,r=t.type,i=t.dims,t.location){case\"cpu-pinned\":{let s=Z.get(r);if(!s)throw new TypeError(`unsupported type \"${r}\" to create tensor from pinned buffer`);if(!(t.data instanceof s))throw new TypeError(`buffer should be of type ${s.name}`);this.cpuData=t.data;break}case\"texture\":{if(r!==\"float32\")throw new TypeError(`unsupported type \"${r}\" to create tensor from texture`);this.gpuTextureData=t.texture,this.downloader=t.download,this.disposer=t.dispose;break}case\"gpu-buffer\":{if(r!==\"float32\"&&r!==\"float16\"&&r!==\"int32\"&&r!==\"int64\"&&r!==\"uint32\"&&r!==\"uint8\"&&r!==\"bool\"&&r!==\"uint4\"&&r!==\"int4\")throw new TypeError(`unsupported type \"${r}\" to create tensor from gpu buffer`);this.gpuBufferData=t.gpuBuffer,this.downloader=t.download,this.disposer=t.dispose;break}case\"ml-tensor\":{if(r!==\"float32\"&&r!==\"float16\"&&r!==\"int32\"&&r!==\"int64\"&&r!==\"uint32\"&&r!==\"uint64\"&&r!==\"int8\"&&r!==\"uint8\"&&r!==\"bool\"&&r!==\"uint4\"&&r!==\"int4\")throw new TypeError(`unsupported type \"${r}\" to create tensor from MLTensor`);this.mlTensorData=t.mlTensor,this.downloader=t.download,this.disposer=t.dispose;break}default:throw new Error(`Tensor constructor: unsupported location '${this.dataLocation}'`)}else{let s,u;if(typeof t==\"string\")if(r=t,u=o,t===\"string\"){if(!Array.isArray(n))throw new TypeError(\"A string tensor's data must be a string array.\");s=n}else{let f=Z.get(t);if(f===void 0)throw new TypeError(`Unsupported tensor type: ${t}.`);if(Array.isArray(n)){if(t===\"float16\"&&f===Uint16Array||t===\"uint4\"||t===\"int4\")throw new TypeError(`Creating a ${t} tensor from number array is not supported. Please use ${f.name} as data.`);t===\"uint64\"||t===\"int64\"?s=f.from(n,BigInt):s=f.from(n)}else if(n instanceof f)s=n;else if(n instanceof Uint8ClampedArray)if(t===\"uint8\")s=Uint8Array.from(n);else throw new TypeError(\"A Uint8ClampedArray tensor's data must be type of uint8\");else if(t===\"float16\"&&n instanceof Uint16Array&&f!==Uint16Array)s=new globalThis.Float16Array(n.buffer,n.byteOffset,n.length);else throw new TypeError(`A ${r} tensor's data must be type of ${f}`)}else if(u=n,Array.isArray(t)){if(t.length===0)throw new TypeError(\"Tensor type cannot be inferred from an empty array.\");let f=typeof t[0];if(f===\"string\")r=\"string\",s=t;else if(f===\"boolean\")r=\"bool\",s=Uint8Array.from(t);else throw new TypeError(`Invalid element type of data array: ${f}.`)}else if(t instanceof Uint8ClampedArray)r=\"uint8\",s=Uint8Array.from(t);else{let f=de.get(t.constructor);if(f===void 0)throw new TypeError(`Unsupported type for tensor data: ${t.constructor}.`);r=f,s=t}if(u===void 0)u=[s.length];else if(!Array.isArray(u))throw new TypeError(\"A tensor's dims must be a number array\");i=u,this.cpuData=s,this.dataLocation=\"cpu\"}let a=_t(i);if(this.cpuData&&a!==this.cpuData.length&&!((r===\"uint4\"||r===\"int4\")&&Math.ceil(a/2)===this.cpuData.length))throw new Error(`Tensor's size(${a}) does not match data length(${this.cpuData.length}).`);this.type=r,this.dims=i,this.size=a}static async fromImage(t,n){return At(t,n)}static fromTexture(t,n){return Ot(t,n)}static fromGpuBuffer(t,n){return It(t,n)}static fromMLTensor(t,n){return Pt(t,n)}static fromPinnedBuffer(t,n,o){return Lt(t,n,o)}toDataURL(t){return Et(this,t)}toImageData(t){return Tt(this,t)}get data(){if(this.ensureValid(),!this.cpuData)throw new Error(\"The data is not on CPU. Use `getData()` to download GPU data to CPU, or use `texture` or `gpuBuffer` property to access the GPU data directly.\");return this.cpuData}get location(){return this.dataLocation}get texture(){if(this.ensureValid(),!this.gpuTextureData)throw new Error(\"The data is not stored as a WebGL texture.\");return this.gpuTextureData}get gpuBuffer(){if(this.ensureValid(),!this.gpuBufferData)throw new Error(\"The data is not stored as a WebGPU buffer.\");return this.gpuBufferData}get mlTensor(){if(this.ensureValid(),!this.mlTensorData)throw new Error(\"The data is not stored as a WebNN MLTensor.\");return this.mlTensorData}async getData(t){switch(this.ensureValid(),this.dataLocation){case\"cpu\":case\"cpu-pinned\":return this.data;case\"texture\":case\"gpu-buffer\":case\"ml-tensor\":{if(!this.downloader)throw new Error(\"The current tensor is not created with a specified data downloader.\");if(this.isDownloading)throw new Error(\"The current tensor is being downloaded.\");try{this.isDownloading=!0;let n=await this.downloader();return this.downloader=void 0,this.dataLocation=\"cpu\",this.cpuData=n,t&&this.disposer&&(this.disposer(),this.disposer=void 0),n}finally{this.isDownloading=!1}}default:throw new Error(`cannot get data from location: ${this.dataLocation}`)}}dispose(){if(this.isDownloading)throw new Error(\"The current tensor is being downloaded.\");this.disposer&&(this.disposer(),this.disposer=void 0),this.cpuData=void 0,this.gpuTextureData=void 0,this.gpuBufferData=void 0,this.mlTensorData=void 0,this.downloader=void 0,this.isDownloading=void 0,this.dataLocation=\"none\"}ensureValid(){if(this.dataLocation===\"none\")throw new Error(\"The tensor is disposed.\")}reshape(t){if(this.ensureValid(),this.downloader||this.disposer)throw new Error(\"Cannot reshape a tensor that owns GPU resource.\");return Mt(this,t)}}});var N,Xe=E(()=>{\"use strict\";Ee();N=U});var Ke,Ct,Y,q,Qe=E(()=>{\"use strict\";Je();Ke=(e,t)=>{(typeof C.trace>\"u\"?!C.wasm.trace:!C.trace)||console.timeStamp(`${e}::ORT::${t}`)},Ct=(e,t)=>{let n=new Error().stack?.split(/\\r\\n|\\r|\\n/g)||[],o=!1;for(let r=0;r<n.length;r++){if(o&&!n[r].includes(\"TRACE_FUNC\")){let i=`FUNC_${e}::${n[r].trim().split(\" \")[1]}`;t&&(i+=`::${t}`),Ke(\"CPU\",i);return}n[r].includes(\"TRACE_FUNC\")&&(o=!0)}},Y=e=>{(typeof C.trace>\"u\"?!C.wasm.trace:!C.trace)||Ct(\"BEGIN\",e)},q=e=>{(typeof C.trace>\"u\"?!C.wasm.trace:!C.trace)||Ct(\"END\",e)}});var Te,Rt=E(()=>{\"use strict\";qe();Xe();Qe();Te=class e{constructor(t){this.handler=t}async run(t,n,o){Y();let r={},i={};if(typeof t!=\"object\"||t===null||t instanceof N||Array.isArray(t))throw new TypeError(\"'feeds' must be an object that use input names as keys and OnnxValue as corresponding values.\");let a=!0;if(typeof n==\"object\"){if(n===null)throw new TypeError(\"Unexpected argument[1]: cannot be null.\");if(n instanceof N)throw new TypeError(\"'fetches' cannot be a Tensor\");if(Array.isArray(n)){if(n.length===0)throw new TypeError(\"'fetches' cannot be an empty array.\");a=!1;for(let f of n){if(typeof f!=\"string\")throw new TypeError(\"'fetches' must be a string array or an object.\");if(this.outputNames.indexOf(f)===-1)throw new RangeError(`'fetches' contains invalid output name: ${f}.`);r[f]=null}if(typeof o==\"object\"&&o!==null)i=o;else if(typeof o<\"u\")throw new TypeError(\"'options' must be an object.\")}else{let f=!1,c=Object.getOwnPropertyNames(n);for(let l of this.outputNames)if(c.indexOf(l)!==-1){let d=n[l];(d===null||d instanceof N)&&(f=!0,a=!1,r[l]=d)}if(f){if(typeof o==\"object\"&&o!==null)i=o;else if(typeof o<\"u\")throw new TypeError(\"'options' must be an object.\")}else i=n}}else if(typeof n<\"u\")throw new TypeError(\"Unexpected argument[1]: must be 'fetches' or 'options'.\");for(let f of this.inputNames)if(typeof t[f]>\"u\")throw new Error(`input '${f}' is missing in 'feeds'.`);if(a)for(let f of this.outputNames)r[f]=null;let s=await this.handler.run(t,r,i),u={};for(let f in s)if(Object.hasOwnProperty.call(s,f)){let c=s[f];c instanceof N?u[f]=c:u[f]=new N(c.type,c.data,c.dims)}return q(),u}async release(){return this.handler.dispose()}static async create(t,n,o,r){Y();let i,a={};if(typeof t==\"string\"){if(i=t,typeof n==\"object\"&&n!==null)a=n;else if(typeof n<\"u\")throw new TypeError(\"'options' must be an object.\")}else if(t instanceof Uint8Array){if(i=t,typeof n==\"object\"&&n!==null)a=n;else if(typeof n<\"u\")throw new TypeError(\"'options' must be an object.\")}else if(t instanceof ArrayBuffer||typeof SharedArrayBuffer<\"u\"&&t instanceof SharedArrayBuffer){let c=t,l=0,d=t.byteLength;if(typeof n==\"object\"&&n!==null)a=n;else if(typeof n==\"number\"){if(l=n,!Number.isSafeInteger(l))throw new RangeError(\"'byteOffset' must be an integer.\");if(l<0||l>=c.byteLength)throw new RangeError(`'byteOffset' is out of range [0, ${c.byteLength}).`);if(d=t.byteLength-l,typeof o==\"number\"){if(d=o,!Number.isSafeInteger(d))throw new RangeError(\"'byteLength' must be an integer.\");if(d<=0||l+d>c.byteLength)throw new RangeError(`'byteLength' is out of range (0, ${c.byteLength-l}].`);if(typeof r==\"object\"&&r!==null)a=r;else if(typeof r<\"u\")throw new TypeError(\"'options' must be an object.\")}else if(typeof o<\"u\")throw new TypeError(\"'byteLength' must be a number.\")}else if(typeof n<\"u\")throw new TypeError(\"'options' must be an object.\");i=new Uint8Array(c,l,d)}else throw new TypeError(\"Unexpected argument[0]: must be 'path' or 'buffer'.\");let[s,u]=await mt(a),f=await s.createInferenceSessionHandler(i,u);return q(),new e(f)}startProfiling(){this.handler.startProfiling()}endProfiling(){this.handler.endProfiling()}get inputNames(){return this.handler.inputNames}get outputNames(){return this.handler.outputNames}get inputMetadata(){return this.handler.inputMetadata}get outputMetadata(){return this.handler.outputMetadata}}});var Ft,kt=E(()=>{\"use strict\";Rt();Ft=Te});var Nt=E(()=>{\"use strict\"});var Wt=E(()=>{\"use strict\"});var Gt=E(()=>{\"use strict\"});var $t=E(()=>{\"use strict\"});var et={};be(et,{InferenceSession:()=>Ft,TRACE:()=>Ke,TRACE_FUNC_BEGIN:()=>Y,TRACE_FUNC_END:()=>q,Tensor:()=>N,env:()=>O,registerBackend:()=>re});var X=E(()=>{\"use strict\";wt();gt();kt();Xe();Nt();Wt();Qe();Gt();$t()});var Se=E(()=>{\"use strict\"});var Vt={};be(Vt,{default:()=>xn});var Ht,jt,xn,Yt=E(()=>{\"use strict\";tt();K();Ae();Ht=\"ort-wasm-proxy-worker\",jt=globalThis.self?.name===Ht;jt&&(self.onmessage=e=>{let{type:t,in:n}=e.data;try{switch(t){case\"init-wasm\":Oe(n.wasm).then(()=>{Ie(n).then(()=>{postMessage({type:t})},o=>{postMessage({type:t,err:o})})},o=>{postMessage({type:t,err:o})});break;case\"init-ep\":{let{epName:o,env:r}=n;Pe(r,o).then(()=>{postMessage({type:t})},i=>{postMessage({type:t,err:i})});break}case\"copy-from\":{let{buffer:o}=n,r=le(o);postMessage({type:t,out:r});break}case\"create\":{let{model:o,options:r}=n;Le(o,r).then(i=>{postMessage({type:t,out:i})},i=>{postMessage({type:t,err:i})});break}case\"release\":xe(n),postMessage({type:t});break;case\"run\":{let{sessionId:o,inputIndices:r,inputs:i,outputIndices:a,options:s}=n;ve(o,r,i,a,new Array(a.length).fill(null),s).then(u=>{u.some(f=>f[3]!==\"cpu\")?postMessage({type:t,err:\"Proxy does not support non-cpu tensor location.\"}):postMessage({type:t,out:u},Ue([...i,...u]))},u=>{postMessage({type:t,err:u})});break}case\"end-profiling\":Be(n),postMessage({type:t});break;default:}}catch(o){postMessage({type:t,err:o})}});xn=jt?null:e=>new Worker(e??R,{type:\"classic\",name:Ht})});var vn,Bn,R,_e,nt,Un,_n,Zt,Mn,qt,Xt,Jt,Kt,Ae=E(()=>{\"use strict\";Se();vn=typeof location>\"u\"?void 0:location.origin,Bn=()=>{if(!!1)return typeof document<\"u\"?document.currentScript?.src:typeof self<\"u\"?self.location?.href:void 0},R=Bn(),_e=()=>{if(R&&!R.startsWith(\"blob:\"))return R.substring(0,R.lastIndexOf(\"/\")+1)},nt=(e,t)=>{try{let n=t??R;return(n?new URL(e,n):new URL(e)).origin===vn}catch{return!1}},Un=(e,t)=>{let n=t??R;try{return(n?new URL(e,n):new URL(e)).href}catch{return}},_n=(e,t)=>`${t??\"./\"}${e}`,Zt=async e=>{let n=await(await fetch(e,{credentials:\"same-origin\"})).blob();return URL.createObjectURL(n)},Mn=async e=>(await import(/*webpackIgnore:true*/e)).default,qt=(Yt(),Ye(Vt)).default,Xt=async()=>{if(!R)throw new Error(\"Failed to load proxy worker: cannot determine the script source URL.\");if(nt(R))return[void 0,qt()];let e=await Zt(R);return[e,qt(e)]},Jt=void 0,Kt=async(e,t,n)=>{if(!e&&!t&&Jt&&R&&nt(R))return[void 0,Jt];{let o=\"ort-wasm-simd-threaded.mjs\",r=e??Un(o,t),i=!!1&&n&&r&&!nt(r,t),a=i?await Zt(r):r??_n(o,t);return[i?a:void 0,await Mn(a)]}}});var rt,ot,Me,Qt,Dn,Cn,Rn,Oe,A,K=E(()=>{\"use strict\";Ae();ot=!1,Me=!1,Qt=!1,Dn=()=>{if(typeof SharedArrayBuffer>\"u\")return!1;try{return typeof MessageChannel<\"u\"&&new MessageChannel().port1.postMessage(new SharedArrayBuffer(1)),WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,5,4,1,3,1,1,10,11,1,9,0,65,0,254,16,2,0,26,11]))}catch{return!1}},Cn=()=>{try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,30,1,28,0,65,0,253,15,253,12,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,253,186,1,26,11]))}catch{return!1}},Rn=()=>{try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,19,1,17,0,65,1,253,15,65,2,253,15,65,3,253,15,253,147,2,11]))}catch{return!1}},Oe=async e=>{if(ot)return Promise.resolve();if(Me)throw new Error(\"multiple calls to 'initializeWebAssembly()' detected.\");if(Qt)throw new Error(\"previous call to 'initializeWebAssembly()' failed.\");Me=!0;let t=e.initTimeout,n=e.numThreads;if(e.simd!==!1){if(e.simd===\"relaxed\"){if(!Rn())throw new Error(\"Relaxed WebAssembly SIMD is not supported in the current environment.\")}else if(!Cn())throw new Error(\"WebAssembly SIMD is not supported in the current environment.\")}let o=Dn();n>1&&!o&&(typeof self<\"u\"&&!self.crossOriginIsolated&&console.warn(\"env.wasm.numThreads is set to \"+n+\", but this will not work unless you enable crossOriginIsolated mode. See https://web.dev/cross-origin-isolation-guide/ for more info.\"),console.warn(\"WebAssembly multi-threading is not supported in the current environment. Falling back to single-threading.\"),e.numThreads=n=1);let r=e.wasmPaths,i=typeof r==\"string\"?r:void 0,a=r?.mjs,s=a?.href??a,u=r?.wasm,f=u?.href??u,c=e.wasmBinary,[l,d]=await Kt(s,i,n>1),p=!1,w=[];if(t>0&&w.push(new Promise(b=>{setTimeout(()=>{p=!0,b()},t)})),w.push(new Promise((b,I)=>{let m={numThreads:n};if(c)m.wasmBinary=c;else if(f||i)m.locateFile=h=>f??i+h;else if(s&&s.indexOf(\"blob:\")!==0)m.locateFile=h=>new URL(h,s).href;else if(l){let h=_e();h&&(m.locateFile=P=>h+P)}d(m).then(h=>{Me=!1,ot=!0,rt=h,b(),l&&URL.revokeObjectURL(l)},h=>{Me=!1,Qt=!0,I(h)})})),await Promise.race(w),p)throw new Error(`WebAssembly backend initializing failed due to timeout: ${t}ms`)},A=()=>{if(ot&&rt)return rt;throw new Error(\"WebAssembly is not initialized yet.\")}});var F,pe,T,De=E(()=>{\"use strict\";K();F=(e,t)=>{let n=A(),o=n.lengthBytesUTF8(e)+1,r=n._malloc(o);return n.stringToUTF8(e,r,o),t.push(r),r},pe=(e,t,n,o)=>{if(typeof e==\"object\"&&e!==null){if(n.has(e))throw new Error(\"Circular reference in options\");n.add(e)}Object.entries(e).forEach(([r,i])=>{let a=t?t+r:r;if(typeof i==\"object\")pe(i,a+\".\",n,o);else if(typeof i==\"string\"||typeof i==\"number\")o(a,i.toString());else if(typeof i==\"boolean\")o(a,i?\"1\":\"0\");else throw new Error(`Can't handle extra config type: ${typeof i}`)})},T=e=>{let t=A(),n=t.stackSave();try{let o=t.PTR_SIZE,r=t.stackAlloc(2*o);t._OrtGetLastError(r,r+o);let i=Number(t.getValue(r,o===4?\"i32\":\"i64\")),a=t.getValue(r+o,\"*\"),s=a?t.UTF8ToString(a):\"\";throw new Error(`${e} ERROR_CODE: ${i}, ERROR_MESSAGE: ${s}`)}finally{t.stackRestore(n)}}});var en,tn=E(()=>{\"use strict\";K();De();en=e=>{let t=A(),n=0,o=[],r=e||{};try{if(e?.logSeverityLevel===void 0)r.logSeverityLevel=2;else if(typeof e.logSeverityLevel!=\"number\"||!Number.isInteger(e.logSeverityLevel)||e.logSeverityLevel<0||e.logSeverityLevel>4)throw new Error(`log serverity level is not valid: ${e.logSeverityLevel}`);if(e?.logVerbosityLevel===void 0)r.logVerbosityLevel=0;else if(typeof e.logVerbosityLevel!=\"number\"||!Number.isInteger(e.logVerbosityLevel))throw new Error(`log verbosity level is not valid: ${e.logVerbosityLevel}`);e?.terminate===void 0&&(r.terminate=!1);let i=0;return e?.tag!==void 0&&(i=F(e.tag,o)),n=t._OrtCreateRunOptions(r.logSeverityLevel,r.logVerbosityLevel,!!r.terminate,i),n===0&&T(\"Can't create run options.\"),e?.extra!==void 0&&pe(e.extra,\"\",new WeakSet,(a,s)=>{let u=F(a,o),f=F(s,o);t._OrtAddRunConfigEntry(n,u,f)!==0&&T(`Can't set a run config entry: ${a} - ${s}.`)}),[n,o]}catch(i){throw n!==0&&t._OrtReleaseRunOptions(n),o.forEach(a=>t._free(a)),i}}});var Fn,kn,Nn,Ce,Wn,nn,rn=E(()=>{\"use strict\";K();De();Fn=e=>{switch(e){case\"disabled\":return 0;case\"basic\":return 1;case\"extended\":return 2;case\"all\":return 99;default:throw new Error(`unsupported graph optimization level: ${e}`)}},kn=e=>{switch(e){case\"sequential\":return 0;case\"parallel\":return 1;default:throw new Error(`unsupported execution mode: ${e}`)}},Nn=e=>{e.extra||(e.extra={}),e.extra.session||(e.extra.session={});let t=e.extra.session;t.use_ort_model_bytes_directly||(t.use_ort_model_bytes_directly=\"1\"),e.executionProviders&&e.executionProviders.some(n=>(typeof n==\"string\"?n:n.name)===\"webgpu\")&&(e.enableMemPattern=!1)},Ce=(e,t,n,o)=>{let r=F(t,o),i=F(n,o);A()._OrtAddSessionConfigEntry(e,r,i)!==0&&T(`Can't set a session config entry: ${t} - ${n}.`)},Wn=async(e,t,n)=>{for(let o of t){let r=typeof o==\"string\"?o:o.name,i=[];switch(r){case\"webnn\":if(r=\"WEBNN\",typeof o!=\"string\"){let l=o?.deviceType;l&&Ce(e,\"deviceType\",l,n)}break;case\"webgpu\":if(r=\"JS\",typeof o!=\"string\"){let c=o;if(c?.preferredLayout){if(c.preferredLayout!==\"NCHW\"&&c.preferredLayout!==\"NHWC\")throw new Error(`preferredLayout must be either 'NCHW' or 'NHWC': ${c.preferredLayout}`);Ce(e,\"preferredLayout\",c.preferredLayout,n)}}break;case\"wasm\":case\"cpu\":continue;default:throw new Error(`not supported execution provider: ${r}`)}let a=F(r,n),s=i.length,u=0,f=0;if(s>0){u=A()._malloc(s*A().PTR_SIZE),n.push(u),f=A()._malloc(s*A().PTR_SIZE),n.push(f);for(let c=0;c<s;c++)A().setValue(u+c*A().PTR_SIZE,i[c][0],\"*\"),A().setValue(f+c*A().PTR_SIZE,i[c][1],\"*\")}await A()._OrtAppendExecutionProvider(e,a,u,f,s)!==0&&T(`Can't append execution provider: ${r}.`)}},nn=async e=>{let t=A(),n=0,o=[],r=e||{};Nn(r);try{let i=Fn(r.graphOptimizationLevel??\"all\"),a=kn(r.executionMode??\"sequential\"),s=typeof r.logId==\"string\"?F(r.logId,o):0,u=r.logSeverityLevel??2;if(!Number.isInteger(u)||u<0||u>4)throw new Error(`log serverity level is not valid: ${u}`);let f=r.logVerbosityLevel??0;if(!Number.isInteger(f)||f<0||f>4)throw new Error(`log verbosity level is not valid: ${f}`);let c=typeof r.optimizedModelFilePath==\"string\"?F(r.optimizedModelFilePath,o):0;if(n=t._OrtCreateSessionOptions(i,!!r.enableCpuMemArena,!!r.enableMemPattern,a,!!r.enableProfiling,0,s,u,f,c),n===0&&T(\"Can't create session options.\"),r.executionProviders&&await Wn(n,r.executionProviders,o),r.enableGraphCapture!==void 0){if(typeof r.enableGraphCapture!=\"boolean\")throw new Error(`enableGraphCapture must be a boolean value: ${r.enableGraphCapture}`);Ce(n,\"enableGraphCapture\",r.enableGraphCapture.toString(),o)}if(r.freeDimensionOverrides)for(let[l,d]of Object.entries(r.freeDimensionOverrides)){if(typeof l!=\"string\")throw new Error(`free dimension override name must be a string: ${l}`);if(typeof d!=\"number\"||!Number.isInteger(d)||d<0)throw new Error(`free dimension override value must be a non-negative integer: ${d}`);let p=F(l,o);t._OrtAddFreeDimensionOverride(n,p,d)!==0&&T(`Can't set a free dimension override: ${l} - ${d}.`)}return r.extra!==void 0&&pe(r.extra,\"\",new WeakSet,(l,d)=>{Ce(n,l,d,o)}),[n,o]}catch(i){throw n!==0&&t._OrtReleaseSessionOptions(n)!==0&&T(\"Can't release session options.\"),o.forEach(a=>t._free(a)),i}}});var oe,Re,se,on,sn,Fe,ke,an,st=E(()=>{\"use strict\";oe=e=>{switch(e){case\"int8\":return 3;case\"uint8\":return 2;case\"bool\":return 9;case\"int16\":return 5;case\"uint16\":return 4;case\"int32\":return 6;case\"uint32\":return 12;case\"float16\":return 10;case\"float32\":return 1;case\"float64\":return 11;case\"string\":return 8;case\"int64\":return 7;case\"uint64\":return 13;case\"int4\":return 22;case\"uint4\":return 21;default:throw new Error(`unsupported data type: ${e}`)}},Re=e=>{switch(e){case 3:return\"int8\";case 2:return\"uint8\";case 9:return\"bool\";case 5:return\"int16\";case 4:return\"uint16\";case 6:return\"int32\";case 12:return\"uint32\";case 10:return\"float16\";case 1:return\"float32\";case 11:return\"float64\";case 8:return\"string\";case 7:return\"int64\";case 13:return\"uint64\";case 22:return\"int4\";case 21:return\"uint4\";default:throw new Error(`unsupported data type: ${e}`)}},se=(e,t)=>{let n=[-1,4,1,1,2,2,4,8,-1,1,2,8,4,8,-1,-1,-1,-1,-1,-1,-1,.5,.5][e],o=typeof t==\"number\"?t:t.reduce((r,i)=>r*i,1);return n>0?Math.ceil(o*n):void 0},on=e=>{switch(e){case\"float16\":return typeof Float16Array<\"u\"&&Float16Array.from?Float16Array:Uint16Array;case\"float32\":return Float32Array;case\"uint8\":return Uint8Array;case\"int8\":return Int8Array;case\"uint16\":return Uint16Array;case\"int16\":return Int16Array;case\"int32\":return Int32Array;case\"bool\":return Uint8Array;case\"float64\":return Float64Array;case\"uint32\":return Uint32Array;case\"int64\":return BigInt64Array;case\"uint64\":return BigUint64Array;default:throw new Error(`unsupported type: ${e}`)}},sn=e=>{switch(e){case\"verbose\":return 0;case\"info\":return 1;case\"warning\":return 2;case\"error\":return 3;case\"fatal\":return 4;default:throw new Error(`unsupported logging level: ${e}`)}},Fe=e=>e===\"float32\"||e===\"float16\"||e===\"int32\"||e===\"int64\"||e===\"uint32\"||e===\"uint8\"||e===\"bool\"||e===\"uint4\"||e===\"int4\",ke=e=>e===\"float32\"||e===\"float16\"||e===\"int32\"||e===\"int64\"||e===\"uint32\"||e===\"uint64\"||e===\"int8\"||e===\"uint8\"||e===\"bool\"||e===\"uint4\"||e===\"int4\",an=e=>{switch(e){case\"none\":return 0;case\"cpu\":return 1;case\"cpu-pinned\":return 2;case\"texture\":return 3;case\"gpu-buffer\":return 4;case\"ml-tensor\":return 5;default:throw new Error(`unsupported data location: ${e}`)}}});var me,at=E(()=>{\"use strict\";Se();me=async e=>{if(typeof e==\"string\")if(!1)try{let{readFile:t}=Ve(\"node:fs/promises\");return new Uint8Array(await t(e))}catch(t){if(t.code===\"ERR_FS_FILE_TOO_LARGE\"){let{createReadStream:n}=Ve(\"node:fs\"),o=n(e),r=[];for await(let i of o)r.push(i);return new Uint8Array(Buffer.concat(r))}throw t}else{let t=await fetch(e);if(!t.ok)throw new Error(`failed to load external data file: ${e}`);let n=t.headers.get(\"Content-Length\"),o=n?parseInt(n,10):0;if(o<1073741824)return new Uint8Array(await t.arrayBuffer());{if(!t.body)throw new Error(`failed to load external data file: ${e}, no response body.`);let r=t.body.getReader(),i;try{i=new ArrayBuffer(o)}catch(s){if(s instanceof RangeError){let u=Math.ceil(o/65536);i=new WebAssembly.Memory({initial:u,maximum:u}).buffer}else throw s}let a=0;for(;;){let{done:s,value:u}=await r.read();if(s)break;let f=u.byteLength;new Uint8Array(i,a,f).set(u),a+=f}return new Uint8Array(i,0,o)}}else return e instanceof Blob?new Uint8Array(await e.arrayBuffer()):e instanceof Uint8Array?e:new Uint8Array(e)}});var Gn,Ie,Pe,ae,$n,un,le,Le,xe,fn,ve,Be,Ue,tt=E(()=>{\"use strict\";tn();rn();st();K();De();at();Gn=(e,t)=>{A()._OrtInit(e,t)!==0&&T(\"Can't initialize onnxruntime.\")},Ie=async e=>{Gn(e.wasm.numThreads,sn(e.logLevel))},Pe=async(e,t)=>{A().asyncInit?.()},ae=new Map,$n=e=>{let t=A(),n=t.stackSave();try{let o=t.PTR_SIZE,r=t.stackAlloc(2*o);t._OrtGetInputOutputCount(e,r,r+o)!==0&&T(\"Can't get session input/output count.\");let a=o===4?\"i32\":\"i64\";return[Number(t.getValue(r,a)),Number(t.getValue(r+o,a))]}finally{t.stackRestore(n)}},un=(e,t)=>{let n=A(),o=n.stackSave(),r=0;try{let i=n.PTR_SIZE,a=n.stackAlloc(2*i);n._OrtGetInputOutputMetadata(e,t,a,a+i)!==0&&T(\"Can't get session input/output metadata.\");let u=Number(n.getValue(a,\"*\"));r=Number(n.getValue(a+i,\"*\"));let f=n.HEAP32[r/4];if(f===0)return[u,0];let c=n.HEAPU32[r/4+1],l=[];for(let d=0;d<c;d++){let p=Number(n.getValue(r+8+d*i,\"*\"));l.push(p!==0?n.UTF8ToString(p):Number(n.getValue(r+8+(d+c)*i,\"*\")))}return[u,f,l]}finally{n.stackRestore(o),r!==0&&n._OrtFree(r)}},le=e=>{let t=A(),n=t._malloc(e.byteLength);if(n===0)throw new Error(`Can't create a session. failed to allocate a buffer of size ${e.byteLength}.`);return t.HEAPU8.set(e,n),[n,e.byteLength]},Le=async(e,t)=>{let n,o,r=A();Array.isArray(e)?[n,o]=e:e.buffer===r.HEAPU8.buffer?[n,o]=[e.byteOffset,e.byteLength]:[n,o]=le(e);let i=0,a=0,s=0,u=[],f=[],c=[];try{if([a,u]=await nn(t),t?.externalData&&r.mountExternalData){let g=[];for(let S of t.externalData){let B=typeof S==\"string\"?S:S.path;g.push(me(typeof S==\"string\"?S:S.data).then(D=>{r.mountExternalData(B,D)}))}await Promise.all(g)}for(let g of t?.executionProviders??[])if((typeof g==\"string\"?g:g.name)===\"webnn\"){if(r.shouldTransferToMLTensor=!1,typeof g!=\"string\"){let B=g,D=B?.context,_=B?.gpuDevice,te=B?.deviceType,fe=B?.powerPreference;D?r.currentContext=D:_?r.currentContext=await r.webnnCreateMLContext(_):r.currentContext=await r.webnnCreateMLContext({deviceType:te,powerPreference:fe})}else r.currentContext=await r.webnnCreateMLContext();break}i=await r._OrtCreateSession(n,o,a),r.webgpuOnCreateSession?.(i),i===0&&T(\"Can't create a session.\"),r.jsepOnCreateSession?.(),r.currentContext&&(r.webnnRegisterMLContext(i,r.currentContext),r.currentContext=void 0,r.shouldTransferToMLTensor=!0);let[l,d]=$n(i),p=!!t?.enableGraphCapture,w=[],b=[],I=[],m=[],h=[];for(let g=0;g<l;g++){let[S,B,D]=un(i,g);S===0&&T(\"Can't get an input name.\"),f.push(S);let _=r.UTF8ToString(S);w.push(_),I.push(B===0?{name:_,isTensor:!1}:{name:_,isTensor:!0,type:Re(B),shape:D})}for(let g=0;g<d;g++){let[S,B,D]=un(i,g+l);S===0&&T(\"Can't get an output name.\"),c.push(S);let _=r.UTF8ToString(S);b.push(_),m.push(B===0?{name:_,isTensor:!1}:{name:_,isTensor:!0,type:Re(B),shape:D})}return ae.set(i,[i,f,c,null,p,!1]),[i,w,b,I,m]}catch(l){throw f.forEach(d=>r._OrtFree(d)),c.forEach(d=>r._OrtFree(d)),s!==0&&r._OrtReleaseBinding(s)!==0&&T(\"Can't release IO binding.\"),i!==0&&r._OrtReleaseSession(i)!==0&&T(\"Can't release session.\"),l}finally{r._free(n),a!==0&&r._OrtReleaseSessionOptions(a)!==0&&T(\"Can't release session options.\"),u.forEach(l=>r._free(l)),r.unmountExternalData?.()}},xe=e=>{let t=A(),n=ae.get(e);if(!n)throw new Error(`cannot release session. invalid session id: ${e}`);let[o,r,i,a,s]=n;a&&(s&&t._OrtClearBoundOutputs(a.handle)!==0&&T(\"Can't clear bound outputs.\"),t._OrtReleaseBinding(a.handle)!==0&&T(\"Can't release IO binding.\")),t.jsepOnReleaseSession?.(e),t.webnnOnReleaseSession?.(e),t.webgpuOnReleaseSession?.(e),r.forEach(u=>t._OrtFree(u)),i.forEach(u=>t._OrtFree(u)),t._OrtReleaseSession(o)!==0&&T(\"Can't release session.\"),ae.delete(e)},fn=async(e,t,n,o,r,i,a=!1)=>{if(!e){t.push(0);return}let s=A(),u=s.PTR_SIZE,f=e[0],c=e[1],l=e[3],d=l,p,w;if(f===\"string\"&&(l===\"gpu-buffer\"||l===\"ml-tensor\"))throw new Error(\"String tensor is not supported on GPU.\");if(a&&l!==\"gpu-buffer\")throw new Error(`External buffer must be provided for input/output index ${i} when enableGraphCapture is true.`);if(l===\"gpu-buffer\"){let m=e[2].gpuBuffer;w=se(oe(f),c);{let h=s.jsepRegisterBuffer;if(!h)throw new Error('Tensor location \"gpu-buffer\" is not supported without using WebGPU.');p=h(o,i,m,w)}}else if(l===\"ml-tensor\"){let m=e[2].mlTensor;w=se(oe(f),c);let h=s.webnnRegisterMLTensor;if(!h)throw new Error('Tensor location \"ml-tensor\" is not supported without using WebNN.');p=h(o,m,oe(f),c)}else{let m=e[2];if(Array.isArray(m)){w=u*m.length,p=s._malloc(w),n.push(p);for(let h=0;h<m.length;h++){if(typeof m[h]!=\"string\")throw new TypeError(`tensor data at index ${h} is not a string`);s.setValue(p+h*u,F(m[h],n),\"*\")}}else{let h=s.webnnIsGraphInput,P=s.webnnIsGraphOutput;if(f!==\"string\"&&h&&P){let g=s.UTF8ToString(r);if(h(o,g)||P(o,g)){let S=oe(f);w=se(S,c),d=\"ml-tensor\";let B=s.webnnCreateTemporaryTensor,D=s.webnnUploadTensor;if(!B||!D)throw new Error('Tensor location \"ml-tensor\" is not supported without using WebNN.');let _=await B(o,S,c);D(_,new Uint8Array(m.buffer,m.byteOffset,m.byteLength)),p=_}else w=m.byteLength,p=s._malloc(w),n.push(p),s.HEAPU8.set(new Uint8Array(m.buffer,m.byteOffset,w),p)}else w=m.byteLength,p=s._malloc(w),n.push(p),s.HEAPU8.set(new Uint8Array(m.buffer,m.byteOffset,w),p)}}let b=s.stackSave(),I=s.stackAlloc(4*c.length);try{c.forEach((h,P)=>s.setValue(I+P*u,h,u===4?\"i32\":\"i64\"));let m=s._OrtCreateTensor(oe(f),p,w,I,c.length,an(d));m===0&&T(`Can't create tensor for input/output. session=${o}, index=${i}.`),t.push(m)}finally{s.stackRestore(b)}},ve=async(e,t,n,o,r,i)=>{let a=A(),s=a.PTR_SIZE,u=ae.get(e);if(!u)throw new Error(`cannot run inference. invalid session id: ${e}`);let f=u[0],c=u[1],l=u[2],d=u[3],p=u[4],w=u[5],b=t.length,I=o.length,m=0,h=[],P=[],g=[],S=[],B=a.stackSave(),D=a.stackAlloc(b*s),_=a.stackAlloc(b*s),te=a.stackAlloc(I*s),fe=a.stackAlloc(I*s);try{[m,h]=en(i);for(let y=0;y<b;y++)await fn(n[y],P,S,e,c[t[y]],t[y],p);for(let y=0;y<I;y++)await fn(r[y],g,S,e,l[o[y]],b+o[y],p);for(let y=0;y<b;y++)a.setValue(D+y*s,P[y],\"*\"),a.setValue(_+y*s,c[t[y]],\"*\");for(let y=0;y<I;y++)a.setValue(te+y*s,g[y],\"*\"),a.setValue(fe+y*s,l[o[y]],\"*\");a.jsepOnRunStart?.(f),a.webnnOnRunStart?.(f);let k;k=await a._OrtRun(f,_,D,b,fe,I,te,m),k!==0&&T(\"failed to call OrtRun().\");let $=[],ct=[];for(let y=0;y<I;y++){let z=Number(a.getValue(te+y*s,\"*\"));if(z===g[y]){$.push(r[y]);continue}let dt=a.stackSave(),G=a.stackAlloc(4*s),ne=!1,x,M=0;try{a._OrtGetTensorData(z,G,G+s,G+2*s,G+3*s)!==0&&T(`Can't access output tensor data on index ${y}.`);let He=s===4?\"i32\":\"i64\",he=Number(a.getValue(G,He));M=a.getValue(G+s,\"*\");let lt=a.getValue(G+s*2,\"*\"),Sn=Number(a.getValue(G+s*3,He)),H=[];for(let v=0;v<Sn;v++)H.push(Number(a.getValue(lt+v*s,He)));a._OrtFree(lt)!==0&&T(\"Can't free memory for tensor dims.\");let j=H.reduce((v,L)=>v*L,1);x=Re(he);let ce=d?.outputPreferredLocations[o[y]];if(x===\"string\"){if(ce===\"gpu-buffer\"||ce===\"ml-tensor\")throw new Error(\"String tensor is not supported on GPU.\");let v=[];for(let L=0;L<j;L++){let V=a.getValue(M+L*s,\"*\"),ye=a.getValue(M+(L+1)*s,\"*\"),pt=L===j-1?void 0:ye-V;v.push(a.UTF8ToString(V,pt))}$.push([x,H,v,\"cpu\"])}else if(ce===\"gpu-buffer\"&&j>0){let v=a.jsepGetBuffer;if(!v)throw new Error('preferredLocation \"gpu-buffer\" is not supported without using WebGPU.');let L=v(M),V=se(he,j);if(V===void 0||!Fe(x))throw new Error(`Unsupported data type: ${x}`);ne=!0,$.push([x,H,{gpuBuffer:L,download:a.jsepCreateDownloader(L,V,x),dispose:()=>{a._OrtReleaseTensor(z)!==0&&T(\"Can't release tensor.\")}},\"gpu-buffer\"])}else if(ce===\"ml-tensor\"&&j>0){let v=a.webnnEnsureTensor,L=a.webnnIsGraphInputOutputTypeSupported;if(!v||!L)throw new Error('preferredLocation \"ml-tensor\" is not supported without using WebNN.');if(se(he,j)===void 0||!ke(x))throw new Error(`Unsupported data type: ${x}`);if(!L(e,x,!1))throw new Error(`preferredLocation \"ml-tensor\" for ${x} output is not supported by current WebNN Context.`);let ye=await v(e,M,he,H,!1);ne=!0,$.push([x,H,{mlTensor:ye,download:a.webnnCreateMLTensorDownloader(M,x),dispose:()=>{a.webnnReleaseTensorId(M),a._OrtReleaseTensor(z)}},\"ml-tensor\"])}else if(ce===\"ml-tensor-cpu-output\"&&j>0){let v=a.webnnCreateMLTensorDownloader(M,x)(),L=$.length;ne=!0,ct.push((async()=>{let V=[L,await v];return a.webnnReleaseTensorId(M),a._OrtReleaseTensor(z),V})()),$.push([x,H,[],\"cpu\"])}else{let v=on(x),L=new v(j);new Uint8Array(L.buffer,L.byteOffset,L.byteLength).set(a.HEAPU8.subarray(M,M+L.byteLength)),$.push([x,H,L,\"cpu\"])}}finally{a.stackRestore(dt),x===\"string\"&&M&&a._free(M),ne||a._OrtReleaseTensor(z)}}d&&!p&&(a._OrtClearBoundOutputs(d.handle)!==0&&T(\"Can't clear bound outputs.\"),ae.set(e,[f,c,l,d,p,!1]));for(let[y,z]of await Promise.all(ct))$[y][2]=z;return $}finally{a.webnnOnRunEnd?.(f),a.stackRestore(B),P.forEach(k=>a._OrtReleaseTensor(k)),g.forEach(k=>a._OrtReleaseTensor(k)),S.forEach(k=>a._free(k)),m!==0&&a._OrtReleaseRunOptions(m),h.forEach(k=>a._free(k))}},Be=e=>{let t=A(),n=ae.get(e);if(!n)throw new Error(\"invalid session id\");let o=n[0],r=t._OrtEndProfiling(o);r===0&&T(\"Can't get an profile file name.\"),t._OrtFree(r)},Ue=e=>{let t=[];for(let n of e){let o=n[2];!Array.isArray(o)&&\"buffer\"in o&&t.push(o.buffer)}return t}});var ee,W,we,We,Ge,Ne,it,ut,ie,ue,Hn,cn,dn,ln,pn,mn,wn,hn,ft=E(()=>{\"use strict\";X();tt();K();Ae();ee=()=>!!O.wasm.proxy&&typeof document<\"u\",we=!1,We=!1,Ge=!1,ut=new Map,ie=(e,t)=>{let n=ut.get(e);n?n.push(t):ut.set(e,[t])},ue=()=>{if(we||!We||Ge||!W)throw new Error(\"worker not ready\")},Hn=e=>{switch(e.data.type){case\"init-wasm\":we=!1,e.data.err?(Ge=!0,it[1](e.data.err)):(We=!0,it[0]()),Ne&&(URL.revokeObjectURL(Ne),Ne=void 0);break;case\"init-ep\":case\"copy-from\":case\"create\":case\"release\":case\"run\":case\"end-profiling\":{let t=ut.get(e.data.type);e.data.err?t.shift()[1](e.data.err):t.shift()[0](e.data.out);break}default:}},cn=async()=>{if(!We){if(we)throw new Error(\"multiple calls to 'initWasm()' detected.\");if(Ge)throw new Error(\"previous call to 'initWasm()' failed.\");if(we=!0,ee())return new Promise((e,t)=>{W?.terminate(),Xt().then(([n,o])=>{try{W=o,W.onerror=i=>t(i),W.onmessage=Hn,it=[e,t];let r={type:\"init-wasm\",in:O};if(!r.in.wasm.wasmPaths&&n){let i=_e();i&&(r.in.wasm.wasmPaths=i)}W.postMessage(r),Ne=n}catch(r){t(r)}},t)});try{await Oe(O.wasm),await Ie(O),We=!0}catch(e){throw Ge=!0,e}finally{we=!1}}},dn=async e=>{if(ee())return ue(),new Promise((t,n)=>{ie(\"init-ep\",[t,n]);let o={type:\"init-ep\",in:{epName:e,env:O}};W.postMessage(o)});await Pe(O,e)},ln=async e=>ee()?(ue(),new Promise((t,n)=>{ie(\"copy-from\",[t,n]);let o={type:\"copy-from\",in:{buffer:e}};W.postMessage(o,[e.buffer])})):le(e),pn=async(e,t)=>{if(ee()){if(t?.preferredOutputLocation)throw new Error('session option \"preferredOutputLocation\" is not supported for proxy.');return ue(),new Promise((n,o)=>{ie(\"create\",[n,o]);let r={type:\"create\",in:{model:e,options:{...t}}},i=[];e instanceof Uint8Array&&i.push(e.buffer),W.postMessage(r,i)})}else return Le(e,t)},mn=async e=>{if(ee())return ue(),new Promise((t,n)=>{ie(\"release\",[t,n]);let o={type:\"release\",in:e};W.postMessage(o)});xe(e)},wn=async(e,t,n,o,r,i)=>{if(ee()){if(n.some(a=>a[3]!==\"cpu\"))throw new Error(\"input tensor on GPU is not supported for proxy.\");if(r.some(a=>a))throw new Error(\"pre-allocated output tensor is not supported for proxy.\");return ue(),new Promise((a,s)=>{ie(\"run\",[a,s]);let u=n,f={type:\"run\",in:{sessionId:e,inputIndices:t,inputs:u,outputIndices:o,options:i}};W.postMessage(f,Ue(u))})}else return ve(e,t,n,o,r,i)},hn=async e=>{if(ee())return ue(),new Promise((t,n)=>{ie(\"end-profiling\",[t,n]);let o={type:\"end-profiling\",in:e};W.postMessage(o)});Be(e)}});var yn,jn,$e,bn=E(()=>{\"use strict\";X();ft();st();Se();at();yn=(e,t)=>{switch(e.location){case\"cpu\":return[e.type,e.dims,e.data,\"cpu\"];case\"gpu-buffer\":return[e.type,e.dims,{gpuBuffer:e.gpuBuffer},\"gpu-buffer\"];case\"ml-tensor\":return[e.type,e.dims,{mlTensor:e.mlTensor},\"ml-tensor\"];default:throw new Error(`invalid data location: ${e.location} for ${t()}`)}},jn=e=>{switch(e[3]){case\"cpu\":return new N(e[0],e[2],e[1]);case\"gpu-buffer\":{let t=e[0];if(!Fe(t))throw new Error(`not supported data type: ${t} for deserializing GPU tensor`);let{gpuBuffer:n,download:o,dispose:r}=e[2];return N.fromGpuBuffer(n,{dataType:t,dims:e[1],download:o,dispose:r})}case\"ml-tensor\":{let t=e[0];if(!ke(t))throw new Error(`not supported data type: ${t} for deserializing MLTensor tensor`);let{mlTensor:n,download:o,dispose:r}=e[2];return N.fromMLTensor(n,{dataType:t,dims:e[1],download:o,dispose:r})}default:throw new Error(`invalid data location: ${e[3]}`)}},$e=class{async fetchModelAndCopyToWasmMemory(t){return ln(await me(t))}async loadModel(t,n){Y();let o;typeof t==\"string\"?o=await this.fetchModelAndCopyToWasmMemory(t):o=t,[this.sessionId,this.inputNames,this.outputNames,this.inputMetadata,this.outputMetadata]=await pn(o,n),q()}async dispose(){return mn(this.sessionId)}async run(t,n,o){Y();let r=[],i=[];Object.entries(t).forEach(d=>{let p=d[0],w=d[1],b=this.inputNames.indexOf(p);if(b===-1)throw new Error(`invalid input '${p}'`);r.push(w),i.push(b)});let a=[],s=[];Object.entries(n).forEach(d=>{let p=d[0],w=d[1],b=this.outputNames.indexOf(p);if(b===-1)throw new Error(`invalid output '${p}'`);a.push(w),s.push(b)});let u=r.map((d,p)=>yn(d,()=>`input \"${this.inputNames[i[p]]}\"`)),f=a.map((d,p)=>d?yn(d,()=>`output \"${this.outputNames[s[p]]}\"`):null),c=await wn(this.sessionId,i,u,s,f,o),l={};for(let d=0;d<c.length;d++)l[this.outputNames[s[d]]]=a[d]??jn(c[d]);return q(),l}startProfiling(){}endProfiling(){hn(this.sessionId)}}});var En={};be(En,{OnnxruntimeWebAssemblyBackend:()=>ze,initializeFlags:()=>gn,wasmBackend:()=>Vn});var gn,ze,Vn,Tn=E(()=>{\"use strict\";X();ft();bn();gn=()=>{(typeof O.wasm.initTimeout!=\"number\"||O.wasm.initTimeout<0)&&(O.wasm.initTimeout=0);let e=O.wasm.simd;if(typeof e!=\"boolean\"&&e!==void 0&&e!==\"fixed\"&&e!==\"relaxed\"&&(console.warn(`Property \"env.wasm.simd\" is set to unknown value \"${e}\". Reset it to \\`false\\` and ignore SIMD feature checking.`),O.wasm.simd=!1),typeof O.wasm.proxy!=\"boolean\"&&(O.wasm.proxy=!1),typeof O.wasm.trace!=\"boolean\"&&(O.wasm.trace=!1),typeof O.wasm.numThreads!=\"number\"||!Number.isInteger(O.wasm.numThreads)||O.wasm.numThreads<=0)if(typeof self<\"u\"&&!self.crossOriginIsolated)O.wasm.numThreads=1;else{let t=typeof navigator>\"u\"?Ve(\"node:os\").cpus().length:navigator.hardwareConcurrency;O.wasm.numThreads=Math.min(4,Math.ceil((t||1)/2))}},ze=class{async init(t){gn(),await cn(),await dn(t)}async createInferenceSessionHandler(t,n){let o=new $e;return await o.loadModel(t,n),o}},Vn=new ze});var qn={};be(qn,{InferenceSession:()=>Ft,TRACE:()=>Ke,TRACE_FUNC_BEGIN:()=>Y,TRACE_FUNC_END:()=>q,Tensor:()=>N,default:()=>Yn,env:()=>O,registerBackend:()=>re});X();X();X();var zt=\"1.22.0\";var Yn=et;{let e=(Tn(),Ye(En)).wasmBackend;re(\"cpu\",e,10),re(\"wasm\",e,10)}Object.defineProperty(O.versions,\"web\",{value:zt,enumerable:!0});return Ye(qn);})();\ntypeof exports==\"object\"&&typeof module==\"object\"&&(module.exports=ort);\n\n";
const ort = (function () { var module = { exports: {} }, exports = module.exports, define = undefined; /*!
 * ONNX Runtime Web v1.22.0
 * Copyright (c) Microsoft Corporation. All rights reserved.
 * Licensed under the MIT License.
 */
"use strict";var ort=(()=>{var je=Object.defineProperty;var An=Object.getOwnPropertyDescriptor;var On=Object.getOwnPropertyNames;var In=Object.prototype.hasOwnProperty;var Ve=(e=>typeof require<"u"?require:typeof Proxy<"u"?new Proxy(e,{get:(t,n)=>(typeof require<"u"?require:t)[n]}):e)(function(e){if(typeof require<"u")return require.apply(this,arguments);throw Error('Dynamic require of "'+e+'" is not supported')});var E=(e,t)=>()=>(e&&(t=e(e=0)),t);var be=(e,t)=>{for(var n in t)je(e,n,{get:t[n],enumerable:!0})},Pn=(e,t,n,o)=>{if(t&&typeof t=="object"||typeof t=="function")for(let r of On(t))!In.call(e,r)&&r!==n&&je(e,r,{get:()=>t[r],enumerable:!(o=An(t,r))||o.enumerable});return e};var Ye=e=>Pn(je({},"__esModule",{value:!0}),e);var ge,J,re,Ln,mt,qe=E(()=>{"use strict";ge=new Map,J=[],re=(e,t,n)=>{if(t&&typeof t.init=="function"&&typeof t.createInferenceSessionHandler=="function"){let o=ge.get(e);if(o===void 0)ge.set(e,{backend:t,priority:n});else{if(o.priority>n)return;if(o.priority===n&&o.backend!==t)throw new Error(`cannot register backend "${e}" using priority ${n}`)}if(n>=0){let r=J.indexOf(e);r!==-1&&J.splice(r,1);for(let i=0;i<J.length;i++)if(ge.get(J[i]).priority<=n){J.splice(i,0,e);return}J.push(e)}return}throw new TypeError("not a valid backend")},Ln=async e=>{let t=ge.get(e);if(!t)return"backend not found.";if(t.initialized)return t.backend;if(t.aborted)return t.error;{let n=!!t.initPromise;try{return n||(t.initPromise=t.backend.init(e)),await t.initPromise,t.initialized=!0,t.backend}catch(o){return n||(t.error=`${o}`,t.aborted=!0),t.error}finally{delete t.initPromise}}},mt=async e=>{let t=e.executionProviders||[],n=t.map(u=>typeof u=="string"?u:u.name),o=n.length===0?J:n,r,i=[],a=new Set;for(let u of o){let f=await Ln(u);typeof f=="string"?i.push({name:u,err:f}):(r||(r=f),r===f&&a.add(u))}if(!r)throw new Error(`no available backend found. ERR: ${i.map(u=>`[${u.name}] ${u.err}`).join(", ")}`);for(let{name:u,err:f}of i)n.includes(u)&&console.warn(`removing requested execution provider "${u}" from session options because it is not available: ${f}`);let s=t.filter(u=>a.has(typeof u=="string"?u:u.name));return[r,new Proxy(e,{get:(u,f)=>f==="executionProviders"?s:Reflect.get(u,f)})]}});var wt=E(()=>{"use strict";qe()});var ht,yt=E(()=>{"use strict";ht="1.22.0"});var bt,C,Je=E(()=>{"use strict";yt();bt="warning",C={wasm:{},webgl:{},webgpu:{},versions:{common:ht},set logLevel(e){if(e!==void 0){if(typeof e!="string"||["verbose","info","warning","error","fatal"].indexOf(e)===-1)throw new Error(`Unsupported logging level: ${e}`);bt=e}},get logLevel(){return bt}};Object.defineProperty(C,"logLevel",{enumerable:!0})});var O,gt=E(()=>{"use strict";Je();O=C});var Et,Tt,St=E(()=>{"use strict";Et=(e,t)=>{let n=typeof document<"u"?document.createElement("canvas"):new OffscreenCanvas(1,1);n.width=e.dims[3],n.height=e.dims[2];let o=n.getContext("2d");if(o!=null){let r,i;t?.tensorLayout!==void 0&&t.tensorLayout==="NHWC"?(r=e.dims[2],i=e.dims[3]):(r=e.dims[3],i=e.dims[2]);let a=t?.format!==void 0?t.format:"RGB",s=t?.norm,u,f;s===void 0||s.mean===void 0?u=[255,255,255,255]:typeof s.mean=="number"?u=[s.mean,s.mean,s.mean,s.mean]:(u=[s.mean[0],s.mean[1],s.mean[2],0],s.mean[3]!==void 0&&(u[3]=s.mean[3])),s===void 0||s.bias===void 0?f=[0,0,0,0]:typeof s.bias=="number"?f=[s.bias,s.bias,s.bias,s.bias]:(f=[s.bias[0],s.bias[1],s.bias[2],0],s.bias[3]!==void 0&&(f[3]=s.bias[3]));let c=i*r,l=0,d=c,p=c*2,w=-1;a==="RGBA"?(l=0,d=c,p=c*2,w=c*3):a==="RGB"?(l=0,d=c,p=c*2):a==="RBG"&&(l=0,p=c,d=c*2);for(let b=0;b<i;b++)for(let I=0;I<r;I++){let m=(e.data[l++]-f[0])*u[0],h=(e.data[d++]-f[1])*u[1],P=(e.data[p++]-f[2])*u[2],g=w===-1?255:(e.data[w++]-f[3])*u[3];o.fillStyle="rgba("+m+","+h+","+P+","+g+")",o.fillRect(I,b,1,1)}if("toDataURL"in n)return n.toDataURL();throw new Error("toDataURL is not supported")}else throw new Error("Can not access image data")},Tt=(e,t)=>{let n=typeof document<"u"?document.createElement("canvas").getContext("2d"):new OffscreenCanvas(1,1).getContext("2d"),o;if(n!=null){let r,i,a;t?.tensorLayout!==void 0&&t.tensorLayout==="NHWC"?(r=e.dims[2],i=e.dims[1],a=e.dims[3]):(r=e.dims[3],i=e.dims[2],a=e.dims[1]);let s=t!==void 0&&t.format!==void 0?t.format:"RGB",u=t?.norm,f,c;u===void 0||u.mean===void 0?f=[255,255,255,255]:typeof u.mean=="number"?f=[u.mean,u.mean,u.mean,u.mean]:(f=[u.mean[0],u.mean[1],u.mean[2],255],u.mean[3]!==void 0&&(f[3]=u.mean[3])),u===void 0||u.bias===void 0?c=[0,0,0,0]:typeof u.bias=="number"?c=[u.bias,u.bias,u.bias,u.bias]:(c=[u.bias[0],u.bias[1],u.bias[2],0],u.bias[3]!==void 0&&(c[3]=u.bias[3]));let l=i*r;if(t!==void 0&&(t.format!==void 0&&a===4&&t.format!=="RGBA"||a===3&&t.format!=="RGB"&&t.format!=="BGR"))throw new Error("Tensor format doesn't match input tensor dims");let d=4,p=0,w=1,b=2,I=3,m=0,h=l,P=l*2,g=-1;s==="RGBA"?(m=0,h=l,P=l*2,g=l*3):s==="RGB"?(m=0,h=l,P=l*2):s==="RBG"&&(m=0,P=l,h=l*2),o=n.createImageData(r,i);for(let S=0;S<i*r;p+=d,w+=d,b+=d,I+=d,S++)o.data[p]=(e.data[m++]-c[0])*f[0],o.data[w]=(e.data[h++]-c[1])*f[1],o.data[b]=(e.data[P++]-c[2])*f[2],o.data[I]=g===-1?255:(e.data[g++]-c[3])*f[3]}else throw new Error("Can not access image data");return o}});var Ze,At,Ot,It,Pt,Lt,xt=E(()=>{"use strict";Ee();Ze=(e,t)=>{if(e===void 0)throw new Error("Image buffer must be defined");if(t.height===void 0||t.width===void 0)throw new Error("Image height and width must be defined");if(t.tensorLayout==="NHWC")throw new Error("NHWC Tensor layout is not supported yet");let{height:n,width:o}=t,r=t.norm??{mean:255,bias:0},i,a;typeof r.mean=="number"?i=[r.mean,r.mean,r.mean,r.mean]:i=[r.mean[0],r.mean[1],r.mean[2],r.mean[3]??255],typeof r.bias=="number"?a=[r.bias,r.bias,r.bias,r.bias]:a=[r.bias[0],r.bias[1],r.bias[2],r.bias[3]??0];let s=t.format!==void 0?t.format:"RGBA",u=t.tensorFormat!==void 0&&t.tensorFormat!==void 0?t.tensorFormat:"RGB",f=n*o,c=u==="RGBA"?new Float32Array(f*4):new Float32Array(f*3),l=4,d=0,p=1,w=2,b=3,I=0,m=f,h=f*2,P=-1;s==="RGB"&&(l=3,d=0,p=1,w=2,b=-1),u==="RGBA"?P=f*3:u==="RBG"?(I=0,h=f,m=f*2):u==="BGR"&&(h=0,m=f,I=f*2);for(let S=0;S<f;S++,d+=l,w+=l,p+=l,b+=l)c[I++]=(e[d]+a[0])/i[0],c[m++]=(e[p]+a[1])/i[1],c[h++]=(e[w]+a[2])/i[2],P!==-1&&b!==-1&&(c[P++]=(e[b]+a[3])/i[3]);return u==="RGBA"?new U("float32",c,[1,4,n,o]):new U("float32",c,[1,3,n,o])},At=async(e,t)=>{let n=typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement,o=typeof ImageData<"u"&&e instanceof ImageData,r=typeof ImageBitmap<"u"&&e instanceof ImageBitmap,i=typeof e=="string",a,s=t??{},u=()=>{if(typeof document<"u")return document.createElement("canvas");if(typeof OffscreenCanvas<"u")return new OffscreenCanvas(1,1);throw new Error("Canvas is not supported")},f=c=>typeof HTMLCanvasElement<"u"&&c instanceof HTMLCanvasElement||c instanceof OffscreenCanvas?c.getContext("2d"):null;if(n){let c=u();c.width=e.width,c.height=e.height;let l=f(c);if(l!=null){let d=e.height,p=e.width;if(t!==void 0&&t.resizedHeight!==void 0&&t.resizedWidth!==void 0&&(d=t.resizedHeight,p=t.resizedWidth),t!==void 0){if(s=t,t.tensorFormat!==void 0)throw new Error("Image input config format must be RGBA for HTMLImageElement");s.tensorFormat="RGBA",s.height=d,s.width=p}else s.tensorFormat="RGBA",s.height=d,s.width=p;l.drawImage(e,0,0),a=l.getImageData(0,0,p,d).data}else throw new Error("Can not access image data")}else if(o){let c,l;if(t!==void 0&&t.resizedWidth!==void 0&&t.resizedHeight!==void 0?(c=t.resizedHeight,l=t.resizedWidth):(c=e.height,l=e.width),t!==void 0&&(s=t),s.format="RGBA",s.height=c,s.width=l,t!==void 0){let d=u();d.width=l,d.height=c;let p=f(d);if(p!=null)p.putImageData(e,0,0),a=p.getImageData(0,0,l,c).data;else throw new Error("Can not access image data")}else a=e.data}else if(r){if(t===void 0)throw new Error("Please provide image config with format for Imagebitmap");let c=u();c.width=e.width,c.height=e.height;let l=f(c);if(l!=null){let d=e.height,p=e.width;return l.drawImage(e,0,0,p,d),a=l.getImageData(0,0,p,d).data,s.height=d,s.width=p,Ze(a,s)}else throw new Error("Can not access image data")}else{if(i)return new Promise((c,l)=>{let d=u(),p=f(d);if(!e||!p)return l();let w=new Image;w.crossOrigin="Anonymous",w.src=e,w.onload=()=>{d.width=w.width,d.height=w.height,p.drawImage(w,0,0,d.width,d.height);let b=p.getImageData(0,0,d.width,d.height);s.height=d.height,s.width=d.width,c(Ze(b.data,s))}});throw new Error("Input data provided is not supported - aborted tensor creation")}if(a!==void 0)return Ze(a,s);throw new Error("Input data provided is not supported - aborted tensor creation")},Ot=(e,t)=>{let{width:n,height:o,download:r,dispose:i}=t,a=[1,o,n,4];return new U({location:"texture",type:"float32",texture:e,dims:a,download:r,dispose:i})},It=(e,t)=>{let{dataType:n,dims:o,download:r,dispose:i}=t;return new U({location:"gpu-buffer",type:n??"float32",gpuBuffer:e,dims:o,download:r,dispose:i})},Pt=(e,t)=>{let{dataType:n,dims:o,download:r,dispose:i}=t;return new U({location:"ml-tensor",type:n??"float32",mlTensor:e,dims:o,download:r,dispose:i})},Lt=(e,t,n)=>new U({location:"cpu-pinned",type:e,data:t,dims:n??[t.length]})});var Z,de,vt,Bt,Ut=E(()=>{"use strict";Z=new Map([["float32",Float32Array],["uint8",Uint8Array],["int8",Int8Array],["uint16",Uint16Array],["int16",Int16Array],["int32",Int32Array],["bool",Uint8Array],["float64",Float64Array],["uint32",Uint32Array],["int4",Uint8Array],["uint4",Uint8Array]]),de=new Map([[Float32Array,"float32"],[Uint8Array,"uint8"],[Int8Array,"int8"],[Uint16Array,"uint16"],[Int16Array,"int16"],[Int32Array,"int32"],[Float64Array,"float64"],[Uint32Array,"uint32"]]),vt=!1,Bt=()=>{if(!vt){vt=!0;let e=typeof BigInt64Array<"u"&&BigInt64Array.from,t=typeof BigUint64Array<"u"&&BigUint64Array.from,n=globalThis.Float16Array,o=typeof n<"u"&&n.from;e&&(Z.set("int64",BigInt64Array),de.set(BigInt64Array,"int64")),t&&(Z.set("uint64",BigUint64Array),de.set(BigUint64Array,"uint64")),o?(Z.set("float16",n),de.set(n,"float16")):Z.set("float16",Uint16Array)}}});var _t,Mt,Dt=E(()=>{"use strict";Ee();_t=e=>{let t=1;for(let n=0;n<e.length;n++){let o=e[n];if(typeof o!="number"||!Number.isSafeInteger(o))throw new TypeError(`dims[${n}] must be an integer, got: ${o}`);if(o<0)throw new RangeError(`dims[${n}] must be a non-negative integer, got: ${o}`);t*=o}return t},Mt=(e,t)=>{switch(e.location){case"cpu":return new U(e.type,e.data,t);case"cpu-pinned":return new U({location:"cpu-pinned",data:e.data,type:e.type,dims:t});case"texture":return new U({location:"texture",texture:e.texture,type:e.type,dims:t});case"gpu-buffer":return new U({location:"gpu-buffer",gpuBuffer:e.gpuBuffer,type:e.type,dims:t});case"ml-tensor":return new U({location:"ml-tensor",mlTensor:e.mlTensor,type:e.type,dims:t});default:throw new Error(`tensorReshape: tensor location ${e.location} is not supported`)}}});var U,Ee=E(()=>{"use strict";St();xt();Ut();Dt();U=class{constructor(t,n,o){Bt();let r,i;if(typeof t=="object"&&"location"in t)switch(this.dataLocation=t.location,r=t.type,i=t.dims,t.location){case"cpu-pinned":{let s=Z.get(r);if(!s)throw new TypeError(`unsupported type "${r}" to create tensor from pinned buffer`);if(!(t.data instanceof s))throw new TypeError(`buffer should be of type ${s.name}`);this.cpuData=t.data;break}case"texture":{if(r!=="float32")throw new TypeError(`unsupported type "${r}" to create tensor from texture`);this.gpuTextureData=t.texture,this.downloader=t.download,this.disposer=t.dispose;break}case"gpu-buffer":{if(r!=="float32"&&r!=="float16"&&r!=="int32"&&r!=="int64"&&r!=="uint32"&&r!=="uint8"&&r!=="bool"&&r!=="uint4"&&r!=="int4")throw new TypeError(`unsupported type "${r}" to create tensor from gpu buffer`);this.gpuBufferData=t.gpuBuffer,this.downloader=t.download,this.disposer=t.dispose;break}case"ml-tensor":{if(r!=="float32"&&r!=="float16"&&r!=="int32"&&r!=="int64"&&r!=="uint32"&&r!=="uint64"&&r!=="int8"&&r!=="uint8"&&r!=="bool"&&r!=="uint4"&&r!=="int4")throw new TypeError(`unsupported type "${r}" to create tensor from MLTensor`);this.mlTensorData=t.mlTensor,this.downloader=t.download,this.disposer=t.dispose;break}default:throw new Error(`Tensor constructor: unsupported location '${this.dataLocation}'`)}else{let s,u;if(typeof t=="string")if(r=t,u=o,t==="string"){if(!Array.isArray(n))throw new TypeError("A string tensor's data must be a string array.");s=n}else{let f=Z.get(t);if(f===void 0)throw new TypeError(`Unsupported tensor type: ${t}.`);if(Array.isArray(n)){if(t==="float16"&&f===Uint16Array||t==="uint4"||t==="int4")throw new TypeError(`Creating a ${t} tensor from number array is not supported. Please use ${f.name} as data.`);t==="uint64"||t==="int64"?s=f.from(n,BigInt):s=f.from(n)}else if(n instanceof f)s=n;else if(n instanceof Uint8ClampedArray)if(t==="uint8")s=Uint8Array.from(n);else throw new TypeError("A Uint8ClampedArray tensor's data must be type of uint8");else if(t==="float16"&&n instanceof Uint16Array&&f!==Uint16Array)s=new globalThis.Float16Array(n.buffer,n.byteOffset,n.length);else throw new TypeError(`A ${r} tensor's data must be type of ${f}`)}else if(u=n,Array.isArray(t)){if(t.length===0)throw new TypeError("Tensor type cannot be inferred from an empty array.");let f=typeof t[0];if(f==="string")r="string",s=t;else if(f==="boolean")r="bool",s=Uint8Array.from(t);else throw new TypeError(`Invalid element type of data array: ${f}.`)}else if(t instanceof Uint8ClampedArray)r="uint8",s=Uint8Array.from(t);else{let f=de.get(t.constructor);if(f===void 0)throw new TypeError(`Unsupported type for tensor data: ${t.constructor}.`);r=f,s=t}if(u===void 0)u=[s.length];else if(!Array.isArray(u))throw new TypeError("A tensor's dims must be a number array");i=u,this.cpuData=s,this.dataLocation="cpu"}let a=_t(i);if(this.cpuData&&a!==this.cpuData.length&&!((r==="uint4"||r==="int4")&&Math.ceil(a/2)===this.cpuData.length))throw new Error(`Tensor's size(${a}) does not match data length(${this.cpuData.length}).`);this.type=r,this.dims=i,this.size=a}static async fromImage(t,n){return At(t,n)}static fromTexture(t,n){return Ot(t,n)}static fromGpuBuffer(t,n){return It(t,n)}static fromMLTensor(t,n){return Pt(t,n)}static fromPinnedBuffer(t,n,o){return Lt(t,n,o)}toDataURL(t){return Et(this,t)}toImageData(t){return Tt(this,t)}get data(){if(this.ensureValid(),!this.cpuData)throw new Error("The data is not on CPU. Use `getData()` to download GPU data to CPU, or use `texture` or `gpuBuffer` property to access the GPU data directly.");return this.cpuData}get location(){return this.dataLocation}get texture(){if(this.ensureValid(),!this.gpuTextureData)throw new Error("The data is not stored as a WebGL texture.");return this.gpuTextureData}get gpuBuffer(){if(this.ensureValid(),!this.gpuBufferData)throw new Error("The data is not stored as a WebGPU buffer.");return this.gpuBufferData}get mlTensor(){if(this.ensureValid(),!this.mlTensorData)throw new Error("The data is not stored as a WebNN MLTensor.");return this.mlTensorData}async getData(t){switch(this.ensureValid(),this.dataLocation){case"cpu":case"cpu-pinned":return this.data;case"texture":case"gpu-buffer":case"ml-tensor":{if(!this.downloader)throw new Error("The current tensor is not created with a specified data downloader.");if(this.isDownloading)throw new Error("The current tensor is being downloaded.");try{this.isDownloading=!0;let n=await this.downloader();return this.downloader=void 0,this.dataLocation="cpu",this.cpuData=n,t&&this.disposer&&(this.disposer(),this.disposer=void 0),n}finally{this.isDownloading=!1}}default:throw new Error(`cannot get data from location: ${this.dataLocation}`)}}dispose(){if(this.isDownloading)throw new Error("The current tensor is being downloaded.");this.disposer&&(this.disposer(),this.disposer=void 0),this.cpuData=void 0,this.gpuTextureData=void 0,this.gpuBufferData=void 0,this.mlTensorData=void 0,this.downloader=void 0,this.isDownloading=void 0,this.dataLocation="none"}ensureValid(){if(this.dataLocation==="none")throw new Error("The tensor is disposed.")}reshape(t){if(this.ensureValid(),this.downloader||this.disposer)throw new Error("Cannot reshape a tensor that owns GPU resource.");return Mt(this,t)}}});var N,Xe=E(()=>{"use strict";Ee();N=U});var Ke,Ct,Y,q,Qe=E(()=>{"use strict";Je();Ke=(e,t)=>{(typeof C.trace>"u"?!C.wasm.trace:!C.trace)||console.timeStamp(`${e}::ORT::${t}`)},Ct=(e,t)=>{let n=new Error().stack?.split(/\r\n|\r|\n/g)||[],o=!1;for(let r=0;r<n.length;r++){if(o&&!n[r].includes("TRACE_FUNC")){let i=`FUNC_${e}::${n[r].trim().split(" ")[1]}`;t&&(i+=`::${t}`),Ke("CPU",i);return}n[r].includes("TRACE_FUNC")&&(o=!0)}},Y=e=>{(typeof C.trace>"u"?!C.wasm.trace:!C.trace)||Ct("BEGIN",e)},q=e=>{(typeof C.trace>"u"?!C.wasm.trace:!C.trace)||Ct("END",e)}});var Te,Rt=E(()=>{"use strict";qe();Xe();Qe();Te=class e{constructor(t){this.handler=t}async run(t,n,o){Y();let r={},i={};if(typeof t!="object"||t===null||t instanceof N||Array.isArray(t))throw new TypeError("'feeds' must be an object that use input names as keys and OnnxValue as corresponding values.");let a=!0;if(typeof n=="object"){if(n===null)throw new TypeError("Unexpected argument[1]: cannot be null.");if(n instanceof N)throw new TypeError("'fetches' cannot be a Tensor");if(Array.isArray(n)){if(n.length===0)throw new TypeError("'fetches' cannot be an empty array.");a=!1;for(let f of n){if(typeof f!="string")throw new TypeError("'fetches' must be a string array or an object.");if(this.outputNames.indexOf(f)===-1)throw new RangeError(`'fetches' contains invalid output name: ${f}.`);r[f]=null}if(typeof o=="object"&&o!==null)i=o;else if(typeof o<"u")throw new TypeError("'options' must be an object.")}else{let f=!1,c=Object.getOwnPropertyNames(n);for(let l of this.outputNames)if(c.indexOf(l)!==-1){let d=n[l];(d===null||d instanceof N)&&(f=!0,a=!1,r[l]=d)}if(f){if(typeof o=="object"&&o!==null)i=o;else if(typeof o<"u")throw new TypeError("'options' must be an object.")}else i=n}}else if(typeof n<"u")throw new TypeError("Unexpected argument[1]: must be 'fetches' or 'options'.");for(let f of this.inputNames)if(typeof t[f]>"u")throw new Error(`input '${f}' is missing in 'feeds'.`);if(a)for(let f of this.outputNames)r[f]=null;let s=await this.handler.run(t,r,i),u={};for(let f in s)if(Object.hasOwnProperty.call(s,f)){let c=s[f];c instanceof N?u[f]=c:u[f]=new N(c.type,c.data,c.dims)}return q(),u}async release(){return this.handler.dispose()}static async create(t,n,o,r){Y();let i,a={};if(typeof t=="string"){if(i=t,typeof n=="object"&&n!==null)a=n;else if(typeof n<"u")throw new TypeError("'options' must be an object.")}else if(t instanceof Uint8Array){if(i=t,typeof n=="object"&&n!==null)a=n;else if(typeof n<"u")throw new TypeError("'options' must be an object.")}else if(t instanceof ArrayBuffer||typeof SharedArrayBuffer<"u"&&t instanceof SharedArrayBuffer){let c=t,l=0,d=t.byteLength;if(typeof n=="object"&&n!==null)a=n;else if(typeof n=="number"){if(l=n,!Number.isSafeInteger(l))throw new RangeError("'byteOffset' must be an integer.");if(l<0||l>=c.byteLength)throw new RangeError(`'byteOffset' is out of range [0, ${c.byteLength}).`);if(d=t.byteLength-l,typeof o=="number"){if(d=o,!Number.isSafeInteger(d))throw new RangeError("'byteLength' must be an integer.");if(d<=0||l+d>c.byteLength)throw new RangeError(`'byteLength' is out of range (0, ${c.byteLength-l}].`);if(typeof r=="object"&&r!==null)a=r;else if(typeof r<"u")throw new TypeError("'options' must be an object.")}else if(typeof o<"u")throw new TypeError("'byteLength' must be a number.")}else if(typeof n<"u")throw new TypeError("'options' must be an object.");i=new Uint8Array(c,l,d)}else throw new TypeError("Unexpected argument[0]: must be 'path' or 'buffer'.");let[s,u]=await mt(a),f=await s.createInferenceSessionHandler(i,u);return q(),new e(f)}startProfiling(){this.handler.startProfiling()}endProfiling(){this.handler.endProfiling()}get inputNames(){return this.handler.inputNames}get outputNames(){return this.handler.outputNames}get inputMetadata(){return this.handler.inputMetadata}get outputMetadata(){return this.handler.outputMetadata}}});var Ft,kt=E(()=>{"use strict";Rt();Ft=Te});var Nt=E(()=>{"use strict"});var Wt=E(()=>{"use strict"});var Gt=E(()=>{"use strict"});var $t=E(()=>{"use strict"});var et={};be(et,{InferenceSession:()=>Ft,TRACE:()=>Ke,TRACE_FUNC_BEGIN:()=>Y,TRACE_FUNC_END:()=>q,Tensor:()=>N,env:()=>O,registerBackend:()=>re});var X=E(()=>{"use strict";wt();gt();kt();Xe();Nt();Wt();Qe();Gt();$t()});var Se=E(()=>{"use strict"});var Vt={};be(Vt,{default:()=>xn});var Ht,jt,xn,Yt=E(()=>{"use strict";tt();K();Ae();Ht="ort-wasm-proxy-worker",jt=globalThis.self?.name===Ht;jt&&(self.onmessage=e=>{let{type:t,in:n}=e.data;try{switch(t){case"init-wasm":Oe(n.wasm).then(()=>{Ie(n).then(()=>{postMessage({type:t})},o=>{postMessage({type:t,err:o})})},o=>{postMessage({type:t,err:o})});break;case"init-ep":{let{epName:o,env:r}=n;Pe(r,o).then(()=>{postMessage({type:t})},i=>{postMessage({type:t,err:i})});break}case"copy-from":{let{buffer:o}=n,r=le(o);postMessage({type:t,out:r});break}case"create":{let{model:o,options:r}=n;Le(o,r).then(i=>{postMessage({type:t,out:i})},i=>{postMessage({type:t,err:i})});break}case"release":xe(n),postMessage({type:t});break;case"run":{let{sessionId:o,inputIndices:r,inputs:i,outputIndices:a,options:s}=n;ve(o,r,i,a,new Array(a.length).fill(null),s).then(u=>{u.some(f=>f[3]!=="cpu")?postMessage({type:t,err:"Proxy does not support non-cpu tensor location."}):postMessage({type:t,out:u},Ue([...i,...u]))},u=>{postMessage({type:t,err:u})});break}case"end-profiling":Be(n),postMessage({type:t});break;default:}}catch(o){postMessage({type:t,err:o})}});xn=jt?null:e=>new Worker(e??R,{type:"classic",name:Ht})});var vn,Bn,R,_e,nt,Un,_n,Zt,Mn,qt,Xt,Jt,Kt,Ae=E(()=>{"use strict";Se();vn=typeof location>"u"?void 0:location.origin,Bn=()=>{if(!!1)return typeof document<"u"?document.currentScript?.src:typeof self<"u"?self.location?.href:void 0},R=Bn(),_e=()=>{if(R&&!R.startsWith("blob:"))return R.substring(0,R.lastIndexOf("/")+1)},nt=(e,t)=>{try{let n=t??R;return(n?new URL(e,n):new URL(e)).origin===vn}catch{return!1}},Un=(e,t)=>{let n=t??R;try{return(n?new URL(e,n):new URL(e)).href}catch{return}},_n=(e,t)=>`${t??"./"}${e}`,Zt=async e=>{let n=await(await fetch(e,{credentials:"same-origin"})).blob();return URL.createObjectURL(n)},Mn=async e=>(await import(/*webpackIgnore:true*/e)).default,qt=(Yt(),Ye(Vt)).default,Xt=async()=>{if(!R)throw new Error("Failed to load proxy worker: cannot determine the script source URL.");if(nt(R))return[void 0,qt()];let e=await Zt(R);return[e,qt(e)]},Jt=void 0,Kt=async(e,t,n)=>{if(!e&&!t&&Jt&&R&&nt(R))return[void 0,Jt];{let o="ort-wasm-simd-threaded.mjs",r=e??Un(o,t),i=!!1&&n&&r&&!nt(r,t),a=i?await Zt(r):r??_n(o,t);return[i?a:void 0,await Mn(a)]}}});var rt,ot,Me,Qt,Dn,Cn,Rn,Oe,A,K=E(()=>{"use strict";Ae();ot=!1,Me=!1,Qt=!1,Dn=()=>{if(typeof SharedArrayBuffer>"u")return!1;try{return typeof MessageChannel<"u"&&new MessageChannel().port1.postMessage(new SharedArrayBuffer(1)),WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,5,4,1,3,1,1,10,11,1,9,0,65,0,254,16,2,0,26,11]))}catch{return!1}},Cn=()=>{try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,2,1,0,10,30,1,28,0,65,0,253,15,253,12,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,253,186,1,26,11]))}catch{return!1}},Rn=()=>{try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,19,1,17,0,65,1,253,15,65,2,253,15,65,3,253,15,253,147,2,11]))}catch{return!1}},Oe=async e=>{if(ot)return Promise.resolve();if(Me)throw new Error("multiple calls to 'initializeWebAssembly()' detected.");if(Qt)throw new Error("previous call to 'initializeWebAssembly()' failed.");Me=!0;let t=e.initTimeout,n=e.numThreads;if(e.simd!==!1){if(e.simd==="relaxed"){if(!Rn())throw new Error("Relaxed WebAssembly SIMD is not supported in the current environment.")}else if(!Cn())throw new Error("WebAssembly SIMD is not supported in the current environment.")}let o=Dn();n>1&&!o&&(typeof self<"u"&&!self.crossOriginIsolated&&console.warn("env.wasm.numThreads is set to "+n+", but this will not work unless you enable crossOriginIsolated mode. See https://web.dev/cross-origin-isolation-guide/ for more info."),console.warn("WebAssembly multi-threading is not supported in the current environment. Falling back to single-threading."),e.numThreads=n=1);let r=e.wasmPaths,i=typeof r=="string"?r:void 0,a=r?.mjs,s=a?.href??a,u=r?.wasm,f=u?.href??u,c=e.wasmBinary,[l,d]=await Kt(s,i,n>1),p=!1,w=[];if(t>0&&w.push(new Promise(b=>{setTimeout(()=>{p=!0,b()},t)})),w.push(new Promise((b,I)=>{let m={numThreads:n};if(c)m.wasmBinary=c;else if(f||i)m.locateFile=h=>f??i+h;else if(s&&s.indexOf("blob:")!==0)m.locateFile=h=>new URL(h,s).href;else if(l){let h=_e();h&&(m.locateFile=P=>h+P)}d(m).then(h=>{Me=!1,ot=!0,rt=h,b(),l&&URL.revokeObjectURL(l)},h=>{Me=!1,Qt=!0,I(h)})})),await Promise.race(w),p)throw new Error(`WebAssembly backend initializing failed due to timeout: ${t}ms`)},A=()=>{if(ot&&rt)return rt;throw new Error("WebAssembly is not initialized yet.")}});var F,pe,T,De=E(()=>{"use strict";K();F=(e,t)=>{let n=A(),o=n.lengthBytesUTF8(e)+1,r=n._malloc(o);return n.stringToUTF8(e,r,o),t.push(r),r},pe=(e,t,n,o)=>{if(typeof e=="object"&&e!==null){if(n.has(e))throw new Error("Circular reference in options");n.add(e)}Object.entries(e).forEach(([r,i])=>{let a=t?t+r:r;if(typeof i=="object")pe(i,a+".",n,o);else if(typeof i=="string"||typeof i=="number")o(a,i.toString());else if(typeof i=="boolean")o(a,i?"1":"0");else throw new Error(`Can't handle extra config type: ${typeof i}`)})},T=e=>{let t=A(),n=t.stackSave();try{let o=t.PTR_SIZE,r=t.stackAlloc(2*o);t._OrtGetLastError(r,r+o);let i=Number(t.getValue(r,o===4?"i32":"i64")),a=t.getValue(r+o,"*"),s=a?t.UTF8ToString(a):"";throw new Error(`${e} ERROR_CODE: ${i}, ERROR_MESSAGE: ${s}`)}finally{t.stackRestore(n)}}});var en,tn=E(()=>{"use strict";K();De();en=e=>{let t=A(),n=0,o=[],r=e||{};try{if(e?.logSeverityLevel===void 0)r.logSeverityLevel=2;else if(typeof e.logSeverityLevel!="number"||!Number.isInteger(e.logSeverityLevel)||e.logSeverityLevel<0||e.logSeverityLevel>4)throw new Error(`log serverity level is not valid: ${e.logSeverityLevel}`);if(e?.logVerbosityLevel===void 0)r.logVerbosityLevel=0;else if(typeof e.logVerbosityLevel!="number"||!Number.isInteger(e.logVerbosityLevel))throw new Error(`log verbosity level is not valid: ${e.logVerbosityLevel}`);e?.terminate===void 0&&(r.terminate=!1);let i=0;return e?.tag!==void 0&&(i=F(e.tag,o)),n=t._OrtCreateRunOptions(r.logSeverityLevel,r.logVerbosityLevel,!!r.terminate,i),n===0&&T("Can't create run options."),e?.extra!==void 0&&pe(e.extra,"",new WeakSet,(a,s)=>{let u=F(a,o),f=F(s,o);t._OrtAddRunConfigEntry(n,u,f)!==0&&T(`Can't set a run config entry: ${a} - ${s}.`)}),[n,o]}catch(i){throw n!==0&&t._OrtReleaseRunOptions(n),o.forEach(a=>t._free(a)),i}}});var Fn,kn,Nn,Ce,Wn,nn,rn=E(()=>{"use strict";K();De();Fn=e=>{switch(e){case"disabled":return 0;case"basic":return 1;case"extended":return 2;case"all":return 99;default:throw new Error(`unsupported graph optimization level: ${e}`)}},kn=e=>{switch(e){case"sequential":return 0;case"parallel":return 1;default:throw new Error(`unsupported execution mode: ${e}`)}},Nn=e=>{e.extra||(e.extra={}),e.extra.session||(e.extra.session={});let t=e.extra.session;t.use_ort_model_bytes_directly||(t.use_ort_model_bytes_directly="1"),e.executionProviders&&e.executionProviders.some(n=>(typeof n=="string"?n:n.name)==="webgpu")&&(e.enableMemPattern=!1)},Ce=(e,t,n,o)=>{let r=F(t,o),i=F(n,o);A()._OrtAddSessionConfigEntry(e,r,i)!==0&&T(`Can't set a session config entry: ${t} - ${n}.`)},Wn=async(e,t,n)=>{for(let o of t){let r=typeof o=="string"?o:o.name,i=[];switch(r){case"webnn":if(r="WEBNN",typeof o!="string"){let l=o?.deviceType;l&&Ce(e,"deviceType",l,n)}break;case"webgpu":if(r="JS",typeof o!="string"){let c=o;if(c?.preferredLayout){if(c.preferredLayout!=="NCHW"&&c.preferredLayout!=="NHWC")throw new Error(`preferredLayout must be either 'NCHW' or 'NHWC': ${c.preferredLayout}`);Ce(e,"preferredLayout",c.preferredLayout,n)}}break;case"wasm":case"cpu":continue;default:throw new Error(`not supported execution provider: ${r}`)}let a=F(r,n),s=i.length,u=0,f=0;if(s>0){u=A()._malloc(s*A().PTR_SIZE),n.push(u),f=A()._malloc(s*A().PTR_SIZE),n.push(f);for(let c=0;c<s;c++)A().setValue(u+c*A().PTR_SIZE,i[c][0],"*"),A().setValue(f+c*A().PTR_SIZE,i[c][1],"*")}await A()._OrtAppendExecutionProvider(e,a,u,f,s)!==0&&T(`Can't append execution provider: ${r}.`)}},nn=async e=>{let t=A(),n=0,o=[],r=e||{};Nn(r);try{let i=Fn(r.graphOptimizationLevel??"all"),a=kn(r.executionMode??"sequential"),s=typeof r.logId=="string"?F(r.logId,o):0,u=r.logSeverityLevel??2;if(!Number.isInteger(u)||u<0||u>4)throw new Error(`log serverity level is not valid: ${u}`);let f=r.logVerbosityLevel??0;if(!Number.isInteger(f)||f<0||f>4)throw new Error(`log verbosity level is not valid: ${f}`);let c=typeof r.optimizedModelFilePath=="string"?F(r.optimizedModelFilePath,o):0;if(n=t._OrtCreateSessionOptions(i,!!r.enableCpuMemArena,!!r.enableMemPattern,a,!!r.enableProfiling,0,s,u,f,c),n===0&&T("Can't create session options."),r.executionProviders&&await Wn(n,r.executionProviders,o),r.enableGraphCapture!==void 0){if(typeof r.enableGraphCapture!="boolean")throw new Error(`enableGraphCapture must be a boolean value: ${r.enableGraphCapture}`);Ce(n,"enableGraphCapture",r.enableGraphCapture.toString(),o)}if(r.freeDimensionOverrides)for(let[l,d]of Object.entries(r.freeDimensionOverrides)){if(typeof l!="string")throw new Error(`free dimension override name must be a string: ${l}`);if(typeof d!="number"||!Number.isInteger(d)||d<0)throw new Error(`free dimension override value must be a non-negative integer: ${d}`);let p=F(l,o);t._OrtAddFreeDimensionOverride(n,p,d)!==0&&T(`Can't set a free dimension override: ${l} - ${d}.`)}return r.extra!==void 0&&pe(r.extra,"",new WeakSet,(l,d)=>{Ce(n,l,d,o)}),[n,o]}catch(i){throw n!==0&&t._OrtReleaseSessionOptions(n)!==0&&T("Can't release session options."),o.forEach(a=>t._free(a)),i}}});var oe,Re,se,on,sn,Fe,ke,an,st=E(()=>{"use strict";oe=e=>{switch(e){case"int8":return 3;case"uint8":return 2;case"bool":return 9;case"int16":return 5;case"uint16":return 4;case"int32":return 6;case"uint32":return 12;case"float16":return 10;case"float32":return 1;case"float64":return 11;case"string":return 8;case"int64":return 7;case"uint64":return 13;case"int4":return 22;case"uint4":return 21;default:throw new Error(`unsupported data type: ${e}`)}},Re=e=>{switch(e){case 3:return"int8";case 2:return"uint8";case 9:return"bool";case 5:return"int16";case 4:return"uint16";case 6:return"int32";case 12:return"uint32";case 10:return"float16";case 1:return"float32";case 11:return"float64";case 8:return"string";case 7:return"int64";case 13:return"uint64";case 22:return"int4";case 21:return"uint4";default:throw new Error(`unsupported data type: ${e}`)}},se=(e,t)=>{let n=[-1,4,1,1,2,2,4,8,-1,1,2,8,4,8,-1,-1,-1,-1,-1,-1,-1,.5,.5][e],o=typeof t=="number"?t:t.reduce((r,i)=>r*i,1);return n>0?Math.ceil(o*n):void 0},on=e=>{switch(e){case"float16":return typeof Float16Array<"u"&&Float16Array.from?Float16Array:Uint16Array;case"float32":return Float32Array;case"uint8":return Uint8Array;case"int8":return Int8Array;case"uint16":return Uint16Array;case"int16":return Int16Array;case"int32":return Int32Array;case"bool":return Uint8Array;case"float64":return Float64Array;case"uint32":return Uint32Array;case"int64":return BigInt64Array;case"uint64":return BigUint64Array;default:throw new Error(`unsupported type: ${e}`)}},sn=e=>{switch(e){case"verbose":return 0;case"info":return 1;case"warning":return 2;case"error":return 3;case"fatal":return 4;default:throw new Error(`unsupported logging level: ${e}`)}},Fe=e=>e==="float32"||e==="float16"||e==="int32"||e==="int64"||e==="uint32"||e==="uint8"||e==="bool"||e==="uint4"||e==="int4",ke=e=>e==="float32"||e==="float16"||e==="int32"||e==="int64"||e==="uint32"||e==="uint64"||e==="int8"||e==="uint8"||e==="bool"||e==="uint4"||e==="int4",an=e=>{switch(e){case"none":return 0;case"cpu":return 1;case"cpu-pinned":return 2;case"texture":return 3;case"gpu-buffer":return 4;case"ml-tensor":return 5;default:throw new Error(`unsupported data location: ${e}`)}}});var me,at=E(()=>{"use strict";Se();me=async e=>{if(typeof e=="string")if(!1)try{let{readFile:t}=Ve("node:fs/promises");return new Uint8Array(await t(e))}catch(t){if(t.code==="ERR_FS_FILE_TOO_LARGE"){let{createReadStream:n}=Ve("node:fs"),o=n(e),r=[];for await(let i of o)r.push(i);return new Uint8Array(Buffer.concat(r))}throw t}else{let t=await fetch(e);if(!t.ok)throw new Error(`failed to load external data file: ${e}`);let n=t.headers.get("Content-Length"),o=n?parseInt(n,10):0;if(o<1073741824)return new Uint8Array(await t.arrayBuffer());{if(!t.body)throw new Error(`failed to load external data file: ${e}, no response body.`);let r=t.body.getReader(),i;try{i=new ArrayBuffer(o)}catch(s){if(s instanceof RangeError){let u=Math.ceil(o/65536);i=new WebAssembly.Memory({initial:u,maximum:u}).buffer}else throw s}let a=0;for(;;){let{done:s,value:u}=await r.read();if(s)break;let f=u.byteLength;new Uint8Array(i,a,f).set(u),a+=f}return new Uint8Array(i,0,o)}}else return e instanceof Blob?new Uint8Array(await e.arrayBuffer()):e instanceof Uint8Array?e:new Uint8Array(e)}});var Gn,Ie,Pe,ae,$n,un,le,Le,xe,fn,ve,Be,Ue,tt=E(()=>{"use strict";tn();rn();st();K();De();at();Gn=(e,t)=>{A()._OrtInit(e,t)!==0&&T("Can't initialize onnxruntime.")},Ie=async e=>{Gn(e.wasm.numThreads,sn(e.logLevel))},Pe=async(e,t)=>{A().asyncInit?.()},ae=new Map,$n=e=>{let t=A(),n=t.stackSave();try{let o=t.PTR_SIZE,r=t.stackAlloc(2*o);t._OrtGetInputOutputCount(e,r,r+o)!==0&&T("Can't get session input/output count.");let a=o===4?"i32":"i64";return[Number(t.getValue(r,a)),Number(t.getValue(r+o,a))]}finally{t.stackRestore(n)}},un=(e,t)=>{let n=A(),o=n.stackSave(),r=0;try{let i=n.PTR_SIZE,a=n.stackAlloc(2*i);n._OrtGetInputOutputMetadata(e,t,a,a+i)!==0&&T("Can't get session input/output metadata.");let u=Number(n.getValue(a,"*"));r=Number(n.getValue(a+i,"*"));let f=n.HEAP32[r/4];if(f===0)return[u,0];let c=n.HEAPU32[r/4+1],l=[];for(let d=0;d<c;d++){let p=Number(n.getValue(r+8+d*i,"*"));l.push(p!==0?n.UTF8ToString(p):Number(n.getValue(r+8+(d+c)*i,"*")))}return[u,f,l]}finally{n.stackRestore(o),r!==0&&n._OrtFree(r)}},le=e=>{let t=A(),n=t._malloc(e.byteLength);if(n===0)throw new Error(`Can't create a session. failed to allocate a buffer of size ${e.byteLength}.`);return t.HEAPU8.set(e,n),[n,e.byteLength]},Le=async(e,t)=>{let n,o,r=A();Array.isArray(e)?[n,o]=e:e.buffer===r.HEAPU8.buffer?[n,o]=[e.byteOffset,e.byteLength]:[n,o]=le(e);let i=0,a=0,s=0,u=[],f=[],c=[];try{if([a,u]=await nn(t),t?.externalData&&r.mountExternalData){let g=[];for(let S of t.externalData){let B=typeof S=="string"?S:S.path;g.push(me(typeof S=="string"?S:S.data).then(D=>{r.mountExternalData(B,D)}))}await Promise.all(g)}for(let g of t?.executionProviders??[])if((typeof g=="string"?g:g.name)==="webnn"){if(r.shouldTransferToMLTensor=!1,typeof g!="string"){let B=g,D=B?.context,_=B?.gpuDevice,te=B?.deviceType,fe=B?.powerPreference;D?r.currentContext=D:_?r.currentContext=await r.webnnCreateMLContext(_):r.currentContext=await r.webnnCreateMLContext({deviceType:te,powerPreference:fe})}else r.currentContext=await r.webnnCreateMLContext();break}i=await r._OrtCreateSession(n,o,a),r.webgpuOnCreateSession?.(i),i===0&&T("Can't create a session."),r.jsepOnCreateSession?.(),r.currentContext&&(r.webnnRegisterMLContext(i,r.currentContext),r.currentContext=void 0,r.shouldTransferToMLTensor=!0);let[l,d]=$n(i),p=!!t?.enableGraphCapture,w=[],b=[],I=[],m=[],h=[];for(let g=0;g<l;g++){let[S,B,D]=un(i,g);S===0&&T("Can't get an input name."),f.push(S);let _=r.UTF8ToString(S);w.push(_),I.push(B===0?{name:_,isTensor:!1}:{name:_,isTensor:!0,type:Re(B),shape:D})}for(let g=0;g<d;g++){let[S,B,D]=un(i,g+l);S===0&&T("Can't get an output name."),c.push(S);let _=r.UTF8ToString(S);b.push(_),m.push(B===0?{name:_,isTensor:!1}:{name:_,isTensor:!0,type:Re(B),shape:D})}return ae.set(i,[i,f,c,null,p,!1]),[i,w,b,I,m]}catch(l){throw f.forEach(d=>r._OrtFree(d)),c.forEach(d=>r._OrtFree(d)),s!==0&&r._OrtReleaseBinding(s)!==0&&T("Can't release IO binding."),i!==0&&r._OrtReleaseSession(i)!==0&&T("Can't release session."),l}finally{r._free(n),a!==0&&r._OrtReleaseSessionOptions(a)!==0&&T("Can't release session options."),u.forEach(l=>r._free(l)),r.unmountExternalData?.()}},xe=e=>{let t=A(),n=ae.get(e);if(!n)throw new Error(`cannot release session. invalid session id: ${e}`);let[o,r,i,a,s]=n;a&&(s&&t._OrtClearBoundOutputs(a.handle)!==0&&T("Can't clear bound outputs."),t._OrtReleaseBinding(a.handle)!==0&&T("Can't release IO binding.")),t.jsepOnReleaseSession?.(e),t.webnnOnReleaseSession?.(e),t.webgpuOnReleaseSession?.(e),r.forEach(u=>t._OrtFree(u)),i.forEach(u=>t._OrtFree(u)),t._OrtReleaseSession(o)!==0&&T("Can't release session."),ae.delete(e)},fn=async(e,t,n,o,r,i,a=!1)=>{if(!e){t.push(0);return}let s=A(),u=s.PTR_SIZE,f=e[0],c=e[1],l=e[3],d=l,p,w;if(f==="string"&&(l==="gpu-buffer"||l==="ml-tensor"))throw new Error("String tensor is not supported on GPU.");if(a&&l!=="gpu-buffer")throw new Error(`External buffer must be provided for input/output index ${i} when enableGraphCapture is true.`);if(l==="gpu-buffer"){let m=e[2].gpuBuffer;w=se(oe(f),c);{let h=s.jsepRegisterBuffer;if(!h)throw new Error('Tensor location "gpu-buffer" is not supported without using WebGPU.');p=h(o,i,m,w)}}else if(l==="ml-tensor"){let m=e[2].mlTensor;w=se(oe(f),c);let h=s.webnnRegisterMLTensor;if(!h)throw new Error('Tensor location "ml-tensor" is not supported without using WebNN.');p=h(o,m,oe(f),c)}else{let m=e[2];if(Array.isArray(m)){w=u*m.length,p=s._malloc(w),n.push(p);for(let h=0;h<m.length;h++){if(typeof m[h]!="string")throw new TypeError(`tensor data at index ${h} is not a string`);s.setValue(p+h*u,F(m[h],n),"*")}}else{let h=s.webnnIsGraphInput,P=s.webnnIsGraphOutput;if(f!=="string"&&h&&P){let g=s.UTF8ToString(r);if(h(o,g)||P(o,g)){let S=oe(f);w=se(S,c),d="ml-tensor";let B=s.webnnCreateTemporaryTensor,D=s.webnnUploadTensor;if(!B||!D)throw new Error('Tensor location "ml-tensor" is not supported without using WebNN.');let _=await B(o,S,c);D(_,new Uint8Array(m.buffer,m.byteOffset,m.byteLength)),p=_}else w=m.byteLength,p=s._malloc(w),n.push(p),s.HEAPU8.set(new Uint8Array(m.buffer,m.byteOffset,w),p)}else w=m.byteLength,p=s._malloc(w),n.push(p),s.HEAPU8.set(new Uint8Array(m.buffer,m.byteOffset,w),p)}}let b=s.stackSave(),I=s.stackAlloc(4*c.length);try{c.forEach((h,P)=>s.setValue(I+P*u,h,u===4?"i32":"i64"));let m=s._OrtCreateTensor(oe(f),p,w,I,c.length,an(d));m===0&&T(`Can't create tensor for input/output. session=${o}, index=${i}.`),t.push(m)}finally{s.stackRestore(b)}},ve=async(e,t,n,o,r,i)=>{let a=A(),s=a.PTR_SIZE,u=ae.get(e);if(!u)throw new Error(`cannot run inference. invalid session id: ${e}`);let f=u[0],c=u[1],l=u[2],d=u[3],p=u[4],w=u[5],b=t.length,I=o.length,m=0,h=[],P=[],g=[],S=[],B=a.stackSave(),D=a.stackAlloc(b*s),_=a.stackAlloc(b*s),te=a.stackAlloc(I*s),fe=a.stackAlloc(I*s);try{[m,h]=en(i);for(let y=0;y<b;y++)await fn(n[y],P,S,e,c[t[y]],t[y],p);for(let y=0;y<I;y++)await fn(r[y],g,S,e,l[o[y]],b+o[y],p);for(let y=0;y<b;y++)a.setValue(D+y*s,P[y],"*"),a.setValue(_+y*s,c[t[y]],"*");for(let y=0;y<I;y++)a.setValue(te+y*s,g[y],"*"),a.setValue(fe+y*s,l[o[y]],"*");a.jsepOnRunStart?.(f),a.webnnOnRunStart?.(f);let k;k=await a._OrtRun(f,_,D,b,fe,I,te,m),k!==0&&T("failed to call OrtRun().");let $=[],ct=[];for(let y=0;y<I;y++){let z=Number(a.getValue(te+y*s,"*"));if(z===g[y]){$.push(r[y]);continue}let dt=a.stackSave(),G=a.stackAlloc(4*s),ne=!1,x,M=0;try{a._OrtGetTensorData(z,G,G+s,G+2*s,G+3*s)!==0&&T(`Can't access output tensor data on index ${y}.`);let He=s===4?"i32":"i64",he=Number(a.getValue(G,He));M=a.getValue(G+s,"*");let lt=a.getValue(G+s*2,"*"),Sn=Number(a.getValue(G+s*3,He)),H=[];for(let v=0;v<Sn;v++)H.push(Number(a.getValue(lt+v*s,He)));a._OrtFree(lt)!==0&&T("Can't free memory for tensor dims.");let j=H.reduce((v,L)=>v*L,1);x=Re(he);let ce=d?.outputPreferredLocations[o[y]];if(x==="string"){if(ce==="gpu-buffer"||ce==="ml-tensor")throw new Error("String tensor is not supported on GPU.");let v=[];for(let L=0;L<j;L++){let V=a.getValue(M+L*s,"*"),ye=a.getValue(M+(L+1)*s,"*"),pt=L===j-1?void 0:ye-V;v.push(a.UTF8ToString(V,pt))}$.push([x,H,v,"cpu"])}else if(ce==="gpu-buffer"&&j>0){let v=a.jsepGetBuffer;if(!v)throw new Error('preferredLocation "gpu-buffer" is not supported without using WebGPU.');let L=v(M),V=se(he,j);if(V===void 0||!Fe(x))throw new Error(`Unsupported data type: ${x}`);ne=!0,$.push([x,H,{gpuBuffer:L,download:a.jsepCreateDownloader(L,V,x),dispose:()=>{a._OrtReleaseTensor(z)!==0&&T("Can't release tensor.")}},"gpu-buffer"])}else if(ce==="ml-tensor"&&j>0){let v=a.webnnEnsureTensor,L=a.webnnIsGraphInputOutputTypeSupported;if(!v||!L)throw new Error('preferredLocation "ml-tensor" is not supported without using WebNN.');if(se(he,j)===void 0||!ke(x))throw new Error(`Unsupported data type: ${x}`);if(!L(e,x,!1))throw new Error(`preferredLocation "ml-tensor" for ${x} output is not supported by current WebNN Context.`);let ye=await v(e,M,he,H,!1);ne=!0,$.push([x,H,{mlTensor:ye,download:a.webnnCreateMLTensorDownloader(M,x),dispose:()=>{a.webnnReleaseTensorId(M),a._OrtReleaseTensor(z)}},"ml-tensor"])}else if(ce==="ml-tensor-cpu-output"&&j>0){let v=a.webnnCreateMLTensorDownloader(M,x)(),L=$.length;ne=!0,ct.push((async()=>{let V=[L,await v];return a.webnnReleaseTensorId(M),a._OrtReleaseTensor(z),V})()),$.push([x,H,[],"cpu"])}else{let v=on(x),L=new v(j);new Uint8Array(L.buffer,L.byteOffset,L.byteLength).set(a.HEAPU8.subarray(M,M+L.byteLength)),$.push([x,H,L,"cpu"])}}finally{a.stackRestore(dt),x==="string"&&M&&a._free(M),ne||a._OrtReleaseTensor(z)}}d&&!p&&(a._OrtClearBoundOutputs(d.handle)!==0&&T("Can't clear bound outputs."),ae.set(e,[f,c,l,d,p,!1]));for(let[y,z]of await Promise.all(ct))$[y][2]=z;return $}finally{a.webnnOnRunEnd?.(f),a.stackRestore(B),P.forEach(k=>a._OrtReleaseTensor(k)),g.forEach(k=>a._OrtReleaseTensor(k)),S.forEach(k=>a._free(k)),m!==0&&a._OrtReleaseRunOptions(m),h.forEach(k=>a._free(k))}},Be=e=>{let t=A(),n=ae.get(e);if(!n)throw new Error("invalid session id");let o=n[0],r=t._OrtEndProfiling(o);r===0&&T("Can't get an profile file name."),t._OrtFree(r)},Ue=e=>{let t=[];for(let n of e){let o=n[2];!Array.isArray(o)&&"buffer"in o&&t.push(o.buffer)}return t}});var ee,W,we,We,Ge,Ne,it,ut,ie,ue,Hn,cn,dn,ln,pn,mn,wn,hn,ft=E(()=>{"use strict";X();tt();K();Ae();ee=()=>!!O.wasm.proxy&&typeof document<"u",we=!1,We=!1,Ge=!1,ut=new Map,ie=(e,t)=>{let n=ut.get(e);n?n.push(t):ut.set(e,[t])},ue=()=>{if(we||!We||Ge||!W)throw new Error("worker not ready")},Hn=e=>{switch(e.data.type){case"init-wasm":we=!1,e.data.err?(Ge=!0,it[1](e.data.err)):(We=!0,it[0]()),Ne&&(URL.revokeObjectURL(Ne),Ne=void 0);break;case"init-ep":case"copy-from":case"create":case"release":case"run":case"end-profiling":{let t=ut.get(e.data.type);e.data.err?t.shift()[1](e.data.err):t.shift()[0](e.data.out);break}default:}},cn=async()=>{if(!We){if(we)throw new Error("multiple calls to 'initWasm()' detected.");if(Ge)throw new Error("previous call to 'initWasm()' failed.");if(we=!0,ee())return new Promise((e,t)=>{W?.terminate(),Xt().then(([n,o])=>{try{W=o,W.onerror=i=>t(i),W.onmessage=Hn,it=[e,t];let r={type:"init-wasm",in:O};if(!r.in.wasm.wasmPaths&&n){let i=_e();i&&(r.in.wasm.wasmPaths=i)}W.postMessage(r),Ne=n}catch(r){t(r)}},t)});try{await Oe(O.wasm),await Ie(O),We=!0}catch(e){throw Ge=!0,e}finally{we=!1}}},dn=async e=>{if(ee())return ue(),new Promise((t,n)=>{ie("init-ep",[t,n]);let o={type:"init-ep",in:{epName:e,env:O}};W.postMessage(o)});await Pe(O,e)},ln=async e=>ee()?(ue(),new Promise((t,n)=>{ie("copy-from",[t,n]);let o={type:"copy-from",in:{buffer:e}};W.postMessage(o,[e.buffer])})):le(e),pn=async(e,t)=>{if(ee()){if(t?.preferredOutputLocation)throw new Error('session option "preferredOutputLocation" is not supported for proxy.');return ue(),new Promise((n,o)=>{ie("create",[n,o]);let r={type:"create",in:{model:e,options:{...t}}},i=[];e instanceof Uint8Array&&i.push(e.buffer),W.postMessage(r,i)})}else return Le(e,t)},mn=async e=>{if(ee())return ue(),new Promise((t,n)=>{ie("release",[t,n]);let o={type:"release",in:e};W.postMessage(o)});xe(e)},wn=async(e,t,n,o,r,i)=>{if(ee()){if(n.some(a=>a[3]!=="cpu"))throw new Error("input tensor on GPU is not supported for proxy.");if(r.some(a=>a))throw new Error("pre-allocated output tensor is not supported for proxy.");return ue(),new Promise((a,s)=>{ie("run",[a,s]);let u=n,f={type:"run",in:{sessionId:e,inputIndices:t,inputs:u,outputIndices:o,options:i}};W.postMessage(f,Ue(u))})}else return ve(e,t,n,o,r,i)},hn=async e=>{if(ee())return ue(),new Promise((t,n)=>{ie("end-profiling",[t,n]);let o={type:"end-profiling",in:e};W.postMessage(o)});Be(e)}});var yn,jn,$e,bn=E(()=>{"use strict";X();ft();st();Se();at();yn=(e,t)=>{switch(e.location){case"cpu":return[e.type,e.dims,e.data,"cpu"];case"gpu-buffer":return[e.type,e.dims,{gpuBuffer:e.gpuBuffer},"gpu-buffer"];case"ml-tensor":return[e.type,e.dims,{mlTensor:e.mlTensor},"ml-tensor"];default:throw new Error(`invalid data location: ${e.location} for ${t()}`)}},jn=e=>{switch(e[3]){case"cpu":return new N(e[0],e[2],e[1]);case"gpu-buffer":{let t=e[0];if(!Fe(t))throw new Error(`not supported data type: ${t} for deserializing GPU tensor`);let{gpuBuffer:n,download:o,dispose:r}=e[2];return N.fromGpuBuffer(n,{dataType:t,dims:e[1],download:o,dispose:r})}case"ml-tensor":{let t=e[0];if(!ke(t))throw new Error(`not supported data type: ${t} for deserializing MLTensor tensor`);let{mlTensor:n,download:o,dispose:r}=e[2];return N.fromMLTensor(n,{dataType:t,dims:e[1],download:o,dispose:r})}default:throw new Error(`invalid data location: ${e[3]}`)}},$e=class{async fetchModelAndCopyToWasmMemory(t){return ln(await me(t))}async loadModel(t,n){Y();let o;typeof t=="string"?o=await this.fetchModelAndCopyToWasmMemory(t):o=t,[this.sessionId,this.inputNames,this.outputNames,this.inputMetadata,this.outputMetadata]=await pn(o,n),q()}async dispose(){return mn(this.sessionId)}async run(t,n,o){Y();let r=[],i=[];Object.entries(t).forEach(d=>{let p=d[0],w=d[1],b=this.inputNames.indexOf(p);if(b===-1)throw new Error(`invalid input '${p}'`);r.push(w),i.push(b)});let a=[],s=[];Object.entries(n).forEach(d=>{let p=d[0],w=d[1],b=this.outputNames.indexOf(p);if(b===-1)throw new Error(`invalid output '${p}'`);a.push(w),s.push(b)});let u=r.map((d,p)=>yn(d,()=>`input "${this.inputNames[i[p]]}"`)),f=a.map((d,p)=>d?yn(d,()=>`output "${this.outputNames[s[p]]}"`):null),c=await wn(this.sessionId,i,u,s,f,o),l={};for(let d=0;d<c.length;d++)l[this.outputNames[s[d]]]=a[d]??jn(c[d]);return q(),l}startProfiling(){}endProfiling(){hn(this.sessionId)}}});var En={};be(En,{OnnxruntimeWebAssemblyBackend:()=>ze,initializeFlags:()=>gn,wasmBackend:()=>Vn});var gn,ze,Vn,Tn=E(()=>{"use strict";X();ft();bn();gn=()=>{(typeof O.wasm.initTimeout!="number"||O.wasm.initTimeout<0)&&(O.wasm.initTimeout=0);let e=O.wasm.simd;if(typeof e!="boolean"&&e!==void 0&&e!=="fixed"&&e!=="relaxed"&&(console.warn(`Property "env.wasm.simd" is set to unknown value "${e}". Reset it to \`false\` and ignore SIMD feature checking.`),O.wasm.simd=!1),typeof O.wasm.proxy!="boolean"&&(O.wasm.proxy=!1),typeof O.wasm.trace!="boolean"&&(O.wasm.trace=!1),typeof O.wasm.numThreads!="number"||!Number.isInteger(O.wasm.numThreads)||O.wasm.numThreads<=0)if(typeof self<"u"&&!self.crossOriginIsolated)O.wasm.numThreads=1;else{let t=typeof navigator>"u"?Ve("node:os").cpus().length:navigator.hardwareConcurrency;O.wasm.numThreads=Math.min(4,Math.ceil((t||1)/2))}},ze=class{async init(t){gn(),await cn(),await dn(t)}async createInferenceSessionHandler(t,n){let o=new $e;return await o.loadModel(t,n),o}},Vn=new ze});var qn={};be(qn,{InferenceSession:()=>Ft,TRACE:()=>Ke,TRACE_FUNC_BEGIN:()=>Y,TRACE_FUNC_END:()=>q,Tensor:()=>N,default:()=>Yn,env:()=>O,registerBackend:()=>re});X();X();X();var zt="1.22.0";var Yn=et;{let e=(Tn(),Ye(En)).wasmBackend;re("cpu",e,10),re("wasm",e,10)}Object.defineProperty(O.versions,"web",{value:zt,enumerable:!0});return Ye(qn);})();
typeof exports=="object"&&typeof module=="object"&&(module.exports=ort);


;return (typeof ort !== "undefined" && ort) || module.exports; }).call(globalThis);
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
 *   init({det: ArrayBuffer})                      nạp model phát hiện
 *   addRec(name, ArrayBuffer, dictText)           name = 'ch' | 'ko'
 *   run({rgba: Uint8ClampedArray, w, h, lang, maxSide}) -> {blocks:[{text,bbox:[x,y,w,h],vertical,score}], used:'ch'|'ko', ms:{det,rec}}
 */
function createOcrEngine(ort) {
  'use strict';
  const REC_H = 48;
  const MAX_REC_W = 1600;
  const MIN_SCORE = 0.5;
  const MAX_BOXES = 120;
  let detSess = null;
  const recs = {};            // name -> {sess, dict}

  async function mkSession(buf) {
    return ort.InferenceSession.create(new Uint8Array(buf), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
  }

  // ------------------------------------------------------------ tiền xử lý
  /** Cắt vùng [sx0,sy0,sx1,sy1) của RGBA, đổi cỡ bilinear về ow x oh, ghi vào dst (CHW, BGR) tại offset (dx cột, bề rộng dstW). */
  function blit(rgba, W, H, sx0, sy0, sx1, sy1, ow, oh, dst, dstW, dx, mean, std) {
    const plane = dstW * oh;
    const sw = sx1 - sx0, sh = sy1 - sy0;
    const kx = sw / ow, ky = sh / oh;
    const m0 = mean[0], m1 = mean[1], m2 = mean[2];
    const i0 = 1 / (255 * std[0]), i1 = 1 / (255 * std[1]), i2 = 1 / (255 * std[2]);
    for (let y = 0; y < oh; y++) {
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
    const mx = Math.max(W, H), mn = Math.min(W, H);
    if (mx > maxSide) s = maxSide / mx;
    if (mn * s < 320 && mx * s < maxSide) s = Math.min(maxSide / mx, 320 / mn);   // ảnh nhỏ: phóng lên cho det thấy chữ
    const nw = Math.max(32, Math.round((W * s) / 32) * 32);
    const nh = Math.max(32, Math.round((H * s) / 32) * 32);
    const data = new Float32Array(3 * nw * nh);
    blit(rgba, W, H, 0, 0, W, H, nw, nh, data, nw, 0, DET_MEAN, DET_STD);
    const out = await detSess.run({ [detSess.inputNames[0]]: new ort.Tensor('float32', data, [1, 3, nh, nw]) });
    const prob = out[detSess.outputNames[0]].data;
    const dims = out[detSess.outputNames[0]].dims;
    const ph = dims[dims.length - 2], pw = dims[dims.length - 1];
    const thr = 0.3, boxThr = 0.55, ratio = 1.5;
    const seen = new Uint8Array(pw * ph);
    const stack = new Int32Array(pw * ph);
    const boxes = [];
    const sx = W / pw, sy = H / ph;
    for (let i0 = 0; i0 < pw * ph; i0++) {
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
    const BATCH = 6;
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
      const out = await rec.sess.run({ [rec.sess.inputNames[0]]: new ort.Tensor('float32', data, [grp.length, 3, REC_H, maxW]) });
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

  async function ensureRec(name) { if (!recs[name]) throw new Error('chưa nạp model nhận dạng ' + name); return recs[name]; }

  return {
    async init(o) { detSess = await mkSession(o.det); return true; },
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
      const mk = () => boxes.map((b) => {
        const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
        return { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, text: '', score: 0, vertical: orient(bw, bh), cells: allowVert && bh >= 1.8 * bw && bh >= 40 };
      });
      let used = lang === 'ko' ? 'ko' : 'ch';
      let lines = mk();
      if (lines.length) {
        await recognize(await ensureRec(used), rgba, W, H, lines);
        if (lang === 'auto' && !recs.ko && lines.length >= 2 && avgScore(lines) < 0.75) return { needKo: true };
        if (lang === 'auto' && recs.ko && avgScore(lines) < 0.8) {
          const alt = mk();
          await recognize(recs.ko, rgba, W, H, alt);
          if (avgScore(alt) > avgScore(lines) + 0.03) { lines = alt; used = 'ko'; }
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
      return { nb: boxes.length, blocks: res, used, ms: { det: t1 - t0, rec: t2 - t1 } };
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

// ---- core.js ----
/* TranslaterArtSup mobile — hạ tầng: GM wrapper, cài đặt, IndexedDB, tải model / dữ liệu từ CDN, OCR host (Web Worker -> luồng chính). */
const TAS_VERSION = '0.1.3';
const UPDATE_URL = 'https://raw.githubusercontent.com/DanhBoo/translaterartsup-public/main/userscript/translaterartsup.user.js';
// Repo công khai; build.mjs --ref <tag> ghi @<tag> thay @main (jsDelivr cache @main tới ~12 h). Đổi tay: Cài đặt > Nâng cao > Nguồn.
const CDN_BASE_DEFAULT = 'https://cdn.jsdelivr.net/gh/DanhBoo/translaterartsup-public@main/userscript/';
const ORT_BASE_DEFAULT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
const DATA_VERSION = 'd1';
const MODEL_VERSION = 'm1';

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
  cdnBase: '',
  ortBase: '',
  excludeSites: ['mail.google.com', 'accounts.google.com', '*.bank', 'vietcombank.com.vn', 'techcombank.com.vn',
    'mbbank.com.vn', 'tpb.vn', 'vpbank.com.vn', 'acb.com.vn', 'bidv.com.vn', 'vietinbank.vn', 'momo.vn', 'zalopay.vn',
    'paypal.com', 'localhost', '127.0.0.1'],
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

/** Gọi mạng qua GM.xmlHttpRequest (bỏ qua CORS). rt: '' | 'arraybuffer' | 'blob'. Trả {status, text, response, type, headers, url}. */
function gmHttp(o) {
  return new Promise((resolve, reject) => {
    const done = (r) => {
      const headers = parseHeaders(r.responseHeaders);
      resolve({ status: r.status, text: r.responseText, response: r.response, type: headers['content-type'] || '', headers, url: r.finalUrl || o.url });
    };
    const d = {
      method: o.method || 'GET', url: o.url, headers: o.headers || {}, data: o.data, timeout: o.timeout || 30000,
      responseType: o.rt || undefined, anonymous: !!o.anonymous,
      onload: done, onerror: () => reject(new Error('lỗi mạng')), ontimeout: () => reject(new Error('quá thời gian')),
      onabort: () => reject(new Error('đã huỷ')),
    };
    if (o.onprogress) d.onprogress = (p) => o.onprogress(p.loaded, p.total || p.totalSize || 0);
    if (!GMX.xhr) {   // chạy ngoài trình quản lý userscript (test): fetch thẳng
      fetch(o.url, { method: d.method, headers: d.headers, body: d.data }).then(async (r) => {
        const rt = o.rt === 'arraybuffer' ? await r.arrayBuffer() : o.rt === 'blob' ? await r.blob() : null;
        const text = o.rt ? undefined : await r.text();
        resolve({ status: r.status, text, response: rt === null ? text : rt, type: r.headers.get('content-type') || '', headers: {}, url: r.url });
      }, reject);
      return;
    }
    try { GMX.xhr(d); } catch (e) { reject(e); }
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
    if (!Array.isArray(this.v.excludeSites)) this.v.excludeSites = DEFAULTS.excludeSites.slice();
    const op = Number(this.v.opacity);
    this.v.opacity = Number.isFinite(op) ? Math.min(1, Math.max(0.3, op)) : DEFAULTS.opacity;
    return this.v;
  },
  async save(patch) {
    const prev = this.v;
    this.v = Object.assign({}, prev, patch);
    await GMX.set('settings', JSON.stringify(this.v));
    this.listeners.forEach((f) => { try { f(this.v, prev); } catch (e) { console.warn('[TAS]', e); } });
  },
  onChange(f) { this.listeners.push(f); },
  cdn() { const b = this.v.cdnBase || CDN_BASE_DEFAULT; return b.endsWith('/') ? b : b + '/'; },
  ort() { const b = this.v.ortBase || ORT_BASE_DEFAULT; return b.endsWith('/') ? b : b + '/'; },
};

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
          const r = indexedDB.open('tas-mobile', 1);
          r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
          r.onblocked = () => rej(new Error('IDB blocked'));
        } catch (e) { rej(e); }
      });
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

// ------------------------------------------------------------------ tải dữ liệu / model (có cache IDB)
const inflight = {};
/** kind: 'models' | 'data'. as: 'buf' | 'text'. Trả ArrayBuffer / string. */
async function cachedGet(kind, name, url, as, onprogress) {
  const key = (kind === 'models' ? MODEL_VERSION : DATA_VERSION) + ':' + name;
  const hit = await IDB.get(kind, key);
  if (hit !== undefined && hit !== null) return hit;
  const fk = kind + key;
  if (inflight[fk]) return inflight[fk];
  inflight[fk] = (async () => {
    const r = await gmHttp({ url, rt: as === 'buf' ? 'arraybuffer' : undefined, timeout: 180000, onprogress });
    if (r.status !== 200) throw new Error(`tải ${name}: HTTP ${r.status}`);
    let v = as === 'buf' ? r.response : r.text;
    if (as === 'buf' && !(v instanceof ArrayBuffer)) {
      if (v && v.buffer instanceof ArrayBuffer) v = v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength);
      else throw new Error(`tải ${name}: trình quản lý userscript không trả dữ liệu nhị phân`);
    }
    if (as === 'buf' && v.byteLength < 1000) throw new Error(`tải ${name}: file quá nhỏ (${v.byteLength} B)`);
    await IDB.set(kind, key, v);
    return v;
  })().finally(() => { delete inflight[fk]; });
  return inflight[fk];
}

const loadData = (name) => cachedGet('data', name, Settings.cdn() + 'data/' + name, 'text').then((t) => JSON.parse(t));

// ------------------------------------------------------------------ OCR host
const WORKER_GLUE = `
let eng = null;
onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.t === 'init') {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.wasmPaths = { mjs: m.mjs, wasm: m.wasm };
      eng = createOcrEngine(ort);
      await eng.init({ det: m.det });
      postMessage({ id: m.id, ok: true });
    } else if (m.t === 'rec') {
      await eng.addRec(m.name, m.buf, m.dict);
      postMessage({ id: m.id, ok: true });
    } else if (m.t === 'run') {
      const r = await eng.run({ rgba: new Uint8ClampedArray(m.rgba), w: m.w, h: m.h, lang: m.lang, maxSide: m.maxSide });
      postMessage({ id: m.id, ok: true, r });
    }
  } catch (err) { postMessage({ id: m.id, ok: false, err: String((err && err.message) || err) }); }
};`;

const Ocr = (() => {
  let backend = null;        // {mode, call(t, payload, transfer)}
  let booting = null;
  const loaded = { ch: false, ko: false };
  let status = () => {};
  let mjsUrl = '', wasmUrl = '';

  function mkWorker() {
    const src = ORT_SRC + '\n;' + createOcrEngine.toString() + '\n' + WORKER_GLUE;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const w = new Worker(url);
    const pending = new Map();
    let seq = 0;
    w.onmessage = (e) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.ok) p.res(e.data); else p.rej(new Error(e.data.err));
    };
    w.onerror = (e) => { const err = new Error('worker: ' + (e.message || 'lỗi')); for (const p of pending.values()) p.rej(err); pending.clear(); };
    return {
      mode: 'worker',
      call(t, payload, transfer) {
        return new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); w.postMessage(Object.assign({ t, id }, payload), transfer || []); });
      },
      kill() { w.terminate(); },
    };
  }

  function mkInline() {
    let eng = null;
    return {
      mode: 'main',
      async call(t, p) {
        if (t === 'init') {
          ort.env.wasm.numThreads = 1;
          ort.env.wasm.wasmPaths = { mjs: p.mjs, wasm: p.wasm };
          eng = createOcrEngine(ort);
          await eng.init({ det: p.det });
          return {};
        }
        if (t === 'rec') { await eng.addRec(p.name, p.buf, p.dict); return {}; }
        if (t === 'run') return { r: await eng.run({ rgba: new Uint8ClampedArray(p.rgba), w: p.w, h: p.h, lang: p.lang, maxSide: p.maxSide }) };
        throw new Error('lệnh lạ');
      },
    };
  }

  const pct = (label) => (l, t) => status(`${label}${t ? ' ' + Math.round((100 * l) / t) + '%' : ''}`);

  async function boot() {
    const base = Settings.cdn(), ob = Settings.ort();
    status('Tải bộ chạy OCR…');
    const [mjsBuf, wasmBuf] = await Promise.all([
      cachedGet('models', 'ort-wasm-simd-threaded.mjs', ob + 'ort-wasm-simd-threaded.mjs', 'buf'),
      cachedGet('models', 'ort-wasm-simd-threaded.wasm', ob + 'ort-wasm-simd-threaded.wasm', 'buf', pct('Tải bộ chạy OCR')),
    ]);
    status('Tải model phát hiện chữ…');
    const det = await cachedGet('models', 'det_ppocrv5_mobile.onnx', base + 'models/det_ppocrv5_mobile.onnx', 'buf', pct('Tải model phát hiện chữ'));
    mjsUrl = URL.createObjectURL(new Blob([mjsBuf], { type: 'text/javascript' }));
    wasmUrl = URL.createObjectURL(new Blob([wasmBuf], { type: 'application/wasm' }));
    let be = null;
    if (typeof Worker === 'function' && typeof ORT_SRC === 'string' && !Settings.v.noWorker) {
      try {
        be = mkWorker();
        await Promise.race([be.call('init', { mjs: mjsUrl, wasm: wasmUrl, det: det.slice(0) }), new Promise((_, rej) => setTimeout(() => rej(new Error('worker quá chậm')), 60000))]);
      } catch (e) {
        console.warn('[TAS] OCR worker lỗi, chuyển sang luồng chính:', e && e.message);
        if (be && be.kill) be.kill();
        be = null;
      }
    }
    if (!be) { be = mkInline(); await be.call('init', { mjs: mjsUrl, wasm: wasmUrl, det }); }
    backend = be;
    return be;
  }

  async function ensureRec(name) {
    if (loaded[name]) return;
    const base = Settings.cdn();
    const lab = name === 'ko' ? 'Tải model đọc chữ Hàn' : 'Tải model đọc chữ Trung/Nhật/Anh';
    status(lab + '…');
    const [buf, dict] = await Promise.all([
      cachedGet('models', `rec_${name}_ppocrv5_mobile.onnx`, `${base}models/rec_${name}_ppocrv5_mobile.onnx`, 'buf', pct(lab)),
      cachedGet('models', `dict_${name}_ppocrv5.txt`, `${base}models/dict_${name}_ppocrv5.txt`, 'text'),
    ]);
    await backend.call('rec', { name, buf, dict }, backend.mode === 'worker' ? [buf] : []);
    loaded[name] = true;
  }

  return {
    setStatus(f) { status = f || (() => {}); },
    get mode() { return backend ? backend.mode : ''; },
    async ready(lang) {
      if (!backend) { if (!booting) booting = boot().catch((e) => { booting = null; throw e; }); await booting; }
      await ensureRec(lang === 'ko' ? 'ko' : 'ch');
      status('');
    },
    /** rgba: Uint8ClampedArray (sẽ bị chuyển sang worker). Trả {blocks, used, ms}. */
    async run(rgba, w, h, lang, maxSide) {
      await this.ready(lang);
      const l2 = (lang === 'ko' || lang === 'auto') ? lang : 'zh';
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await backend.call('run', { rgba: rgba.buffer, w, h, lang: l2, maxSide });
        if (res.r && res.r.needKo) { await ensureRec('ko'); status(''); continue; }
        return res.r;
      }
      throw new Error('OCR không ra kết quả');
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

const LANG_NAMES = [['vi', 'Tiếng Việt'], ['en', 'English'], ['zh-CN', '中文 (giản thể)'], ['zh-TW', '中文 (phồn thể)'], ['ja', '日本語'],
  ['ko', '한국어'], ['fr', 'Français'], ['de', 'Deutsch'], ['es', 'Español'], ['ru', 'Русский'], ['th', 'ไทย'], ['id', 'Indonesia'],
  ['pt', 'Português'], ['it', 'Italiano']];

const UI_CSS = `
:host { all: initial; }
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.root { --bg: #fff; --fg: #1c1c1e; --mut: #6b7280; --line: rgba(0,0,0,.12); --acc: #2563eb; --card: #f3f4f6;
  --btn: rgba(255,255,255,.92); --btnfg: #1c1c1e;
  font: 14px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: var(--fg); }
@media (prefers-color-scheme: dark) { .root { --bg: #1c1c1e; --fg: #f2f2f7; --mut: #9ca3af; --line: rgba(255,255,255,.16);
  --acc: #60a5fa; --card: #2c2c2e; --btn: rgba(44,44,46,.94); --btnfg: #f2f2f7; } }
.fab { position: fixed; z-index: 2147483647; width: 50px; height: 50px; border-radius: 50%; background: var(--btn); color: var(--btnfg);
  display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 18px; user-select: none; -webkit-user-select: none;
  touch-action: none; box-shadow: 0 2px 10px rgba(0,0,0,.35), 0 0 0 1px var(--line); opacity: .82; transition: opacity .2s, background .2s, transform .15s; cursor: pointer; }
.fab.drag { transition: none; opacity: 1; transform: scale(1.06); }
.fab:active, .fab.peeking { opacity: 1; }
.fab .core { pointer-events: none; font-size: 15px; }
.fab.working .core { font-size: 11px; }
.fab.working::after { content: ''; position: absolute; inset: -3px; border-radius: 50%; border: 3px solid var(--acc); border-top-color: transparent; animation: sp .9s linear infinite; pointer-events: none; }
.fab.translated { background: var(--acc); color: #fff; opacity: .92; }
.fab.error { background: #dc2626; color: #fff; }
.fab.peeking { background: #f59e0b; color: #000; }
@keyframes sp { to { transform: rotate(360deg); } }
.gear { position: fixed; z-index: 2147483647; width: 26px; height: 26px; border-radius: 50%; background: var(--btn); color: var(--btnfg); font-size: 14px;
  display: flex; align-items: center; justify-content: center; box-shadow: 0 1px 5px rgba(0,0,0,.3), 0 0 0 1px var(--line); opacity: .72; cursor: pointer; user-select: none; -webkit-user-select: none; }
.toast { position: fixed; z-index: 2147483647; left: 50%; bottom: calc(18px + env(safe-area-inset-bottom)); transform: translateX(-50%); max-width: 88vw;
  background: rgba(20,20,22,.92); color: #fff; padding: 9px 14px; border-radius: 14px; font-size: 13px; text-align: center; pointer-events: none;
  box-shadow: 0 2px 12px rgba(0,0,0,.4); }
.scrim { position: fixed; inset: 0; z-index: 2147483647; background: rgba(0,0,0,.35); }
.dscrim { position: fixed; z-index: 2147483646; left: 0; right: 0; bottom: 0; height: 200px; pointer-events: none; opacity: 0; transition: opacity .18s;
  background: linear-gradient(to top, rgba(0,0,0,.45), rgba(0,0,0,0)); }
.dscrim.on { opacity: 1; }
.xt { position: fixed; z-index: 2147483646; width: 64px; height: 64px; border-radius: 50%; left: 50%; margin-left: -32px; bottom: calc(32px + env(safe-area-inset-bottom));
  display: flex; align-items: center; justify-content: center; font-size: 26px; color: #fff; background: rgba(28,28,30,.78); box-shadow: 0 2px 12px rgba(0,0,0,.4);
  pointer-events: none; opacity: 0; transform: scale(.7); transition: transform .15s, opacity .15s, background .15s; }
.xt.on { opacity: 1; transform: scale(1); } .xt.on.near { transform: scale(1.3); background: rgba(220,38,38,.92); }
.toast.act { pointer-events: auto; display: flex; gap: 14px; align-items: center; }
.toast.act button { all: unset; cursor: pointer; font-weight: 700; color: #93c5fd; padding: 4px 6px; }
.sheet { position: fixed; z-index: 2147483647; left: 0; right: 0; bottom: 0; max-height: 82vh; overflow-y: auto; -webkit-overflow-scrolling: touch;
  background: var(--bg); color: var(--fg); border-radius: 18px 18px 0 0; padding: 14px 16px calc(20px + env(safe-area-inset-bottom));
  box-shadow: 0 -4px 24px rgba(0,0,0,.35); max-width: 560px; margin: 0 auto; }
.sheet h2 { margin: 0 0 4px; font-size: 17px; }
.sheet .sub { color: var(--mut); font-size: 12px; margin-bottom: 10px; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid var(--line); }
.row .lbl { flex: 1; min-width: 0; } .lbl small { display: block; display: block; color: var(--mut); font-size: 12px; }
select, input[type=text], textarea { font: inherit; color: var(--fg); background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 7px 8px; max-width: 52%; }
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
  let host = null, root = null, wrap = null, fab = null, core = null, gear = null, xt = null, dscrim = null, near = false, hidden = false, sheetEl = null, scrim = null, toastEl = null, toastTimer = 0;
  const cb = { tap: () => {}, dismiss: () => {}, peek: () => {}, imagesNow: () => {}, clear: async () => '' };
  let pos = { side: 'r', y: 0.7 };
  const POS_KEY = 'pos:' + location.hostname;
  let state = 'idle';
  let info = { engine: '', ocr: '', mode: '' };

  function place() {
    const W = window.innerWidth, Hh = window.innerHeight, S = 50;
    const y = Math.min(Hh - S - 8, Math.max(8, pos.y * Hh));
    fab.style.top = y + 'px';
    fab.style.left = pos.side === 'l' ? '6px' : (W - S - 6) + 'px';
    gear.style.top = (y - 20) + 'px';
    gear.style.left = pos.side === 'l' ? '18px' : (W - 26 - 18) + 'px';
  }

  function mount() {
    if (host) return;
    host = document.createElement('div');
    host.setAttribute('data-tas', 'ui');
    host.style.cssText = 'all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;';
    root = host.attachShadow({ mode: 'closed' });
    wrap = h('div', { class: 'root' });
    core = h('div', { class: 'core', text: '文' });
    fab = h('div', { class: 'fab', role: 'button', 'aria-label': 'Dịch trang' }, core);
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
    gear.addEventListener('click', (e) => { e.stopPropagation(); openSheet(); });
    GMX.get(POS_KEY, null).then((p) => { if (p && (p.side === 'l' || p.side === 'r') && p.y > 0 && p.y < 1) { pos = p; place(); } });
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
      if (!moved && Math.hypot(dx, dy) > 9) { moved = true; clearTimeout(timer); fab.classList.add('drag'); showX(true); }
      if (moved) {
        fab.style.left = (ox + dx) + 'px'; fab.style.top = (oy + dy) + 'px';
        gear.style.left = (ox + dx + 12) + 'px'; gear.style.top = (oy + dy - 20) + 'px';
        updateNear();
      }
    });
    const end = (e) => {
      if (!down) return;
      down = false; clearTimeout(timer);
      try { fab.releasePointerCapture(pid); } catch (_) { /* bỏ qua */ }
      fab.classList.remove('drag');
      const hit = moved && near && e.type === 'pointerup';
      showX(false);
      if (hit) { cb.dismiss(); return; }
      if (peeking) { fab.classList.remove('peeking'); cb.peek(false); return; }
      if (moved && e.type === 'pointerup') {
        const r = fab.getBoundingClientRect();
        pos = { side: r.left + 25 < window.innerWidth / 2 ? 'l' : 'r', y: Math.min(0.95, Math.max(0.03, r.top / window.innerHeight)) };
        place(); GMX.set(POS_KEY, pos);
      } else if (!moved && e.type === 'pointerup') cb.tap();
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
    core.textContent = label || (s === 'error' ? '!' : s === 'translated' ? '✓' : '文');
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
    cdn.addEventListener('change', () => Settings.save({ cdnBase: cdn.value.trim() }));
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
      h('div', { class: 'block' }, h('div', { class: 'lbl' }, 'Không tự dịch các trang', h('small', { text: 'Mỗi dòng một tên miền. Bấm nút tay vẫn dùng được.' })), ex),
      h('div', { class: 'btns' }, imgBtn, clearBtn, updBtn),
      h('details', {}, h('summary', { text: 'Nâng cao' }),
        sw('noWorker', 'OCR trên luồng chính', 'Chỉ bật nếu trang chặn Web Worker (OCR sẽ làm trang giật hơn)'),
        h('div', { class: 'block' }, h('div', { class: 'lbl' }, 'Nguồn model & dữ liệu', h('small', { text: 'Thư mục chứa models/ và data/ (mặc định jsDelivr từ kho GitHub). Đổi rồi tải lại trang.' })), cdn)),
      h('details', {}, h('summary', { text: 'Ghi công & quyền riêng tư' }),
        h('div', { class: 'credits' },
          h('p', { text: 'OCR chạy ngay trên máy bạn (onnxruntime-web, MIT; model PP-OCRv5 của PaddleOCR, Apache-2.0). Ảnh không bị gửi đi để đọc chữ.' }),
          h('p', { text: 'Chữ đã đọc / chữ trên trang được gửi tới Google Dịch hoặc Microsoft (Edge) để dịch. Không có máy chủ riêng.' }),
          h('p', { text: 'Âm Hán-Việt: Thiều Chửu / Trần Văn Chánh / hanviet-pinyin-wordlist (MIT) và CC-CEDICT (CC BY-SA 4.0) — dữ liệu phái sinh dùng lại theo cùng giấy phép CC BY-SA 4.0.' }))),
    );
    wrap.append(scrim, sheetEl);
  }

  return {
    mount, setState, setTitle, toast, toastAction, setHidden, openSheet, closeSheet,
    on(o) { Object.assign(cb, o); },
    setInfo(i) { Object.assign(info, i); },
    get state() { return state; },
    get host() { return host; },
    el() { return { fab, core, gear, xt, get toastEl() { return toastEl; } }; },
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

const Tr = createTranslator({ http: gmHttp, loadData });

// ===================================================================== bộ nhớ dịch chữ
const TCache = {
  mem: new Map(),
  key(t) { const s = Settings.v; return hash53(`${s.engine}|${s.target}|${s.glossary}|${t}`); },
  async get(texts) {
    const out = new Array(texts.length);
    await Promise.all(texts.map(async (t, i) => {
      const k = this.key(t);
      let v = this.mem.get(k);
      if (v === undefined) { v = await IDB.get('txt', k); if (typeof v === 'string') this.mem.set(k, v); else v = undefined; }
      out[i] = v;
    }));
    return out;
  },
  put(pairs) {
    const rows = [];
    for (const [t, tr] of pairs) { const k = this.key(t); this.mem.set(k, tr); rows.push([k, tr]); }
    if (this.mem.size > 6000) this.mem.delete(this.mem.keys().next().value);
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
  const blockCache = new WeakMap();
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
      if (!rs.length) return;
      const r = rs[0];
      if (r.width <= 0 || r.height <= 0) return;
      const cs = getComputedStyle(parent);
      if (cs.visibility === 'hidden' || cs.display === 'none') return;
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
      miss.forEach((t, i) => { map.set(t, res[i]); if (res[i]) pairs.push([t, res[i]]); });
      TCache.put(pairs);
    }
    for (const it of items) it.tr = map.get(it.text) || '';
    return items;
  }

  /** Quét + dịch. roots: danh sách node cần xét (mặc định cả body). Gần khung nhìn trước, rồi cả trang. */
  async function tick(roots) {
    if (!active || peeking || running || Date.now() < backoff) return;
    running = true;
    const my = epoch;
    try {
      for (let round = 0; round < 8 && active && my === epoch; round++) {
        const found = collect(roots || [document.body || document.documentElement], 500);
        if (!found.length) break;
        UI.setTitle('Đang dịch chữ trên trang…');
        let batch = [], chars = 0;
        const flush = async () => {
          if (!batch.length) return;
          const cur = batch; batch = []; chars = 0;
          for (const f of cur) attempted.add(f.node);
          try {
            await translateBatch(cur);
          } catch (e) {
            for (const f of cur) attempted.delete(f.node);
            backoff = Date.now() + 12000;
            Ctl.onError('Không dịch được chữ: ' + (e.message || e));
            throw e;
          }
          if (active && my === epoch) apply(cur);
        };
        for (const f of found) {
          if (batch.length >= 50 || chars + f.text.length > 4500) await flush();
          batch.push(f); chars += f.text.length;
        }
        await flush();
        if (roots) break;
        await sleep(60);
      }
    } catch (e) { /* đã báo */ } finally { running = false; Ctl.refresh(); }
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
    if (!flushTimer && pend.size) flushTimer = setTimeout(() => {
      flushTimer = 0;
      const roots = [...pend]; pend = new Set();
      tick(roots).then(() => { if (running === false && roots.length) { /* xong */ } });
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
  }

  return {
    get active() { return active; },
    get count() { return entries.size; },
    get busy() { return running || pend.size > 0; },
    start() {
      if (active) return;
      active = true; epoch++; backoff = 0;
      mo = new MutationObserver(onMutations);
      mo.observe(document.body || document.documentElement, { childList: true, subtree: true, characterData: true });
      tick(null);
      this.timer = setInterval(() => { if (active && !document.hidden) tick(null); }, 3000);   // chữ mới vào khung nhìn khi cuộn
    },
    stop() {
      active = false; epoch++;
      if (mo) mo.disconnect(); mo = null;
      clearTimeout(flushTimer); flushTimer = 0; clearInterval(this.timer); pend = new Set();
      restoreAll();
    },
    peek(on) {
      peeking = on;
      for (const [node, e] of entries) {
        if (on) { if (node.data === e.translated) node.data = e.original; } else if (node.data === e.original) node.data = e.translated;
      }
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
  const headers = { Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8', Referer: location.href };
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
      if (v instanceof Blob) return v.type ? v : new Blob([v], { type });
      if (v instanceof ArrayBuffer) return new Blob([v], { type });
      if (v && v.buffer instanceof ArrayBuffer) return new Blob([v], { type });
      lastErr = new Error('không nhận được dữ liệu ảnh');
    } catch (e) { lastErr = e; }
  }
  try { const r = await fetch(src, { credentials: 'include' }); if (r.ok) return await r.blob(); } catch (e) { /* bỏ qua */ }
  throw lastErr || new Error('không tải được ảnh');
}

class Slicer {
  constructor(blob) { this.blob = blob; this.full = null; this.W = 0; this.H = 0; }
  async init() {
    const head = new Uint8Array(await this.blob.slice(0, 65536).arrayBuffer());
    let sz = imageSize(head);
    if (!sz) { this.full = await createImageBitmap(this.blob); sz = [this.full.width, this.full.height]; }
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
      if (!this.full) this.full = await createImageBitmap(this.blob);
      bmp = this.full; own = false;
    }
    const cropped = own;
    const cv = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(ow, oh) : Object.assign(document.createElement('canvas'), { width: ow, height: oh });
    const g = cv.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.fillRect(0, 0, ow, oh);
    if (cropped) g.drawImage(bmp, 0, 0, this.W, sh, 0, 0, ow, oh); else g.drawImage(bmp, 0, sy, this.W, sh, 0, 0, ow, oh);
    if (own && bmp.close) bmp.close();
    const d = g.getImageData(0, 0, ow, oh);
    return { rgba: d.data, w: ow, h: oh };
  }
  close() { if (this.full && this.full.close) this.full.close(); this.full = null; }
}

const Imgs = (() => {
  const items = new Map();      // element -> item
  const results = new Map();    // key -> blocks (xong hẳn)
  let active = false, epoch = 0, running = false, pausedUntil = 0;
  let layerHost = null, layerRoot = null, layerWrap = null, styleEl = null;
  let ro = null, mo = null, scanTimer = 0, posTimer = 0, tickTimer = 0, rafId = 0;
  let pageOcr = '';             // ngôn ngữ OCR đã khoá cho trang (ch | ko)
  const pageHint = () => (/[가-힯]/.test((document.body && document.body.innerText || '').slice(0, 4000)) ? 'ko' : '');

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
        it = { el: c.el, src: c.src, status: 'idle', all: [], done: [], cont: null, badge: null, boxes: [], lw: -1, lh: -1, W: 0, H: 0, blob: null, slicer: null, err: '', retryAt: 0, step: 0 };
        it.key = keyOf(it);
        items.set(c.el, it);
        if (ro) ro.observe(c.el);
        const hit = results.get(it.key);
        if (hit) { it.all = hit.blocks.map((b) => Object.assign({}, b)); it.W = hit.W; it.H = hit.H; it.status = 'done'; render(it); }
      }
    }
    for (const [el, it] of items) if (!seen.has(el) && !el.isConnected) dropItem(it);
  }

  function dropItem(it) {
    items.delete(it.el);
    if (ro) ro.unobserve(it.el);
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
      if (it.status === 'error') continue;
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
      const hit = results.get(k) || await IDB.get('img', 'k:' + hash53(k));
      if (hit && Array.isArray(hit.blocks)) {
        it.key = k; it.W = hit.W; it.H = hit.H; it.all = hit.blocks.map((b) => Object.assign({}, b)); it.status = 'done'; it.done = [[0, it.H]];
        results.set(k, hit);
        return;
      }
    }
    it.blob = await loadImageBlob(it.src);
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

  async function ocrLangFor() {
    const s = Settings.v.ocrLang;
    if (s !== 'auto') return s;
    return pageOcr || pageHint() || 'auto';
  }

  async function step(it) {
    const my = epoch;
    it.status = 'running'; paint(it);
    try {
      await ensureSource(it);
      if (it.status === 'done') { render(it); return; }
      const scale = Math.min(1, OCR_MAX_W / it.W);
      const sliceH = Math.max(400, Math.round(IMG_SLICE / scale));
      const plan = TASSlices.planWork(it.H, sliceH, Math.round(IMG_OVERLAP / scale), it.done, viewOf(it));
      if (!plan.length) { finish(it); return; }
      const s = plan[0];
      const { rgba, w, h } = await it.slicer.slice(s.y, s.h, scale);
      if (!active || my !== epoch) { it.status = 'idle'; paint(it); return; }
      const lang = await ocrLangFor();
      const t0 = Date.now();
      const res = await Ocr.run(rgba, w, h, lang, Settings.v.maxSide);
      it.ocrMs = (it.ocrMs || 0) + (Date.now() - t0);
      (it.sl = it.sl || []).push({ w, h, det: res.ms.det, rec: res.ms.rec, wall: Date.now() - t0 });
      if (!active || my !== epoch) { it.status = 'idle'; paint(it); return; }
      if (Settings.v.ocrLang === 'auto' && !pageOcr && res.blocks.length >= 2) pageOcr = res.used;
      const forced = Settings.v.ocrLang;
      const src = forced === 'ja' ? 'ja' : forced === 'zh' ? 'zh' : forced === 'ko' ? 'ko' : forced === 'en' ? 'en' : 'auto';
      const nb = res.blocks.map((b) => ({
        text: b.text, vertical: b.vertical, score: b.score, src,
        bbox: [b.bbox[0] / scale, s.y + b.bbox[1] / scale, b.bbox[2] / scale, b.bbox[3] / scale],
      }));
      TASSlices.mergeBlocks(it.all, nb);
      it.done.push([s.y, s.y + s.h]);
      await translateBlocks(it);
      it.step++;
      const left = TASSlices.planWork(it.H, sliceH, Math.round(IMG_OVERLAP / scale), it.done, null);
      if (!left.length) finish(it); else { it.status = 'idle'; render(it); }
    } catch (e) {
      console.warn('[TAS] ảnh lỗi', it.src, e);
      it.status = 'error'; it.err = (e && e.message) || String(e); it.retryAt = Date.now() + 15000;
      Ctl.onError('Ảnh lỗi: ' + it.err);
    }
    paint(it); Ctl.refresh();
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
        need.forEach((i, k) => { todo[i].tr = res[k] || ''; if (res[k]) pairs.push([texts[i], res[k]]); });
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
    results.set(it.key, rec);
    IDB.set('img', 'k:' + hash53(it.key), rec);
    IDB.set('img', 's:' + hash53(keyOf(it)), { W: it.W, H: it.H });
    if (it.slicer) { it.slicer.close(); it.slicer = null; it.blob = null; }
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
    } finally { running = false; Ctl.refresh(); }
  }

  // ------------------------------------------------------------ vẽ
  function ensureCont(it) {
    if (it.cont) return;
    ensureLayer();
    it.cont = h('div', { class: 'img', style: 'display:none' });
    it.badge = h('div', { class: 'bd' });
    it.badge.addEventListener('click', (e) => { e.stopPropagation(); if (it.status === 'error') { it.status = 'idle'; it.err = ''; paint(it); pausedUntil = 0; pump(); } });
    it.cont.append(it.badge);
    layerWrap.append(it.cont);
  }
  function paint(it) {
    ensureCont(it);
    const c = it.status === 'running' ? 'run' : it.status === 'error' ? 'err' : it.status === 'done' ? 'done' : '';
    it.badge.className = 'bd ' + c;
    it.badge.textContent = it.status === 'error' ? '!' : '';
    it.badge.title = it.status === 'error' ? (it.err || 'Lỗi') + ' — bấm để thử lại' : '';
  }
  function render(it) {
    ensureCont(it);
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

  function counts() {
    let total = 0, done = 0, run = 0, err = 0;
    for (const it of items.values()) { total++; if (it.status === 'done') done++; else if (it.status === 'error') { err++; done++; } else if (it.status === 'running') run++; }
    return { total, done, run, err, queued: total - done - run };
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
      mo = new MutationObserver(() => { clearTimeout(scanTimer); scanTimer = setTimeout(() => { scan(); schedPos(); pump(); Ctl.refresh(); }, 400); });
      mo.observe(document.body || document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset', 'data-src', 'data-srcset', 'data-original', 'data-lazy-src'] });
      window.addEventListener('scroll', this.onScroll, { passive: true });
      window.addEventListener('resize', schedPos);
      scan();
      for (const it of items.values()) { ensureCont(it); if (it.status === 'done' || it.all.length) render(it); }
      schedPos(); pump();
      tickTimer = setInterval(() => { if (!active || document.hidden) return; scan(); schedPos(); pump(); Ctl.refresh(); }, 1500);
    },
    onScroll() { clearTimeout(posTimer); posTimer = setTimeout(() => { schedPos(); Imgs.kick(); }, 120); },
    kick() { pump(); },
    stop() {
      active = false; epoch++;
      clearInterval(tickTimer); clearTimeout(scanTimer); clearTimeout(posTimer);
      if (mo) mo.disconnect(); mo = null;
      if (ro) ro.disconnect(); ro = null;
      window.removeEventListener('scroll', this.onScroll);
      window.removeEventListener('resize', schedPos);
      for (const it of items.values()) { if (it.cont) it.cont.style.display = 'none'; if (it.status === 'running') it.status = 'idle'; }
      if (layerHost) layerHost.style.display = 'none';
    },
    resume() { if (layerHost) layerHost.style.display = ''; },
    peek(on) { if (layerWrap) layerWrap.classList.toggle('hide', on); },
    reset() {   // đổi cài đặt dịch: bỏ kết quả cũ
      for (const it of [...items.values()]) dropItem(it);
      items.clear(); results.clear(); pageOcr = '';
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
  let active = false, imagesOn = false, userOff = false, errAt = 0, autoDeciding = false, dismissed = false, wasOn = false, wasImgs = false;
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
  const sameLang = (a, b) => String(a).slice(0, 2).toLowerCase() === String(b).slice(0, 2).toLowerCase();

  function refresh() {
    if (!active) { UI.setState('idle'); UI.setTitle('Bấm: dịch trang · Giữ: xem bản gốc'); return; }
    const c = Imgs.counts();
    const working = TextTr.busy || (imagesOn && (c.run + c.queued > 0));
    const label = imagesOn && c.total ? `${c.done}/${c.total}` : '';
    UI.setState(Date.now() - errAt < 4000 ? 'error' : working ? 'working' : 'translated', Date.now() - errAt < 4000 ? '!' : label);
    UI.setTitle(imagesOn ? `Dịch web: ${c.done}/${c.total} ảnh. Bấm để tắt.` : 'Đã dịch chữ trang. Bấm để tắt.');
    UI.setInfo({ mode: Ocr.mode === 'worker' ? 'Web Worker' : Ocr.mode === 'main' ? 'luồng chính' : '', engine: Settings.v.engine });
  }

  function onError(msg) { errAt = Date.now(); UI.toast(msg, 4500); refresh(); setTimeout(refresh, 4200); }

  async function start(opts) {
    if (active) { if (opts.images && !imagesOn) startImages(); return; }
    active = true; imagesOn = false; userOff = false;
    try { sessionStorage.removeItem(OFF_KEY); } catch (e) { /* bỏ qua */ }
    TextTr.start();
    if (opts.images) startImages();
    refresh();
  }
  function startImages() {
    imagesOn = true;
    Ocr.setStatus((m) => { if (m) UI.toast(m, 0); else UI.toast('', 1); });
    Imgs.resume(); Imgs.start();
    refresh();
  }
  function stop(byUser) {
    if (!active) return;
    active = false; imagesOn = false;
    TextTr.stop(); Imgs.stop();
    if (byUser) { userOff = true; try { sessionStorage.setItem(OFF_KEY, '1'); } catch (e) { /* bỏ qua */ } }
    UI.toast('', 1);
    refresh();
  }

  async function autoDecide(retry) {
    const s = Settings.v;
    if (dismissed || autoDeciding || active || userOff || !s.webTranslate || hostMatches(SITE, s.excludeSites)) return;
    try { if (sessionStorage.getItem(OFF_KEY) === '1') { userOff = true; return; } } catch (e) { /* bỏ qua */ }
    if (document.hidden) { document.addEventListener('visibilitychange', () => autoDecide(0), { once: true }); return; }
    if (document.querySelector('input[type="password"]')) return;
    const r = pageLang();
    if (r.code && sameLang(r.code, s.target)) return;
    if (r.small) { if ((retry || 0) < 3) setTimeout(() => autoDecide((retry || 0) + 1), [1500, 3000, 6000][retry || 0]); return; }
    autoDeciding = true;
    try { await start({ images: !!s.autoImages }); } finally { autoDeciding = false; }
  }

  /** Kéo nút vào ⓧ: tắt dịch (trả y hệt), ẩn nút + bánh răng, dừng tự dịch tới khi tải lại / Hoàn tác / menu. */
  function dismiss() {
    if (dismissed) return;
    wasOn = active; wasImgs = imagesOn;
    if (active) stop(false);              // false: không ghi cờ "người dùng tắt" vào sessionStorage — tải lại là có nút lại
    dismissed = true; userOff = true;
    UI.closeSheet(); UI.setHidden(true);
    UI.toastAction('Đã ẩn nút dịch — tải lại trang để hiện lại', 'Hoàn tác', () => reshow(true), 3000);
  }
  function reshow(retranslate) {
    if (!dismissed) return false;
    dismissed = false; userOff = false;
    try { sessionStorage.removeItem(OFF_KEY); } catch (e) { /* bỏ qua */ }
    UI.toast('', 1); UI.setHidden(false);
    if (retranslate && wasOn) start({ images: wasImgs });
    wasOn = false;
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
        if (active) { const im = imagesOn; stop(false); Imgs.reset(); start({ images: im }); }
      }
      if (s.webTranslate && !prev.webTranslate) autoDecide(0);
      if (!s.webTranslate && active && !imagesOn) stop(false);
    });
    registerMenu('Hiện nút dịch', () => { reshow(false); });
    registerMenu('Dịch trang này', translateNow);
    refresh();
    autoDecide(0);
    let last = location.href;
    setInterval(() => { if (location.href !== last) { last = location.href; if (active) { stop(false); Imgs.reset(); } setTimeout(() => autoDecide(0), 800); } }, 1000);
  }

  return { init, start, stop, dismiss, reshow, translateNow, get dismissed() { return dismissed; }, refresh, onError, get active() { return active; }, get imagesOn() { return imagesOn; } };
})();

if (typeof window !== 'undefined') {
  // Cho test (harness): lộ trạng thái. Content script thật không thấy cờ này.
  if (window.__TAS_HARNESS__) window.__TAS_HARNESS__.api = { Ctl, Imgs, TextTr, Settings, Ocr, Tr, UI, IDB, TASSlices };
  const go = () => Ctl.init().catch((e) => console.error('[TAS] init', e));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true }); else go();
}

})();
