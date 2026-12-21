# SKYGLIDE BUILD CHECKLIST

## Phase 0 — Workspace Initialization, Upstream Audit & Brand Assets

- [x] Clone `saadkamal/opensky` cleanly into `"D:\VS code\Antigravity project\skyglide"` preserving `LICENSE` (MIT)
- [x] Audit upstream Windows latency, DPI scaling, Chrome launcher, and model/hook gaps
- [x] Design and compile SkyGlide geometric glider emblem (`assets/brand/skyglide-logo.svg`, mono SVGs, `skyglide-banner.png`, 7-layer `skyglide.ico` 16–256px, tray state icons)
- [x] Create `SKYGLIDE_BLUEPRINT_LOCK.md` & `BUILD_CHECKLIST.md`

## Phase 1 — Clean Rebrand & Windows 10/11 Stability Foundation

- [x] Rebrand titles, onboarding wizard copy, HUD, Settings, Tray, `%APPDATA%\SkyGlide`, and `package.json` (`v1.1.0`, `com.skyglide.desktop`)
- [x] Compile Per-Monitor DPI Awareness v2 Windows native helper (`app/controls/win/skyglide-native.exe`)
- [x] Verify Phase 1 tests (`npm run check`, `npm run smoke`)

## Phase 2 — Profile & Optimize Windows Execution Speed

- [x] Benchmark baseline vs optimized latency (`scripts/bench-skyglide.js`)
- [x] Wire DXGI Desktop Duplication + GDI fallback + perceptual frame-diff skipping (`33.1 ms` capture, `5 ms` diff skip)
- [x] Keep UIA helper warm in persistent C# worker (`8.8 ms` focus vs `609 ms` PowerShell spawn) with UIA lock isolation
- [x] Add `chrome` & Windows App Paths lookup (`1.96 ms`), `open_url`, `focus_window`, `launch_app` alias, and `speedMode` (`fast` | `balanced` | `deliberate`)
- [x] Add clipboard-preserving fast `Ctrl+V` injection, local VAD barge-in, and Live WebSocket -> Fast Vision automatic fallback toast
- [x] Verify Phase 2 tests & smoke suite (`npm run check`, `npm run smoke`)

## Phase 3 — Expand Multi-API Providers & Dynamic Model Discovery

- [x] Implement native Anthropic Claude Messages SSE & `desktop` tool schema (`app/anthropic.js`) + Groq provider (`app/groq.js`)
- [x] Add key prefix recognition (`AIza`/`AQ.`, `sk-proj-`, `sk-ant-`, `gsk_`, `sk-or-`) and remove retired `gemini-2.5-flash` defaults
- [x] Wire live `/models` discovery for Google Gemini, OpenAI, Anthropic Claude, Groq, OpenRouter, DeepSeek, Vercel, and local Ollama (`app/main.js`, `app/settings.js`)
- [x] Add compact 1-click `#modelPill` switcher directly on the expanded Floating HUD
- [x] Verify Phase 3 tests & smoke suite (`npm run check`, `npm run smoke`)

## Phase 4 — Dedicated SkyGlide AI Cursor, Visual Coaching & Hands-Free Safety Card

- [x] Upgrade `app/overlay.js` + `app/label.css` with cyan-indigo SVG glider pointer, click ripple ring (`.sg-ripple`), state micro-pill (`.sg-pill`), 2.5s auto-fade & GPU-safe `overlay.hide()`
- [x] Add `aiCursor` Settings toggle (enabled ON by default) & zero raw CSS design compliance (`test/design.test.js`)
- [x] Expose visual coaching primitives (`circle`, `arrow`, `toast`, `clear_overlay`, and tool aliases `draw_box`, `draw_circle`, `draw_arrow`, `show_label`, `show_toast`)
- [x] Dock Windows approval card on right edge (`edge: "right"`, `focusable: false`) with hands-free voice approval phrases while preserving `needsHand` restrictions
- [x] Arm `WH_MOUSE_LL` physical takeover strictly during `ACTING` execution (ignoring `LLMHF_INJECTED` & `SetCursorPos` snap-restore) and auto-clear paused state on new input/voice

## Phase 5 — Final Verification, Windows `.exe` Packaging & GitHub Release Kit

- [x] Add automated unit & integration suite (`test/skyglide-features.test.js`) and latency benchmark (`scripts/bench-skyglide.js`)
- [x] Pass full `node scripts/check-lockfile.js`, `npm run check`, `npm run smoke`, and `npm run audit:deps` after final edits
- [x] Build & verify `dist/SkyGlide-Setup-v1.1.0-x64.exe` and `dist/SkyGlide-Portable-v1.1.0-x64.exe`
- [x] Finalize `.gitignore` and `.github/workflows/release-windows.yml`
