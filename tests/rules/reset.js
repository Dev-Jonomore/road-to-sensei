// the reset, without a server
import assert from "node:assert";
const DIR = new URL("../..", import.meta.url).pathname;
const R = await import(DIR + "/shared/rules.js"),
  M = await import(DIR + "/shared/mind.js"),
  K = await import(DIR + "/shared/kata.js");
const ok = (t) => console.log("  ok " + t);
const { HOUR: H, DAY: D } = R,
  NOON = R.SEASON.STARTS_AT;
const dice = Math.random;
assert.equal(new Date(NOON).toLocaleString("en-US", { timeZone: "America/Chicago" }), "1/3/2027, 12:00:00 PM");
ok("noon in Chicago on Sunday the 3rd");
let s = { ...R.createState(NOON - 3 * D), seed: 77 };
assert.equal(s.season, 0);
s = R.arriveAs(s, "cat", NOON - 3 * D).state;
s = R.setList(s, ["tea_ceremony", "meditation"], NOON - 2 * D).state ?? s;
s = {
  ...s,
  progress: { meditation: 60000, tea_ceremony: 5000 },
  kata: { moves: ["roundhouse"], round: null },
  things: { rubber_duck: 2 },
  shop: { ...s.shop, cup: 2, earned: 900 },
};
s = M.addThought(s, { text: "one two three four five", isVerse: true }, dice, NOON - D).state;
const before = R.describe(s, NOON - 1),
  last = R.settle(s, NOON - 1);
assert.equal(last.season, 0);
assert(before.level > 20, before.level);
assert.equal(before.startsOverAt, NOON);
assert.equal(R.roadOf(last).top, 50);
const at = R.settle(s, NOON),
  d = R.describe(s, NOON);
assert.equal(at.season, 1);
assert.equal(d.level, 1);
assert.equal(d.belt, "white");
assert.equal(d.nextBelt.level, 30);
assert.equal(d.startsOverAt, null);
assert.equal(d.coins, 0);
assert.deepEqual(at.kata.moves, []);
assert.deepEqual(at.things, {});
assert.equal(at.shop.cup, 0);
assert.equal(at.skin, null);
assert.equal(at.seed, 77);
assert.equal(at.mind.thoughts.length, 1);
assert.deepEqual(R.orderOf(at), R.orderOf(last).slice(0, R.listFits(at)));
assert.equal(R.oilLeft(at, NOON), R.LAMP.TANKS[0].holdsMs);
ok(`from level ${before.level} to 1 within a millisecond, with a full lamp, and somebody at the door asks who he is`);
{
  const a = R.settle(s, NOON + 9 * H),
    b = R.settle(R.settle(R.settle(s, NOON - H), NOON + H), NOON + 9 * H);
  assert.deepEqual(a, b);
  assert.equal(R.settle(a, NOON + 20 * H).settledAt, NOON + 20 * H);
  const c = R.replayChanges(
    s,
    [
      { agoMs: 5 * H, activityId: "martial_arts" },
      { agoMs: 1 * H, activityId: "meditation" },
    ],
    NOON + 2 * H,
  );
  assert.equal(c.season, 1);
  assert(!c.progress.tea_ceremony || c.progress.tea_ceremony < 500);
  assert(R.levelOf(c) < 4);
  ok("it doesn't matter when somebody looks, or what was done offline before");
}
{
  const old = { ...s };
  delete old.season;
  assert.equal(R.settle(old, NOON + 1).season, 1);
  assert.equal(R.settle(old, NOON - 5).season ?? 0, 0);
  const late = R.createState(NOON + H);
  assert.equal(late.season, 1);
  assert.equal(R.settle(late, NOON + 2 * H).startedAt, NOON + H);
  ok("a state from before this version, and somebody who comes later");
}
{
  const o = R.goOutside(s, { place: "street", x: 100, y: 200 }, NOON - H).state ?? R.goOutside(s, { place: "street", x: 100, y: 200 }, NOON - H);
  const a = R.settle(o, NOON + 60e3);
  assert.equal(R.settle(o, NOON - 1).outside.place, "street");
  assert.equal(a.outside, null);
  assert.equal(R.describe(a, NOON + 60e3).activityId, "tea_ceremony");
  ok("whoever is outside comes in through the front door");
}
{
  const top = { ...R.createState(NOON), progress: { meditation: R.progressForLevel(240) } };
  assert.equal(R.levelOf(top), 240);
  assert.equal(R.beltOf(top), "black");
  assert(R.canPrestige(top));
  const most = { ...R.createState(NOON - D), progress: { meditation: 1e7 } };
  assert.equal(R.levelOf(most), 50);
  assert.equal(K.describeKata(top, NOON).nextChoiceAt, null);
  const mid = { ...R.createState(NOON), progress: { meditation: R.progressForLevel(95) } };
  assert.equal(R.beltOf(mid), "green");
  assert.equal(R.listFits(mid) > R.listFits(R.createState(NOON)), true);
  ok("the top is 50 before and 240 after");
}
console.log("ALL PASSED");
