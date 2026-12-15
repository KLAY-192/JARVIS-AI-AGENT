export {};
declare global {
  interface Window {
    jarvis?: {
      openApp: (app: "notepad" | "calculator" | "explorer" | "settings") => Promise<{ ok: boolean; message: string }>;
      isDesktop: boolean;
    };
  }
}
