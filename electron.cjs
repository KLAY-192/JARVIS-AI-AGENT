const { app, BrowserWindow, shell, ipcMain, session } = require("electron");
const path = require("node:path");
const { spawn } = require("node:child_process");

const allowedApps = {
  notepad: { command: "notepad.exe", args: [] },
  calculator: { command: "calc.exe", args: [] },
  explorer: { command: "explorer.exe", args: [] }
};

ipcMain.handle("jarvis:open-app", async (_event, appName) => {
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
    width: 1180,
    height: 900,
    minWidth: 360,
    minHeight: 650,
    backgroundColor: "#090a0c",
    title: "J.A.R.V.I.S",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.loadFile(path.join(__dirname, "dist", "index.html"));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
}

session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
  callback(permission === "media");
});
session.defaultSession.setPermissionCheckHandler((_webContents, permission) => permission === "media");

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
