// The token goes only where it has to, and the dev server notices a change.
import { BASE, calls, command, DIR, sleep, suggest } from "../lib.js";
import assert from "node:assert";
import fs from "node:fs";
await calls();
await command("900000000000000123", "Zed", "play", {}, { guild: true });
await sleep(600);
const c = await calls();
assert.deepEqual(
  c.map((x) => Boolean(x.auth)),
  [true, true, false],
);
console.log("ok bot token is sent only where it's needed");
assert.deepEqual((await suggest("900000000000000999", "Nobody", "x")).json, { type: 8, data: { choices: [] } });
console.log("ok autocomplete for a stranger is an empty list");
const f = DIR + "/worker/api.js",
  keep = fs.readFileSync(f, "utf8");
try {
  fs.writeFileSync(f, keep.replace("There's no such endpoint.", "HOT RELOAD"));
  let m;
  for (let i = 0; i < 30 && m !== "HOT RELOAD"; i++) {
    await sleep(300);
    m = (await (await fetch(BASE + "/api/nope")).json().catch(() => ({})))?.error?.message;
  }
  assert.equal(m, "HOT RELOAD");
  console.log("ok editing worker/ reloads the dev server");
} finally {
  fs.writeFileSync(f, keep);
}
