import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

function pwaServiceWorker(): Plugin {
  return {
    name: "pwa-service-worker",
    apply: "build",
    generateBundle(_options, bundle) {
      const serviceWorker = Object.values(bundle).find(
        (item) =>
          item.type === "chunk" &&
          item.facadeModuleId?.replaceAll("\\", "/").endsWith("/src/sw.ts"),
      );
      if (!serviceWorker || serviceWorker.type !== "chunk") {
        throw new Error("The PWA service worker was not emitted.");
      }

      const generatedShell = Object.values(bundle)
        .map((item) => item.fileName)
        .filter(
          (fileName) =>
            fileName !== "sw.js" &&
            !fileName.endsWith(".map") &&
            (fileName.endsWith(".js") || fileName.endsWith(".css")),
        )
        .map((fileName) => `/${fileName}`);
      const appShell = [
        "/",
        "/manifest.webmanifest",
        "/icons/icon-192.png",
        "/icons/icon-512.png",
        "/icons/icon-maskable-512.png",
        ...generatedShell,
      ];
      const publicPwaFiles = [
        "public/manifest.webmanifest",
        "public/icons/icon-192.png",
        "public/icons/icon-512.png",
        "public/icons/icon-maskable-512.png",
      ];
      const versionHash = createHash("sha256").update(appShell.join("\n"));
      for (const item of Object.values(bundle)) {
        versionHash.update(item.type === "chunk" ? item.code : String(item.source));
      }
      for (const fileName of publicPwaFiles) {
        versionHash.update(readFileSync(resolve(import.meta.dirname, fileName)));
      }
      const cacheVersion = versionHash.digest("hex").slice(0, 12);

      serviceWorker.code = `const PRECACHE_URLS = ${JSON.stringify([...new Set(appShell)])};\nconst CACHE_VERSION = ${JSON.stringify(cacheVersion)};\n${serviceWorker.code}`;
    },
  };
}

export default defineConfig({
  // The committed env.example lives at the repository root. Vite exposes only
  // VITE_* names, so this lets one root .env configure both backend and build.
  envDir: "..",
  plugins: [pwaServiceWorker()],
  build: {
    outDir: "dist",
    sourcemap: true,
    rollupOptions: {
      input: {
        app: resolve(import.meta.dirname, "index.html"),
        sw: resolve(import.meta.dirname, "src/sw.ts"),
      },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === "sw" ? "sw.js" : "assets/[name]-[hash].js",
      },
    },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.ts"],
    coverage: { enabled: false },
  },
});
