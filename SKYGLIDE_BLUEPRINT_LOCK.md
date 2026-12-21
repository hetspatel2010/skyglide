# SKYGLIDE BLUEPRINT LOCK

This document maps the implemented **SkyGlide** Windows 10/11 desktop agent architecture (preserved on the `saadkamal/opensky` core) against Sections 1–20 of the attached `skyglide_master_blueprint.pdf` engineering specification.

## Upstream Audit & Architecture Decisions

- **Upstream Base:** `saadkamal/opensky` (`MIT` license preserved in `LICENSE`, upstream attribution in `README.md`).
- **Preserve + Rebrand + Optimize Strategy:** Kept OpenSky's 7-step animated setup wizard (`app/setup.html`, `app/setup.js`), floating HUD bar (`app/bar.html`, `app/bar.js`), isolated approval guard/review window (`app/controls/guard.js`, `app/controls/review.js`), sandboxed preloads (`app/preload.js`, `app/controls/review-preload.js`, `app/setup-preload.js`), and multi-language dictionary (`app/i18n.js`).
- **Windows 10/11 Root Causes Identified & Fixed:**
  1. **Per-turn PowerShell spawn latency (~1.3s cold spawn):** Replaced with persistent x64 C# worker `app/controls/win/skyglide-native.exe` (`app/win-native-bridge.js`) with UIA lock isolation so UIA queries never stall screen capture.
  2. **High-res Electron `desktopCapturer` bottleneck (~1.9s):** Added Win32 DXGI Desktop Duplication + GDI fallback capture with `1280x720` adaptive JPEG encoding (`0.74`) and 64-bit perceptual frame-diff skipping (`~33ms` DXGI capture, `~5ms` unchanged-frame skip).
  3. **Missing Chrome / Windows App Paths launcher:** Added `chrome` and Windows Registry `App Paths` lookup in `app/windows-apps.js`, plus `open_url`, `focus_window`, and `launch_app` normalization in `app/commands.js`.
  4. **Stuck Paused / Emergency Stop & Mouse Self-Takeover:** Native `WH_MOUSE_LL` takeover hook ignores `LLMHF_INJECTED` events, only arms during active `ACTING` execution batches (`armNativeTakeover`), auto-disarms during atomic `SetCursorPos` snap-restore, and clears cleanly on new text/voice commands (`app/bar.js`, `app/main.js`).
  5. **Limited Cloud API Providers & Retired Model Defaults:** Removed `gemini-2.5-flash` preset; upgraded to `gemini-4-hydrogen`, `gemini-4-neon`, `gemini-4-live`, `gpt-6.1-terra`, `claude-sonnet-5-5`, `qwen/qwen3.8-27b`, plus real per-provider `/models` discovery (`googleModels`, `openaiModels`, `anthropicModels`, `groqModels`, `routerModels`) and 1-click HUD `#modelPill` switching.

## Blueprint Mapping (Sections 1–20)

| Blueprint Area                                        | Implementation Status & Location                                                                                                                                                               |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Brand Identity & Logo (16–256px ICO + SVGs)**       | `assets/brand/skyglide-logo.svg`, mono light/dark SVGs, `skyglide-banner.png/svg`, 7-layer `skyglide.ico`, tray state icons (`tray-*.ico/png/svg`), `assets/icon.svg`, `assets/icon.png`       |
| **Rebrand & `%APPDATA%\SkyGlide` Data Path**          | `package.json` (`1.1.0`, `com.skyglide.desktop`, NSIS & Portable targets), `app/main.js`, `app/setup.html`, `app/bar.html`, `app/menu.js`, `app/i18n.js`                                       |
| **Per-Monitor DPI Awareness v2**                      | `app/controls/win/skyglide-native.exe.manifest` (`PerMonitorV2`) + `SetProcessDpiAwarenessContext(-4)` + `SetThreadDpiAwarenessContext(-4)` in `app/controls/win/skyglide-native.cs`           |
| **DPAPI / OS Key Encryption & Zero Retention**        | Windows `safeStorage` DPAPI encryption via `app/credentials.js` + zero frame/audio disk logging (`app/privacy.js`, `app/main.js`)                                                              |
| **Multi-API Provider Engine & Model Discovery**       | `app/anthropic.js`, `app/groq.js`, `app/openai.js`, `app/openrouter.js`, `app/gemini.js`, `app/realtime.js`, `app/ai.js`, `app/providers.js`, `app/connections.js`                             |
| **DXGI Capture + Diff Skip + GDI Fallback**           | `DxgiCapturer` inside `app/controls/win/skyglide-native.cs` bridged by `app/win-native-bridge.js` & wired in `app/main.js`                                                                     |
| **Windows UIA Hybrid Grounding + Tier-1 Invoke**      | `UiaActiveWindow` (`Walk`, `Probe`, `Press`, `Focus`) inside `app/controls/win/skyglide-native.cs` bridged by `app/controls/windows.js`                                                        |
| **Win32 `SendInput` + Clipboard Paste + Speed Modes** | `app/native.js`, `app/pointer.js`, `app/main.js` (`Ctrl+V` clipboard backup/restore for strings >12 chars), `app/options.js` (`speedMode`: `fast` \| `balanced` \| `deliberate`)               |
| **Local VAD & Live Barge-In**                         | `app/speech.js`, `app/gemini.js`, `app/realtime.js`, plus automatic Live WebSocket -> Fast Vision fallback toast in `app/main.js`                                                              |
| **Always-On-Top HUD & Global Hotkeys**                | `app/bar.html`, `app/bar.js`, `app/hotkey.js` (`Ctrl+Space`, `Ctrl+Shift+D`, `Esc` / Double-`Esc`), live `#modelPill` switcher                                                                 |
| **Dedicated Virtual SkyGlide AI Arrow Cursor**        | `app/overlay.js`, `app/label.css` (cyan-indigo gradient SVG pointer, white halo, `.sg-ripple`, `.sg-pill` state badge, 2.5s auto-fade + `SW_HIDE`, `aiCursor` setting)                         |
| **Transparent Click-Through Coaching Tools**          | `draw_box` (`box`), `draw_circle` (`circle`), `draw_arrow` (`arrow`), `show_label` (`label`), `show_toast` (`toast`), `clear_overlay` (`app/commands.js`, `app/overlay.js`)                    |
| **Right-Edge Hands-Free Safety Confirmation Card**    | `app/controls/review.js` (`edge: "right"`, `focusable: false`), `app/controls/answer.js` (`yes`, `send it`, `go ahead`, `confirm`, `do it`, `wait` while preserving strict `needsHand` checks) |
| **Packaging & GitHub Release Kit**                    | `package.json` (`SkyGlide-Setup-v1.1.0-x64.exe`, `SkyGlide-Portable-v1.1.0-x64.exe`), `.gitignore`, `.github/workflows/release-windows.yml`, `scripts/verify-package.js`                       |
