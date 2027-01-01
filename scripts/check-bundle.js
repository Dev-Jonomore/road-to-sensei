// scripts/check-bundle.js: stops a deploy if anything secret ended up in the files browsers download.
// Runs at the end of every build, and every deploy builds first.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";

const PAGE = "dist";
const SECRET_NAMES = ["DISCORD_BOT_TOKEN", "KEY_SECRET"];
const WEBHOOK = /discord(app)?\.com\/api\/webhooks/;

const values = existsSync(".dev.vars") ? parseEnv(readFileSync(".dev.vars", "utf8")) : {};
const secrets = SECRET_NAMES.flatMap((name) => [name, values[name]]).filter((text) => text?.length >= 8);

const leaks = readdirSync(PAGE, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name))
  .filter((file) => {
    const text = readFileSync(file, "latin1");
    return WEBHOOK.test(text) || secrets.some((secret) => text.includes(secret));
  });

if (leaks.length > 0) {
  console.error(`Not deploying: a secret is in the public page files.\n  ${leaks.join("\n  ")}`);
  process.exit(1);
}
console.log("No secrets in the public page files.");
