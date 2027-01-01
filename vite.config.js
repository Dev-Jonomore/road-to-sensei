import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Builds only the page, into dist/. Wrangler runs this before every dev session and deploy, then
// bundles the Worker itself (see [build] in wrangler.toml).
export default defineConfig({
  plugins: [react()],
  // Keep small fonts as files: inlining them all would triple the stylesheet, and the
  // Content-Security-Policy in public/_headers only allows fonts that are files.
  // The second page is for trying out the tea room, at /tools/tea/.
  build: { assetsInlineLimit: 0, rollupOptions: { input: ["index.html", "tools/tea/index.html"] } },
});
