/// <reference types="vite/client" />

type JarvisAppName = "notepad" | "calculator" | "explorer" | "settings" | "browser";
interface Window {
  jarvis?: {
    isDesktop?: boolean;
    openApp: (appName: JarvisAppName) => Promise<{ ok?: boolean; message?: string }>;
    moveCursor: (x: number, y: number) => Promise<{ ok?: boolean; skipped?: boolean; message?: string }>;
  };
}
