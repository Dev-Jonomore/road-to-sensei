// How a bout runs on the page, without a page.
import assert from "node:assert";
const DIR = new URL("../..", import.meta.url).pathname;
const { createBout, FIRST_BOUT } = await import(DIR + "/src/game/bout.js");
const K = await import(DIR + "/shared/kata.js");
const ok = (t) => console.log("  ok " + t);
const B = K.KATA.BEAT_MS;
const two = Object.entries(K.MOVES)
    .filter(([, m]) => m.cuts.length === 3)
    .slice(0, 2)
    .map(([id, m]) => [id, m.cuts]),
  rows = [two, two, [two[1], two[0]]];
const run = (player, { rows: r = rows, misses, steps, start = 1000, beatAt = () => 333, skip } = {}) => {
  const log = [];
  let now = start;
  const b = createBout({ rows: r, misses, steps, beatAt, onEvent: (e) => log.push({ ...e, now }) });
  b.start(now);
  const flying = [];
  for (let i = 0; i < 20000 && !["done", "over"].includes(log.at(-1)?.type); i++) {
    now += 10;
    if (skip && now === skip) {
      now += 60000;
      b.resume(now);
    }
    const had = log.length;
    b.tick(now);
    for (const e of log.slice(had))
      if (e.type === "comes") flying.push(e);
      else if (e.type === "miss") flying.length = 0;
    if (flying[0]) {
      const move = player(flying[0], now, b);
      if (move) {
        const n = log.length;
        b.cut(move, now);
        if (log.slice(n).some((e) => e.type === "cut")) flying.shift();
        else if (log.slice(n).some((e) => e.type === "miss")) flying.length = 0;
      }
    }
  }
  return log;
};
const good = (e, now) => now >= e.lands && e.cut;
const end = (l) => l.at(-1);
{
  const l = run(good),
    e = end(l);
  assert.equal(e.type, "done");
  assert.deepEqual(
    e.answers,
    rows.map((r) => r.map(([, c]) => c).join("")),
  );
  assert.equal(e.misses, 0);
  assert.equal(e.onBeat, 18);
  assert.equal(e.cuts, 18);
  const c = l.filter((x) => x.type === "comes");
  assert.equal(c.length, 18);
  assert(
    c.every((x) => (x.lands - 333) % B === 0),
    "on the beat",
  );
  assert(c.every((x) => x.lands - x.now > 1.95 * B));
  const d = c.map((x, i) => (x.lands - (c[i - 1]?.lands ?? 0)) / B);
  assert.deepEqual(d.slice(1, 6), [2, 2, 3, 2, 2]);
  assert.deepEqual(d.slice(7, 12), [1, 1, 2, 1, 1]);
  const secs = (e.now - 1000) / 1000;
  assert(e.now - 1000 > 18 * K.SPAR.FASTEST_MS + 1500, "the server believes it");
  ok(`somebody good: every cut lands on a beat, ${secs.toFixed(1)} s in all`);
}
{
  const l = run(() => null),
    e = end(l);
  assert.equal(e.type, "over");
  assert.equal(l.filter((x) => x.type === "miss").length, 3);
  assert(l.filter((x) => x.type === "miss").every((x) => x.cut === null && x.at === 0));
  ok("nobody at the keys: three misses, and it's over");
}
{
  let once = true;
  const l = run((e, now) => {
    if (e.at === 4 && once && now >= e.lands) {
      once = false;
      return e.cut === "L" ? "R" : "L";
    }
    return good(e, now);
  });
  assert.equal(end(l).type, "done");
  assert.equal(end(l).misses, 1);
  const i = l.findIndex((x) => x.type === "miss");
  const next = l.slice(i + 1).find((x) => x.type === "comes");
  assert.equal(next.at, 3, "the whole move again");
  assert(l[i + 1].type === "look" && l[i + 1].isAgain);
  assert(next.now - l[i].now >= 2 * B);
  ok("after a mistake the move comes again from its start");
}
{
  const spam = (e, now) => "LURD"[Math.floor(now / 10) % 4];
  assert.equal(end(run(spam)).type, "over");
  const early = [];
  const b = createBout({ rows, beatAt: () => 0, onEvent: (e) => early.push(e) });
  b.start(0);
  for (let t = 0; t < 2.2 * B; t += 10) {
    b.tick(t);
    assert.equal(b.cut("L", t), false);
  }
  assert(!early.some((e) => e.type === "miss"));
  ok("a swing at the air costs nothing, and hitting everything wins nothing");
}
{
  const l = run(good, { skip: 1000 + 10 * B });
  assert.equal(end(l).type, "done");
  assert.equal(end(l).misses, 0);
  ok("looking away for a minute costs nothing");
}
{
  const l = run((e, now) => now >= e.lands + 150 && e.cut);
  assert.equal(end(l).type, "done");
  assert.equal(end(l).onBeat, 0);
  const q = run((e, now) => now >= e.lands - 250 && e.cut);
  assert.equal(end(q).type, "done");
  ok("a bit early or late is fine");
}
{
  let n = 0;
  const l = run((e, now) => (n++ < 200 && n % 3 === 0 && now >= e.lands - 200 ? "L" : good(e, now)), {
    rows: FIRST_BOUT,
    misses: Infinity,
    steps: [3, 2],
  });
  assert.equal(end(l).type, "done");
  ok("the lesson ends well for everybody");
}
console.log("ALL PASSED");
