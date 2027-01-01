// scripts/wrangler.js: runs SQL through Wrangler, the same way on every operating system.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const WRANGLER = fileURLToPath(new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url));

/** @param remote true for the live database, false for the one on this computer */
export function runSql(sql, { remote = false } = {}) {
  execFileSync(
    process.execPath,
    [WRANGLER, "d1", "execute", "road-to-sensei", remote ? "--remote" : "--local", "--yes", "--command", sql],
    { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, WRANGLER_HIDE_BANNER: "true" } },
  );
}
