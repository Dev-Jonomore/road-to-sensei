// tools/cards/take.js: takes the pictures on the Discord cards again, after a place, a figure or a belt has changed.
//
//   node tools/cards/take.js                  all of them, half a minute
//   node tools/cards/take.js martial street   only those that start like that
//   node tools/cards/take.js --browser <path to Chrome, Edge or Chromium>, if it isn't found by itself
//
// It opens tools/cards/ in a browser without a window, which draws everybody in every scene, and writes cards/<scene>-<skin>.png.
import { Buffer } from "node:buffer";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createServer } from "vite";
import { pack } from "./png.js";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const OUT = join(ROOT, "cards");
const BROWSERS = [
  ...[process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"]].filter(Boolean).flatMap((folder) =>
    [join(folder, "Google/Chrome/Application/chrome.exe"), join(folder, "Microsoft/Edge/Application/msedge.exe")]),
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ...["google-chrome", "chromium", "chromium-browser", "microsoft-edge"].map((name) => `/usr/bin/${name}`),
];

const { values, positionals } = parseArgs({ allowPositionals: true, options: { browser: { type: "string" } } });
const browser = values.browser ?? BROWSERS.find((path) => existsSync(path));
if (!browser) {
  console.error("No browser found. Say where one is: node tools/cards/take.js --browser <path>");
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
const temporary = mkdtempSync(join(tmpdir(), "cards-"));
const sum = { files: 0, bytes: 0, belt: 0, off: 0 };
let finish;
const finished = new Promise((resolve) => { finish = resolve; });

/** What the page sends: a picture, or that it's done. */
async function receive(request, response) {
  const parts = [];
  for await (const part of request) parts.push(part);
  const body = Buffer.concat(parts);
  const url = new URL(request.url, "http://localhost");
  const name = url.pathname.slice(1);
  response.end();
  if (name === "done") return finish();
  if (name === "failed") return finish(body.toString());
  const { png, belt, colors, off } = pack(body, Number(url.searchParams.get("width")), Number(url.searchParams.get("height")));
  writeFileSync(join(OUT, `${name}.png`), png);
  Object.assign(sum, { files: sum.files + 1, bytes: sum.bytes + png.length, belt: Math.max(sum.belt, belt), off: Math.max(sum.off, off) });
  console.log(`${name}: ${Math.round(png.length / 1024)} KB, ${belt} colors in the belt and ${colors} beside it, at most ${off} of 255 off`);
}

const server = await createServer({
  root: ROOT,
  cacheDir: join(temporary, "vite"),
  logLevel: "error",
  resolve: { preserveSymlinks: true }, // where node_modules is a link, the fonts are still inside the folder
  server: { host: "127.0.0.1", hmr: false, watch: null },
  plugins: [{
    name: "taken",
    configureServer: ({ middlewares }) => {
      middlewares.use("/taken", (request, response) => { receive(request, response).catch((error) => finish(error.stack)); });
    },
  }],
});
await server.listen();
const page = new URL(`/tools/cards/?take=${positionals.join()}`, server.resolvedUrls.local[0]).href;
const window = spawn(browser, ["--headless", "--no-first-run", "--disable-gpu", `--user-data-dir=${join(temporary, "browser")}`, page], { stdio: "ignore" });
window.on("error", (error) => finish(error.message));
const closed = new Promise((resolve) => { window.on("close", resolve); });
closed.then(() => finish("The browser closed before it was done."));

const problem = await finished;
if (window.kill()) await closed; // it holds on to its folder until then
await server.close();
try {
  await rm(temporary, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
} catch {
  // Windows holds on to it for a while, and it's in the folder for temporary things
}
if (problem) console.error(problem);
else console.log(`${sum.files} pictures, ${(sum.bytes / 2 ** 20).toFixed(1)} MB, at most ${sum.belt} colors in a belt and ${sum.off} of 255 off.`);
process.exit(problem ? 1 : 0);
