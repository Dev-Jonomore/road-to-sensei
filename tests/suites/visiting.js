// Visiting a friend's tea shop: the server, the bot, the room, and the page.
import { api, BASE as B, command, db, join, press, SHOTS, sleep, sql } from "../lib.js";
import { chromium, AXE } from "../browser.js";
import assert from "node:assert";
let n = 0;
const ok = (t) => console.log("  ok " + ++n + " " + t);
const errs = [];
const at = BigInt(Date.now()) * 1000n;
const ID = {},
  K = {};
for (const [i, name] of ["Guest", "Open", "Away", "Bare", "Dark", "Big"].entries()) {
  ID[name] = String(850000000000000000n + at + BigInt(i));
  K[name] = await join(ID[name], name);
}
let r, d;
const more = (name, change) => {
  const x = db();
  const row = x.prepare("SELECT more FROM players WHERE id = ?").get(ID[name]);
  const m = JSON.parse(row.more);
  change(m);
  x.prepare("UPDATE players SET more = ? WHERE id = ?").run(JSON.stringify(m), ID[name]);
  x.close();
};
for (const name of ["Open", "Bare", "Dark", "Big"]) await api("POST", "/api/activity", K[name], { activityId: "tea_ceremony" });
await api("POST", "/api/activity", K.Away, { activityId: "meditation" });
await api("POST", "/api/sync", K.Guest, { seen: true });
const friends = async () => Object.fromEntries((await api("GET", "/api/players", K.Guest)).players.map((p) => [p.name, p]));
let f = await friends();
console.log("    a friend: " + JSON.stringify(f.Open));
assert.deepEqual(Object.keys(f.Open.shop).sort(), ["chestHolds", "cups", "guests", "guestsPerHour", "leavesLeft", "pays", "tables"]);
assert.equal(f.Open.shop.guestsPerHour, 5);
assert.equal(f.Away.shop.guestsPerHour, 0);
assert.equal(f.Open.belt, "white");
assert(!("coins" in f.Open) && !JSON.stringify(f.Open).includes("price"));
ok("everyone's shop is in the friends' list, and nobody's coins");
const before = db().prepare("SELECT rev, more, settled_at FROM players WHERE id = ?").get(ID.Open);
r = await api("POST", "/api/visit", K.Guest, { targetId: ID.Open });
assert.equal(r.status ?? 200, 200);
assert.equal(r.visited.name, "Open");
for (let i = 0; i < 4; i++) await api("POST", "/api/visit", K.Guest, { targetId: ID.Open });
await Promise.all(Array.from({ length: 6 }, () => api("POST", "/api/visit", K.Guest, { targetId: ID.Away })));
const count = (host) => db().prepare("SELECT count(*) AS n FROM dojo_log WHERE kind = 'visited' AND target_id = ?").get(ID[host]).n;
assert.equal(count("Open"), 1);
assert.equal(count("Away"), 1);
assert.deepEqual(db().prepare("SELECT rev, more, settled_at FROM players WHERE id = ?").get(ID.Open), before);
ok("one note a day however often you come, and nothing of theirs changes");
for (const [body, key, code] of [
  [{ targetId: ID.Guest }, K.Guest, 400],
  [{ targetId: "123456789012345678" }, K.Guest, 404],
  [{}, K.Guest, 400],
  [{ targetId: ID.Open }, "nope", 401],
]) {
  r = await api("POST", "/api/visit", key, body);
  assert.equal(r.status, code, JSON.stringify(r));
}
ok("yourself, nobody, nothing, and no key are refused");
r = await api("GET", "/api/log", K.Open);
assert.equal(r.entries[0].kind, "visited");
assert.equal(r.entries[0].isOpen, true);
r = await api("GET", "/api/state", K.Away);
assert.equal(r.recap.lamp.at(-1).kind, "visited");
assert.equal(r.recap.lamp.at(-1).isOpen, false);
{
  const x = db();
  x.prepare("UPDATE dojo_log SET at = at - ? WHERE kind = 'visited' AND target_id = ?").run(21 * 3600000, ID.Open);
  x.close();
}
await api("POST", "/api/visit", K.Guest, { targetId: ID.Open });
assert.equal(count("Open"), 2);
ok("they find it in their notes and in the recap, and there's a new one the next day");
d = await command(ID.Guest, "Guest", "visit", { player: ID.Open });
let t = JSON.stringify(d);
assert.match(t, /Open's tea shop/);
assert.match(t, /5 guests come every hour/);
assert.match(t, /1 table and 1 cup/);
d = await command(ID.Guest, "Guest", "visit", { player: "Away" });
t = JSON.stringify(d);
assert.match(t, /Closed\. Away is sitting quietly/);
d = await press(ID.Guest, "Guest", "lamps");
t = JSON.stringify(d);
assert.match(t, /Visit a tea shop/);
d = await press(ID.Guest, "Guest", "visit", { values: [ID.Away] });
assert.match(JSON.stringify(d), /Away's tea shop/);
d = await command(ID.Guest, "Guest", "visit", { player: ID.Guest });
assert.match(JSON.stringify(d), /That's you/);
d = await command(ID.Away, "Away", "notes", {});
assert.match(JSON.stringify(d), /\*\*Guest\*\* came by your tea shop, but it was closed\./);
d = await command(ID.Away, "Away", "status", {});
assert.match(JSON.stringify(d), /🍵 \*\*Guest\*\* came by your tea shop, but it was closed\./);
d = await command(ID.Guest, "Guest", "visit", { player: ID.Open }, { guild: true });
assert.match(d.json.data.content, /🍵 \*\*Guest\*\* came by \*\*Open\*\*'s tea shop for a cup of tea\./);
assert(!d.json.data.flags, "private in the channel");
ok("the bot does the same: /visit, the menu, the notes and the recap");
more("Bare", (m) => {
  m.shop.leaves = 0;
});
sql("update players set oil_until = ? where id = ?", Date.now() - 1000, ID.Dark);
await api("POST", "/api/sync", K.Dark, { changes: [] });
more("Big", (m) => {
  Object.assign(m.shop, { cup: 5, table: 2 });
  m.shop.owned = { ...m.shop.owned, cup: 5, table: 2 };
});
console.log("    shop as saved: " + JSON.stringify(JSON.parse(db().prepare("SELECT more FROM players WHERE id = ?").get(ID.Big).more).shop));
f = await friends();
console.log("    big: " + JSON.stringify(f.Big.shop));
const b = await chromium.launch();
const open = async (who, opts = {}) => {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, bypassCSP: true, ...opts }),
    p = await c.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(`${who}: ${e.message}`));
  p.on("console", (m) => m.type() === "error" && errs.push(`${who}: ${m.text().slice(0, 200)}`));
  await p.goto(`${B}/#key=${K[who]}`);
  await p.waitForSelector(".hud");
  await sleep(700);
  for (let i = 0; i < 2 && (await p.$("dialog[open]")); i++) {
    await p.locator("dialog[open] button").last().click();
    await sleep(150);
  }
  return { c, p };
};
{
  const { c, p } = await open("Guest");
  await p.click('[data-spot="cat"]');
  await p.waitForSelector(".card .plates");
  await p.screenshot({ path: `${SHOTS}/visit-plates.png` });
  await p.click('.card .plate:has(b:text-is("Open")) .visit');
  await p.waitForSelector(".sign-visit >> text=Open's tea shop");
  assert.equal(await p.$(".card"), null);
  await p.waitForSelector('[data-spot="door"]');
  await p.waitForSelector(".tea-name >> text=Open");
  await sleep(16000);
  await p.screenshot({ path: `${SHOTS}/visit-desk.png` });
  assert.equal(await p.$('[data-spot="chest"]'), null, "the chest isn't yours");
  await p.mouse.move(640, 500);
  await p.mouse.move(660, 520);
  await sleep(900);
  assert.match(await p.textContent(".sign-visit"), /Open\. 5 guests come every hour\.1 table and 1 cup, 0 served so far/);
  assert.equal(await p.$eval(".tea-name", (e) => getComputedStyle(e).position), "absolute");
  await p.screenshot({ path: `${SHOTS}/visit-shelf.png` });
  await p.addScriptTag({ path: AXE });
  const v = await p.evaluate(async () =>
    (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] })).violations.map(
      (q) =>
        q.id +
        ": " +
        q.nodes
          .slice(0, 2)
          .map((x) => x.target.join(" "))
          .join("; "),
    ),
  );
  assert.deepEqual(v, []);
  await p.click('[data-spot="lamp"]');
  await p.waitForSelector(".card .plates");
  await p.keyboard.press("Escape");
  await sleep(80);
  assert(await p.$(".sign-visit"), "Escape closes only the card first");
  await p.click('[data-spot="lamp"]');
  await p.waitForSelector(".card .plates");
  await p.click('.card .plate:has(b:text-is("Away")) .visit');
  await p.waitForSelector(".sign-visit >> text=Closed. Away is sitting quietly");
  await sleep(600);
  assert.equal(await p.$(".tea-name"), null, "nobody is there");
  await p.click(".sign-visit button");
  await sleep(200);
  assert.equal(await p.$(".sign-visit"), null);
  assert(await p.$('[data-spot="scroll"]'));
  ok("on the page: in through the cat's card, look around, over to the next one, and home");
  await c.close();
}
{
  const { c, p } = await open("Guest", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await p.tap(".menu-button");
  await p.locator('.menu .plate:has(b:text-is("Big")) .visit').tap();
  await p.waitForSelector(".sign-visit");
  await sleep(500);
  assert.equal(await p.$(".menu"), null);
  await sleep(6000);
  await p.screenshot({ path: `${SHOTS}/visit-phone.png` });
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await p.touchscreen.tap(195, 700);
  await sleep(900);
  await p.screenshot({ path: `${SHOTS}/visit-phone2.png` });
  await p.tap(".sign-visit button");
  await p.waitForSelector(".sign-visit", { state: "detached" });
  ok("on a phone, too");
  await c.close();
}
{
  const { c, p } = await open("Open");
  await p.waitForSelector('[data-spot="door"]');
  await p.click('[data-spot="door"]');
  await p.waitForSelector('.outside[data-place="street"]');
  await sleep(1200);
  await p.keyboard.press("o");
  await p.waitForSelector('[data-spot="chest"]');
  await p.keyboard.press("m");
  await p.click('.plate:has(b:text-is("Dark")) .visit');
  await p.waitForSelector(".sign-visit >> text=There's no oil in the lamp");
  await sleep(1200);
  await p.screenshot({ path: `${SHOTS}/visit-dark.png` });
  await p.keyboard.press("Escape");
  await p.waitForSelector('[data-spot="chest"]');
  ok("out of your own tea room through the door and back, into a dark one, and Escape brings you home");
  await c.close();
}
await b.close();
assert.deepEqual(errs, []);
ok("no errors on any page");
console.log("ALL PASSED");
