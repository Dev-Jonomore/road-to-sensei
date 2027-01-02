// the rules of meditation, without a server
import assert from "node:assert";
const DIR = new URL("../..", import.meta.url).pathname;
const R = await import(DIR + "/shared/rules.js"),
  M = await import(DIR + "/shared/mind.js"),
  V = await import(DIR + "/shared/verses.js");
const ok = (t) => console.log("  ok " + t);
let n = 7;
const dice = () => {
  n = (n * 1103515245 + 12345) % 2147483648;
  return n / 2147483648;
};
const T = 1.8e12,
  D = R.DAY;
const fresh = (seed = 5) => ({ ...R.createState(T), seed });
const answersOf = (round) => round.passes.map((gaps) => gaps.map(([i, c, many]) => c.findIndex((_, k) => M.isRight(round, [i, c, many], k))));
const play = (s, now, id, misses = 0) => {
  const a = M.startVerse(s, id, {}, dice, now);
  assert(a.ok, a.code);
  const r = a.state.mind.round;
  return { round: r, ...M.finishVerse(a.state, r.id, { answers: answersOf(r), misses }, now + 60e3) };
};
{
  for (const [id, { text, by }] of Object.entries(V.HAIKU)) {
    const words = M.wordsOf(text);
    assert(words.length >= 8 && by && text.split("\n").length === 3, id + words.length);
    assert.equal(
      M.partsOf(text)
        .map((p) => p.gap + p.open + p.word + p.close)
        .join(""),
      text,
    );
  }
  const t = M.tidy('  He said:  "Don\'t\r\n\r\n\r\n\r\n go (yet)" — ok?  ');
  assert.equal(t, 'He said: "Don\'t\n\ngo (yet)" — ok?');
  assert.deepEqual(M.wordsOf(t), ["He", "said", "Don't", "go", "yet", "ok"]);
  assert.equal(
    M.partsOf(t)
      .map((p) => p.gap + p.open + p.word + p.close)
      .join(""),
    t,
  );
  ok("a text is its parts put together, also with quotes and dashes");
}
{
  let s = fresh();
  const text = "For everything there is a season, and a time for every matter under heaven";
  const add = (x) => M.addThought(s, x, dice, T);
  assert.equal(add({ text: "too short", isVerse: true }).code, "NOT_A_VERSE");
  assert.equal(add({ text: "x ".repeat(120), isVerse: false }).ok, true);
  assert.equal(add({ text: "x".repeat(241), isVerse: false }).code, "THOUGHT_TOO_LONG");
  assert.equal(add({ text: "  \n ", isVerse: false }).code, "NO_THOUGHT");
  for (let i = 0; i < 3; i++) s = M.addThought(s, { text, isVerse: true, until: 5 }, dice, T).state;
  assert.equal(s.mind.thoughts[0].until, null);
  assert.equal(add({ text, isVerse: true }).code, "MIND_FULL");
  assert.equal(new Set(s.mind.thoughts.map((t) => t.id)).size, 3);
  const id = s.mind.thoughts[1].id;
  s = play(s, T, id).state;
  assert(s.mind.learned[id]);
  s = M.startVerse(s, id, {}, dice, T).state;
  s = M.forgetThought(s, id, T).state;
  assert.equal(s.mind.round, null, "its round is gone, too");
  assert.equal(s.mind.thoughts.length, 2);
  assert.equal(s.mind.learned[id], undefined);
  ok("three fit in with a white belt, and letting go forgets how far you were");
}
{
  let s = fresh(),
    now = T;
  const first = M.describeMind(s, now);
  assert.equal(first.next.stage, 0);
  const gaps = [];
  let id = first.next.id;
  const days = [];
  for (let i = 0; i < 7; i++) {
    assert.equal(M.describeMind(s, now).next.id, id, "stays with it until it's known");
    const r = play(s, now);
    gaps.push(r.round.passes.map((p) => p.length).join("/"));
    for (const pass of r.round.passes) {
      assert.deepEqual(
        pass.map(([i]) => i),
        pass.map(([i]) => i).toSorted((a, b) => a - b),
      );
      for (const [, c] of pass) {
        assert.equal(c.length, 3);
        assert.equal(new Set(c.map((w) => w.toLowerCase())).size, 3);
      }
    }
    s = r.state;
    now += 3600e3;
  }
  console.log("    gaps in 7 rounds of " + M.wordsOf(V.HAIKU[id].text).length + " words: " + gaps.join("  "));
  let d = M.describeMind(s, now);
  assert.equal(d.haiku.known, 1);
  assert.notEqual(d.next.id, id);
  for (let i = 0; i < 7; i++) {
    const due = s.mind.learned[id].next;
    days.push(Math.round((due - now) / D));
    assert.notEqual(M.nextVerse(s, due - 1).id, id);
    assert.equal(M.nextVerse(s, due).id, id, "comes back when it's due");
    now = due;
    const r = play(s, now);
    assert.equal(r.round.verse, id);
    s = r.state;
  }
  assert.deepEqual(days, [1, 3, 7, 21, 60, 60, 60]);
  const r = play(s, s.mind.learned[id].next, null, 3);
  assert.equal(r.news, "over");
  assert.equal(M.describeMind(r.state, now).haiku.known, 0);
  assert.equal(r.state.mind.learned[id].stage, 6);
  ok("more missing every time, then known, back after 1, 3, 7, 21 and 60 days, and a slip brings it back");
}
{
  let s = fresh();
  const a = M.startVerse(s, null, {}, dice, T).state,
    r = a.mind.round,
    answers = answersOf(r);
  assert.equal(M.finishVerse(a, "nope", { answers, misses: 0 }, T + 9e3).code, "ROUND_IS_OVER");
  assert.equal(M.finishVerse(a, r.id, { answers, misses: 0 }, T + 100).code, "NOT_A_ROUND");
  const bad = structuredClone(answers);
  bad[2][0] = (bad[2][0] + 1) % 3;
  assert.equal(M.finishVerse(a, r.id, { answers: bad, misses: 0 }, T + 9e3).code, "NOT_A_ROUND");
  assert.equal(M.finishVerse(a, r.id, { answers: answers.slice(1), misses: 0 }, T + 9e3).code, "NOT_A_ROUND");
  assert.equal(M.startVerse(s, "t999999", {}, dice, T).code, "NO_VERSE");
  const lost = M.finishVerse(a, r.id, { answers: [], misses: 3 }, T + 9e3);
  assert.equal(lost.news, "over");
  assert.deepEqual(lost.state.mind.learned, {});
  let x = s;
  for (const want of [R.HOUR, R.HOUR, R.HOUR, 0]) {
    const z = play(x, T);
    assert.equal(z.worthMs, want);
    x = z.state;
  }
  const d = M.describeMind(x, T + 60e3);
  assert.equal(d.roundsLeft, 0);
  assert.equal(R.roundsLeft(x, T + 60e3), 0);
  ok("counts three a day, together with martial arts, and nothing odd gets through");
}
{
  let s = {
    ...fresh(),
    mind: {
      thoughts: [{ id: "tabc", text: Array.from({ length: 48 }, (_, i) => "word" + i).join(" "), isVerse: true, since: T, until: null }],
      learned: { tabc: { stage: 5, times: 0, next: 0 } },
      round: null,
    },
  };
  assert.equal(
    M.startVerse(s, "tabc", {}, dice, T)
      .state.mind.round.passes.map((p) => p.length)
      .join(),
    "12,24,48",
  );
  s = M.startVerse(s, "tabc", { isShort: true }, dice, T).state;
  const r = s.mind.round;
  assert.equal(r.passes.length, 1);
  assert.equal(r.passes[0].length, 8);
  assert(r.passes[0].every(([i, c, n], k) => i === k * 6 && n === 6 && c.every((x) => x.split(" ").length === 6)));
  const whole = M.piecesOf(r.text, r.passes[0]);
  assert.equal(whole.length, 8);
  assert.equal(whole.map((p) => p.gap + p.open + p.word + p.close).join(""), r.text);
  const right = answersOf(r)[0];
  let k = 0,
    z;
  const press = (c, step) => {
    const q = s.mind.round;
    z = M.pickWord(s, r.id, step ?? `${q.pass}.${q.gap}.${q.misses}`, c, T + 1e3);
    s = z.state;
    return z.news;
  };
  assert.equal(press((right[0] + 1) % 3), "miss");
  assert.equal(press((right[0] + 1) % 3, "0.0.0"), "again");
  for (k = 0; k < 7; k++) assert.equal(press(right[k]), "right");
  assert.equal(press(right[7]), "done");
  assert.equal(z.worthMs, R.HOUR);
  assert.equal(s.mind.learned.tabc.stage, 6);
  s = M.startVerse(s, null, { isShort: true }, dice, T).state;
  const q = s.mind.round,
    w = (answersOf(q)[0][0] + 1) % 3;
  let o;
  for (let m = 0; m < 3; m++) {
    o = M.pickWord(s, q.id, `0.0.${m}`, w, T);
    s = o.state;
  }
  assert.equal(o.news, "over");
  ok("word by word: eight gaps at most, a double press counts once, the third mistake ends it");
}
{
  let s = fresh();
  s = M.addThought(s, { text: "Exam", isVerse: false, until: T + 2 * D }, dice, T).state;
  s = M.addThought(s, { text: "Call mom", isVerse: false }, dice, T).state;
  let d = M.describeMind(s, T);
  assert.equal(d.drifts.length, 2);
  d = M.describeMind(s, T + 3 * D);
  assert.deepEqual(
    d.drifts.map((t) => t.text),
    ["Call mom"],
  );
  assert.equal(d.thoughts[0].isOver, true);
  assert.equal(M.thoughtAt(d, T).text, "Call mom");
  assert.equal(M.thoughtAt({ drifts: [] }, T), null);
  ok("a reminder drifts by until its day is over");
}
{
  const starts = new Set();
  for (let i = 0; i < 300; i++) starts.add(M.nextVerse(fresh(i * 7919), T).id);
  assert.equal(starts.size, Object.keys(V.HAIKU).length);
  ok("everybody starts with another haiku");
}
{
  const text = "Little drops, (many) of them - \"fill\" the\nbig, old barrel. I know it's true, and I'm glad";
  for (let run = 0; run < 40; run++) {
    let s = {
      ...fresh(run),
      mind: {
        thoughts: [{ id: "tx", text, isVerse: true, since: T, until: null }],
        learned: { tx: { stage: run % 7, times: 0, next: 0 } },
        round: null,
      },
    };
    for (const isShort of [true, false]) {
      const r = M.startVerse(s, "tx", { isShort }, dice, T).state.mind.round;
      for (const gaps of r.passes) {
        const pieces = M.piecesOf(text, gaps);
        assert.equal(pieces.map((p) => p.gap + p.open + p.word + p.close).join(""), text);
        assert.deepEqual(
          pieces.filter((p) => p.n !== undefined).map((p) => p.n),
          gaps.map((_, n) => n),
        );
        for (const [i, c, n] of gaps) {
          const word = M.wordsOf(text)
              .slice(i, i + n)
              .join(" "),
            big = (w) => w[0] !== w[0].toLowerCase();
          assert(c.some((w) => w === word));
          if (!/^I\b/.test(word))
            assert(
              c.every((w) => big(w) === big(word) || /^I\b/.test(w)),
              c.join("|"),
            );
        }
      }
      if (isShort)
        assert(
          r.passes[0].length <= 8 && (run % 7 < 5 || r.passes[0].reduce((n, g) => n + g[2], 0) === M.wordsOf(text).length),
          "all of it is missing in the end, in DMs, too",
        );
    }
  }
  ok("gaps of several words, and capitals give nothing away");
}
console.log("ALL PASSED");
