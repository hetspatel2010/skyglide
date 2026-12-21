const { performance } = require("node:perf_hooks");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { WinNativeBridge } = require("../app/win-native-bridge");
const { Pointer } = require("../app/pointer");
const { local } = require("../app/commands");

async function runBenchmark() {
  const results = { platform: process.platform, benchmarks: {} };

  if (process.platform === "win32") {
    const bridge = new WinNativeBridge();
    if (bridge.available()) {
      const tBoot = performance.now();
      await bridge.request("ping", {}, null, 5000);
      await bridge.capture({
        width: 1280,
        height: 720,
        quality: 74,
        force: true,
      });
      await bridge.focus(process.pid);
      const coldBootMs = performance.now() - tBoot;

      const t1 = performance.now();
      const f1 = await bridge.capture({
        width: 1280,
        height: 720,
        quality: 74,
        force: true,
      });
      const captureMs = performance.now() - t1;

      const tDiff = performance.now();
      const f2 = await bridge.capture({
        width: 1280,
        height: 720,
        quality: 74,
        force: false,
      });
      const diffSkipMs = performance.now() - tDiff;

      const tFocus = performance.now();
      await bridge.focus(process.pid);
      const uiaFocusMs = performance.now() - tFocus;

      const tSnap = performance.now();
      const snap = await bridge.snapshot(process.pid);
      const uiaSnapshotMs = performance.now() - tSnap;

      const tColdPs = performance.now();
      await new Promise((resolve) => {
        const ps = spawn("powershell.exe", ["-NoProfile", "-Command", "1"], {
          windowsHide: true,
          stdio: "ignore",
        });
        ps.on("close", resolve);
        ps.on("error", resolve);
      });
      const coldPsMs = performance.now() - tColdPs;

      bridge.dispose();

      results.benchmarks.capture = {
        coldBootMs: Number(coldBootMs.toFixed(1)),
        dxgiCaptureMs: Number(captureMs.toFixed(1)),
        diffCheckMs: Number(diffSkipMs.toFixed(1)),
        frameKB: f1?.dataUrl
          ? Number((f1.dataUrl.length / 1024).toFixed(1))
          : 0,
        backend: f1?.backend || "unknown",
        unchangedSkipped: f2?.changed === false,
      };
      results.benchmarks.uia = {
        warmFocusMs: Number(uiaFocusMs.toFixed(1)),
        warmSnapshotMs: Number(uiaSnapshotMs.toFixed(1)),
        snapshotControls: snap?.controls?.length ?? 0,
        coldPowershellMs: Number(coldPsMs.toFixed(1)),
      };
    }

    const tChrome = performance.now();
    const cmd = local("open Chrome");
    const chromeCandidates = [
      path.join(
        process.env.ProgramFiles || "C:\\Program Files",
        "Google",
        "Chrome",
        "Application",
        "chrome.exe",
      ),
      path.join(
        process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)",
        "Google",
        "Chrome",
        "Application",
        "chrome.exe",
      ),
      path.join(
        process.env.LOCALAPPDATA || "",
        "Google",
        "Chrome",
        "Application",
        "chrome.exe",
      ),
    ];
    const chromeExe =
      chromeCandidates.find((p) => p && fs.existsSync(p)) || null;
    const chromeLookupMs = performance.now() - tChrome;
    results.benchmarks.launchChrome = {
      parsedCommand: cmd,
      resolvedExe: chromeExe,
      lookupMs: Number(chromeLookupMs.toFixed(2)),
    };
  }

  let fakePos = { x: 200, y: 200 };
  const measureBorrow = async (beforeDelay, afterDelay) => {
    const p = new Pointer({
      driver: {
        pressing: () => false,
        move: async (at) => {
          fakePos = { ...at };
        },
      },
      cursor: () => fakePos,
      beforeDelay,
      afterDelay,
    });
    const t0 = performance.now();
    await p.borrow(
      { x: 640, y: 420 },
      async () => {},
      async () => {},
    );
    return Number((performance.now() - t0).toFixed(1));
  };
  results.benchmarks.pointerBorrowMs = {
    deliberate: await measureBorrow(15, 30),
    fast: await measureBorrow(4, 6),
  };

  console.log(JSON.stringify(results, null, 2));
}

runBenchmark().catch((err) => {
  console.error(err);
  process.exit(1);
});
