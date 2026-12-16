const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("jarvis", {
  isDesktop: true,
  openApp: (appName) => ipcRenderer.invoke("jarvis:open-app", appName),
  moveCursor: (x, y) => ipcRenderer.invoke("jarvis:move-cursor", { x, y })
});
