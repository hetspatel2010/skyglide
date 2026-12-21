const { spawn, execFileSync } = require("node:child_process");
const { once } = require("node:events");
const { statSync, realpathSync } = require("node:fs");
const { win32: path } = require("node:path");

const office = (exe) => [
  "Microsoft Office/root/Office16/" + exe,
  "Microsoft Office/Office16/" + exe,
];
const apps = {
  chrome: {
    label: "Google Chrome",
    paths: ["Google/Chrome/Application/chrome.exe"],
    user: "Google/Chrome/Application/chrome.exe",
    appPath: "chrome.exe",
  },
  edge: {
    label: "Microsoft Edge",
    paths: ["Microsoft/Edge/Application/msedge.exe"],
    appPath: "msedge.exe",
  },
  word: { label: "Word", paths: office("WINWORD.EXE"), appPath: "WINWORD.EXE" },
  excel: { label: "Excel", paths: office("EXCEL.EXE"), appPath: "EXCEL.EXE" },
  vscode: {
    label: "VS Code",
    paths: ["Microsoft VS Code/Code.exe"],
    user: "Programs/Microsoft VS Code/Code.exe",
    appPath: "Code.exe",
  },
  notepad: {
    label: "Notepad",
    sys: "notepad.exe",
  },
  calc: {
    label: "Calculator",
    sys: "calc.exe",
  },
  calculator: {
    label: "Calculator",
    sys: "calc.exe",
  },
  explorer: {
    label: "File Explorer",
    winDir: "explorer.exe",
  },
  terminal: {
    label: "Windows Terminal",
    user: "Microsoft/WindowsApps/wt.exe",
  },
  paint: {
    label: "Paint",
    sys: "mspaint.exe",
  },
  whatsapp: {
    label: "WhatsApp",
    id: "5319275A.WhatsAppDesktop_cv1g1gvanyjgm!App",
  },
  teams: { label: "Teams", id: "MSTeams_8wekyb3d8bbwe!MSTeams" },
};
const windowsApps = Object.freeze(Object.keys(apps));

function queryAppPath(exeName, exists) {
  if (process.platform !== "win32" || !exeName) return "";
  const safe = exeName.replace(/[^a-zA-Z0-9._-]/g, "");
  if (!safe) return "";
  for (const root of [
    `HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${safe}`,
    `HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${safe}`,
  ]) {
    try {
      const out = execFileSync("reg.exe", ["query", root, "/ve"], {
        encoding: "utf8",
        windowsHide: true,
        stdio: ["ignore", "pipe", "ignore"],
        timeout: 800,
      });
      const match = out.match(/REG_(?:EXPAND_)?SZ\s+(.+)/i);
      const cleaned = match?.[1]?.trim().replace(/^"|"$/g, "");
      if (cleaned && /^[a-z]:[\\/]/i.test(cleaned) && exists(cleaned))
        return cleaned;
    } catch {}
  }
  return "";
}

function isFile(file) {
  try {
    // Do not follow an install directory or executable redirected elsewhere.
    return (
      statSync(file).isFile() &&
      realpathSync.native(file).toLowerCase() === file.toLowerCase()
    );
  } catch {
    return false;
  }
}

let getPackages;
function registered(family) {
  // A size query checks registration for this user without listing their apps.
  getPackages ??= require("koffi")
    .load("kernel32.dll")
    .func(
      "int GetPackagesByPackageFamily(const char16_t *, void *, void *, void *, void *)",
    );
  const count = Buffer.alloc(4);
  const result = getPackages(family, count, null, Buffer.alloc(4), null);
  return result === 122 && count.readUInt32LE() > 0; // ERROR_INSUFFICIENT_BUFFER
}

// No PATH search. Only fixed locations or an exact packaged app ID can launch.
async function openWindowsApp(
  name,
  {
    env = process.env,
    exists = isFile,
    installed = registered,
    run = spawn,
  } = {},
) {
  if (!windowsApps.includes(name)) throw Error("Unsupported app");
  const app = apps[name];
  const candidates = [];
  const add = (root, relative) => {
    if (/^[a-z]:[\\/]/i.test(root) && !root.split(/[\\/]/).includes(".."))
      candidates.push(path.join(root, relative));
  };
  const args = [];
  if (app.id) {
    try {
      if (installed(app.id.split("!")[0])) add(env.SystemRoot, "explorer.exe");
    } catch {
      throw Error("Could not check whether " + app.label + " is installed.");
    }
    args.push("shell:AppsFolder\\" + app.id);
  } else {
    if (app.paths) {
      for (const root of new Set([
        env.ProgramFiles,
        env.ProgramW6432,
        env["ProgramFiles(x86)"],
      ]))
        for (const relative of app.paths) add(root, relative);
    }
    if (app.user) add(env.LOCALAPPDATA, app.user);
    if (app.sys && env.SystemRoot)
      add(path.join(env.SystemRoot, "System32"), app.sys);
    if (app.winDir && env.SystemRoot) add(env.SystemRoot, app.winDir);
  }
  let file = candidates.find(exists);
  if (!file && !app.id && app.appPath && exists === isFile)
    file = queryAppPath(app.appPath, exists);
  if (!file)
    throw Error(
      app.label + " was not found in a standard Windows installation.",
    );
  try {
    const child = run(file, args, {
      detached: true,
      stdio: "ignore",
      shell: false,
    });
    await once(child, "spawn");
    child.unref();
  } catch {
    // A spawn error can contain the user's full installation path.
    throw Error("Could not open " + app.label + ".");
  }
}

module.exports = { windowsApps, openWindowsApp };
