// How a round of kata runs on the page, without a page.
import assert from "node:assert";
const DIR = new URL("../..", import.meta.url).pathname;
const { createRound, cutOfSwipe, FIRST_STEPS } = await import(DIR + "/src/game/kata.js");
const rows = [
  [["roundhouse", "LUR"]],
  [
    [null, "D"],
    ["palm", "RR"],
  ],
  [
    ["windmill", "LURD"],
    [null, "D"],
  ],
];
const play = (o = {}) => {
  const log = [];
  const r = createRound({ rows, onEvent: (e) => log.push(e), ...o });
  return { r, log, last: () => log.at(-1) };
};
{
  const { r, log } = play({ beatAt: () => 100 });
  r.start(1000);
  let t = 1000;
  const at = {};
  for (; t < 5000; t += 16) {
    const n = log.length;
    r.tick(t);
    for (const e of log.slice(n)) at[e.type + (e.at ?? "")] ??= t;
  }
  assert.deepEqual(
    log.map((e) => e.type),
    ["look", "shows", "shows", "shows", "move", "turn"],
  );
  assert.equal(Math.round((at.shows1 - at.shows0) / 16), 30);
  assert((at.shows0 - 100) % 480 < 17);
  assert(at.shows0 - 1000 > 800 && at.shows0 - 1000 < 1500, at.shows0);
  console.log("  ok it shows a row on the beat", at);
  assert.equal(r.cut("L", 5000), true);
  assert.equal(r.cut("U", 5100), true);
  r.cut("R", 5200);
  assert.deepEqual(
    log.slice(6).map((e) => e.type),
    ["cut", "cut", "cut", "move", "row"],
  );
  assert.equal(r.cut("L", 5201), false);
  r.tick(20000);
  assert.equal(log.at(-1).type, "turn");
  r.cut("D", 20000);
  r.cut("L", 20100);
  assert.equal(log.at(-2).type, "cut");
  assert.equal(log.at(-1).wanted, "R");
  const n = log.length;
  const times = [];
  for (t = 20100; t < 26000; t += 10) {
    const k = log.length;
    r.tick(t);
    for (const e of log.slice(k)) times.push([e.type, t]);
  }
  assert.equal(times[0][0], "look");
  assert.equal(log[n].isAgain, true);
  assert(times[2][1] - times[1][1] >= 950, "slower");
  {
    const m = play();
    m.r.start(0);
    m.r.tick(1500);
    const k = m.log.length;
    m.r.resume(9000);
    m.r.tick(9600);
    assert.equal(m.log[k].type, "look");
    m.r.tick(1e5);
    assert.equal(m.log.slice(k).filter((e) => e.type === "shows").length, 3);
    m.r.resume(1e5);
    assert.equal(m.r.isMine(), true);
  }
  for (const c of "DRR") r.cut(c, 30000);
  r.tick(60000);
  const first = 100 + 480 * 200;
  [..."LURDD"].forEach((c, i) => r.cut(c, first + i * 480 + 50));
  const d = log.at(-1);
  assert.equal(d.type, "done");
  assert.deepEqual(d.answers, ["LUR", "DRR", "LURDD"]);
  assert.equal(d.misses, 1);
  assert.equal(d.cuts, 11);
  assert(d.onBeat >= 5);
  console.log("  ok a round with a mistake", d);
}
{
  const { r, log } = play();
  r.start(0);
  for (let i = 0; i < 3; i++) {
    r.tick(1e6 * (i + 1));
    r.cut("D", 1e6 * (i + 1));
  }
  assert.equal(log.at(-1).type, "over");
  r.tick(1e9);
  assert.equal(log.at(-1).type, "over");
  assert.equal(r.cut("L", 1e9), false);
  console.log("  ok the third mistake ends it");
}
{
  const log = [];
  const r = createRound({ rows: FIRST_STEPS, misses: Infinity, onEvent: (e) => log.push(e) });
  r.start(0);
  for (let i = 1; i < 9; i++) {
    r.tick(i * 1e5);
    r.cut("L", i * 1e5);
  }
  let t = 1e6;
  for (const c of ["R", "U", "L", "D", "R", "U"]) {
    r.tick(t);
    r.cut(c, t);
    t += 1e5;
  }
  assert.equal(log.at(-1).type, "done");
  console.log("  ok nobody fails the first steps");
}
assert.deepEqual([cutOfSwipe(5, 5), cutOfSwipe(-40, 10), cutOfSwipe(10, 50), cutOfSwipe(0, -30), cutOfSwipe(60, 59)], [null, "L", "D", "U", "R"]);
console.log("ALL PASSED");
