// scripts/arcade.js: puts the games in arcade/ on our own address. Each is one HTML file, and under the Content-Security-Policy in
// public/_headers no inline script runs, so every script, style, font and icon becomes a file of its own in public/arcade/<id>/.
// The untouched file goes next to it as public/arcade/<id>.html, for downloading. Runs before every build.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const GAMES = fileURLToPath(new URL("../arcade/", import.meta.url));
const OUT = fileURLToPath(new URL("../public/arcade/", import.meta.url));

// Read the way a browser does: a comment or a script ends where it first says so, whatever is written inside it.
const PARTS = /<!--[\s\S]*?-->|<(script|style)\b([^>]*)>([\s\S]*?)<\/\1\s*>|<link\b(?:"[^"]*"|'[^']*'|[^'">])*>/gi;
const FONT = /url\(\s*(["']?)data:(?:application\/x-)?font[/-](woff2|woff|ttf|otf)[^,)]*;base64,([A-Za-z0-9+/=]+)\1\s*\)/gi;
const ICON = /\bhref=(["'])data:image\/(svg\+xml|png)(;base64)?,([\s\S]*?)\1/i;

/** @returns {Map<string, string | Buffer>} the files one game is made of, by name */
function split(html) {
  const files = new Map();
  const count = {};
  const add = (kind, ending, content) => {
    const name = `${kind}-${(count[kind] = (count[kind] ?? 0) + 1)}.${ending}`;
    files.set(name, content);
    return name;
  };
  // Each one stays where it was, so the scripts run in the same order and share their top level as before.
  const page = html.replace(PARTS, (all, tag, attributes, content) => {
    if (tag?.toLowerCase() === "script") {
      const type = /\btype=["']?([^\s"'>]+)/i.exec(attributes)?.[1];
      if (/\bsrc=/i.test(attributes) || (type && !/javascript|^module$/i.test(type))) return all; // data isn't run
      return `<script src="${add("script", "js", content)}"${attributes}></script>`;
    }
    if (tag) {
      const style = content.replace(FONT, (_, quote, ending, data) => `url(${add("font", ending, Buffer.from(data, "base64"))})`);
      return `<link rel="stylesheet" href="${add("style", "css", style)}"${attributes}>`;
    }
    if (all.startsWith("<!--")) return all;
    return all.replace(ICON, (_, quote, type, isBase64, data) => {
      const icon = isBase64 ? Buffer.from(data, "base64") : decodeURIComponent(data);
      return `href="${add("icon", type === "png" ? "png" : "svg", icon)}"`;
    });
  });
  return files.set("index.html", page);
}

const wanted = new Map(); // by path under public/arcade/
for (const file of readdirSync(GAMES).filter((name) => name.endsWith(".html"))) {
  const id = file.slice(0, -".html".length);
  const original = readFileSync(join(GAMES, file));
  wanted.set(file, original);
  for (const [name, content] of split(original.toString("utf8"))) wanted.set(join(id, name), content);
}

// Only what changed is written. `wrangler dev` watches public/ and builds again on every write, which would never end.
mkdirSync(OUT, { recursive: true });
for (const entry of readdirSync(OUT, { recursive: true, withFileTypes: true })) {
  const path = join(entry.parentPath, entry.name);
  if (entry.isFile() && !wanted.has(relative(OUT, path))) rmSync(path);
}
for (const [path, content] of wanted) {
  const target = join(OUT, path);
  const bytes = Buffer.from(content);
  let old = null;
  try {
    old = readFileSync(target);
  } catch {
    mkdirSync(dirname(target), { recursive: true });
  }
  if (!old?.equals(bytes)) writeFileSync(target, bytes);
}
console.log(`The arcade: ${[...wanted.keys()].filter((path) => path.endsWith("index.html")).map(dirname).join(", ")}.`);
