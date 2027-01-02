// The tea leaves run out: while away, in DMs, and with the page open.
import { api, BASE as B, command, DIR, join, press, SHOTS, sleep, sql, warp } from "../lib.js";
import { withMenu as chromium } from "../browser.js";
import assert from "node:assert";
const { PLACES } = await import(DIR + "/src/scene/pixel/tea/places.js");
let n = 0;
const ok = (t) => console.log("  ok " + ++n + " " + t);
const near = (x, y, d = 1) => assert(Math.abs(x - y) <= d, `${x} is not ${y}`);
const errs = [];
const ID = (i) => String(810000000000000000n + BigInt(Date.now()) * 1000n + BigInt(i));
const id = ID(1);
const k = await join(id, "Leafy");
let s, d;
const H = 3600000;
const oil = (who) => sql("update players set oil_until = ?, counted_at = ?, poured_ms = 0 where id = ?", Date.now() + 90 * H, Date.now(), who);
const buttons = (m) => m.components.flatMap((r) => r.components);
s = await api("POST", "/api/list", k, { list: ["tea_ceremony", "martial_arts"] });
oil(id);
await api("POST", "/api/sync", k, { seen: true });
s = await api("GET", "/api/state", k);
near(s.summary.list[0].endsAt - s.serverTime, 12 * H, 5000);
assert.equal(s.summary.list[0].runsOut, true);
warp(4);
s = await api("POST", "/api/sync", k, { changes: [] });
near(s.summary.shop.leavesLeft, 40);
assert.equal(s.state.lastSeenAt < s.serverTime - 3 * H, true);
ok("a page that's just open saves, but doesn't count as coming by and fills nothing");
d = (await command(id, "Leafy", "status")).json.data;
const training = (m) => m.embeds[0].fields.find((f) => f.name === "Training").value;
assert.match(training(d), /Until <t:\d+:f>, when the tea leaves are gone/);
assert(!buttons(d).some((x) => x.custom_id === "chest"));
ok("the DM says when the leaves will be gone");
await api("POST", "/api/sync", k, { seen: true });
warp(20);
d = (await command(id, "Leafy", "status")).json.data;
assert.match(d.embeds[0].description, /40 guests left 80 coins\n🍃 The tea leaves are gone, so your shop is closed\./u);
assert.match(training(d), /\*\*Martial Arts\*\*/);
assert.equal(buttons(d).filter((x) => x.custom_id === "chest").length, 1);
assert(d.components.every((r) => r.components.length <= 5));
ok("20 hours later he's at his kata, and the DM says why, with the button to fill the chest");
d = (await press(id, "Leafy", "chest")).json;
assert.equal(d.type, 7);
assert.equal(d.data.embeds[0].title, "Your tea shop");
assert.match(d.data.embeds[0].description, /Open\. 5 guests an hour bring 10 coins\. The leaves last for another 12h\./);
const full = buttons(d.data).find((x) => x.custom_id === "chest");
assert.equal(full.disabled, true);
assert.match(full.label, /it's full/);
d = (await press(id, "Leafy", "chest")).json;
assert.equal(d.type, 4);
assert.match(d.data.content, /Your tea chest is full\./);
s = await api("GET", "/api/state", k);
assert.equal(s.summary.activityId, "tea_ceremony");
ok("the button fills it, he's back in the shop, and a second press is harmless");
for (const [changes, status] of [
  [[{ secondsAgo: 5 }], 200],
  [[{ activityId: "nonsense", secondsAgo: 1 }], 200],
  [[{ activityId: 7, secondsAgo: 1 }], 200],
  [[{}], 400],
  [[null], 400],
  [[{ list: [], secondsAgo: 1 }], 200],
  ["x", 400],
  [[{ activityId: "martial_arts", secondsAgo: 0 }], 200],
]) {
  const r = await api("POST", "/api/sync", k, { changes });
  assert.equal(r.status, status, JSON.stringify(changes));
}
s = await api("GET", "/api/state", k);
assert.equal(s.summary.activityId, "martial_arts");
await api("POST", "/api/activity", k, { activityId: "tea_ceremony" });
ok("what a page can report: coming by, one thing, a whole list, and nothing made up");
{
  const F = ID(7),
    f = await join(F, "Friend");
  await api("POST", "/api/chest", k, {});
  await api("POST", "/api/list", k, { list: ["tea_ceremony", "martial_arts"] });
  oil(id);
  warp(30);
  await api("POST", "/api/drain", f, { targetId: id });
  s = await api("GET", "/api/state", k);
  assert.equal(s.summary.activityId, "martial_arts");
  assert(s.state.settledAt > s.state.lastSeenAt + 20 * H, "the cat counted as a visit");
  await api("POST", "/api/activity", k, { activityId: "martial_arts" });
  await api("POST", "/api/list", k, { list: ["tea_ceremony", "martial_arts"] });
  await api("POST", "/api/chest", k, {});
  warp(25);
  await api("POST", "/api/drain", f, { targetId: id });
  s = await api("POST", "/api/sync", k, { changes: [{ secondsAgo: 2 }] });
  const came = s.serverTime - s.state.lastSeenAt;
  near(came, 2000, 300);
  assert.equal(s.state.finished, 1);
  near(s.state.startedAt, s.serverTime, 3000);
  ok("a friend's cat isn't a visit, and doesn't swallow one from two seconds before it");
}
const b = await chromium.launch();
const heaps = (p) =>
  p.evaluate((drawer) => {
    const c = document.querySelector(".tea canvas");
    const left = Math.round(144 - c.width / 2),
      top = c.height < 242 ? 242 - c.height : -Math.round((c.height - 242) * 0.5);
    const px = c.getContext("2d").getImageData(drawer.x[0] - left, drawer.y - top, 22, 13).data;
    let m = 0;
    for (let i = 0; i < px.length; i += 4) if (px[i + 1] > px[i] + 25 && px[i + 1] > px[i + 2] + 25) m += 1;
    return m;
  }, PLACES.drawer);
const open = async (key, options) => {
  const c = await b.newContext(options);
  const p = await c.newPage();
  p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => ["error"].includes(m.type()) && errs.push(m.text().slice(0, 160)));
  await p.goto(`${B}/#key=${key}`);
  await p.waitForSelector(".panel");
  return { c, p };
};
const DESK = { viewport: { width: 1280, height: 800 } },
  CALM = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" };
await api("POST", "/api/activity", k, { activityId: "tea_ceremony" });
oil(id);
await api("POST", "/api/chest", k, {});
await api("POST", "/api/sync", k, { seen: true });
warp(20);
oil(id);
{
  const { c, p } = await open(k, DESK);
  await p.waitForSelector("dialog[open]");
  const text = await p.textContent("dialog[open]");
  assert.match(text, /60 guests left you\s*120 coins/);
  assert.match(text, /The tea leaves are gone, so your shop is closed\./);
  await p.screenshot({ path: `${SHOTS}/leaves-note.png` });
  await p.click("dialog >> text=Fill the tea chest");
  await p.waitForSelector(".tea canvas");
  await p.waitForFunction(() => document.querySelector(".tea canvas").width > 200);
  await sleep(900);
  assert((await heaps(p)) > 12, "the drawers aren't full");
  assert.equal(await p.$("dialog[open]"), null);
  assert.match(await p.textContent(".plan li:first-child"), /^Tea Shop now, until .*, when the leaves are gone$/);
  await c.close();
  ok("page: the note says so, and fills the chest right there");
}
// The page stays open while the last leaves go: 6 cups use one guest's leaves in two minutes.
const k2 = await join(ID(2), "Watcher"),
  id2 = (await api("GET", "/api/state", k2)).player.id;
await api("POST", "/api/list", k2, { list: ["tea_ceremony", "meditation"] });
oil(id2);
await api("POST", "/api/sync", k2, { seen: true });
const almost = (left) =>
  sql(
    "update players set settled_at = ?, more = json_set(more, '$.shop.cup', 5, '$.shop.table', 2, '$.shop.leavesUsed', ?) where id = ?",
    Date.now(),
    60 - left,
    id2,
  );
almost(0.06);
{
  const { c, p } = await open(k2, DESK);
  await p.waitForSelector(".tea canvas");
  if (await p.$("dialog[open]")) await p.click("dialog[open] .primary");
  await p.waitForFunction(() => document.querySelector(".tea canvas")?.width > 200);
  const few = await heaps(p);
  await p.waitForSelector(".scene:not(.tea) canvas", { timeout: 15000 });
  assert.match(await p.textContent(".plan li:first-child"), /^Tea Shop is out of tea leaves/);
  assert.match(await p.textContent(".plan li:nth-child(2)"), /^Meditation now, until /);
  assert.match(await p.textContent("section:has(#shop-title)"), /Closed, because the tea leaves are gone\. Fill the chest to open it again\./);
  await p.$eval("#list-title", (x) => x.scrollIntoView());
  await p.screenshot({ path: `${SHOTS}/leaves-gone.png` });
  const before = (await api("GET", "/api/state", k2)).summary;
  assert.equal(before.activityId, "meditation");
  await p.click("section:has(#shop-title) >> text=Fill the tea chest");
  await p.waitForSelector(".tea canvas");
  await p.waitForFunction(() => document.querySelector(".tea canvas")?.width > 200);
  await sleep(1200);
  assert((await heaps(p)) > few + 10, `${few} to ${await heaps(p)}`);
  await p.screenshot({ path: `${SHOTS}/leaves-full.png` });
  assert.equal((await api("GET", "/api/state", k2)).summary.activityId, "tea_ceremony");
  await c.close();
  ok(`page left open: the leaves run out (${few} green cells), he goes on with meditation, and after filling the chest he's back`);
}
almost(0.05);
{
  const { c, p } = await open(k2, CALM);
  await p.waitForSelector(".tea canvas");
  if (await p.$("dialog[open]")) await p.click("dialog[open] .primary");
  await p.waitForSelector(".scene:not(.tea) canvas", { timeout: 15000 });
  await p.click(".scroll:has-text('Tea Shop')");
  await p.waitForSelector(".tea canvas");
  await sleep(1200);
  assert((await heaps(p)) > 12);
  assert.equal((await api("GET", "/api/state", k2)).summary.shop.leavesLeft > 59, true);
  await c.close();
  ok("calm phone: a tap on the shop's scroll brings the leaves along");
}
// Everything done while the page stays open: he can be woken up.
sql(
  "update players set started_at = started_at - 500000000, settled_at = settled_at - 500000000, more = json_set(more, '$.lastSeenAt', json_extract(more, '$.lastSeenAt') - 500000000) where id = ?",
  id2,
);
{
  const c = await b.newContext(DESK);
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.route("**/api/sync", async (r) => {
    const body = r.request().postDataJSON();
    if (!globalThis.woken) body.changes = [];
    await r.continue({ postData: JSON.stringify(body) });
  });
  await p.goto(`${B}/#key=${k2}`);
  await p.waitForSelector(".panel");
  await sleep(700);
  for (let i = 0; i < 2 && (await p.$("dialog[open]")); i++) {
    await p.locator("dialog[open] button").last().click();
    await sleep(300);
  }
  await p.waitForSelector("text=Asleep now. Everything is done");
  await p.$eval("#list-title", (x) => x.scrollIntoView());
  await p.screenshot({ path: `${SHOTS}/asleep.png` });
  globalThis.woken = true;
  await p.click("text=Wake up");
  await p.waitForSelector("text=Then asleep, until you come back");
  await sleep(400);
  assert.equal((await api("GET", "/api/state", k2)).summary.asleep, false);
  await c.close();
  ok("asleep with the page open: a button wakes him up");
}
assert.deepEqual(errs, []);
await b.close();
console.log("ALL PASSED");
process.exit(0);
