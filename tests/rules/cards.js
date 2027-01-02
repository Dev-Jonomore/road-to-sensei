// Flashcards, without a server: what a pasted text becomes, which cards come, and what somebody knows afterwards.
import assert from "node:assert";
const DIR = new URL("../..", import.meta.url).pathname;
const R = await import(DIR + "/shared/rules.js"), C = await import(DIR + "/shared/cards.js");
const ok = (t) => console.log("  ok " + t);
const { HOUR: H, DAY: D } = R, { CARDS } = C;
const NOW = R.SEASON.STARTS_AT + 3 * D + 5 * H;
const diceFrom = (seed) => () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const me = () => R.createState(NOW - H);

{
  const quizlet = "mitochondria\tthe powerhouse of the cell\r\nribosome\tmakes proteins, mostly\r\n\r\nnucleus\tkeeps the DNA";
  assert.deepEqual(C.readCards(quizlet), { cards: [["mitochondria", "the powerhouse of the cell"], ["ribosome", "makes proteins, mostly"], ["nucleus", "keeps the DNA"]], skipped: 0 });
  for (const between of [" - ", " – ", " = ", ": ", ";", ",", " | ", " :: "]) {
    assert.deepEqual(C.readCards(["perro", "gato", "pez"].map((q, i) => `${q}${between}${["dog", "cat", "fish"][i]}`).join("\n")).cards.map((c) => c[1]), ["dog", "cat", "fish"], between);
  }
  const messy = C.readCards("one\tuno\nONE\teins\nno answer here\ntwo\tdos\n\tempty\nthree\ttres\n" + "x".repeat(300) + "\ttoo long");
  assert.deepEqual(messy, { cards: [["one", "uno"], ["two", "dos"], ["three", "tres"]], skipped: 4 });
  assert.deepEqual(C.readCards("just a few words\nand some more"), { cards: [], skipped: 2 });
  assert.equal(C.readCards(Array.from({ length: 400 }, (_, i) => `q${i}\ta${i}`).join("\n")).cards.length, CARDS.MOST);
  assert.deepEqual(C.readCards(C.writeCards(messy.cards)).cards, messy.cards);
  ok("Quizlet's tabs, dashes, commas and the rest, and what isn't a card is counted");
}
{
  const deck = (cards) => C.deckRefusal({ name: "Bio", cards });
  assert.equal(deck([["a", "1"], ["b", "2"]]), "TOO_FEW_CARDS");
  assert.equal(deck([["a", "yes"], ["b", "no"], ["c", "Yes"], ["d", "no"]]), "TOO_FEW_CARDS");
  assert.equal(deck([["a", "1"], ["b", "2"], ["c", "3"]]), null);
  assert.equal(C.deckRefusal({ name: "", cards: [["a", "1"], ["b", "2"], ["c", "3"]] }), "NO_DECK_NAME");
  assert.equal(C.decksFit(me()), 5);
  ok("three dummies need three answers");
}
const cards = Array.from({ length: 30 }, (_, i) => [`question ${i}`, `answer ${i}`]);
const deck = { id: "deck1", name: "Thirty", cards };
const start = (learned, seed, options = {}, s = me(), what = deck) => C.startCards(s, what, learned, options, diceFrom(seed), NOW).state;
/** Plays it well, with so many cards wrong the first time. @returns what was cut */
const playOf = (round, wrong = 0) => {
  let at = C.fromTheStart(round);
  const choices = [];
  while (at.queue.length > 0) {
    const ask = C.askOf(at);
    const choice = at.misses < wrong ? (ask.right + 1) % 3 : ask.right;
    choices.push(choice);
    at = C.cutDown(at, choice).round;
    if (at.misses >= CARDS.MISSES) break;
  }
  return choices;
};
{
  for (let seed = 1; seed <= 500; seed += 1) {
    const { asks } = start({}, seed * 7919, { isTurned: seed % 2 === 0 }).cards.round;
    assert.equal(asks.length, 8);
    for (const { question, choices, right, isNew } of asks) {
      assert.equal(new Set(choices).size, 3);
      const [n, m] = [question, choices[right]].map((text) => text.split(" ")[1]);
      assert.equal(n, m);
      assert(isNew);
      assert(question.startsWith(seed % 2 === 0 ? "answer" : "question"));
    }
  }
  const twins = { id: "t", name: "Twins", cards: [["rojo", "red"], ["colorado", "red"], ["verde", "green"], ["azul", "blue"]] };
  for (let seed = 1; seed <= 200; seed += 1) {
    for (const { question, choices, right } of start({}, seed * 31, { isTurned: true }, me(), twins).cards.round.asks) {
      if (question === "red") assert(!(choices.includes("rojo") && choices.includes("colorado")), choices.join());
      assert(twins.cards.some(([q, a]) => a === question && q === choices[right]));
    }
    for (const { choices } of start({}, seed * 31, {}, me(), twins).cards.round.asks) assert.equal(new Set(choices).size, 3);
  }
  ok("one of three is right, both ways round, and never two of them");
}
{
  const key = (i) => C.keyOf(cards[i]);
  // ten are due, the rest is new: four new ones and the four that wait the longest
  const learned = Object.fromEntries(cards.slice(0, 10).map((_, i) => [key(i), [1, NOW - (i + 1) * H]]));
  let asked = new Set(start(learned, 5).cards.round.asks.map((one) => one.key));
  assert.deepEqual([...asked].sort(), [9, 8, 7, 6, 10, 11, 12, 13].map(key).sort());
  // two are due, nothing is new: the two, and what would be back the soonest
  const all = Object.fromEntries(cards.map((_, i) => [key(i), [3, i < 2 ? NOW - H : NOW + i * D]]));
  asked = new Set(start(all, 5).cards.round.asks.map((one) => one.key));
  assert.deepEqual([...asked].sort(), [0, 1, 2, 3, 4, 5, 6, 7].map(key).sort());
  assert.deepEqual(C.progressOf(cards, learned, NOW), { many: 30, known: 0, due: 10, fresh: 20 });
  assert.deepEqual(C.progressOf(cards, all, NOW), { many: 30, known: 30, due: 2, fresh: 0 });
  ok("what's due comes first, with a few new ones");
}
{
  const s = start({}, 9), { round } = s.cards;
  const choices = playOf(round, 2);
  assert.equal(choices.length, 10);
  const end = C.finishCards(s, round.id, choices, {}, NOW + 60e3);
  assert.equal(end.news, "done");
  assert.equal(end.worthMs, R.roundWorthMs(s));
  assert.equal(end.state.cards.round, null);
  assert.equal(end.deck, "deck1");
  assert.deepEqual(Object.values(end.learned).map(([times]) => times).sort(), [0, 0, 1, 1, 1, 1, 1, 1]);
  const missed = Object.entries(end.learned).filter(([, [times]]) => times === 0).map(([one]) => one);
  assert.deepEqual(missed.sort(), round.asks.slice(0, 2).map(({ key }) => key).sort());
  for (const [times, next] of Object.values(end.learned)) assert.equal(next, NOW + 60e3 + CARDS.AGAIN_DAYS[times] * D);
  assert.equal(C.finishCards(s, round.id, choices.slice(0, -1), {}, NOW + 60e3).code, "NOT_A_ROUND");
  assert.equal(C.finishCards(s, round.id, [...choices, 0], {}, NOW + 60e3).code, "NOT_A_ROUND");
  assert.equal(C.finishCards(s, round.id, choices, {}, NOW + 1e3).code, "NOT_A_ROUND");
  assert.equal(C.finishCards(s, "other", choices, {}, NOW + 60e3).code, "ROUND_IS_OVER");
  assert.equal(C.finishCards(s, round.id, choices, {}, NOW + CARDS.KEPT_MS).code, "ROUND_IS_OVER");
  ok("a good round counts, a wrong card begins again, and the right ones are back tomorrow");
}
{
  const s = start({}, 10), { round } = s.cards;
  const choices = playOf(round, 5);
  assert.equal(choices.length, 5);
  const end = C.finishCards(s, round.id, choices, { other: [2, 5] }, NOW + 60e3);
  assert.deepEqual([end.news, end.worthMs, R.roundsLeft(end.state, NOW)], ["over", 0, 3]);
  assert.equal(Object.keys(end.learned).length, 6);
  ok("five wrong ones end it, and what was learned on the way stays");
}
{
  // known for longer and longer
  let learned = {}, now = NOW, s = me();
  const small = { id: "s", name: "Three", cards: cards.slice(0, 3) };
  const waits = [];
  for (let n = 0; n < 7; n += 1) {
    s = C.startCards(s, small, learned, {}, diceFrom(n + 3), now).state;
    const end = C.finishCards(s, s.cards.round.id, playOf(s.cards.round), learned, now + 30e3);
    [s, learned] = [end.state, end.learned];
    waits.push((learned[C.keyOf(cards[0])][1] - now - 30e3) / D);
    now = learned[C.keyOf(cards[0])][1];
  }
  assert.deepEqual(waits, [1, 3, 7, 21, 60, 60, 60]);
  s = C.startCards(s, small, learned, {}, diceFrom(3), now - 5 * D).state;
  const early = C.finishCards(s, s.cards.round.id, playOf(s.cards.round), learned, now - 5 * D + 30e3);
  assert.deepEqual(early.learned, learned);
  ok("1, 3, 7, 21 and then every 60 days, and playing early changes nothing");
}
{
  let s = start({}, 21);
  const { id } = s.cards.round;
  const ask = () => C.askOf(s.cards.round);
  const wrong = (ask().right + 2) % 3;
  let r = C.cutOne(s, id, 0, wrong, {}, NOW + 1e3);
  assert.equal(r.news, "miss");
  s = r.state;
  assert.equal(C.cutOne(s, id, 0, wrong, {}, NOW + 1e3).news, "again");
  for (let n = 1; n < 10 && r.news !== "done"; n += 1) {
    r = C.cutOne(s, id, n, ask().right, {}, NOW + n * 1e3);
    s = r.state;
  }
  assert.equal(r.news, "done");
  assert(r.worthMs > 0);
  assert.equal(Object.keys(r.learned).length, 8);
  ok("one after the other in DMs, and a button pressed twice counts once");
}
console.log("ALL PASSED");
