// Notes by your lamp: marking them as read, and the read ones go away after three days. Server, bot and page.
import { api, BASE as B, command, join, press, SHOTS, sleep, sql, warp } from "../lib.js";
import { chromium, AXE } from "../browser.js";
import assert from "node:assert";
const ok = (x) => console.log("  ok " + x);
const ID = Object.fromEntries(["Host", "Cat", "Pal"].map((n, i) => [n, String(880000000000000000n + BigInt(Date.now()) * 1000n + BigInt(i))]));
const K = {};
for (const n in ID) K[n] = await join(ID[n], n);
const log = async (q = "") => await api("GET", "/api/log" + q, K.Host);
const text = (r) => r.json.data.embeds[0].description + "\n" + (r.json.data.embeds[0].footer?.text ?? "");
const buttons = (r) => r.json.data.components.flatMap((x) => x.components);
assert.deepEqual((await log()).entries, []);
for (const [who, m] of [
  ["Cat", "meow"],
  ["Cat", ""],
  ["Pal", "you have 'a' \"nice\" lamp"],
])
  assert.equal((await api("POST", "/api/drain", K[who], { targetId: ID.Host, message: m })).status, 200);
let l = await log();
assert.equal(l.entries.length, 3);
assert(l.entries.every((e) => !e.readAt));
for (const bad of [{}, { upTo: 0 }, { upTo: "5" }, { upTo: 1.5 }, { upTo: null }])
  assert.equal((await api("POST", "/api/notes/read", K.Host, bad)).status, 400);
ok("nonsense is refused, and everything starts out unread");
const mid = l.entries[1].id;
let r = await api("POST", "/api/notes/read", K.Host, { upTo: mid });
assert.deepEqual(
  r.entries.map((e) => Boolean(e.readAt)),
  [false, true, true],
);
assert.equal(r.entries[0].message, "you have 'a' \"nice\" lamp");
assert.equal(r.entries[2].message, "meow");
const first = r.entries[1].readAt;
await sleep(20);
r = await api("POST", "/api/notes/read", K.Host, { upTo: mid });
assert.equal(r.entries[1].readAt, first);
await api("POST", "/api/notes/read", K.Cat, { upTo: 9e9 });
assert(!(await log()).entries[0].readAt);
ok("only up to the one you saw, only once, and nobody can do it for you");
warp(71);
assert.equal((await log()).entries.length, 3);
warp(2);
l = await log();
assert.equal(l.entries.length, 1);
assert.equal(l.entries[0].message.slice(0, 3), "you");
ok("read ones are there for three days, unread ones stay");
let c = await command(ID.Host, "Host", "notes");
assert.match(text(c), /🔸 <t:\d+:R> \*\*Pal\*\* drained/);
assert.match(text(c), /Once you've read them they stay for 3 days\. Then they're gone\./);
const b0 = buttons(c).find((b) => b.label === "Mark as read");
assert.equal(b0.custom_id, `read:${l.entries[0].id}`);
await api("POST", "/api/visit", K.Pal, { targetId: ID.Host });
c = await press(ID.Host, "Host", b0.custom_id);
assert.equal(c.json.type, 7);
assert.equal((text(c).match(/🔸/g) ?? []).length, 1);
assert.match(text(c), /🔸 .*came by/);
c = await press(ID.Host, "Host", buttons(c).find((b) => b.label === "Mark as read").custom_id);
assert(!text(c).includes("🔸") && !buttons(c).some((b) => b.label === "Mark as read"));
ok("in DMs: a mark for new ones, one button, and what came in the meantime stays new");
const all = sql("select count(*) n from dojo_log where target_id = ?", ID.Host)[0].n;
assert.equal(all, 4);
warp(24 * 20);
await api("POST", "/api/fill", K.Host, {});
await api("POST", "/api/drain", K.Cat, { targetId: ID.Host, message: "hi" });
await api("POST", "/api/pour", K.Pal, { targetId: ID.Host, message: "here" });
await api("POST", "/api/activity", K.Host, { activityId: "meditation" });
await api("POST", "/api/sync", K.Host, { seen: true });
const b = await chromium.launch();
const errs = [];
for (const [w, h] of [
  [1280, 800],
  [390, 844],
]) {
  const x = await b.newContext({ viewport: { width: w, height: h }, bypassCSP: true });
  const p = await x.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 150)));
  await p.goto(`${B}/#key=${K.Host}`);
  await p.waitForSelector(".hud");
  await sleep(600);
  for (let i = 0; i < 2 && (await p.$("dialog[open]")); i++) {
    await p.locator("dialog[open] button").last().click();
    await sleep(250);
  }
  await p.click('[data-spot="notes"]');
  await p.waitForSelector(".card .pile");
  await sleep(300);
  await p.screenshot({ path: `${SHOTS}/notes-new-${w}.png` });
  await p.click(".card >> text=/Read the other/");
  await p.click(".card >> text=Mark all as read");
  await p.waitForSelector('[data-spot="notes"]', { state: "detached" });
  await sleep(300);
  await p.screenshot({ path: `${SHOTS}/notes-read-${w}.png` });
  assert.equal(await p.$(".card >> text=Mark all as read"), null);
  if (await p.$(".card")) await p.keyboard.press("Escape");
  await p.click('[data-spot="lamp"]');
  await p.waitForSelector('.card .slip[data-read="true"]');
  await p.addScriptTag({ path: AXE });
  assert.deepEqual(
    await p.evaluate(async () =>
      (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] })).violations.map(
        (v) => v.id + " " + v.nodes[0].html.slice(0, 90),
      ),
    ),
    [],
  );
  await p.screenshot({ path: `${SHOTS}/notes-lamp-${w}.png` });
  await x.close();
  await api("POST", "/api/drain", K.Pal, { targetId: ID.Host, message: "again" });
  await api("POST", "/api/drain", K.Pal, { targetId: ID.Host });
  await api("POST", "/api/sync", K.Host, { seen: true });
}
assert.deepEqual(errs, []);
ok("on the page: the pile is off the floor once it's read, and still there by the lamp");
await b.close();
console.log("ALL PASSED");
