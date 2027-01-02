// Favors on the server and in Discord: two at once, nonsense, the beds, too late, and all of it with buttons.
import { api, command, DIR, join, press, sql } from "../lib.js";
import assert from "node:assert";
const ok = (t) => console.log("  ok " + t);
const F = await import(DIR + "/shared/favors.js");
const R = await import(DIR + "/shared/rules.js");
const W = await import(DIR + "/shared/world.js");
const text = (r) => {
  assert.equal(r.status, 200, JSON.stringify(r).slice(0, 300));
  const { content = "", embeds = [] } = r.json.data;
  return [content, ...embeds.flatMap((e) => [e.title, e.description])].join("\n");
};
const buttons = (r) => r.json.data.components.flatMap((x) => x.components);
const find = (r, words) => buttons(r).find((b) => b.label === words) ?? assert.fail(`no "${words}" among ${buttons(r).map((b) => b.label ?? b.custom_id)}`);
const fits = (r) => {
  assert(r.json.data.components.length <= 5, "more than five rows");
  for (const { components } of r.json.data.components) {
    assert(components.length <= 5, "more than five in a row");
    for (const b of components) if (b.label) assert(b.label.length <= 80 && b.custom_id.length <= 100, b.label);
  }
  return r;
};

const now = Date.now();
let last = 880000000000000000n + BigInt(now) * 1000n;
// The seed says who asks, and it's made from the id, as in worker/store.js.
const seedOf = (id) => [...id].reduce((sum, letter) => (Math.imul(sum, 31) + letter.charCodeAt(0)) >>> 0, 7);
/** An id whose owner is asked for all of these today. */
const whoGets = (...wanted) => {
  for (let i = 0; i < 4000; i++) {
    const id = String(++last);
    const asking = F.describeFavors({ ...R.createState(now), seed: seedOf(id) }, now).asking.map((x) => x.id);
    if (wanted.every((x) => asking.includes(x))) return id;
  }
  throw new Error("nobody gets " + wanted);
};
const post = (key, path, body) => api("POST", path, key, body);
const stateOf = (key) => api("GET", "/api/state", key);
const goTo = (key, place) => post(key, "/api/outside", { outside: W.restIn(place) });
const late = (id, ms) => sql("UPDATE players SET more=json_set(more,'$.favors.open.until',?), rev=rev+1 WHERE id=?", Date.now() + ms, id);

// ---- the API
{
  const id = whoGets("soup", "glasses");
  const key = await join(id, "Ann");
  assert.deepEqual((await stateOf(key)).state.seed, seedOf(id), "the seed is made in another way now");
  let r = await post(key, "/api/favor", { id: "soup" });
  assert.equal(r.status, 409, "from his room");
  await goTo(key, "market");
  r = await post(key, "/api/favor", { id: "soup" });
  assert.equal(r.status, 200, JSON.stringify(r));
  assert.equal(r.favor.news, "took");
  assert.equal(r.state.favors.open.id, "soup");
  assert.equal((await post(key, "/api/favor", { id: "glasses" })).status, 409, "one after the other");
  const coins = (await stateOf(key)).summary.coins;
  const both = (step, where) => Promise.all([0, 1].map(() => post(key, "/api/favor/step", { step, where })));
  assert.deepEqual((await both(0, "street.ramen_stand")).map((x) => x.favor?.news).sort(), ["again", "step"]);
  assert.deepEqual((await both(1, "market")).map((x) => x.favor?.news ?? x.status).sort(), [409, "done"]);
  const s = await stateOf(key);
  assert(s.summary.coins >= coins + 20 && s.summary.coins < coins + 21, `${coins} ${s.summary.coins}`);
  assert.equal(s.state.favors.name, 1);
  ok("taken, fetched once, paid once, also with two pages at the same moment");

  for (const [path, body] of [
    ["/api/favor", {}],
    ["/api/favor", { id: "__proto__" }],
    ["/api/favor", { id: { a: 1 } }],
    ["/api/favor/step", {}],
    ["/api/favor/step", { step: "x", where: null }],
    ["/api/pull", { bed: "bed_1" }],
    ["/api/pull", { bed: "constructor", isBroad: true }],
  ]) {
    const bad = await post(key, path, body);
    assert(bad.status === 400 || bad.status === 409, `${path} ${JSON.stringify(body)} ${bad.status}`);
  }
  ok("nonsense is refused");

  await goTo(key, "fields");
  const got = [];
  for (let i = 0; i < 60 && got.filter((x) => x !== "mole").length < 10; i++) got.push((await post(key, "/api/pull", { bed: "bed_1", isBroad: false })).favor.what);
  assert.equal(got.filter((x) => x === "carrot").length, 9);
  assert.equal(got.at(-1), "radish");
  assert.equal((await post(key, "/api/pull", { bed: "bed_1", isBroad: true })).favor.what, null);
  r = await post(key, "/api/favor", { id: "carrots" });
  assert.equal(r.favor.news, "done");
  assert.match(r.favor.says, /Nine carrots and a radish/);
  ok("ten in a bed, and then it's empty");

  await post(key, "/api/favor", { id: "glasses" });
  late(id, -1000);
  r = await post(key, "/api/favor/step", { step: 0, where: "street", answer: "On your head" });
  assert.equal(r.favor.news, "late");
  assert.deepEqual(r.state.favors.sulks, ["grandma"]);
  assert.equal(r.state.favors.name, 1);
  const others = await api("GET", "/api/players", await join(whoGets("coin"), "Zed"));
  assert(!JSON.stringify(others).includes("sulks"));
  ok("too late is too late, and friends don't see any of it");
}

// ---- Discord
{
  const id = whoGets("coin", "glasses");
  const key = await join(id, "Coin");
  const click = async (r, words) => fits(await press(id, "Coin", find(r, words).custom_id));
  let m = fits(await command(id, "Coin", "outside", { place: "street" }));
  assert.match(text(m), /\*\*[Aa] kid\*\*.* would like something/);
  assert.match(text(m), / and \S+ \*\*/, "two of them, and no and");
  const home = m;
  m = await click(m, "A kid");
  assert.match(text(m), /ate my coin/);
  assert.match(text(m), /You'd have 4 minutes\. It's worth 20 coins/);
  assert.equal((await stateOf(key)).state.favors.open, null, "asking isn't saying yes");
  m = await click(m, "Not now");
  assert.match(text(m), /would like something/);
  m = await click(await click(m, "A kid"), "I'll do it");
  assert.match(text(m), /\*\*A kid\*\* is waiting\. Time's up <t:\d+:R>\./);
  const places = buttons(m).filter((b) => b.custom_id?.startsWith("there:"));
  assert.equal(places.length, 3);
  const until = (await stateOf(key)).state.favors.open.until;
  m = await click(m, places.find((b) => b.custom_id !== "there:0.street.drinks_machine").label);
  assert.match(text(m), /It isn't here, and that took a minute/);
  assert.equal((await stateOf(key)).state.favors.open.until, until - R.MINUTE);
  const right = find(m, places.find((b) => b.custom_id === "there:0.street.drinks_machine").label).custom_id;
  m = fits(await press(id, "Coin", right));
  assert.match(text(m), /You kick it/);
  assert.doesNotMatch(text(fits(await press(id, "Coin", right))), /You kick it/, "the same button twice");
  const { coins } = (await stateOf(key)).summary;
  m = await click(m, "Back to a kid");
  assert.match(text(m), /right into the machine again\. \*\*\+20 coins\.\*\*/);
  assert.match(text(m), /A few people out there nod at you/);
  assert((await stateOf(key)).summary.coins >= coins + 20);
  ok("asked, not now, yes, the wrong place, the right one, and back");

  m = await click(await click(m, "Grandma"), "I'll do it");
  m = await click(m, "In the planter");
  assert.match(text(m), /slowly/);
  m = await click(m, "On your head");
  assert.match(text(m), /smaller than I thought.*\+20 coins/);
  assert.doesNotMatch(text(m), /would like something/);
  const old = await press(id, "Coin", find(home, "A kid").custom_id);
  assert.doesNotMatch(text(old), /ate my coin/, "a button from before");
  ok("something to say, and old buttons do nothing");

  m = fits(await command(id, "Coin", "outside", { place: "fields" }));
  m = await click(await click(m, "The farmer"), "I'll do it");
  for (let i = 0; i < 60 && !/You carry \d+ carrots/.test(text(m)); i++) m = await click(m, "Pull something out");
  m = await click(m, "Give it to the farmer");
  assert.match(text(m), /I asked for ten/);
  for (let i = 0; i < 60 && !/9 carrots and 1 radish/.test(text(m)); i++) m = await click(m, "Pull something out");
  m = await click(m, "Give it to the farmer");
  assert.match(text(m), /Nine carrots and a radish/);
  m = await press(id, "Coin", "look", { values: ["fields.farmer"] });
  assert.match(text(m), /her hand on the pile/);
  ok("the harvest, too few at first");
}
{
  const id = whoGets("fish");
  await join(id, "Late");
  let m = await command(id, "Late", "outside", { place: "market" });
  m = await press(id, "Late", "ask:fish");
  m = await press(id, "Late", "help:fish");
  const there = buttons(m).find((b) => b.custom_id?.startsWith("there:")).custom_id;
  late(id, -1000);
  m = fits(await command(id, "Late", "outside"));
  assert.match(text(m), /\*\*Too late\.\*\*.*remembers faces/);
  m = await press(id, "Late", there);
  assert.doesNotMatch(text({ ...m, status: 200 }), /isn't here/);
  for (const bad of ["ask:__proto__", "ask:", "help:nobody", "help:__proto__", "there:x", "there:0.__proto__.x", "say:", "say:0.x"]) {
    const r = await press(id, "Late", bad);
    assert.equal(r.status, 200, bad);
    assert(!/went wrong/i.test(JSON.stringify(r.json)), `${bad}: ${JSON.stringify(r.json).slice(0, 200)}`);
  }
  ok("too late in Discord, and nonsense there");
}
console.log("ALL PASSED");
