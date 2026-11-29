# Code review: mobile userscript (T19), 2026-11-29

Reviewer: `code-reviewer`. I did not change any code.

## What I reviewed

- Sources: `userscript/src/{slices,ocr,translate,core,ui,main}.js` and `userscript/build.mjs`. The build embeds `vendor/ort.wasm.min.js` (onnxruntime-web 1.22.0).
- Docs: `docs/MOBILE.md` and `userscript/models/LICENSES.md`.
- Published file: `https://raw.githubusercontent.com/DanhBoo/translaterartsup-public/main/userscript/translaterartsup.user.js`.

## Evidence I ran myself

- **Published file matches local.** `cmp` of the published file against the local `translaterartsup.user.js` finds no difference.
- **Build is in sync.** I re-ran the build in memory from a scratch copy of `build.mjs`. Its output equals the committed file (`IN_SYNC true`).
- **Syntax:** `node --check` passes on all 6 files in `src/` and on the built file.
- **pytest:** `.venv\Scripts\python -m pytest -q` gives `493 passed, 15 deselected`.
- **Harness setup.** I used a scratch copy of `test/run.mjs` and `test/cdp.mjs`:
  - CDP port 9350, throwaway profile in the scratchpad, screenshots in the scratchpad (owner's `docs/qc/screens` untouched).
  - `serve.py 8837 userscript` from the venv.
  - I killed all servers and Chrome processes afterwards.
- **Harness results:**

  | Run | Result |
  | --- | --- |
  | `text --mobile` | `restoreExact: true`. `input`, `code` and `.notranslate` are untouched. Hán-Việt names are correct. 2.1 s. |
  | `fixtures --mobile` (default `ocrLang: auto`) | All 4 images reach `done` in 8.3 s with `ocrMode: worker`. Korean is correct. **The Japanese image gives 1 garbage block (`년 => Năm`) and the Chinese image gives 0 blocks** (see M1). |
  | `live http://localhost:8841/` | Strict CSP: `script-src 'self' 'unsafe-inline'`, no `blob:`. **OCR is dead.** The worker fails, then the main thread fails: `no available backend found. ERR: [wasm] TypeError: Failed to fetch dynamically imported module: blob:http://localhost:8841/...` (see H1). |

- **CSP headers fetched live:**
  - No CSP header: comic.naver.com, webtoons.com, pixiv.net, mangadex.org, page.kakao.com, manga.bilibili.com.
  - Strict CSP: github.com (`default-src 'none'`) and x.com (no `blob:` in script-src).
- **CDN headers:**
  - jsDelivr returns `Access-Control-Allow-Origin: *` for the models, the ORT runtime and the data files.
  - `gh@main` is cached `max-age=604800`.
  - `npm/onnxruntime-web@1.22.0` is cached `max-age=31536000, immutable`.
- **Limit of the harness.** It injects the script into the page's **main world** with a CDP GM shim. It cannot reproduce how a userscript manager isolates scripts:
  - Violentmonkey on Firefox: content-script Xrays, blob URLs owned by an expanded principal.
  - Userscripts on iOS: content world, binary data passed through extension messaging.

  The owner's "worker OK / naver OK" therefore says nothing about Firefox Android or iOS.

## Findings (most severe first)

| # | Severity | file:line | Defect | Failure scenario | Fix |
| --- | --- | --- | --- | --- | --- |
| H1 | **High** | `core.js:224-226, 275-276, 281, 288`, and ORT `Mn=async e=>(await import(e)).default` inside `vendor/ort.wasm.min.js` | ORT 1.22 loads its emscripten glue with `import(<blob: URL>)` and loads the wasm through `locateFile` (fetch of a blob: URL). Both the Worker path and the "main thread" fallback depend on this dynamic import, so the fallback is not a real fallback. | **Reproduced:** on any page with a CSP that has no `blob:` in script-src (GitHub, X, many SaaS sites), the image shows a red badge with "no available backend found". On Firefox + Violentmonkey (`@inject-into content`), the blob URL is created by the content script with an expanded principal, so both `new Worker(blob:)` and `import(blob:)` may fail **on every site**. This is unverified because the harness cannot model it, and it is the platform the user is installing on now. | At build time, inline the factory and drop `import()` (code below). Pass `ort.env.wasm.wasmBinary = wasmBuf` instead of `wasmPaths.wasm`, which removes the fetch of a blob: URL under `connect-src`. Keep the worker only as an optimisation, and still create it from a blob. Add an "OCR self-test" button under "Nâng cao" that reports each stage (Worker, factory, wasm compile, session) so the user can send back real-device results. |
| H2 | **High** (iOS) | `core.js:178-184`, `main.js:344-352` | The 16.6 MB, 13.5 MB and 11 MB binaries are fetched only through `GM.xmlHttpRequest` with `responseType: 'arraybuffer'`, then checked with `v instanceof ArrayBuffer`. | On Userscripts for iOS, GM xhr runs in the extension background and the response crosses `runtime` messaging. Binary data is serialized there, so a 16 MB model can stall or crash the extension, or arrive as an object from another realm. If it arrives from another realm, `instanceof` returns false and the code throws "trình quản lý userscript không trả dữ liệu nhị phân". | Fetch the CDN files with plain `fetch(url, {mode:'cors', credentials:'omit'})` first, since jsDelivr sends ACAO `*` (verified). Fall back to GM only on failure. Replace `instanceof ArrayBuffer` with `Object.prototype.toString.call(v) === '[object ArrayBuffer]'` or `ArrayBuffer.isView(v)`. |
| H3 | Medium-High | `core.js:62-84`, `main.js:183-214, 596-606` | `gmHttp` has no watchdog of its own. It relies on the manager honouring `timeout` / `ontimeout` / `onerror`. | If a manager never calls back on a network error (support for `timeout` and `onabort` differs between managers, Userscripts iOS especially), `TextTr` keeps `running = true` forever. Text translation on that tab silently stops, and `Imgs.pump` hangs the same way. | Wrap each call in `setTimeout(() => { req.abort?.(); reject(new Error('quá thời gian')) }, timeout + 5000)` and settle only once. |
| M1 | Medium | `main.js:533`, `main.js:399, 508-512` | The first image that yields 2 or more blocks locks `pageOcr` for the whole page. `pageHint()` also locks the page to `ko` if any Hangul appears in the first 4000 characters of the body text. | **Reproduced** with default settings on `test/pages/comic.html`: after 2 Korean images, `ocr_ja_manga.png` is read with the Korean model (`년 => Năm`) and `ocr_zh.png` gives 0 blocks. The T19 evidence ("ja dọc/zh dọc đúng") does not hold with `auto`. Real cases: a Korean site hosting Chinese or Japanese raws, or Korean comments under a Japanese manga. | Lock only after K≥3 consistent images with high scores. Keep running the per-image `auto` comparison whenever `avgScore` is under 0.8 (`ocr.js:330-335`). Do not lock from the text hint alone. |
| M2 | Medium (security) | `main.js:846-848` | The test hook ships in production: `if (window.__TAS_HARNESS__) window.__TAS_HARNESS__.api = {Ctl, Settings, Tr, IDB, Ocr, …}`. | In managers whose sandbox `window` reads through to page globals (Tampermonkey, which MOBILE.md recommends, or any page-mode injection), a page defines `window.__TAS_HARNESS__ = {}` and receives the API. It can call `Settings.save({cdnBase:'https://evil/', excludeSites:[], autoImages:true})`. That setting lives in GM storage, so it is **persisted for every site**, and from then on glossary and Hán-Việt JSON load from the attacker on all sites (rewritten translations, tracking). This is not reachable in Violentmonkey content mode or Userscripts, which use isolated worlds. | Strip the hook in `build.mjs` unless `--test` is passed, for example by wrapping it in `/*TEST*/…/*/TEST*/` and removing that block with a regex. Also reject a `cdnBase` that is not https or that was not entered through the UI. |
| M3 | Medium (privacy) | `core.js:70`, `main.js:337` | `anonymous: !!o.anonymous` defaults to false. Image requests send `Referer: location.href` (full path and query). | (a) Page text POSTed to `clients5.google.com` and `edge.microsoft.com` carries the user's Google and Microsoft cookies, which ties the translated text to the logged-in account. (b) Image hosts receive the full page URL, including tokens or query strings, where the browser's default `strict-origin-when-cross-origin` would send only the origin. | Pass `anonymous: true` for translation and CDN calls. Use `Referer: location.origin + '/'`, unless a site needs the full URL. |
| M4 | Medium (privacy) | `core.js:13, 22-24, 95-96, 112-120`, `main.js:803-814` | "Dịch web" is on by default and auto-translates **every** page that is not in Vietnamese, English included. It then streams every DOM mutation to Google. The exclude list is short. `hostMatches` cannot match IP ranges or `.local`. The password check runs only once, when the decision is made. A saved settings object freezes the old default list. | Outlook, Yahoo or Proton mail, WhatsApp, Messenger, Discord and Slack web, Google Docs and Drive, private GitHub repos, foreign banks and broker sites, and router or NAS admin pages on `192.168.x.x` / `10.x` or `*.local` are all sent to Google automatically. A login modal that appears after the first decision does not stop translation. | <ul><li>Auto-translate by default only zh/ja/ko pages (the product's purpose); make others per-site opt-in.</li><li>Exclude RFC1918/loopback IPs and `.local` / `.lan` / `.internal` / `.home.arpa`.</li><li>Add the major webmail, chat and banking domains.</li><li>Re-check `input[type=password]` and `[autocomplete=one-time-code]` on each `tick` and stop if found.</li><li>Store the user's additions separately from `DEFAULTS.excludeSites` so new defaults reach existing users.</li></ul> |
| M5 | Medium | `main.js:473-474`, `main.js:685` | `if (it.status === 'error') continue;` overrides the `retryAt` logic on the line above, so an image that errors is never retried automatically. `counts()` also counts errors as done. | One transient error (a 10 s 429 pause, a network blip, a slow CDN) leaves the image permanently untranslated until the user taps each red badge. The button meanwhile shows `n/n` as if everything were done. | Delete line 474. Show `done/total` without counting errors as done, and show the error count separately. |
| M6 | Medium (memory) | `main.js:337, 285-305, 365, 377, 584` | The script sends `Accept: image/avif,…`, so CDNs that negotiate formats return AVIF. `imageSize()` does not parse AVIF, so `Slicer.init` decodes the **full** image into `this.full`. That bitmap is kept until `finish` or `dropItem`, and view-first scheduling leaves many images part-done. | On a long chapter served as AVIF (or any format `imageSize` misses), each part-done image holds a full RGBA bitmap: 800×12000 is 38 MB each. iOS or Android kills the tab. Safari and Firefox `createImageBitmap(blob, crop)` also decode the full image once per slice, which costs CPU and battery. | Drop `avif` from `Accept` (use `image/webp,image/jpeg,image/png`). Add AVIF (`ispe` box) to `imageSize`. Keep at most one live `Slicer`, and `close()` the previous one when `pickNext` switches image. Release `full` when an item returns to `idle`. |
| M7 | Medium (storage/memory) | `main.js:29`, `main.js:424, 582-583`, `core.js:148-150` | The `TCache.mem` LRU deletes **one** entry per `put`, but each `put` adds up to 50. The IDB stores `txt` and `img` have no eviction. `blob:` image keys are unique per page load. | On infinite-scroll pages the in-memory cache grows without bound. IDB grows forever per origin, and on blob-based readers every visit writes results that can never be read back. | `while (mem.size > 6000) mem.delete(mem.keys().next().value)`. Do not persist results keyed by `blob:` / `data:` URLs. Add `ts` and an LRU sweep, for example once a day keep the newest 5000 entries. |
| M8 | Medium (battery) | `main.js:260, 68-108` | Every 3 s, `tick(null)` re-walks the whole body. Text nodes that are rejected (hidden, zero-size rect, already Vietnamese, too short) are never remembered, so each pass repeats `getClientRects()` and `getComputedStyle()` on them. This runs on every foreign page, because auto mode is on by default. | On large pages, CPU wakes every 3 s while the tab is visible, which drains battery on phones. | Keep a `rejected` WeakSet that is cleared on scroll or resize, or use an `IntersectionObserver` on parent elements instead of polling. |
| L1 | Low | `slices.js:64-77`, `main.js:280` | Overlap is only 120 px at OCR scale. A speech bubble taller than that, cut by a slice boundary, gives two half-blocks that overlap less than 40%, so both are kept. | Two stacked boxes, each with half a sentence translated separately. | Drop blocks that touch an interior slice edge when the neighbouring slice covers that range, or raise the overlap to about 300 px. |
| L2 | Low | `translate.js:155-158` | When the line count does not match, the fallback sends up to 60 sequential single-line Google requests per chunk. | It speeds up hitting 429 and the 2-minute cooldown. | Retry once with a `\n\n` separator, or send the chunk to Microsoft batch (keeps the item count) before falling back to single lines. |
| L3 | Low | `core.js:317`, `ocr.js:321` | `Ocr.run` maps `en` to `zh`, so `allowVert` is true for English. | English text in tall boxes is split into vertical cells and read as garbage. | Pass `en` through to the engine. |
| L4 | Low | `core.js:319` | The comment says rgba is transferred, but `call('run', …)` passes no transfer list. | About 7 MB copied per slice. | Pass `[rgba.buffer]`. |
| L5 | Low | `ui.js:182`, `main.js:830-836` | Opacity changes are not applied live. Turning "Dịch web" off also stops a session the user started by hand (`!s.webTranslate && active && !imagesOn`). | Confusing for the user. | Add a listener that updates `--op`. Stop only sessions that auto mode started. |
| L6 | Low | `main.js:447` | `results.get(it.key)` uses a key without the size, while `results` is keyed with the size. | Dead code: the memory hit only happens through `ensureSource`. | Remove it, or key `results` by base. |

**Checked and OK:**
- No `innerHTML` anywhere. `h()` uses `textContent` and `setAttribute`, and overlay text uses `textContent` (`main.js:631`).
- UI and overlay use closed shadow roots.
- `ort.env.wasm.numThreads = 1` is set on both paths (`core.js:201, 251`) before the first session. ORT then skips the threaded/SharedArrayBuffer path (`Kt(…, n>1)` is false), so it does not depend on cross-origin isolation.
- Exact restore and peek both work (harness).
- Iframes are skipped (`@noframes` plus the `top` check).
- No lookbehind in `translate.js`, so it parses on Safari < 16.4.
- The ORT MIT header is kept in the built file.
- **`@connect *`:** a page can make the script GET any `<img>` URL with the user's cookies (`main.js:346`). The response becomes a Blob that goes to OCR, and the result is drawn in a closed shadow root and sent to Google, so the page gets no read primitive. Low risk.

## H1 fix sketch (build.mjs)

```js
// vendor/ort/ort-wasm-simd-threaded.mjs -> factory function, no import()
let glue = rd(path.join(here, 'vendor', 'ort', 'ort-wasm-simd-threaded.mjs'))
  .replace(/import\.meta\.url/g, '(self.location && self.location.href)')
  .replace(/export\s+default\s+(\w+)\s*;?\s*$/m, 'return $1;');
const ortPatched = ort.replace('Mn=async e=>(await import(/*webpackIgnore:true*/e)).default',
                               'Mn=async e=>__TAS_ORT_FACTORY__');   // assert the replace happened
// emit: const __TAS_ORT_FACTORY__ = (function(){ ${glue} })();  before `const ort = ...`
// and add `const __TAS_ORT_FACTORY__ = …` into ORT_SRC for the worker as well
```

Then use `ort.env.wasm.wasmBinary = new Uint8Array(wasmBuf)` and set `ort.env.wasm.wasmPaths` to a dummy https URL so `Kt` does not throw. The 11 MB `.wasm` is still downloaded and cached as it is now; only the `.mjs` glue (21 KB) moves into the userscript. Caveat: in a page world, WebAssembly still needs `'wasm-unsafe-eval'`. In content-script worlds (Violentmonkey content, Userscripts) the extension's CSP governs this, so it must be tested on the device.

## Question 4: models are stored once per origin (about 30 MB downloaded again on each new site)

- **The cause.** Firefox (Total Cookie Protection) and Safari both partition storage. IndexedDB used from a content script belongs to the page origin. A hidden iframe on a fixed origin would also be partitioned by top-level site, and `@noframes` blocks it anyway.
- **GM storage is the wrong store for 30 MB.**
  - Violentmonkey and Tampermonkey keep a script's whole value map in memory and send it with the script on every injection, so 40 MB of base64 would land on every page of every site.
  - Userscripts on iOS stores values in `browser.storage.local`.
  - Use GM values only for metadata such as settings and the position of the floating button.
- **What is shared across sites:** the **HTTP cache of the extension context**. Requests made with `GM.xmlHttpRequest` are issued by the manager's background page:
  - Violentmonkey on Firefox uses background XHR.
  - Userscripts on iOS uses background fetch.

  Their cache partition is the extension origin, which is the same for every site. Proposed change:
  1. Point the model URLs at immutable versioned paths: `build.mjs --ref v0.1.0`, or a commit SHA, which jsDelivr serves as `max-age=31536000, immutable`, just as it already does for the ORT npm files. `@main` gets only `max-age=604800`.
  2. In `cachedGet`, for `kind === 'models'`:
     - If the origin already has the model in IDB, use it.
     - Otherwise make the GM request, without `nocache` and without a cache-busting query.
     - Do **not** write the model to the page origin's IDB by default. That stops each site from storing its own 30 MB copy. The second site is then served from the background HTTP cache in about 1 s with no network.
     - Keep the IDB copy as opt-in ("Lưu model cho trang này để dùng offline").
  3. This conflicts with H2 (a plain `fetch()` from the content script is partitioned per site again). Choose by manager:
     - Violentmonkey/Firefox: GM path (shared cache).
     - iOS: `fetch()` (avoids messaging 16 MB). On Safari, both the extension background and the page then rely on their own caches.
  4. Verify on the device by logging the duration of the second-site download. Firefox's default `browser.cache.disk.max_entry_size` (about 50 MB) is larger than each model.
- **Optional:** cut the size with int8-quantized rec models (about 4–5 MB). This needs an accuracy check against `ko_truth`.

## Conclusion

**FAIL**:
- `core.js:224-288` plus the ORT `import(blob:)` (H1): reproduced on a page with CSP, and unverified on Violentmonkey/Firefox.
- `main.js:533` (M1): reproduced; Japanese and Chinese images on a mixed page get no or wrong translation in `auto` mode.

H2 and H3 also need on-device checks before the iOS rollout.
