// Serving tea yourself, without a server: who says what, and whether one can know what they mean.
import assert from "node:assert";
const DIR = new URL("../..", import.meta.url).pathname;
const R = await import(DIR + "/shared/rules.js"), S = await import(DIR + "/shared/serve.js");
const ok = (t) => console.log("  ok " + t);
const { SERVE, NEIGHBORS, POTS } = S, { HOUR: H } = R;
const NOW = R.SEASON.STARTS_AT + 3 * 24 * H + 5 * H;
/** A dice that always falls the same way for the same number, so a red test can be played again. */
const diceFrom = (seed) => () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const at = (level) => ({ ...R.createState(NOW - H), progress: { tea_ceremony: R.progressForLevel(level) + 1 } });
const roll = (level, seed, options = {}) => S.startServing(at(level), options, diceFrom(seed), NOW).state.serve.round;

/** Somebody who only hears what's said, and works out from that what everybody wants. They know what the usual is, and nothing else. */
function listen(round) {
  const had = {};
  return round.trays.map(({ orders }) => {
    const wants = {};
    const named = (text) => POTS.map((tea, i) => [text.toLowerCase().lastIndexOf(tea), i]).filter(([where]) => where >= 0).sort(([a], [b]) => a - b).map(([, i]) => i);
    for (const order of orders) {
      const text = S.sayingOf(order);
      assert(!/[{}]|undefined/.test(text), text);
      const teas = named(text);
      const friend = Object.entries(NEIGHBORS).find(([id, { called }]) => id !== order.who && text.includes(called));
      const isNot = /^Anything but|^Not \w+\. Not|^\w+ keeps me awake/.test(text);
      let tea;
      if (friend) tea = wants[friend[0]];
      else if (isNot) tea = [0, 1, 2].find((i) => !teas.includes(i));
      else if (teas.length > 0) tea = teas.at(-1);
      else if (/as before|last time/.test(text)) tea = had[order.who];
      else if (/usual|what I like/.test(text)) tea = NEIGHBORS[order.who].usual;
      else if (/nobody else|others forgot/.test(text)) tea = [0, 1, 2].find((i) => !Object.values(wants).includes(i));
      assert.equal(tea, order.tea, `${order.who} (${order.way}): ${text}`);
      wants[order.who] = tea;
    }
    Object.assign(had, wants);
    return wants;
  });
}

const seen = {};
for (const { level, trays, ways } of SERVE.STEPS) {
  const heard = new Set(), lines = new Set();
  for (let seed = 1; seed <= 1500; seed += 1) {
    const round = roll(level, seed * 7919);
    assert.deepEqual(round.trays.map(({ orders }) => orders.length), trays);
    listen(round);
    for (const { orders, turns } of round.trays) {
      assert(new Set(orders.map(({ tea }) => tea)).size > 1, "all the same");
      assert.equal(new Set(orders.map(({ who }) => who)).size, orders.length);
      assert.deepEqual(turns.toSorted(), orders.map((_, i) => i));
      orders.forEach((order) => { heard.add(order.way); lines.add(S.sayingOf(order)); });
    }
  }
  assert.deepEqual([...heard].sort(), [...ways].sort());
  seen[level] = lines.size;
}
ok(`whoever listens can know what everybody wants, at every level: ${Object.entries(seen).map(([level, n]) => `${n} ways to say it from level ${level}`).join(", ")}`);

const right = (round) => round.trays.map(({ turns }, tray) => turns.map((_, turn) => S.cupAt(round, tray, turn).tea));
{
  const s = S.startServing(at(1), {}, diceFrom(5), NOW).state, round = s.serve.round;
  const done = S.finishServing(s, round.id, { pours: right(round), misses: 2 }, NOW + 20e3);
  assert.equal(done.news, "done");
  assert.equal(done.worthMs, R.roundWorthMs(s));
  assert.equal(done.state.serve.round, null);
  assert.equal(R.roundsLeft(done.state, NOW + 20e3), 2);
  const without = R.settle(s, NOW + 20e3).progress.tea_ceremony ?? 0;
  assert(done.state.progress.tea_ceremony > without + 30);
  assert.equal(S.finishServing(done.state, round.id, { pours: right(round), misses: 0 }, NOW + 21e3).code, "ROUND_IS_OVER");
  const wrong = right(round);
  wrong[0] = wrong[0].with(0, (wrong[0][0] + 1) % 3);
  assert.equal(S.finishServing(s, round.id, { pours: wrong, misses: 0 }, NOW + 20e3).code, "NOT_A_ROUND");
  assert.equal(S.finishServing(s, round.id, { pours: right(round).slice(1), misses: 0 }, NOW + 20e3).code, "NOT_A_ROUND");
  assert.equal(S.finishServing(s, round.id, { pours: right(round), misses: 0 }, NOW + 200).code, "NOT_A_ROUND");
  assert.equal(S.finishServing(s, round.id, { pours: right(round), misses: 0 }, NOW + SERVE.KEPT_MS).code, "ROUND_IS_OVER");
  const over = S.finishServing(s, round.id, { pours: [], misses: 3 }, NOW + 20e3);
  assert.deepEqual([over.news, over.worthMs, over.state.serve.round], ["over", 0, null]);
  assert.equal(R.roundsLeft(over.state, NOW + 20e3), 3);
  ok("the page's rounds: a good one counts once, a wrong or a very fast one doesn't, and three mistakes cost nothing");
}
{
  let s = { ...at(1), today: undefined };
  s = at(1);
  const worths = [];
  for (let n = 0; n < 4; n += 1) {
    s = S.startServing(s, {}, diceFrom(n + 9), NOW + n * 60e3).state;
    const end = S.finishServing(s, s.serve.round.id, { pours: right(s.serve.round), misses: 0 }, NOW + n * 60e3 + 9e3);
    worths.push(end.worthMs > 0);
    s = end.state;
  }
  assert.deepEqual(worths, [true, true, true, false]);
  ok("three a day count, and the fourth is for the beauty of it");
}
{
  let s = S.startServing(at(1), { isShort: true }, diceFrom(11), NOW).state;
  const { id, trays } = s.serve.round;
  assert.deepEqual(trays.map(({ orders }) => orders.length), [3, 3]);
  const step = () => `${s.serve.round.tray}.${s.serve.round.turn}.${s.serve.round.misses}`;
  const want = () => S.cupAt(s.serve.round, s.serve.round.tray, s.serve.round.turn).tea;
  const first = step(), good = want();
  let r = S.pourOne(s, id, first, (good + 1) % 3, NOW + 1e3);
  assert.equal(r.news, "miss");
  s = r.state;
  r = S.pourOne(s, id, first, (good + 1) % 3, NOW + 1e3);
  assert.equal(r.news, "again");
  assert.equal(r.state.serve.round.misses, 1);
  const news = [];
  for (let n = 0; n < 6; n += 1) {
    r = S.pourOne(s, id, step(), want(), NOW + 2e3 + n);
    news.push(r.news);
    s = r.state;
  }
  assert.deepEqual(news, ["right", "right", "next", "right", "right", "done"]);
  assert(r.worthMs > 0);
  s = S.startServing(at(1), { isShort: true }, diceFrom(12), NOW).state;
  for (let n = 0; n < 3; n += 1) {
    r = S.pourOne(s, s.serve.round.id, step(), (want() + 1) % 3, NOW + n);
    if (n < 2) s = r.state;
  }
  assert.equal(r.news, "over");
  assert.equal(S.pourOne(s, "nothing", "0.0.0", 0, NOW).code, "ROUND_IS_OVER");
  ok("one cup after the other: a button pressed twice counts once, and the third mistake ends it");
}
{
  assert.equal(S.describeServing(at(1), NOW).isHarderAt, 5);
  assert.equal(S.describeServing(at(50), NOW).isHarderAt, null);
  const other = { ...at(1), progress: { meditation: R.progressForLevel(60), tea_ceremony: 0 } };
  assert.equal(S.describeServing(other, NOW).isHarderAt, 5);
  ok("it gets harder by how good somebody is at tea, whatever else they know");
}
console.log("ALL PASSED");
