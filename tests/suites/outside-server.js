// The world outside without the page: the API, the bot, and what's in the database.
import { api, BASE, command, join, press, warp } from "../lib.js";
import assert from "node:assert";
const ok = (x) => console.log("  ok " + x);
const ID = Object.fromEntries(["Wind", "Rain", "Snow"].map((n, i) => [n, String(850000000000000000n + BigInt(Date.now()) * 1000n + BigInt(i))]));
const K = {};
for (const n in ID) K[n] = await join(ID[n], n);
const text = (r) => {
  assert.equal(r.status, 200);
  const d = r.json.data;
  return (
    (d.content ?? "") +
    "\n" +
    (d.embeds ?? []).map((e) => [e.title, e.description, ...(e.fields ?? []).map((f) => f.name + ": " + f.value), e.image?.url].join("\n")).join("\n")
  );
};
const buttons = (r) => (r.json.data.components ?? []).flatMap((x) => x.components);
const near = (a, b, e) => assert(Math.abs(a - b) < e, `${a} isn't ${b}`);
// API
for (const bad of [
  undefined,
  null,
  {},
  { place: "moon", x: 1, y: 1 },
  { place: "dojo", x: 1.5, y: 2 },
  { place: "dojo", x: -1, y: 2 },
  { place: "dojo", x: 480, y: 2 },
  { place: "__proto__", x: 1, y: 1 },
  "dojo",
])
  assert.equal((await api("POST", "/api/outside", K.Wind, { outside: bad })).status, 400, JSON.stringify(bad));
ok("nonsense is refused");
await api("POST", "/api/activity", K.Wind, { activityId: "tea_ceremony" });
const before = await api("GET", "/api/state", K.Wind);
let r = await api("POST", "/api/outside", K.Wind, { outside: { place: "market", x: 300, y: 380, more: "x" } });
assert.deepEqual(r.state.outside, { place: "market", x: 300, y: 380 });
assert.equal(r.summary.activityId, "meditation");
near(r.summary.perHour * 2, before.summary.perHour, 1e-9);
const rest = r.state.oilUntil - r.serverTime;
warp(4);
r = await api("GET", "/api/state", K.Wind);
assert.deepEqual(r.state.outside, { place: "market", x: 300, y: 380 });
near(r.state.progress.meditation, 2 * before.summary.perHour, 2);
assert.equal(Math.floor(r.state.progress.tea_ceremony ?? 0), 0);
near(r.state.oilUntil - r.serverTime, rest, 15000);
ok("four hours outside: half as much, as meditation, and the oil is all still there");
const seen = (await api("GET", "/api/players", K.Rain)).players.find((p) => p.name === "Wind");
assert.deepEqual(seen.outside, { place: "market", x: 300, y: 380 });
assert.equal(seen.activityId, "meditation");
assert.equal(seen.shop.guestsPerHour, 0);
ok("friends see where he sits");
r = await api("POST", "/api/sync", K.Wind, {
  changes: [
    { outside: { place: "dojo", x: 200, y: 300 }, secondsAgo: 30 },
    { activityId: "martial_arts", secondsAgo: 10 },
  ],
});
assert.equal(r.state.outside, null);
assert.equal(r.summary.activityId, "martial_arts");
assert.equal((await api("POST", "/api/sync", K.Wind, { changes: [{ outside: { place: "x", x: 1, y: 1 }, secondsAgo: 1 }] })).status, 400);
r = await api("POST", "/api/sync", K.Wind, { changes: [{ outside: { place: "dojo", x: 200, y: 300 }, secondsAgo: 3600 }] });
assert.equal(r.state.outside, null, "an older change won");
ok("what a page did while it was offline is replayed in order");
// The bot
let m = await command(ID.Rain, "Rain", "outside");
let s = text(m);
assert.match(s, /In front of the dojo/);
assert.match(s, /🥋 .+: you train (?:in the rain|in the snow|under the stars), \+\d+ an hour\. (?:Half as fast|As fast as in your room, because the sky)/);
assert.equal((await api("GET", "/api/state", K.Rain)).summary.activityId, "martial_arts", "in front of the dojo he trains");
assert.match(s, /\/art\/cards\/dojo-(?:rain|snow|clear)-[a-z]+-[a-z]+\.png/);
assert(buttons(m).some((b) => b.custom_id === "outside:street" && b.label === "Down to the street"));
assert(buttons(m).some((b) => b.custom_id === "inside:dojo"));
console.log(s.replace(/^/gm, "    | "));
m = await press(ID.Rain, "Rain", "outside:street");
assert.equal(m.json.type, 7);
assert.match(text(m), /The street/);
m = await press(ID.Rain, "Rain", "outside:market");
assert.match(text(m), /The market/);
assert.match(text(m), /You sit down (?:in the rain|in the snow|under the stars) and meditate, \+\d+ an hour/);
assert.equal((await api("GET", "/api/state", K.Rain)).state.outside.place, "market");
ok("walks by button, and the message itself changes");
await api("POST", "/api/outside", K.Snow, { outside: { place: "market", x: 200, y: 400 } });
m = await press(ID.Rain, "Rain", "look", { values: ["market.signpost"] });
s = text(m);
assert.match(s, /\*\*The signpost\.\*\* You turn it around/);
assert.match(s, /\*\*Snow\*\* sits here, too\./);
ok("looks at things, and sees who else is there");
await api("POST", "/api/outside", K.Rain, { outside: { place: "market", x: 111, y: 400 } });
await press(ID.Rain, "Rain", "outside");
await command(ID.Rain, "Rain", "outside", { place: "market" });
assert.equal((await api("GET", "/api/state", K.Rain)).state.outside.x, 111);
ok("whoever is already there stays where they sat down");
assert.match(text(await press(ID.Rain, "Rain", "look", { values: ["market.tea_leaves"] })), /Your tea shop/);
assert.match(text(await press(ID.Rain, "Rain", "look", { values: ["dojo.name_board"] })), /Whose lamp\?/);
assert.match(text(await press(ID.Rain, "Rain", "look", { values: ["dojo.sword_rack"] })), /Your list/);
assert.match(text(await press(ID.Rain, "Rain", "look", { values: ["market.oil_boat"] })), /Lamp/);
assert.equal((await api("GET", "/api/state", K.Rain)).state.outside.place, "market");
assert.match(text(await press(ID.Rain, "Rain", "look", { values: ["moon.rock"] })), /isn't there any more/);
assert.match(text(await press(ID.Rain, "Rain", "look", { values: ["__proto__.x"] })), /isn't there any more/);
ok("stalls and doors open the same cards as everywhere");
m = await command(ID.Rain, "Rain", "status");
s = text(m);
console.log(s.replace(/^/gm, "    | "));
assert.match(s, /You're outside: the market/);
assert.match(s, /half speed (?:in the rain|in the snow|under the stars)/);
assert.match(s, /for when you're back inside/);
assert.match(s, /Your list waits/);
assert.equal(buttons(m).find((b) => b.custom_id === "train:meditation").disabled, false);
assert(buttons(m).some((b) => b.custom_id === "outside" && b.label === "Look around"));
m.json.data.components.forEach((c) => assert(c.components.length <= 5));
ok("the status card knows he's out");
assert.match(text(await command(ID.Snow, "Snow", "visit", { player: ID.Rain })), /Rain is out for a walk/);
assert.match(text(await press(ID.Snow, "Snow", "lamps")), /\*\*Rain\*\*, level \d+: .*, outside/);
ok("friends read it, too");
m = await press(ID.Rain, "Rain", "inside:tea_house");
assert.match(text(m), /You're back inside, and now/);
let q = await api("GET", "/api/state", K.Rain);
assert.equal(q.state.outside, null);
assert.equal(q.summary.activityId, "tea_ceremony");
await press(ID.Rain, "Rain", "outside:street");
await press(ID.Rain, "Rain", "inside:dojo");
q = await api("GET", "/api/state", K.Rain);
assert.equal(q.summary.activityId, "meditation");
await press(ID.Rain, "Rain", "train:tea_ceremony");
await press(ID.Rain, "Rain", "outside");
await press(ID.Rain, "Rain", "inside");
q = await api("GET", "/api/state", K.Rain);
assert.equal(q.summary.activityId, "tea_ceremony");
assert.equal(q.state.outside, null);
ok("in through each door, and home");
await press(ID.Rain, "Rain", "outside:market");
warp(73);
q = await api("GET", "/api/state", K.Rain);
assert.equal(q.state.outside, null);
assert.equal(q.summary.activityId, "tea_ceremony");
ok("after three days he went home and opened the shop");
for (const x of [
  "dojo-rain-student-white",
  "street-snow-robot-black",
  "market-clear-cat-green",
  "meditation-ninja-yellow",
  "spring-snow-cook-white",
]) {
  const p = await fetch(`${BASE}/art/cards/${x}.png`);
  assert.equal(p.status, 200);
  assert.match(p.headers.get("content-type"), /png/);
}
ok("the pictures are there");
const big = JSON.stringify((await command(ID.Rain, "Rain", "outside", { place: "market" })).json).length;
console.log("ALL PASSED, a card is " + big + " characters");
