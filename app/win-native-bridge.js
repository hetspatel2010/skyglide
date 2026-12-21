const { spawn } = require("node:child_process");
const { existsSync } = require("node:fs");
const path = require("node:path");

function resolveBinary() {
  const candidates = [
    path.join(
      __dirname.replace("app.asar", "app.asar.unpacked"),
      "controls",
      "win",
      "skyglide-native.exe",
    ),
    path.join(__dirname, "controls", "win", "skyglide-native.exe"),
  ];
  return candidates.find((p) => existsSync(p)) || "";
}

function sanitizedEnv() {
  const {
    SystemRoot = "C:\\Windows",
    WINDIR,
    TEMP,
    TMP,
    USERPROFILE,
    APPDATA,
    LOCALAPPDATA,
    ProgramData,
    ProgramFiles,
  } = process.env;
  return {
    SystemRoot,
    WINDIR: WINDIR || SystemRoot,
    TEMP,
    TMP,
    USERPROFILE,
    APPDATA,
    LOCALAPPDATA,
    ProgramData,
    ProgramFiles,
    PATH: [path.join(SystemRoot, "System32"), SystemRoot].join(";"),
  };
}

class WinNativeBridge {
  constructor() {
    this.child = null;
    this.ready = false;
    this.nextId = 1;
    this.pending = new Map();
    this.buffer = "";
    this.failures = 0;
    this.withHooks = false;
    this.takeoverListeners = new Set();
    this.escListeners = new Set();
    this.lastCaptureHash = "";
  }

  available() {
    return process.platform === "win32" && Boolean(resolveBinary());
  }

  onTakeover(fn) {
    this.takeoverListeners.add(fn);
    return () => this.takeoverListeners.delete(fn);
  }

  onDoubleEsc(fn) {
    this.escListeners.add(fn);
    return () => this.escListeners.delete(fn);
  }

  enableHooks() {
    if (this.withHooks) return;
    this.withHooks = true;
    // Restart cleanly with --with-hooks only if spawned without hooks
    if (this.child && !this.spawnedWithHooks) this.dispose();
    if (this.available()) this.ensure();
  }

  ensure() {
    if (!this.available()) return null;
    if (this.child && this.child.exitCode === null) return this.child;
    if (this.failures >= 4) return null;

    const exe = resolveBinary();
    const args = ["--worker"];
    if (this.withHooks) args.push("--with-hooks");
    this.spawnedWithHooks = this.withHooks;

    const child = spawn(exe, args, {
      cwd: path.dirname(exe),
      shell: false,
      windowsHide: true,
      stdio: ["pipe", "pipe", "ignore"],
      env: sanitizedEnv(),
    });
    this.child = child;
    this.ready = false;
    this.buffer = "";

    const cleanup = () => {
      if (this.child === child) {
        if (!this.ready) this.failures++;
        this.child = null;
        this.ready = false;
      }
      for (const [, entry] of this.pending) {
        clearTimeout(entry.timer);
        entry.resolve(null);
      }
      this.pending.clear();
    };

    child.once("error", cleanup);
    child.once("close", cleanup);
    child.stdin.once("error", cleanup);
    child.stdout.once("error", cleanup);
    child.stdout.setEncoding("utf8").on("data", (chunk) => {
      this.buffer += chunk;
      if (this.buffer.length > 32 * 1024 * 1024) {
        this.buffer = "";
        return;
      }
      const lines = this.buffer.split("\n");
      this.buffer = lines.pop();
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        let msg;
        try {
          msg = JSON.parse(trimmed);
        } catch {
          continue;
        }
        if (msg.event === "ready") {
          this.ready = true;
          this.failures = 0;
          continue;
        }
        if (msg.event === "physical_mouse_move") {
          for (const fn of this.takeoverListeners) {
            try {
              fn(msg);
            } catch {}
          }
          continue;
        }
        if (msg.event === "double_esc_kill") {
          for (const fn of this.escListeners) {
            try {
              fn(msg);
            } catch {}
          }
          continue;
        }
        if (msg.id != null && this.pending.has(msg.id)) {
          const entry = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          clearTimeout(entry.timer);
          entry.signal?.removeEventListener("abort", entry.onAbort);
          entry.resolve(msg.res ?? null);
        }
      }
    });
    child.unref?.();
    return child;
  }

  warm() {
    if (this.available()) this.ensure();
  }

  request(cmd, params = {}, signal = null, timeoutMs = 4000) {
    if (signal?.aborted) return Promise.resolve(null);
    const child = this.ensure();
    if (!child) return Promise.resolve(null);

    return new Promise((resolve) => {
      const id = this.nextId++;
      const finish = (value) => {
        if (!this.pending.has(id)) return;
        const entry = this.pending.get(id);
        this.pending.delete(id);
        clearTimeout(entry.timer);
        signal?.removeEventListener("abort", entry.onAbort);
        resolve(value);
      };
      const waitMs = timeoutMs + (this.ready ? 0 : 2500);
      const timer = setTimeout(() => finish(null), waitMs);
      timer.unref?.();
      const onAbort = () => finish(null);
      signal?.addEventListener("abort", onAbort, { once: true });
      this.pending.set(id, { resolve, timer, signal, onAbort });
      try {
        child.stdin.write(JSON.stringify({ id, cmd, ...params }) + "\n");
      } catch {
        finish(null);
      }
    });
  }

  focus(selfPid = process.pid, signal = null) {
    return this.request("focus", { self: selfPid }, signal, 1800).then(
      (res) => res?.focus ?? null,
    );
  }

  snapshot(selfPid = process.pid, signal = null) {
    return this.request("snapshot", { self: selfPid }, signal, 2500).then(
      (res) =>
        res?.ok ? { window: res.window, controls: res.controls } : null,
    );
  }

  probe(selfPid, winToken, x, y, hold = false, signal = null) {
    return this.request(
      "probe",
      { self: selfPid, window: winToken, x, y, hold },
      signal,
      2000,
    ).then((res) =>
      res?.ok ? { window: res.window, controls: res.controls } : null,
    );
  }

  invoke(signal = null) {
    return this.request("invoke", {}, signal, 1500).then(
      (res) => !!res?.pressed,
    );
  }

  async capture(
    { width = 1280, height = 720, quality = 74, force = false } = {},
    signal = null,
  ) {
    const res = await this.request(
      "capture",
      {
        width,
        height,
        quality,
        force: force || !this.lastCaptureHash,
        lastHash: force ? "" : this.lastCaptureHash,
      },
      signal,
      2500,
    );
    if (res?.ok && res.hash64) this.lastCaptureHash = res.hash64;
    return res;
  }

  focusWindow(query, signal = null) {
    return this.request("focus_window", { query }, signal, 1500);
  }

  armTakeover(armed) {
    if (!this.child || this.child.exitCode !== null) return;
    try {
      this.child.stdin.write(
        JSON.stringify({ id: 0, cmd: "arm_takeover", armed: !!armed }) + "\n",
      );
    } catch {}
  }

  dispose() {
    const child = this.child;
    this.child = null;
    this.ready = false;
    for (const [, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.resolve(null);
    }
    this.pending.clear();
    if (child && child.exitCode === null) {
      try {
        child.stdin.end();
      } catch {}
      try {
        child.kill();
      } catch {}
    }
  }
}

module.exports = {
  WinNativeBridge,
  winNativeBridge: new WinNativeBridge(),
};
