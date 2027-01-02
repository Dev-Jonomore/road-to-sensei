// The drinks machine: rules, API, two at once, bot and page.
import { api, BASE as B, command, DIR, join, press, SHOTS, sleep, sql } from "../lib.js";
import { chromium } from "../browser.js";
import assert from "node:assert";
const ok = (x) => console.log("  ok " + x);
const src = DIR;
const rules = await import(`${src}/shared/rules.js`);
const { FINDS } = await import(`${src}/shared/finds.js`);
const { MINUTE, HOUR, buyCan, kickMachine, createState, goOutside, describe, coinsOf } = rules;
// ---- rules, with fixed dice
const NOW = Date.UTC(2027, 0, 5, 20);
const seq =
  (...n) =>
  () => {
    assert(n.length, "out of dice");
    return n.shift();
  };
const rich = (coins = 100) => {
  const s = goOutside(createState(NOW), { place: "street", x: 1, y: 1 }, NOW);
  return { ...s, shop: { ...s.shop, earned: coins } };
};
const buy = (s, slot, dice, extra = {}) =>
  buyCan(s, "place" in extra ? extra.place : "street", slot, { gone: extra.gone ?? [], dice: seq(...dice), finds: FINDS }, NOW);
const pickOf = (id) => {
  const ids = Object.keys(FINDS).filter((k) => FINDS[k].kind === FINDS[id].kind);
  return (ids.indexOf(id) + 0.5) / ids.length;
};
const ROLL = { trade: 0.1, useful: 0.65, joke: 0.75, nothing: 0.9 };
const got = (s, id, slot = 0) => buy(s, slot, [ROLL[FINDS[id].kind], pickOf(id)]);
for (const bad of [
  [-1, "street"],
  [12, "street"],
  [1.5, "street"],
  ["1", "street"],
  [0, "dojo"],
  [0, "__proto__"],
  [0, null],
])
  assert.equal(buy(rich(), bad[0], [], { place: bad[1] }).code, "UNKNOWN_CAN", String(bad));
assert.equal(buy(createState(NOW), 0, []).code, "NOT_THERE");
assert.equal(buy(rich(), 0, [], { place: "grove" }).code, "NOT_THERE");
assert.equal(buy(rich(), 3, [], { gone: [3] }).code, "CAN_GONE");
assert.equal(buy(rich(9.9), 0, []).code, "NOT_ENOUGH_COINS");
let r = got(rich(), "coal");
assert.equal(r.can.what, "coal");
assert.equal(coinsOf(r.state), 90);
assert.equal(r.state.things.coal, 1);
assert.deepEqual(r.state.cans.street, [0]);
assert.equal(buy(r.state, 0, []).code, "CAN_GONE");
r = got(r.state, "coal", 1);
r = got(r.state, "rubber_duck", 2);
assert.deepEqual(r.state.things, { coal: 2, rubber_duck: 1 });
assert.equal(buy(r.state, 3, []).code, "NO_MORE_CANS");
assert.equal(describe(r.state, NOW).machine.left.street, 0);
assert.equal(describe(r.state, NOW).machine.left.grove, 3);
assert.equal(describe(r.state, NOW + 24 * HOUR).machine.left.street, 3);
ok("refusals in order, three a day, coins paid, things counted");
r = got(rich(), "bigger_coin");
assert.equal(coinsOf(r.state), 120);
assert.deepEqual(r.state.things, {});
let s = rich();
s = { ...s, shop: { ...s.shop, leavesUsed: 30 } };
assert.equal(got(s, "tea_leaves").state.shop.leavesUsed, 10);
assert.equal(got(rich(), "tea_leaves").state.shop.leavesUsed, 0);
r = got(rich(), "corn_soup");
assert.deepEqual(r.state.outside.umbrella, { by: null, until: NOW + 30 * MINUTE });
assert(describe(r.state, NOW).perHour > describe(rich(), NOW).perHour);
r = got(r.state, "small_umbrella", 1);
assert.deepEqual(r.state.outside.umbrella, { by: null, until: NOW + 2 * HOUR, small: true });
r = got(r.state, "corn_soup", 2);
assert.equal(r.state.outside.umbrella.until, NOW + 2 * HOUR);
assert.deepEqual(r.state.things, {});
s = rich();
s.outside.umbrella = { by: "7", until: NOW + 5 * HOUR };
assert.equal(got(s, "small_umbrella").state.outside.umbrella.by, "7");
ok("bigger coin, tea leaves, soup and small umbrella are used at once, and a longer umbrella stays");
const owing = () => buy(rich(), 0, [ROLL.nothing]).state;
const kick = (state, dice, place = "street") => kickMachine(state, place, { dice: seq(...dice), finds: FINDS }, NOW);
s = owing();
assert.equal(s.cans.owes, "street");
assert.equal(coinsOf(s), 90);
assert.equal(kick(rich(), []).code, "NOTHING_OWED");
assert.equal(kick(s, [], "grove").code, "NOTHING_OWED");
assert.equal(kickMachine(s, null, {}, NOW).code, "NOTHING_OWED");
assert.equal(kickMachine(s, "street", {}, NOW + 24 * HOUR).code, "NOTHING_OWED");
r = kick(s, [0.1]);
assert.deepEqual(r.can, { what: null });
assert.equal(kick(r.state, []).code, "NOTHING_OWED");
r = kick(s, [0.4]);
assert.equal(r.can.what, "coin_back");
assert.equal(coinsOf(r.state), 100);
r = kick(s, [0.9, 0.1, pickOf("coal"), 0.9]);
assert.deepEqual(r.can, { what: "coal" });
r = kick(s, [0.9, 0.1, pickOf("coal"), 0.1, 0.1, pickOf("coal")]);
assert.deepEqual(r.can, { what: "coal", more: "coal" });
assert.equal(r.state.things.coal, 2);
assert.equal(got(s, "coal", 1).state.cans.owes, null);
const old = createState(NOW);
delete old.cans;
delete old.things;
assert.equal(describe(old, NOW).machine.left.street, 3);
ok("the kick: nothing, the coin, one or two, once only, and the next coin forgets it");
// ---- API
const ID = Object.fromEntries(["Ann", "Bo", "Cy"].map((n, i) => [n, String(870000000000000000n + BigInt(Date.now()) * 1000n + BigInt(i))]));
const K = {};
for (const n in ID) K[n] = await join(ID[n], n);
const state = (n) => api("GET", "/api/state", K[n]),
  post = (path, n, body) => api("POST", path, K[n], body);
const coins = (n, c) => sql(`UPDATE players SET more=json_set(more,'$.shop',json_object('earned',${c},'spent',0)) WHERE id=?`, ID[n]);
const go = (n, place = "street") => post("/api/outside", n, { outside: { place, x: 300, y: 300 }, seen: true });
assert.equal((await post("/api/can", "Ann", { place: "street", slot: 0 })).error.code, "NOT_THERE");
for (const n in ID) await go(n);
r = await post("/api/can", "Ann", { place: "street", slot: 0 });
assert.equal(r.error.code, "NOT_ENOUGH_COINS");
for (const body of [{ place: "dojo", slot: 0 }, { place: "street", slot: 12 }, { place: "street", slot: "1" }, { place: "__proto__", slot: 0 }, {}])
  assert.equal((await post("/api/can", "Ann", body)).status, 400, JSON.stringify(body));
assert.equal((await post("/api/kick", "Ann", { place: "street" })).error.code, "NOTHING_OWED");
assert.equal((await api("POST", "/api/can", "nope", { place: "street", slot: 0 })).status, 401);
for (const n in ID) coins(n, 500);
r = await post("/api/can", "Ann", { place: "street", slot: 0, price: 0, what: "bigger_coin" });
assert.equal(r.status, 200, JSON.stringify(r.error));
assert("what" in r.can);
const bonus = (w) => (w === "bigger_coin" ? 30 : 0);
assert.equal(r.summary.coins, 490 + bonus(r.can.what));
assert.equal(r.summary.machine.left.street, 2);
assert.deepEqual((await state("Ann")).state.cans.street, [0]);
r = await post("/api/can", "Bo", { place: "street", slot: 0 });
assert.equal(r.error.code, "CAN_GONE");
assert(r.error.retryAt);
assert.equal((await state("Bo")).summary.coins, 500);
const seen = (await api("GET", "/api/players", K.Bo)).players.find((p) => p.id === ID.Ann);
assert.deepEqual(seen.cans, { street: [0], grove: [] });
for (const slot of [1, 2]) assert.equal((await post("/api/can", "Ann", { place: "street", slot })).status, 200);
assert.equal((await post("/api/can", "Ann", { place: "street", slot: 3 })).error.code, "NO_MORE_CANS");
ok("over the API: paid, refused, gone for the others, three a day");
for (let slot = 4; slot < 10; slot += 1) {
  const both = await Promise.all([post("/api/can", "Bo", { place: "street", slot }), post("/api/can", "Cy", { place: "street", slot })]);
  assert.equal(both.filter((x) => x.status === 200).length, 1, `slot ${slot}: ${JSON.stringify(both.map((x) => x.error ?? x.status))}`);
  assert.equal(both.find((x) => x.status !== 200).error.code, "CAN_GONE");
  if (slot === 6) break;
}
ok("two at the same moment for one can: only one gets it");
// coin sums, kick, over the server
sql("UPDATE players SET more=json_set(more,'$.cans.day',json_extract(more,'$.cans.day')-1)");
assert.equal((await state("Ann")).summary.machine.left.street, 3);
assert.equal((await post("/api/can", "Bo", { place: "street", slot: 0 })).status, 200);
ok("the next day everything is back");
let kicks = 0;
for (let round = 0; round < 200 && kicks < 2; round += 1) {
  sql("UPDATE players SET more=json_remove(more,'$.cans')");
  await go("Cy", "grove");
  coins("Cy", 100);
  r = await post("/api/can", "Cy", { place: "grove", slot: 2 });
  assert.equal(r.status, 200);
  if (r.can.what !== null) continue;
  assert.equal(r.summary.coins, 90);
  assert.equal(r.summary.machine.owes, "grove");
  const k = await post("/api/kick", "Cy", { place: "grove" });
  assert.equal(k.status, 200);
  assert.equal(k.summary.coins, 90 + (k.can.what === "coin_back" ? 10 : 0) + bonus(k.can.what) + bonus(k.can.more));
  assert.equal(k.summary.machine.owes, null);
  assert.equal((await post("/api/kick", "Cy", { place: "grove" })).error.code, "NOTHING_OWED");
  kicks += 1;
}
assert(kicks >= 1);
ok("kick over the API, once per coin, and the coins add up");
// ---- DMs
const text = (x) => {
    const d = x.json.data;
    return (
      (d.content ?? "") + "\n" + (d.embeds ?? []).map((e) => [e.title, e.description, ...(e.fields ?? []).map((f) => f.value)].join("\n")).join("\n")
    );
  },
  parts = (x) => (x.json.data.components ?? []).flatMap((c) => c.components);
sql("UPDATE players SET more=json_remove(more,'$.cans','$.things')");
coins("Ann", 300);
await post("/api/can", "Bo", { place: "street", slot: 5 }).catch(() => {});
await go("Bo");
await post("/api/can", "Bo", { place: "street", slot: 5 });
await go("Ann", "dojo");
let m = await press(ID.Ann, "Ann", "look", { values: ["street.drinks_machine"] });
console.log(text(m).replace(/^/gm, "    | "));
assert.match(text(m), /Every can has a question mark/);
assert.match(text(m), /10 coins a can\. 🪙 You have 300/);
assert.equal((await state("Ann")).state.outside.place, "street");
let rows = m.json.data.components;
assert.deepEqual(
  rows.map((c) => c.components.length),
  [4, 4, 4, 3],
);
let cans = parts(m).filter((c) => c.custom_id.startsWith("can:"));
assert(cans[5].disabled && cans[5].emoji.name === "🔴" && !cans[0].disabled && cans[0].emoji.name === "❔");
assert(parts(m).find((c) => c.custom_id === "kick:street").disabled);
m = await press(ID.Ann, "Ann", "can:street.0");
console.log(text(m).replace(/^/gm, "    | "));
assert(parts(m).find((c) => c.custom_id === "can:street.0").disabled);
const owes = (await state("Ann")).summary.machine.owes;
assert.equal(!parts(m).find((c) => c.custom_id === "kick:street").disabled, owes === "street");
assert(owes ? /Nothing comes/.test(text(m)) : Object.values(FINDS).some((f) => text(m).includes(f.name)));
m = await press(ID.Ann, "Ann", "can:street.5");
assert.match(text(m), /That one's gone/);
sql("UPDATE players SET more=json_set(more,'$.cans.owes','street') WHERE id=?", ID.Ann);
m = await press(ID.Ann, "Ann", "kick:street");
console.log(text(m).replace(/^/gm, "    | "));
assert.match(text(m), /A drinks machine/);
assert(parts(m).find((c) => c.custom_id === "kick:street").disabled);
sql("UPDATE players SET more=json_set(more,'$.things',json_object('coal',3,'fog',1)) WHERE id=?", ID.Ann);
m = await press(ID.Ann, "Ann", "found:street");
assert.match(text(m), /\*\*Coal\*\* × 3/);
assert.match(text(m), /Canned fog/);
m = await press(ID.Ann, "Ann", parts(m)[0].custom_id);
assert.match(text(m), /A drinks machine/);
m = await command(ID.Ann, "Ann", "outside");
assert(m.json.data.embeds.length);
ok("the card in DMs: twelve buttons, the gone ones red, kick, found and back");
sql("UPDATE players SET more=json_set(more,'$.outside.umbrella',json_object('by',NULL,'until',?)) WHERE id=?", Date.now() + 20 * MINUTE, ID.Ann);
m = await command(ID.Ann, "Ann", "outside");
assert.match(text(m), /your soup or your small umbrella keeps you dry|something of your own (?:keeps you warm|helps)/);
assert.match(text(await command(ID.Ann, "Ann", "status")), /warm and dry/);
await go("Bo");
m = await press(ID.Bo, "Bo", "meet", { values: [ID.Ann] });
assert.match(text(m), /Stays (?:dry|warm) without any help|Needs no help/);
assert.equal((await post("/api/umbrella", "Bo", { targetId: ID.Ann })).error.code, "ALREADY_DRY");
ok("dry by his own soup is worded as that");
// ---- the page
const b = await chromium.launch();
const errs = [];
sql("UPDATE players SET more=json_remove(more,'$.cans','$.things','$.outside.umbrella')");
coins("Ann", 25);
coins("Bo", 100);
await go("Bo");
const his = await post("/api/can", "Bo", { place: "street", slot: 11 });
assert.equal(his.status, 200);
await Promise.all(
  [
    ["Ann", 1280, 800],
    ["Cy", 390, 844],
  ].map(async ([you, w, h]) => {
    coins(you, 25);
    await post("/api/outside", you, { outside: { place: "street", x: 97, y: 252 }, seen: true });
    const c = await b.newContext({ viewport: { width: w, height: h } });
    const p = await c.newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errs.push(e.message));
    p.on("console", (q) => q.type() === "error" && !/409|Failed to load|ERR_INTERNET/.test(q.text()) && errs.push(q.text().slice(0, 150)));
    await p.goto(`${B}/#key=${K[you]}`);
    await p.waitForSelector(".hud");
    await sleep(600);
    for (let i = 0; i < 2 && (await p.$("dialog[open]")); i++) {
      await p.locator("dialog[open] button").last().click();
      await sleep(250);
    }
    await p.waitForSelector(".scene.outside canvas");
    await sleep(900);
    await p.focus("canvas");
    await p.keyboard.press("e");
    await p.waitForSelector("dialog.close-up", { timeout: 12000 });
    await sleep(1500);
    assert.match(await p.textContent("dialog.close-up small"), /10 coins a can\. You have 25, and 3 more/);
    const first = you === "Ann" ? "1" : "2";
    await p.keyboard.press(first);
    await p.waitForFunction(() => /You have (15|45)/.test(document.querySelector(".close-up small").textContent), null, { timeout: 9000 });
    await sleep(6500);
    await p.screenshot({ path: `${SHOTS}/machine-${w}-1.png` });
    let now = await state(you);
    assert.deepEqual(now.state.cans.street, [Number(first) - 1]);
    await p.keyboard.press("k");
    await sleep(7000);
    now = await state(you);
    assert.equal(now.summary.machine.owes, null);
    coins(you, 3);
    await p.keyboard.press("5");
    await p.waitForSelector(".close-up [role=status] >> text=/enough coins/");
    await sleep(600);
    await p.screenshot({ path: `${SHOTS}/machine-${w}-2.png` });
    await sleep(2500);
    assert.match(await p.textContent(".close-up [role=status]"), /enough coins/);
    await p.keyboard.press("9");
    await sleep(300);
    await c.setOffline(true);
    await sleep(3500);
    await p.keyboard.press("8");
    await p.waitForSelector(".close-up [role=status] >> text=/can't be reached/");
    await sleep(3000);
    await p.keyboard.press("8");
    await p.waitForSelector(".close-up [role=status] >> text=/can't be reached/");
    await c.setOffline(false);
    await p.click("text=Walk on");
    sql("UPDATE players SET rev=rev+1, more=json_set(more,'$.things',json_object('coal',2,'fog',1,'nails',1)) WHERE id=?", ID[you]);
    await p.reload();
    await p.waitForSelector(".hud");
    await sleep(900);
    for (let i = 0; i < 2 && (await p.$("dialog[open]")); i++) {
      await p.locator("dialog[open] button").last().click();
      await sleep(250);
    }
    await p.keyboard.press("m");
    await p.waitForSelector(".found");
    assert.equal(await p.locator(".found li").count(), 3);
    await p.locator(".found").scrollIntoViewIfNeeded();
    await sleep(400);
    await p.screenshot({ path: `${SHOTS}/found-${w}.png` });
    await c.close();
    console.log("  ok page " + w);
  }),
);
assert.deepEqual(errs, []);
await b.close();
ok("no errors on the page");
console.log("ALL PASSED");
