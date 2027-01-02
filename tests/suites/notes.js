// The notes by your lamp: everybody reads only their own, the owner reads everything.
import { api, BASE as B, command, db, join, OWNER, press, SHOTS, sleep } from "../lib.js";
import { withMenu as chromium } from "../browser.js";
import assert from "node:assert";
let n = 0;
const ok = (t) => console.log("  ok " + ++n + " " + t);
const errs = [];
const at = BigInt(Date.now()) * 1000n;
const ID = Object.fromEntries(["Anna", "Ben", "Cleo"].map((name, i) => [name, String(820000000000000000n + at + BigInt(i))]));
const K = {};
for (const name of Object.keys(ID)) K[name] = await join(ID[name], name);
K.Boss = await join(OWNER, "Boss");
let r, d;
const now = Date.now();
{
  const x = db();
  const put = x.prepare("INSERT INTO dojo_log (at, kind, actor_id, target_id, detail) VALUES (?, ?, ?, ?, ?)");
  for (let i = 0; i < 45; i++) {
    put.run(
      now - 90 * 3600000 + i * 3600000,
      i % 3 ? "drained" : "helped",
      ID[i % 2 ? "Anna" : "Cleo"],
      ID.Ben,
      JSON.stringify({ ms: 7200000, message: i % 4 ? "" : `old note ${i}` }),
    );
    put.run(now - 90 * 3600000 + i * 3600000 + 5, "drained", ID.Anna, ID.Cleo, JSON.stringify({ ms: 60000, message: "not for Ben" }));
  }
  x.close();
}
await api("POST", "/api/drain", K.Anna, { targetId: ID.Ben, message: "hi Ben" });
await sleep(5);
await api("POST", "/api/pour", K.Cleo, { targetId: ID.Ben, message: "for you" });
await sleep(5);
await api("POST", "/api/drain", K.Anna, { targetId: ID.Cleo, message: "hi Cleo" });
const notes = async (who) => (await api("GET", "/api/log", K[who])).entries.map((e) => `${e.actor.name} ${e.kind} ${e.target.name}: ${e.message}`);
assert.deepEqual((await notes("Ben")).slice(0, 2), ["Cleo helped Ben: for you", "Anna drained Ben: hi Ben"]);
assert((await notes("Cleo")).every((x) => x.startsWith("Anna drained Cleo")));
assert.deepEqual(await notes("Anna"), []);
ok("everybody gets only what was done to them, newest first");
for (const path of ["/api/admin/log", "/api/admin/log?before=99999", "/api/admin/anything"]) {
  r = await api("GET", path, K.Ben);
  assert([403, 404].includes(r.status) && !r.entries, `${path}: ${JSON.stringify(r).slice(0, 90)}`);
}
r = await api("GET", "/api/admin/log", K.Ben);
assert.equal(r.error.code, "OWNER_ONLY");
r = await api("GET", "/api/admin/log", "no-such-key");
assert.equal(r.status, 401);
for (const q of ["everyone=1", "targetId=" + ID.Cleo, "target=" + ID.Cleo, "playerId=" + ID.Cleo]) {
  r = await api("GET", "/api/log?" + q, K.Ben);
  assert(
    r.entries.every((e) => e.target.id === ID.Ben),
    q,
  );
}
ok("nobody else gets everyone's log, and nothing added to the address helps");
const every = [];
for (let before = null, i = 0; i < 20; i++) {
  r = await api("GET", "/api/admin/log" + (before ? `?before=${before}` : ""), K.Boss);
  every.push(...r.entries);
  before = r.nextBefore;
  if (!before) break;
}
assert(
  every.some((e) => e.message === "hi Cleo") &&
    every.some((e) => e.message === "hi Ben") &&
    every.some((e) => e.kind === "joined" && e.actor.name === "Ben"),
);
assert.equal(new Set(every.map((e) => e.id)).size, every.length);
ok("the owner sees all of it: " + every.length);
assert.equal((await api("GET", "/api/state", K.Boss)).player.isOwner, true);
assert.equal((await api("GET", "/api/state", K.Ben)).player.isOwner, false);
ok("the page is told who the owner is, and nobody else is");
{
  const x = db();
  const plan = x
    .prepare(
      "EXPLAIN QUERY PLAN SELECT l.id FROM dojo_log l JOIN players a ON a.id = l.actor_id LEFT JOIN players t ON t.id = l.target_id WHERE l.id < ?1 AND l.target_id = ?3 ORDER BY l.at DESC, l.id DESC LIMIT ?2",
    )
    .all(1e15, 21, ID.Ben)
    .map((p) => p.detail)
    .join(" | ");
  x.close();
  assert.match(plan, /log_by_target/);
  assert.doesNotMatch(plan, /TEMP B-TREE/);
  ok("the database finds them without reading the whole log");
}
const seen = [];
for (let before = null, pages = 0; pages < 9; pages++) {
  r = await api("GET", "/api/log" + (before ? `?before=${before}` : ""), K.Cleo);
  seen.push(...r.entries);
  before = r.nextBefore;
  if (!before) break;
}
assert.equal(seen.length, 46);
assert.equal(new Set(seen.map((e) => e.id)).size, 46);
assert(seen.every((e) => e.target.name === "Cleo"));
ok("page after page, nothing twice and nothing missing: " + seen.length);
d = (await command(ID.Ben, "Ben", "notes")).json.data;
assert.equal(d.embeds[0].title, "Notes by your lamp");
assert.match(d.embeds[0].description, /\*\*Anna\*\* drained .* from your lamp, and blames the cat\./);
assert(!JSON.stringify(d).includes("Everyone"));
assert(!d.embeds[0].description.includes("not for Ben"));
ok("/notes in DMs has only his own");
d = (await press(ID.Ben, "Ben", "everyone")).json;
assert.match(JSON.stringify(d), /Only the dojo's owner can do that/);
assert(!JSON.stringify(d).includes("hi Cleo"));
d = (await press(ID.Ben, "Ben", "everyone:99999")).json;
assert.match(JSON.stringify(d), /Only the dojo's owner/);
ok("pressing the owner's button without being the owner gets a no");
d = (await command(OWNER, "Boss", "notes")).json.data;
const button = d.components.flatMap((c) => c.components).find((c) => c.label === "Everyone's log");
assert(button);
d = (await press(OWNER, "Boss", button.custom_id)).json.data;
assert.equal(d.embeds[0].title, "Everyone's log");
assert.match(d.embeds[0].description, /Anna drained .* from Cleo's lamp/);
ok("the owner has the button, and it works");
d = (await command(ID.Anna, "Anna", "log")).json.data;
assert.match(d.embeds[0].description, /None right now\./);
ok("the old /log still answers, and someone without notes is told how they come");
const b = await chromium.launch();
const open = async (who, size, mobile) => {
  const c = await b.newContext({ viewport: size, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1, reducedMotion: "reduce" });
  const p = await c.newPage();
  p.setDefaultTimeout(7000);
  p.on("pageerror", (e) => errs.push(who + ": " + e.message));
  p.on("console", (m) => m.type() === "error" && errs.push(who + ": " + m.text()));
  await p.goto(`${B}/#key=${K[who]}`);
  await p.waitForSelector(".panel");
  await p.evaluate(() => localStorage.setItem("sensei.intro", "seen"));
  await p.waitForSelector("#pile-title");
  await sleep(300);
  for (let i = 0; i < 3 && (await p.$("dialog[open]")); i++) {
    const q = await p.$("dialog[open] .primary");
    if (q) await q.click();
    await sleep(250);
  }
  return { c, p };
};
await api("POST", "/api/sync", K.Ben, { seen: true });
await api("POST", "/api/sync", K.Anna, { seen: true });
await api("POST", "/api/sync", K.Boss, { seen: true });
await Promise.all([
  (async () => {
    const { c, p } = await open("Ben", { width: 390, height: 844 }, true);
    assert.equal(await p.$$eval(".slip", (x) => x.length), 1);
    assert.match(await p.textContent(".slip"), /^Cleo poured .* into your lamp\.for you/);
    await p.$eval("#pile-title", (x) => x.scrollIntoView());
    await p.screenshot({ path: `${SHOTS}/pile-phone.png` });
    await p.click("text=Read the other 19 or more");
    assert.equal(await p.$$eval(".slip", (x) => x.length), 20);
    assert.match(await p.$eval(".slip:nth-child(2)", (x) => x.textContent), /^Anna drained .* from your lamp, and blames the cat\.hi Ben/);
    await p.$eval("#pile-title", (x) => x.scrollIntoView());
    await p.screenshot({ path: `${SHOTS}/pile-phone-open.png` });
    await p.click("text=Older ones");
    await p.waitForFunction(() => document.querySelectorAll(".slip").length === 40);
    await p.click("text=Older ones");
    await p.waitForFunction(() => document.querySelectorAll(".slip").length === 47);
    assert.equal(await p.$("text=Older ones"), null);
    assert.equal(await p.$("text=not for Ben"), null);
    const wide = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    assert(wide[0] <= wide[1], wide.join());
    await p.click("text=Stack them up again");
    assert.equal(await p.$$eval(".slip", (x) => x.length), 1);
    assert.equal(await p.$("text=Everyone's log"), null);
    await c.close();
    ok("page: the newest note on top, the rest one tap away, page after page");
  })(),
  (async () => {
    const { c, p } = await open("Anna", { width: 1280, height: 800 }, false);
    assert.equal(await p.$(".slip"), null);
    await p.waitForSelector("text=/None right now\\. Whoever comes by, pours oil .* leaves one here/");
    await c.close();
    ok("page: no notes, and how they come");
  })(),
  (async () => {
    const { c, p } = await open("Boss", { width: 1280, height: 800 }, false);
    await p.click("text=Everyone's log");
    await p.waitForSelector("dialog[open] .log li");
    const first = await p.$$eval("dialog .log li", (x) => x.length);
    assert.equal(first, 20);
    await p.screenshot({ path: `${SHOTS}/everyone.png` });
    await p.click("dialog >> text=Show older");
    await p.waitForFunction(() => document.querySelectorAll("dialog .log li").length === 40);
    await p.keyboard.press("Escape");
    await sleep(200);
    assert.equal(await p.$("dialog[open]"), null);
    await c.close();
    ok("page: the owner opens everyone's log, and older ones come after");
  })(),
]);
assert.deepEqual(errs, []);
await b.close();
console.log("ALL PASSED");
process.exit(0);
