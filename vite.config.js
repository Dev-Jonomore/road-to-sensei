import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Builds only the page, into dist/. Wrangler runs this before every dev session and deploy, then
// bundles the Worker itself (see [build] in wrangler.toml).
export default defineConfig({
  plugins: [react()],
  // Keep small fonts as files: inlining them all would triple the stylesheet, and the
  // Content-Security-Policy in public/_headers only allows fonts that are files.
  // The other pages are for trying out the tea room, the street, the exchange, the brush, the dojo, the drinks machine, the front door
  // and a kata, at /tools/tea/, /tools/street/, /tools/exchange/, /tools/brush/, /tools/dojo/, /tools/machine/,
  // /tools/arrive/ and /tools/kata/.
  build: {
    assetsInlineLimit: 0,
    rollupOptions: { input: ["index.html", ...["tea", "street", "exchange", "brush", "dojo", "machine", "arrive", "kata"].map((name) => `tools/${name}/index.html`)] },
  },
});
