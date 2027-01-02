// The tea shop: coins, leaves and buying, over the API, with the bot and on the page
import { api, BASE, command, join, press, SHOTS, sleep, sql, warp } from "../lib.js";
import { withMenu as chromium, AXE } from "../browser.js";
import assert from "node:assert/strict";
const B = BASE + "/";
const ok = (m) => console.log("  ok " + m);
const H = 3600000;
const near = (a, b, e = 0.6) => assert(Math.abs(a - b) < e, `${a} is not about ${b}`);
const A = String(730000000000000000n + BigInt(Date.now()) * 1000n),
  a = await join(A, "Keeper");
const give = (coins) =>
  sql("update players set more = json_set(more, '$.shop.earned', json_extract(more, '$.shop.earned') + ?) where id = ?", coins, A);
let s = await api("GET", "/api/state", a);
assert.equal(s.summary.coins, 0);
assert.deepEqual(
  [s.summary.shop.cups, s.summary.shop.tables, s.summary.shop.pays, s.summary.shop.chestHolds, s.summary.shop.guestsPerHour],
  [1, 1, 2, 60, 0],
);
ok("everyone has a shop from the start: a table, a cup, and no coins");
warp(2);
await api("POST", "/api/activity", a, { activityId: "tea_ceremony" });
await api("POST", "/api/sync", a, { seen: true });
warp(4);
s = await api("POST", "/api/sync", a, {});
near(s.summary.coins, 40);
near(s.summary.shop.guests, 20);
near(s.recap.shop.coins, 40);
near(s.recap.shop.guests, 20);
assert.equal(s.summary.shop.guestsPerHour, 5);
ok("4 hours of tea: 20 guests and 40 coins, and the recap says so. Meditating before that brought none");
s = await api("POST", "/api/sync", a, { seen: true });
s = await api("GET", "/api/state", a);
near(s.recap.shop.coins, 0, 0.1);
ok("once seen, the recap starts from zero and the coins stay: " + Math.floor(s.summary.coins));
let e = await api("POST", "/api/buy", a, { what: "cup", step: 1 });
assert.equal(e.error.code, "NOT_ENOUGH_COINS");
give(1000);
const had = (await api("GET", "/api/state", a)).summary.coins;
let rs = await Promise.all(Array.from({ length: 5 }, () => api("POST", "/api/buy", a, { what: "cup", step: 1 })));
const codes = rs.map((r) => r.error?.code ?? "bought");
assert.equal(codes.filter((c) => c === "bought").length, 1, codes.join());
assert(codes.every((c) => ["bought", "ALREADY_BOUGHT", "BUSY"].includes(c)));
s = await api("GET", "/api/state", a);
near(s.summary.coins, had - 60, 1);
assert.equal(s.summary.shop.cups, 2);
assert.equal(s.summary.shop.guestsPerHour, 10);
ok("five taps on the same thing at once buy it once: " + codes.join(" "));
for (const [body, code] of [
  [{ what: "cup", step: 2 }, "NO_ROOM_FOR_CUPS"],
  [{ what: "cup", step: 1 }, "ALREADY_BOUGHT"],
  [{ what: "tea", step: 2 }, "ALREADY_BOUGHT"],
  [{ what: "tea", step: "1" }, "ALREADY_BOUGHT"],
  [{ what: "gold", step: 1 }, "UNKNOWN_UPGRADE"],
  [{ what: "__proto__", step: 1 }, "UNKNOWN_UPGRADE"],
  [{}, "UNKNOWN_UPGRADE"],
  [{ what: "table", step: 2 }, "ALREADY_BOUGHT"],
]) {
  const r = await api("POST", "/api/buy", a, body);
  assert.equal(r.error?.code, code, JSON.stringify(body));
}
assert.equal((await api("POST", "/api/buy", a, { what: "tea", step: 1, seen: 5 })).status, 400);
near((await api("GET", "/api/state", a)).summary.coins, had - 60, 1);
ok("no room, out of order, made up or malformed: refused, and no coin is gone");
s = await api("POST", "/api/buy", a, { what: "tea", step: 1 });
assert.equal(s.summary.shop.pays, 3);
await api("POST", "/api/buy", a, { what: "table", step: 1 });
await api("POST", "/api/fill", a, {});
await api("POST", "/api/chest", a, { seen: true });
const b4 = (await api("GET", "/api/state", a)).summary;
warp(8);
s = await api("GET", "/api/state", a);
near(s.summary.shop.guests - b4.shop.guests, 60);
near(s.summary.coins - b4.coins, 180, 1);
assert.equal(s.summary.shop.guestsPerHour, 0);
near(s.summary.shop.leavesLeft, 0, 0.01);
assert(s.summary.oil.leftMs > 3 * H);
s = await api("POST", "/api/sync", a, {});
near(s.summary.shop.leavesLeft, 0, 0.01);
assert.equal(s.summary.activityId, "meditation");
s = await api("POST", "/api/chest", a, {});
near(s.summary.shop.leavesLeft, 60, 0.01);
assert.equal(s.summary.shop.guestsPerHour, 10);
assert.equal(s.summary.activityId, "tea_ceremony");
e = await api("POST", "/api/chest", a, {});
assert.equal(e.status, 409);
assert.equal(e.error.code, "CHEST_FULL");
ok("after 60 guests the leaves are gone. Coming by doesn't fill the chest, filling it does, and brings him back");
const C = String(BigInt(A) + 5n),
  c = await join(C, "Cat");
for (let i = 0; i < 3; i++) await api("POST", "/api/drain", c, { targetId: A });
sql("update players set oil_until = 0 where id = ?", A);
s = await api("GET", "/api/state", a);
assert.equal(s.summary.shop.guestsPerHour, 0);
await api("POST", "/api/pour", c, { targetId: A });
s = await api("GET", "/api/state", a);
assert.equal(s.summary.shop.guestsPerHour, 10);
ok("no oil, no guests, and a friend who pours some in opens the shop again");
// with the bot
const buttons = (d) => d.components.flatMap((r) => r.components);
let d = (await command(A, "Keeper", "shop")).json.data;
assert.equal(d.embeds[0].title, "Your tea shop");
assert.match(d.embeds[0].description, /^🪙 \*\*[\d,]+ coins\*\*\nOpen\. 10 guests an hour bring 30 coins\. The leaves last for another 6h\./u);
assert.match(d.embeds[0].description, /2 tables, 2 cups, and a tea chest for 60 guests\. Every guest pays 3 coins\./);
const ids = buttons(d).map((x) => x.custom_id);
assert.deepEqual(ids, ["chest", "buy:cup-2", "buy:table-2", "buy:tea-2", "buy:chest-1", "serve", "status"]);
ok("/shop shows it all, with a button for everything there is to buy");
give(200);
d = (await press(A, "Keeper", "buy:cup-2")).json;
assert.equal(d.type, 7);
assert.match(d.data.embeds[0].description, /2 tables, 3 cups/);
d = (await press(A, "Keeper", "buy:cup-2")).json;
assert.equal(d.type, 4);
assert.equal(d.data.flags, 64);
assert.match(d.data.content, /^You already have that\.$/);
for (const bad of ["buy:cup-9", "buy:x-1", "buy:", "buy:__proto__-1"]) {
  d = (await press(A, "Keeper", bad)).json;
  assert.equal(d.type, 4);
  assert.match(d.data.content, /already have|nothing by that name/);
}
ok("its buttons buy, a button pressed twice doesn't, and made-up ones are harmless");
await api("POST", "/api/activity", a, { activityId: "meditation" });
d = (await command(A, "Keeper", "shop")).json.data;
assert.match(d.embeds[0].description, /Closed\. Guests come while your student is running it\./);
d = (await press(A, "Keeper", "train:tea_ceremony")).json.data;
assert.match(d.embeds[0].description, /running their tea shop/);
const field = d.embeds[0].fields.find((f) => f.name === "Tea shop");
assert.match(field.value, /^🪙 [\d,]+ coins\nOpen\./u);
assert(d.components.every((r) => r.components.length <= 5));
await api("POST", "/api/fill", a, {});
await api("POST", "/api/chest", a, {});
await api("POST", "/api/sync", a, { seen: true });
warp(3);
d = (await command(A, "Keeper", "status")).json.data;
assert.match(d.embeds[0].description, /🪙 45 guests left 135 coins/u);
console.log("    " + d.embeds[0].fields.map((f) => f.name + ": " + f.value.replaceAll("\n", " / ")).join("\n    "));
ok("closed while he meditates, open again with one tap, and /status tells what the guests left");
{
  const M = String(BigInt(A) + 9n),
    m = await join(M, "Magnate");
  await api("POST", "/api/sync", m, { seen: true });
  sql(
    "update players set more = json_set(more, '$.shop.cup', 5, '$.shop.table', 2, '$.shop.tea', 2, '$.shop.chest', 3, '$.shop.earned', 1234567.8) where id = ?",
    M,
  );
  d = (await command(M, "Magnate", "shop")).json.data;
  assert.match(d.embeds[0].description, /\*\*1,234,567 coins\*\*/);
  assert.match(d.embeds[0].description, /It can't get any better than this\.$/);
  assert.deepEqual(
    buttons(d).map((x) => x.custom_id),
    ["chest", "train:tea_ceremony", "serve", "status"],
  );
  ok("a finished shop has nothing left to buy");
}
// on the page
const b = await chromium.launch();
const errs = [];
const open = async (key, width = 390) => {
  const x = await b.newContext({
    viewport: { width, height: 844 },
    isMobile: width < 600,
    hasTouch: width < 600,
    reducedMotion: "reduce",
    bypassCSP: true,
  });
  const p = await x.newPage();
  p.setDefaultTimeout(7000);
  p.on("pageerror", (er) => errs.push(er.message));
  p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 150)));
  await p.goto(B + "#key=" + key);
  await p.waitForSelector(".panel");
  await sleep(600);
  if (await p.$("dialog[open] .primary")) await p.click("dialog[open] .primary");
  return { x, p };
};
await api("POST", "/api/chest", a, {});
await api("POST", "/api/sync", a, { seen: true });
warp(2);
const { x, p } = await (async () => {
  const o = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const q = await o.newPage();
  q.setDefaultTimeout(7000);
  q.on("pageerror", (er) => errs.push(er.message));
  await q.goto(B + "#key=" + a);
  await q.waitForSelector("dialog[open]");
  return { x: o, p: q };
})();
assert.match(await p.textContent("dialog[open]"), /30 guests left you\s*90 coins/);
await p.screenshot({ path: `${SHOTS}/shop-recap.png` });
await p.click("dialog .primary");
await sleep(400);
ok("the page's recap has the coins");
give(-(await api("GET", "/api/state", a)).summary.coins + 500);
await p.evaluate(() => {
  Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
});
await p.waitForFunction(() => document.querySelector(".shop-head .coins b").textContent === "500");
const chest = p.locator('.offers li:has(b:text-is("A bigger tea chest")) button'),
  tea = p.locator('.offers li:has(b:text-is("Better tea")) button');
assert.equal(await tea.isDisabled(), true);
assert.equal(await chest.isDisabled(), false);
assert.equal(await chest.getAttribute("aria-label"), "Buy a bigger tea chest for 150 coins");
await chest.dblclick();
await p.waitForFunction(() => document.querySelector(".shop-head .coins b").textContent === "350");
await sleep(500);
s = await api("GET", "/api/state", a);
assert.equal(s.summary.shop.chestHolds, 150);
near(s.summary.coins, 350, 2);
assert.equal(await p.$(".notice"), null);
ok("buying on the page, even with a double tap, and what's too expensive can't be pressed");
await p.locator("#shop-title").scrollIntoViewIfNeeded();
await p.screenshot({ path: `${SHOTS}/shop-phone.png` });
await x.close();
{
  const { x: x2, p: p2 } = await open(a, 1280);
  await p2.addScriptTag({ path: AXE });
  const v = await p2.evaluate(async () =>
    (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] })).violations.map(
      (q) =>
        q.id +
        ": " +
        q.nodes
          .slice(0, 3)
          .map((n) => n.target.join(" ") + " " + (n.any[0]?.message ?? ""))
          .join("; "),
    ),
  );
  assert.deepEqual(v, []);
  assert.equal(await p2.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await p2.locator("#shop-title").scrollIntoViewIfNeeded();
  await p2.screenshot({ path: `${SHOTS}/shop-desk.png` });
  await x2.close();
}
{
  const { x: x3, p: p3 } = await open(a, 320);
  assert.equal(await p3.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await x3.close();
}
assert.deepEqual(errs, []);
ok("no accessibility problems, and it fits from 320 to 1280 wide");
await b.close();
console.log("ALL PASSED");
