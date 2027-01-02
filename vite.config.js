import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Builds only the page, into dist/. Wrangler runs this before every dev session and deploy, then
// bundles the Worker itself (see [build] in wrangler.toml).
export default defineConfig({
  plugins: [react()],
  // Keep small fonts as files: inlining them all would triple the stylesheet, and the
  // Content-Security-Policy in public/_headers only allows fonts that are files.
  // The other pages are for trying out the tea room, the street and the exchange, at /tools/tea/, /tools/street/
  // and /tools/exchange/.
  build: { assetsInlineLimit: 0, rollupOptions: { input: ["index.html", "tools/tea/index.html", "tools/street/index.html", "tools/exchange/index.html"] } },
});
