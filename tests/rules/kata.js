// DIR=... node kata.mjs: the rules of a kata round, without a server
import assert from "node:assert";
const DIR = new URL("../..", import.meta.url).pathname;
const R = await import(DIR + "/shared/rules.js"),
  K = await import(DIR + "/shared/kata.js");
const { MOVES } = K;
const ok = (t) => console.log("  ok " + t);
let n = 7;
const dice = () => {
  n = (n * 1103515245 + 12345) % 2147483648;
  return n / 2147483648;
};
const at = (level, moves = [], seed = 1e12) => {
  const s = R.createState(1e12);
  return { ...s, seed, progress: { meditation: R.progressForLevel(level) + 1 }, kata: { ...s.kata, moves } };
};
{
  const cuts = Object.values(MOVES).map((m) => m.cuts);
  assert.equal(new Set(cuts).size, cuts.length, "two moves with the same cuts");
  const c = {};
  for (const [id, m] of Object.entries(MOVES)) {
    assert(/^[LURD]{2,6}$/.test(m.cuts) && K.FAMILIES[m.family] && m.tier >= 1 && m.tier <= 5 && m.name && m.says, id);
    c[m.tier] = (c[m.tier] ?? 0) + 1;
    c[m.family] = (c[m.family] ?? 0) + 1;
  }
  ok(`${cuts.length} moves, all different ${JSON.stringify(c)}`);
}
{
  for (const [level, want] of [
    [1, 0],
    [4, 0],
    [5, 1],
    [9, 1],
    [10, 2],
    [19, 2],
    [20, 3],
    [50, 6],
  ]) {
    const s = at(level);
    let k = 0,
      x = s;
    for (;;) {
      const o = K.offerFor(x);
      if (!o) break;
      assert.equal(new Set(o).size, 3);
      assert.equal(new Set(o.map((i) => MOVES[i].family)).size, 3);
      assert(o.every((i) => !x.kata.moves.includes(i)));
      assert.deepEqual(K.offerFor(x), o, "the offer changes");
      const r = K.chooseMove(x, o[k % 3], 1e12);
      assert(r.ok);
      x = r.state;
      k++;
    }
    assert.equal(k, want, `level ${level}: ${k}`);
  }
  assert.equal(K.chooseMove(at(1), "palm", 1e12).code, "NOT_OFFERED");
  assert.equal(K.chooseMove(at(5), "typhoon", 1e12).code, "NOT_OFFERED");
  ok("the right number of moves at every level, three different families each time, and the same offer until you choose");
}
{
  const all = Object.keys(MOVES);
  const s = { ...at(5), kata: { ...at(5).kata, moves: all.slice(0, -1) } };
  s.stylesMastered = 40;
  assert.deepEqual(K.offerFor(s), [all.at(-1)]);
  s.kata.moves = all;
  assert.equal(K.offerFor(s), null);
  const first = new Set();
  for (let i = 0; i < 400; i++) first.add(K.offerFor(at(5, [], 1.7e12 + i * 997)).join());
  assert(first.size > 200, `only ${first.size} different first offers`);
  const seen = {};
  for (let i = 0; i < 3000; i++) for (const id of K.offerFor(at(5, [], 1.7e12 + i * 1237))) seen[id] = (seen[id] ?? 0) + 1;
  assert.equal(Object.keys(seen).length, Object.values(MOVES).filter((m) => m.tier === 1).length);
  assert(Math.min(...Object.values(seen)) > 300, JSON.stringify(seen));
  ok("when all are known it's over, and everyone gets others: " + first.size + " different first offers of 400");
}
{
  for (const [level, moves] of [
    [1, []],
    [5, ["palm"]],
    [22, ["palm", "roundhouse", "kiai"]],
    [50, ["typhoon", "echo", "palm", "small_talk", "roundhouse", "kiai"]],
  ]) {
    const len = new Set();
    for (let i = 0; i < 500; i++) {
      const { state } = K.startRound(at(level, moves), dice, 1e12);
      const { rows } = state.kata.round;
      len.add(rows.map((r) => r.map(([, c]) => c).join("").length).join());
      for (const row of rows) for (const [id, c] of row) assert(id === null ? c.length === 1 : moves.includes(id) && MOVES[id].cuts === c);
      if (moves.length) assert.equal(rows[0].filter(([id]) => id === moves.at(-1)).length > 0 || MOVES[moves.at(-1)].cuts.length > 3, true);
    }
    console.log(`    level ${level}: rows of ${[...len]}`);
    assert.equal(len.size, 1);
  }
  ok("rows have the right length and only moves you know");
}
{
  let s = at(1);
  s.progress = {};
  const T = 1e12;
  let r = K.startRound(s, dice, T);
  const round = r.state.kata.round,
    answers = round.rows.map((x) => x.map(([, c]) => c).join(""));
  assert.equal(K.finishRound(r.state, "nope", { answers, misses: 0 }, T + 9e3).code, "ROUND_IS_OVER");
  assert.equal(K.finishRound(r.state, round.id, { answers, misses: 0 }, T + 200).code, "NOT_A_ROUND");
  assert.equal(K.finishRound(r.state, round.id, { answers: [...answers.slice(0, 2), "L"], misses: 0 }, T + 9e3).code, "NOT_A_ROUND");
  assert.equal(K.finishRound(r.state, round.id, { answers, misses: 3 }, T + 9e3).news, "over");
  assert.equal(K.finishRound(r.state, round.id, { answers, misses: 0 }, T + R.HOUR).code, "ROUND_IS_OVER");
  const before = R.settle(r.state, T + 9e3).progress.martial_arts ?? 0;
  let d = K.finishRound(r.state, round.id, { answers, misses: 2 }, T + 9e3);
  assert.equal(d.worthMs, R.HOUR);
  assert(Math.abs(d.state.progress.martial_arts - before - 130 * R.ACTIVITIES.martial_arts.yieldMultiplier) < 1e-6);
  assert.equal(d.state.kata.round, null);
  assert.equal(K.finishRound(d.state, round.id, { answers, misses: 0 }, T + 10e3).code, "ROUND_IS_OVER", "counts twice");
  let x = d.state;
  for (const want of [R.HOUR, R.HOUR, 0]) {
    x = K.startRound(x, dice, T + 20e3).state;
    const q = x.kata.round;
    const z = K.finishRound(x, q.id, { answers: q.rows.map((y) => y.map(([, c]) => c).join("")), misses: 0 }, T + 60e3);
    assert.equal(z.worthMs, want);
    x = z.state;
  }
  assert.equal(K.describeKata(x, T + 60e3).roundsLeft, 0);
  assert.equal(K.describeKata(x, T + R.DAY + 60e3).roundsLeft, 3);
  ok("a round counts once, three a day, and nothing odd gets through");
}
{
  const T = 1e12;
  let s = K.startRound(at(1), dice, T).state;
  const id = s.kata.round.id,
    rows = s.kata.round.rows.map((y) => y.map(([, c]) => c).join(""));
  const press = (c, step) => {
    const { row, cuts } = s.kata.round;
    const r = K.cutOnce(s, id, step ?? `${row}.${cuts}`, c, T + 1e3);
    s = r.state;
    return r;
  };
  const wrong = (c) => "LURD".replace(c, "")[0];
  assert.equal(press(wrong(rows[0][0])).news, "miss");
  assert.equal(press(rows[0][0]).news, "right");
  assert.equal(press(rows[0][0], "0.0").news, "again");
  assert.equal(press(rows[0][1]).news, "right");
  assert.equal(press(rows[0][2]).news, "row");
  for (const c of rows[1]) press(c);
  let last;
  for (const c of rows[2]) last = press(c);
  assert.equal(last.news, "done");
  assert.equal(last.worthMs, R.HOUR);
  s = K.startRound(s, dice, T).state;
  const i2 = s.kata.round.id,
    f = s.kata.round.rows[0][0][1][0];
  let o;
  for (let i = 0; i < 3; i++) {
    o = K.cutOnce(s, i2, "0.0", wrong(f), T);
    s = o.state;
  }
  assert.equal(o.news, "over");
  assert.equal(s.kata.round, null);
  ok("button by button: a double press counts once, the third mistake ends it");
}
{
  const s = at(50, []);
  assert.equal(R.roundWorthMs(s), 95 * 60000);
  ok("95 minutes with a black belt");
}
console.log("ALL PASSED");
