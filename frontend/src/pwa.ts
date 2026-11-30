interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let installPrompt: BeforeInstallPromptEvent | null = null;

export function isInstalled(): boolean {
  const iosNavigator = navigator as Navigator & { standalone?: boolean };
  const displayMode =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  return displayMode || iosNavigator.standalone === true;
}

export function canPromptInstall(): boolean {
  return installPrompt !== null;
}

export async function promptInstall(): Promise<void> {
  if (!installPrompt) return;
  const prompt = installPrompt;
  installPrompt = null;
  await prompt.prompt();
  await prompt.userChoice;
  window.dispatchEvent(new Event("pwa-install-state"));
}

export function initializePwa(): void {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event as BeforeInstallPromptEvent;
    window.dispatchEvent(new Event("pwa-install-state"));
  });

  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    window.dispatchEvent(new Event("pwa-install-state"));
  });

  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    void navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((registration) => registration.update())
      .catch(() => {
        // The app remains usable when service workers are unavailable or blocked.
      });
  });
}
