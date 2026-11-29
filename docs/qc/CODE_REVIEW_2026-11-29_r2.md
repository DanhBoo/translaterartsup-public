# Code review round 2: extension (T13), backend fixes (T9–T12, T14) (2026-11-29)

Reviewer: `code-reviewer` (round 2). I did not change any code.

## What I reviewed

- **Extension:** commit `7be685c` (`extension/`, `docs/EXTENSION.md`). The working tree also has an uncommitted change to `extension/content.js` (`fontFix`). I did not review it as part of T13; see the note under the findings.
- **Backend and UI:** `git diff 84cc44f 7b5f704` (T9–T12) and `app/main.py` / `app/netsafe.py` at HEAD. Commit `04f13cf` (T15 Korean) landed during the review. It does not touch `main.py`, `netsafe.py` or `extension/`.

## Evidence I ran myself

- **pytest:** `.venv/Scripts/python -m pytest -q` gives `488 passed, 15 deselected`. The result is the same on the working tree at 7be685c and again at 04f13cf.
- **Syntax:** `node --check` passes on all 9 JS/MJS files in `extension/`.
- **Extension harness:** `node extension/test/run_harness.mjs` with headless Chrome gives 38/38 PASS, which matches the owner's result.
- **My own adversarial checks:** I ran `adv.mjs` (scratchpad) against the HEAD extension served on :8791 through the same shim. Results are in findings 1, 2, 6, 7 and 11.
- **Live server on :8777** (I stopped it afterwards):

  | Request | Result |
  | --- | --- |
  | `Origin: https://evil.example` | 403 |
  | No Origin and `Sec-Fetch-Site: cross-site` (proxy GET) | 403 |
  | `same-site` (another localhost port) | 403 |
  | `Origin: http://localhost:3000` | 403 |
  | Web preflight | 403, no CORS or PNA headers |
  | Preflight from `chrome-extension://…` | 204 with ACAO, `Vary` and `Access-Control-Allow-Private-Network` |
  | Batch with 501 items | 400 |
  | Batch with 50 001 chars | 400 |
  | Mixed EN/ZH batch (microsoft) | 6/6 translated in 0.5 s |
  | `/api/comic/translate` with `webtoon_zh.png` | `width/height` = 720×2600 (original size), `bbox`=[x, y, w, h]. This matches what `renderBlocks` expects. |

- **IP pinning:** I ran `pinned_transport` against real https://example.com.

  | Pinned addresses | Result |
  | --- | --- |
  | 1 good IP | 200 in 0.2 s |
  | `[192.0.2.1 (blackholed), good]` with timeout 4 | 200 in 4.1 s |
  | `[127.0.0.1 (refused), good]` | 200 in 2.2 s |
  | `fetch_bytes` with `[1.2.3.4 (blackholed), good]` | 200 in **20.1 s** |

  Falling through to the next address works. The cost is the slow fallback (finding 3).

- **Round-1 items, re-measured:** CR#4 (`Linda went to Berlin with Lâm.`), CR#10 (`Mã ZX0Z trong Lâm Động`) and CR#9 (index 10050 restored) are all correct.

## Findings (most severe first)

| # | Severity | file:line | Defect | Failure scenario | Fix |
| --- | --- | --- | --- | --- | --- |
| 1 | **Medium** | extension/content.js:218-222, 381-385, 542-547 | "Hiện nút nổi trên trang này" = off only hides the button. In auto mode, `onScrollIdle` → `translateViewport('auto')` never checks `disabledSites`. | The user turns the extension off on a bank or mail site while auto mode is on. Each scroll stop still takes a screenshot, OCRs it, and sends the page text through the backend to Google or Microsoft. Measured: on a disabled site, a scroll caused `tas:capture`, `tas:comic` and `tas:batch`. | Return early in `onScrollIdle` and in `translateViewport(trigger==='auto')` when `settings.disabledSites.includes(SITE)`. Say in EXTENSION.md that Alt+T still works there. |
| 2 | **Medium** | extension/content.js:523-529 (`restoreTexts`), 300/309 | Restore only works when the same `Text` node still holds exactly the translated string. If the page splits nodes (`splitText`: highlighters, annotation or "read more" scripts) or merges them (`normalize()`, re-parenting), the translated text stays on the page for good. | Measured: I translated `这是一个被页面拆分的句子`, then called `splitText(4)` and dismissed. The text stayed `VI: 这是一个…`. Two adjacent nodes merged with `normalize()` stayed `VI: 第一部分 VI: 第二部分`. This breaks the "trang về y như cũ" promise. | While a session is open, run a MutationObserver (`childList` + `characterData`, subtree) on the parents of translated nodes. When a translated node is split or merged, track the new nodes. On dismiss, if the parent's concatenated child text equals the concatenated translations, write the originals back. At minimum, restore a node whose `data` is a prefix or suffix of `translated` together with its sibling. |
| 3 | **Medium** | app/netsafe.py:197-205 (with 31-32) | The pinned backend tries addresses **one after another**, and each attempt gets the full connect timeout (20 s). Before pinning, httpcore used `anyio.connect_tcp`, which races addresses (Happy Eyeballs, 250 ms delay), as curl and browsers do. | Measured: one blackholed address before a good one takes 20.1 s. With **two** unreachable addresses first, 2×20 s exceeds `TOTAL_TIMEOUT` = 30 s and the result is `FetchError "Quá thời gian tải"`. curl reaches the same host in under 1 s. Typical case: a dual-stack PC with a broken IPv6 path to a CDN that publishes 2 AAAA records. This machine is IPv4-only, so I emulated the case. Refused or reset connections do fall through correctly, so the user's ConnectError is consistent with an ISP block of every address. | Race the pinned addresses yourself: start attempt *i* at *i*×250 ms, alternate IPv6/IPv4 (RFC 8305), keep the first success and cancel the rest. Or cap each attempt at `min(5 s, remaining)`. Add a test with `[blackhole, blackhole, good]`. |
| 4 | Medium (risk, not verified live) | extension/background.js:16, 101-125 | MV3 service worker lifetime. Chrome documents that it terminates an extension service worker when a `fetch()` response takes more than 30 s. `FETCH_TIMEOUT_MS` = 120 s, and the UI itself says it can take up to 2 minutes when Google rate-limits. All state is in memory: `captures`, `controllers`, `captureChain`, `lastCaptureAt`. | OCR plus a Google 429 fallback, or a first model load, takes more than 30 s. The worker is killed, `sendMessage` rejects ("message port closed"), the button turns red with a raw error, and the abort mapping is lost. | While requests are pending, keep the worker alive (for example `chrome.runtime.getPlatformInfo()` every 20 s, or a long-lived `runtime.connect` port from the content script). Map the port-closed error to a clear Vietnamese message. Test against a backend that sleeps 45 s. |
| 5 | Low-Medium | extension/background.js:63-75, 214-218; content.js:584, 659 | Request IDs (`j<n>-img`, `j<n>-t<k>`) restart at 1 in every tab, but `controllers` is one global Map in the service worker. | Tab A's OCR is running. The user switches to tab B and taps, so B's `j1-img` overwrites A's controller. The user goes back to A and presses Esc: **B's** request is aborted (B shows "Đã huỷ") and A's request keeps running. | Key the map by `${sender.tab.id}:${reqId}` in both `linkAbort` and `ABORT`. |
| 6 | Low-Medium | extension/content.js:359-366, 381-385 | Auto mode fires on any `scroll` event, including scrolls the page makes itself (carousels, chat apps jumping to the bottom, infinite feeds, or a hostile page). `scroll` is always `isTrusted`, so that flag cannot tell them apart. | Measured: a page running `setInterval(scrollBy(±300), 1500)` caused 2 screenshots + OCR + MT in 7 s with no user input. Over time this means CPU load and Google 429s for the user's IP. | Arm the idle timer only if there was a trusted `wheel` / `touchmove` / `keydown` / `pointerdown` in the last ~1 s. Cap auto captures (for example ≤ 6 per minute). |
| 7 | Low-Medium | extension/content.js:40, 487 | `RE_VI` contains â, ê, ô and ă, which are also French, Portuguese and Romanian letters. Any text node that contains one of them is skipped as "already Vietnamese". | Measured: `Je suis très content d'être ici même si c'est loin.` was not sent for translation. Portuguese `você/português` and Romanian text are skipped the same way. | Count as Vietnamese only letters unique to Vietnamese (ơ ư đ and the tone-marked vowels ạ…ỹ), or use a ratio test. |
| 8 | Low | extension/content.js:555-576, 751-752 | Media rects are measured in `findMedia()` **before** `raf2()` and the capture queue (up to ~0.6 s). Box offsets subtract that old rect. | Touchpad momentum or smooth scrolling still moves the page a few to 40 px between measuring and capturing. Every box is then off by that delta (dismissal only happens above 40 px). | Store scrollX/Y just before the CAPTURE message and again when the reply arrives. If they differ, shift by the delta, or drop the capture if the move is above ~2 px. |
| 9 | Low | extension/content.js:735, 825-831 | Pinch zoom (`visualViewport.scale` ≠ 1, common with Windows touchpads) is not handled. The screenshot is of the magnified visual viewport, but box positions use layout-viewport client rects, and `scale = width/innerWidth` ignores `visualViewport.scale` and offset. There is no `visualViewport` listener, so pinching does not dismiss. | The user pinches in on a webtoon and taps. The boxes land in the wrong places. | When `visualViewport.scale` ≠ 1, either map through `offsetLeft/Top` and the scale, or refuse with a tip. Listen to `visualViewport` resize/scroll and dismiss. |
| 10 | Low | extension/background.js:31-45 | `captureVisibleTab(windowId)` captures whichever tab is active **at capture time**, which can be up to 550 ms after the tap. | The user taps (or presses Alt+T) and then presses Ctrl+Tab straight away. The other tab, possibly another site with private content, is OCR'd and sent through the backend to MT, and its translations are overlaid on the first page. | Before and after the capture, check that `(await chrome.tabs.get(sender.tab.id)).active` is true and the window matches. Otherwise drop the capture. |
| 11 | Low | extension/content.js:57-61, 135-137, 875-882; docs/EXTENSION.md:7 | A `<tas-floating-translator>` element is appended to `<html>` on every page at load, without any tap. Measured: the children of `<html>` are HEAD, BODY, TAS-FLOATING-TRANSLATOR. It also adds a `tabindex=0` tab stop to every page, and the MutationObserver re-appends the element if the page removes it. | The doc says "Không bấm → extension không đổi gì trên trang". In practice the extension can be fingerprinted, and React/Remix `hydrateRoot(document)` may hit a hydration mismatch. | Fix the doc wording. Consider `tabindex=-1` (the keyboard path is Alt+T) and appending to `<body>`. |
| 12 | Low | extension/content.js:13-16, 884-897 | `window.__tasContentLoaded` and `globalThis.__TAS_HARNESS__` are plain global names. Named element access (`<div id=…>`) reaches the isolated world, so a page can clobber them (likely; not verified in the real extension). | A page with `<div id="__tasContentLoaded">` silently turns the extension off for itself. `__TAS_HARNESS__` gets an `.api` expando added to the page's element. It does not leak, because expandos are per-world, but the test hook ships to production. | Use a module-private flag or a `Symbol` on `chrome.runtime`. Check `typeof x === 'boolean'` and `x === true`. Strip the harness hook from the shipped build, or guard it with `!(x instanceof Node)`. |
| 13 | Low | app/main.py:140-151, 185-196 | Any `chrome-extension://` / `moz-extension://` origin gets full CORS and Private Network Access. | Websites are blocked (verified above). But any other installed extension, including one without localhost host permission, can drive the backend: `/api/comic/proxy` fetches arbitrary public URLs from the user's IP and costs OCR CPU. | Pin the extension ID (`"key"` in manifest.json) and allow only that origin, plus an optional `TAS_EXTENSION_IDS` setting in .env. |
| 14 | Low | app/netsafe.py:50-63 | NAT64 addresses (`64:ff9b::/96`) count as non-public. Measured: `64:ff9b::808:808` (= 8.8.8.8) is rejected. | On an IPv6-only network with DNS64 (some mobile hotspots), every IPv4-only site fails with "Không được truy cập địa chỉ nội bộ", while curl works. | For `64:ff9b::/96`, take the embedded IPv4 (the last 32 bits) and check that address instead. |
| 15 | Low | extension/manifest.json:34-44; content.js:290, 870 | Alt+T also takes **Option+T** on macOS, which stops the user typing "†". Alt+T pressed while a job is running is ignored, but EXTENSION.md says "Bấm khi đang dịch = huỷ" (only a tap cancels). `activeTab` and the 127.0.0.1/localhost host entries are redundant next to `<all_urls>`; `<all_urls>` itself is justified in the doc. | A Mac user cannot type †. Alt+T during a job does nothing. | Set a `"mac"` suggested key. Make TRIGGER while working cancel, as `onTap` does. |
| 16 | Low | extension/test/run_harness.mjs:213-216 | A check is labelled "Alt+Shift+T", but the manifest binds Alt+Y. The harness only injects `tas:toggle-auto`, so it never tests the real binding. | A wrong label misleads whoever reads the evidence. | Rename the check. Test the real binding in `run_e2e.mjs`. |

**Uncommitted change (working tree, not in 7be685c): `fontFix` in content.js.** It sets inline `font-family … !important` on the parents of translated nodes. Restoring with `removeProperty` leaves a `style=""` attribute on elements that had no inline style, so the DOM is no longer identical. Restoring the saved value also overwrites any inline font change the page made during the session. Please re-review before committing.

**Checked and fine:**
- Escaping: content and popup write only through `textContent` / `Text.data` / `title`, never `innerHTML`.
- Message surface: no `window.postMessage` listener and no `externally_connectable`, so a page cannot send runtime messages. The UI is in a closed shadow root, so a page cannot dispatch events to the button or read the overlay.
- Backend URL: `isLocalBackend` blocks `user@host`, `localhost.evil`, `127.0.0.1.nip.io` and other non-local names. `0x7f000001` normalizes to 127.0.0.1. The check runs in both background and popup.
- Rate limit: `captureVisibleTab` is limited by a 550 ms queue.
- DPR / zoom: scale = image width / `innerWidth` (screenshot includes the scrollbar, the same as `innerWidth`). Harness error: 0.56 px at DPR 1, 0.21 px at DPR 2.
- Scrolling: horizontal scroll counts toward dismissal. Scrollable containers that hold translated nodes are tracked.
- Memory: no leaks across taps (`layer.textContent=''`, `session=null`, WeakSet / WeakMap, capture TTL 60 s).
- Keyboard: Esc is not `preventDefault`ed and typing in inputs is not intercepted.
- Web UI (T12): no new `innerHTML`.

## Round-1 items

| # | Status | Evidence |
| --- | --- | --- |
| 1 Pillow bomb | **fixed** | ocr.py: `MAX_PIXELS` 40 MP is checked from the header before `load()`, `draft()` is used for JPEG, and `thumbnail` runs before OCR. Tests `test_decompression_bomb_*` / `test_bomb_via_api_is_400` pass. |
| 2 DNS rebinding | **fixed** (regression → finding 3) | `_PinnedBackend` connects only to the checked IPs, and SNI and the cert are checked against the hostname. A host that was not pre-checked is resolved and checked when it connects. The cost is losing Happy Eyeballs. |
| 3 LLM re-translate | **fixed** | translator.py:630-632 skips the lost-token check for `glossary_inline`. `test_glossary_inline_*` passes. |
| 4 Latin word boundary | **fixed** | Re-measured: `Linda … Berlin … Lâm.` |
| 5 Python 3.13 | **fixed** | run.bat tries 3.12/3.11/3.10 and rejects anything outside 3.10–3.12. README and requirements say the same. |
| 6 Blocking in async | **fixed** | DNS runs in an executor, `extract_chapter` / `decode_html` run through `to_thread`, glossary and cache run in the threadpool, and OCR warms up in a thread. |
| 7 Upload spooling | **fixed** | `_BodyLimit` checks Content-Length and also counts bytes on chunked bodies, returning 413. Test passes. |
| 8 CSRF / Origin | **fixed** | `_OriginGuard`. Verified live (403 for evil Origin, cross-site, same-site, web PNA). |
| 9 Token ≥ 10000 | **fixed** | Re-measured: index 10050 is restored. |
| 10 Literal ZX0Z | **fixed** | Re-measured: a token form that collides with the input is avoided. |
| 11 Latin-1 header | **fixed** | `_LATIN_FAMILY` with meta/chardet preference. `test_gbk_with_wrong_latin1_header` passes. |
| 12 TOC link | **fixed** | `_looks_like_toc` plus TOC-text tests pass. |
| 13 testserver | **fixed** | Added only when `TAS_TESTING=1`. |
| 14 LLM cache key | **fixed** | `_cache_id` uses `cache_id` (base_url + model). |
| 15 Total deadline | **fixed** | `TOTAL_TIMEOUT` 30 s via `wait_for`. This interacts with finding 3. |
| 16 run.bat PORT | **fixed** | PORT is read through `app.config.settings.port`. |
| 17 Final referer | **fixed** | `list_images_ex` returns the final URL. Test passes. |
| 18 MyMemory non-dict | **fixed** | `isinstance(data, dict)` → EngineError. |

## Verdict per task

| Task | Verdict |
| --- | --- |
| T9 security / infra / microsoft | FAIL: #3 (pinned connect is sequential, 20 s per address, no Happy Eyeballs; hosts that curl reaches can time out). Low: #14. Every other round-1 item is fixed. |
| T10 translation quality | PASS (CR#3, #4, #9, #10, #14 verified) |
| T11 Hán-Việt | PASS (code only; data quality is translation-qa's call) |
| T12 web UI | PASS (no XSS; per-tab langs and cancel logic look right) |
| T13 extension | FAIL: #1 (auto mode ignores disabled site), #2 (restore fails after a node split or merge). Medium: #4 (MV3 30 s fetch). Low-Medium: #5, #6, #7. |
| T14 backend for extension | PASS (CORS / Origin / PNA and batch limits verified live). Low: #13. |
