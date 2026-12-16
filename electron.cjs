const { app, BrowserWindow, shell, ipcMain, session, screen } = require("electron");
const path = require("node:path");
const { spawn } = require("node:child_process");

const allowedApps = {
  notepad: { command: "notepad.exe", args: [] },
  calculator: { command: "calc.exe", args: [] },
  explorer: { command: "explorer.exe", args: [] }
};

let cursorWorker = null;
let lastCursorUpdate = 0;

function startCursorWorker() {
  if (process.platform !== "win32" || cursorWorker) return;
  const script = [
    "Add-Type -TypeDefinition 'using System.Runtime.InteropServices; public static class JarvisCursor { [DllImport(\"user32.dll\")] public static extern bool SetCursorPos(int X, int Y); }'",
    "while ($line = [Console]::ReadLine()) {",
    "  $parts = $line.Split(',');",
    "  if ($parts.Length -eq 2) {",
    "    $x = [int]$parts[0]; $y = [int]$parts[1];",
    "    [JarvisCursor]::SetCursorPos($x, $y) | Out-Null",
    "  }",
    "}"
  ].join(" ");
  cursorWorker = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], {
    windowsHide: true, stdio: ["pipe", "ignore", "ignore"]
  });
  cursorWorker.on("error", () => { cursorWorker = null; });
  cursorWorker.on("exit", () => { cursorWorker = null; });
}

ipcMain.handle("jarvis:move-cursor", async (_event, point) => {
  if (process.platform !== "win32") return { ok: false, message: "تحريك المؤشر متاح في تطبيق Windows فقط." };
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y) ||
      point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) {
    return { ok: false, message: "إحداثيات حركة غير صالحة." };
  }
  const now = Date.now();
  if (now - lastCursorUpdate < 70) return { ok: true, skipped: true };
  lastCursorUpdate = now;
  startCursorWorker();
  if (!cursorWorker?.stdin?.writable) return { ok: false, message: "تعذر تهيئة تحكم المؤشر." };
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  const x = Math.max(0, Math.min(width - 1, Math.round(point.x * (width - 1))));
  const y = Math.max(0, Math.min(height - 1, Math.round(point.y * (height - 1))));
  cursorWorker.stdin.write(x + "," + y + "\n");
  return { ok: true };
});

ipcMain.handle("jarvis:open-app", async (_event, appName) => {
  if (appName === "browser") {
    await shell.openExternal("https://www.google.com");
    return { ok: true, message: "تم فتح المتصفح الافتراضي." };
  }
  if (appName === "settings") {
    await shell.openExternal("ms-settings:");
    return { ok: true, message: "تم فتح إعدادات Windows." };
  }
  const target = allowedApps[appName];
  if (!target) return { ok: false, message: "هذا البرنامج غير موجود في قائمة البرامج المسموح بها." };
  try {
    const child = spawn(target.command, target.args, { detached: true, stdio: "ignore", windowsHide: false });
    child.unref();
    return { ok: true, message: "تم إرسال أمر فتح البرنامج إلى Windows." };
  } catch {
    return { ok: false, message: "تعذر فتح البرنامج." };
  }
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1180, height: 900, minWidth: 360, minHeight: 650,
    backgroundColor: "#090a0c", title: "J.A.R.V.I.S", autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true, nodeIntegration: false, sandbox: true
    }
  });
  win.loadFile(path.join(__dirname, "dist", "index.html"));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
}

app.whenReady().then(() => {
  // Electron sessions are only available after the app is ready.
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => callback(permission === "media"));
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => permission === "media");

  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("before-quit", () => { cursorWorker?.stdin?.end(); cursorWorker?.kill(); });
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
