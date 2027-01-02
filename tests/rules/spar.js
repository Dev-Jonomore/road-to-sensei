// the rules of sparring, without a server
import assert from "node:assert";
const DIR = new URL("../..", import.meta.url).pathname;
const R = await import(DIR + "/shared/rules.js"),
  K = await import(DIR + "/shared/kata.js"),
  F = await import(DIR + "/shared/format.js");
const { MOVES } = K;
const ok = (t) => console.log("  ok " + t);
let n = 7;
const dice = () => {
  n = (n * 1103515245 + 12345) % 2147483648;
  return n / 2147483648;
};
const T = 1e12;
const at = (level, moves = []) => {
  const s = R.createState(T);
  return { ...s, progress: { meditation: R.progressForLevel(level) + 1 }, kata: { ...s.kata, moves } };
};
const by = (len) => Object.keys(MOVES).filter((id) => MOVES[id].cuts.length === len);
const cutsOf = (rows) => rows.map((r) => r.map(([, c]) => c).join(""));
{
  assert.deepEqual(K.ownKataOf(at(1)), []);
  const four = by(4).slice(0, 3);
  assert.deepEqual(K.ownKataOf(at(1, four)), four.slice(-2), "8 cuts fit: the two newest");
  assert.deepEqual(K.ownKataOf(at(1, [...four, by(2)[0]])), [four[2], by(2)[0]]);
  const six = by(2).slice(0, 6);
  assert.deepEqual(K.ownKataOf(at(50, six)), six.slice(-5));
  assert.equal(K.kataHolds(at(1)), 8);
  assert.equal(K.kataHolds(at(50)), 15);
  ok("without a choice: the newest that fit, at most five");
}
{
  const two = by(2).slice(0, 6),
    s = at(1, two);
  assert.equal(K.setOwnKata(s, [by(3)[0]], T).code, "UNKNOWN_MOVE");
  assert.equal(K.setOwnKata(s, [two[0], two[0]], T).code, "UNKNOWN_MOVE");
  assert.equal(K.setOwnKata(s, two.slice(0, 5), T).code, "KATA_TOO_LONG");
  const r = K.setOwnKata(s, [two[3], two[0]], T);
  assert(r.ok);
  assert.deepEqual(K.ownKataOf(r.state), [two[3], two[0]]);
  assert.deepEqual(K.ownKataOf(K.setOwnKata(r.state, [], T).state), two.slice(-4));
  assert.equal(K.setOwnKata(at(50, two), two, T).code, "KATA_TOO_LONG");
  ok("your own order, what's too long or unknown is refused, and nothing goes back to the newest");
}
const friend = (moves) => ({ id: "900000000000000001", name: "Kai", state: at(1, moves) });
{
  assert.equal(K.startBout(at(1), friend([]), {}, dice, T).code, "NO_KATA");
  const moves = [by(2)[0], by(3)[0], by(3)[1]],
    f = friend(moves);
  const orders = new Set();
  for (let i = 0; i < 100; i++) {
    const { rows } = K.startBout(at(1), f, {}, dice, T).state.kata.round;
    assert.equal(rows.length, 3);
    assert.deepEqual(
      rows[0].map(([id]) => id),
      moves,
    );
    assert.deepEqual(rows[1], rows[0]);
    assert.deepEqual(rows[2].map(([id]) => id).sort(), [...moves].sort());
    orders.add(rows[2].map(([id]) => id).join());
  }
  assert.equal(orders.size, 6);
  const slow = K.startBout(at(1), f, { isSlow: true }, dice, T).state.kata.round;
  assert.deepEqual(
    slow.rows,
    moves.map((id) => [[id, MOVES[id].cuts]]),
  );
  ok("three passes, the last one shuffled, or one move after the other");
}
{
  const f = friend([by(2)[0], by(3)[0]]);
  let s = K.startBout(at(1), f, {}, dice, T).state,
    r = s.kata.round;
  const answers = cutsOf(r.rows);
  assert.equal(r.counts, true);
  assert.deepEqual(K.describeKata(s, T).bouts, { [f.id]: false });
  assert.equal(K.finishRound(s, r.id, { answers, misses: 1 }, T + 5000).code, "NOT_A_ROUND", "15 cuts in 5 seconds");
  const won = K.finishRound(s, r.id, { answers, misses: 2 }, T + 15 * 350);
  assert.equal(won.news, "done");
  assert.equal(won.worthMs, R.HOUR);
  assert.deepEqual(won.bout, { with: { id: f.id, name: "Kai" }, counts: true, isWon: true });
  assert.deepEqual(K.describeKata(won.state, T).bouts, { [f.id]: true });
  assert.equal(K.describeKata(won.state, T + 6000).roundsLeft, 2);
  s = K.startBout(won.state, f, {}, dice, T + 7000).state;
  assert.equal(s.kata.round.counts, false);
  const again = K.finishRound(s, s.kata.round.id, { answers: [], misses: 3 }, T + 8000);
  assert.equal(again.news, "over");
  assert.equal(again.bout.counts, false);
  assert.deepEqual(K.describeKata(again.state, T).bouts, { [f.id]: true }, "losing later doesn't undo it");
  assert.deepEqual(K.describeKata(again.state, T + R.DAY).bouts, {});
  const tomorrow = K.startBout(again.state, f, {}, dice, T + R.DAY).state;
  assert.equal(tomorrow.kata.round.counts, true);
  assert.deepEqual(tomorrow.kata.bouts.with, { [f.id]: false });
  ok("one a day counts, won or lost, and a round like any other on top");
}
{
  const f = friend([by(2)[0], by(2)[1]]);
  let s = K.startBout(at(1), f, { isSlow: true }, dice, T).state;
  const id = s.kata.round.id,
    [a, b] = cutsOf(s.kata.round.rows);
  let r;
  const press = (c) => {
    const { row, cuts } = s.kata.round;
    r = K.cutOnce(s, id, `${row}.${cuts}`, c, T + 9);
    s = r.state;
    return r.news;
  };
  assert.equal(press(a[0]), "right");
  assert.equal(press(a[1]), "row");
  assert.equal(press(b[0]), "right");
  assert.equal(press(b[1]), "done");
  assert.equal(r.bout.isWon, true);
  s = K.startBout(at(1), f, { isSlow: true }, dice, T).state;
  const wrong = "LURD".replace(a[0], "")[0];
  const i2 = s.kata.round.id;
  for (let i = 0; i < 3; i++) {
    r = K.cutOnce(s, i2, "0.0", wrong, T);
    s = r.state;
  }
  assert.equal(r.news, "over");
  assert.deepEqual([r.bout.isWon, r.bout.counts], [false, true]);
  ok("button by button");
}
{
  const kai = { id: "1", name: "Kai" },
    jo = { id: "2", name: "Jo" },
    mi = { id: "3", name: "Mi" };
  const day = T - (T % R.DAY) + R.DAY / 2;
  const s = K.standings(
    [
      { at: day, isWon: false, actor: jo, target: kai },
      { at: day - 1, isWon: true, actor: mi, target: kai },
      { at: day - 3 * R.DAY, isWon: false, actor: mi, target: kai },
      { at: day - 3 * R.DAY, isWon: false, actor: mi, target: jo },
    ],
    day + 1,
  );
  assert.deepEqual(s.held, { 1: 2, 2: 1 });
  assert.deepEqual(s.passed, { 1: 1 });
  assert.deepEqual(s.sweeps, { loser: jo, winner: kai });
  assert.equal(F.sweepsText(s.sweeps, "2"), "You have the broom today, after losing to Kai.");
  assert.equal(F.sweepsText(s.sweeps, "1"), "Jo has the broom today, after losing to you.");
  assert.equal(F.sweepsText(s.sweeps, "3"), "Jo has the broom today, after losing to Kai.");
  assert.equal(K.standings([], T).sweeps, null);
  assert.equal(K.standings([{ at: day - R.DAY, isWon: true, actor: jo, target: kai }], day).sweeps, null);
  console.log(
    "    " +
      F.noteText({ kind: "sparred", isWon: true }) +
      " / " +
      F.noteText({ kind: "sparred", isWon: false }) +
      " / " +
      F.kataRecord({ held: 2, passed: 1 }),
  );
  ok("who holds, who sweeps, and only until tomorrow");
}
console.log("ALL PASSED");
