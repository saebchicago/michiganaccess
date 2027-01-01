import { describe, it, expect, vi } from "vitest";
import { createRequire } from "node:module";
import path from "node:path";
import config from "../../../vite.config";

// Only the chunking function is under test. The real build plugins pull in
// esbuild, which refuses to load under jsdom.
vi.mock("vite", () => ({ defineConfig: (c: unknown) => c }));
vi.mock("@vitejs/plugin-react", () => ({ default: () => null }));
vi.mock("vite-plugin-pwa", () => ({ VitePWA: () => null }));
vi.mock("@replit/vite-plugin-runtime-error-modal", () => ({
  default: () => null,
}));

// Modules the entry chunk needs must not be left for Rollup to place: it put
// Vite's preload helper in vendor-pdf and clsx in vendor-charts, which made
// every page download both.
describe("manualChunks", () => {
  const output = config.build!.rollupOptions!.output;
  const manualChunks = (Array.isArray(output) ? output[0] : output!)
    .manualChunks as (id: string) => string | undefined;
  const require = createRequire(
    path.resolve(__dirname, "../../../package.json"),
  );

  it("keeps Vite's preload helper out of the on-demand vendor chunks", () => {
    expect(manualChunks("\0vite/preload-helper.js")).toBe("vendor-react");
  });

  it("keeps clsx out of the on-demand vendor chunks", () => {
    const clsx = require.resolve("clsx").split(path.sep).join("/");
    expect(manualChunks(clsx)).toBe("vendor-react");
  });
});
