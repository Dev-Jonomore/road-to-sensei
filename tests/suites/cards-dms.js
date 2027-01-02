// Flashcards on the server and in DMs: a deck out of Quizlet, sharing it, a round button by button, and the same over the API
import { api, command, db, DIR, GUILD, join, press, raw, sleep, sql } from "../lib.js";
import assert from "node:assert";
const C = await import(DIR + "/shared/cards.js");
const { HOUR } = await import(DIR + "/shared/rules.js");
const ok = (t) => console.log("  ok " + t);
const at = BigInt(Date.now()) * 1000n;
const ID = Object.fromEntries(["Ann", "Ben"].map((n, i) => [n, String(890000000000000000n + at + BigInt(i))]));
const K = { Ann: await join(ID.Ann, "Ann"), Ben: await join(ID.Ben, "Ben") };
const data = (r) => r.json.data;
const text = (r) => [data(r).content, ...data(r).embeds.flatMap((e) => [e.title, e.description, e.footer?.text])].filter(Boolean).join("\n");
const escaped = (t) => t.replace(/[!-/:-@[-`{-~]/g, "\\$&"); // as Discord wants it, so a star stays a star
const parts = (r) => data(r).components.flatMap((row) => row.components);
const ids = (r) => parts(r).map((c) => c.custom_id);
const P = async (id, who = "Ann", more) => {
  const r = await press(ID[who], who, id, more);
  assert.equal(r.status, 200);
  return r;
};
const submit = (fields, who = "Ann") => raw({
  type: 5, token: "t", application_id: "1", channel_id: "1", guild_id: GUILD, member: { user: { id: ID[who], username: who, global_name: who }, nick: null, roles: [], permissions: "0" },
  message: { id: "1" },
  data: { custom_id: "deck-add", components: Object.entries(fields).map(([custom_id, value]) => ({ type: 18, component: { type: 4, custom_id, value } })) },
});
const code = (a) => a.error?.code ?? a.code;
const QUIZLET = "mitochondria\tthe powerhouse of the cell\nribosome\tmakes *proteins*\nnucleus\tkeeps the DNA\n\njust a line";

// The tables aren't there yet: the first one who asks makes them
const before = db().prepare("SELECT count(*) n FROM sqlite_master WHERE name IN ('decks', 'deck_progress')").get().n;
sql("DROP TABLE IF EXISTS deck_progress");
sql("DROP TABLE IF EXISTS decks");
let m = await command(ID.Ann, "Ann", "cards");
assert.match(text(m), /\*\*First words of Japanese\*\*, from the dojo: 30 cards, all new\n\nNone of them is yours yet\. Write one card on every line/);
assert.match(text(m), /0 of 5 places on your shelf taken\. Nobody sees your cards/);
assert.deepEqual(ids(m), ["deck", "deck-add", "kata", "status"]);
assert.equal(db().prepare("SELECT count(*) n FROM sqlite_master WHERE name IN ('decks', 'deck_progress')").get().n, 2);
ok(`/cards, empty, and the tables make themselves (the migration had made ${before})`);

m = await P("deck-add");
assert.equal(m.json.type, 9);
m = await submit({ name: "Bio", text: "one\tcard" });
assert.match(text(m), /Three dummies need three different answers/);
m = await submit({ name: "  The   cell ", text: QUIZLET });
assert.match(text(m), /3 cards are on your shelf\. 1 line didn't become one\./);
assert.match(text(m), /\*\*The cell\*\*\n3 cards, all new/);
const [start, turned, , share, drop] = ids(m);
const deckId = start.split(":")[1];
assert.deepEqual([turned, share, drop], [`cards-start:${deckId}.turned`, `deck-share:${deckId}.yes`, `deck-drop:${deckId}`]);
m = await command(ID.Ben, "Ben", "cards");
assert.match(text(m), /None of them is yours yet/);
for (const bad of [`deck:${deckId}`, `cards-start:${deckId}`, `deck-share:${deckId}.yes`, `deck-drop:${deckId}.yes`, "deck:nothing", "deck", "cards-start", "deck-share:first-words.yes", "deck-drop:first-words.yes"]) {
  assert.match(text(await P(bad, "Ben")), /isn't there any more, or nobody shares it with you/, bad);
}
ok("a deck comes in through the form, and it's nobody else's business");

/** Cuts down all that's asked. @param wrong so many wrong ones first */
async function play(first, who = "Ann", wrong = 0) {
  let r = first;
  let misses = 0;
  for (let n = 0; n < 20; n += 1) {
    const { round } = (await api("GET", "/api/state", K[who])).state.cards;
    if (!round) return r;
    const ask = C.askOf(round);
    assert(text(r).includes(escaped(ask.question)), text(r));
    assert.deepEqual(ids(r), [0, 1, 2].map((i) => `cards-cut:${round.id}.${n}.${i}`));
    const isWrong = misses < wrong;
    const button = ids(r)[isWrong ? (ask.right + 1) % 3 : ask.right];
    r = await P(button, who);
    if (isWrong) {
      misses += 1;
      assert(text(r).includes("Not that one."), text(r));
      if (misses === C.CARDS.MISSES) return r;
      const twice = await P(button, who);
      assert.equal(text(twice), text(r));
    }
  }
  return r;
}
m = await play(await P(start), "Ann", 2);
assert.match(text(m), /All of them are down\. Well done\. That's worth 1h of training\./);
m = await P(`deck:${deckId}`);
assert.match(text(m), /3 cards, 2 due again/);
ok("a round: a wrong one is explained and comes again, a button pressed twice counts once, and it's worth an hour");
m = await play(await P(turned), "Ann", 5);
assert.match(text(m), /makes \\\*proteins\\\*|powerhouse|keeps the DNA/, "what's written is shown as it was written");
assert.match(text(m), /That's 5 wrong, so take a break\. What you've learned on the way stays\./);
assert.equal((await api("GET", "/api/state", K.Ann)).state.cards.round, null);
m = await P("cards-cut:nothing.0.1");
assert.match(text(m), /That round is over/);
ok("the other way round, and the fifth wrong one ends it");

m = await P(share);
assert.match(text(m), /Everybody here can train with it now/);
assert(ids(m).includes(`deck-share:${deckId}.no`));
m = await command(ID.Ben, "Ben", "cards");
assert.match(text(m), /\*\*The cell\*\*, from Ann: 3 cards, all new/);
assert.match(text(m), /0 of 5 places/);
m = await P("deck", "Ben", { values: [deckId] });
assert.deepEqual(ids(m), [`cards-start:${deckId}`, `cards-start:${deckId}.turned`, "cards"]);
m = await play(await P(`cards-start:${deckId}`, "Ben"), "Ben");
assert.match(text(m), /All of them are down/);
assert.match(text(await P(`deck-drop:${deckId}.yes`, "Ben")), /isn't there any more/);
assert.match(text(await P(`deck-share:${deckId}.no`, "Ben")), /isn't there any more/);
assert.equal(sql("SELECT count(*) n FROM deck_progress WHERE deck_id = ?", deckId)[0].n, 2);
m = await P("deck", "Ben", { values: ["first-words"] });
assert.deepEqual(ids(m), ["cards-start:first-words", "cards-start:first-words.turned", "cards"]);
m = await play(await P("cards-start:first-words", "Ben"), "Ben");
assert.match(text(m), /All of them are down/);
assert.match(text(await command(ID.Ben, "Ben", "cards")), /from the dojo: 30 cards, 22 new\n/);
assert.match(text(await P("deck:first-words")), /from the dojo\n30 cards, all new/, "everybody learns it on their own");
ok("shared, a friend can train with it, knows their own part of it, and can't change it");

m = await P(`deck-drop:${deckId}`);
assert.match(text(m), /Throw it away, with everything anybody has learned of it\?/);
m = await P(`deck-drop:${deckId}.yes`);
assert.match(text(m), /It's gone\./);
assert.match(text(m), /None of them is yours yet/);
assert.equal(sql("SELECT (SELECT count(*) FROM deck_progress WHERE deck_id <> 'first-words') + (SELECT count(*) FROM decks) n")[0].n, 0);
ok("thrown away, with what everybody knew of it");

// The page's way
const big = Array.from({ length: 300 }, (_, i) => `a fairly long question about the number ${i}\tan answer that says ${i} and then goes on for a while`).join("\n");
let a = await api("POST", "/api/decks", K.Ann, { name: "Numbers", text: big });
assert.equal(a.status, 200, JSON.stringify(a.error));
assert.deepEqual([a.saved.cards, a.saved.skipped, a.fits], [300, 0, 5]);
assert.equal(JSON.stringify(a).includes("fairly long"), false, "the list doesn't carry the cards");
const id = a.saved.id;
a = await api("GET", `/api/decks/text?id=${id}`, K.Ann);
assert.equal(a.text, big);
assert.equal(code(await api("GET", `/api/decks/text?id=${id}`, K.Ben)), "NO_DECK");
a = await api("POST", "/api/cards", K.Ann, { deck: id });
let { round } = a.state.cards;
assert.equal(round.asks.length, 8);
const choices = round.asks.map(({ right }) => right);
assert.equal(code(await api("POST", "/api/cards/done", K.Ann, { id: round.id, choices })), "NOT_A_ROUND", "nobody is that fast");
await sleep(8 * C.CARDS.FASTEST_MS);
for (const bad of ["x", [3], [-1], [0.5], Array(20).fill(0), undefined]) assert.equal((await api("POST", "/api/cards/done", K.Ann, { id: round.id, choices: bad })).status, 400);
a = await api("POST", "/api/cards/done", K.Ann, { id: round.id, choices });
assert.equal(a.round.worthMs, HOUR);
a = await api("GET", "/api/decks", K.Ann);
assert.deepEqual(a.decks.map(({ many, known, due, fresh }) => [many, known, due, fresh]), [[300, 0, 0, 292], [30, 0, 0, 30]]);
ok("over the API: 300 cards, a round of eight, and what it was worth");

const edited = big.split("\n").toReversed().slice(0, 250).join("\n") + "\nsomething new\tnobody knows it";
a = await api("POST", "/api/decks", K.Ann, { id, name: "Numbers", text: edited });
assert.deepEqual([a.saved.id, a.saved.cards, a.decks.length], [id, 251, 2]);
const gone = round.asks.filter(({ question }) => Number(/\d+/.exec(question)[0]) < 50).length;
assert.equal(a.decks[0].fresh, 251 - (8 - gone));
for (let n = 0; n < 4; n += 1) assert.equal((await api("POST", "/api/decks", K.Ann, { name: `More ${n}`, text: QUIZLET })).status, 200);
assert.equal(code(await api("POST", "/api/decks", K.Ann, { name: "One too many", text: QUIZLET })), "DECKS_FULL");
for (const [name, text2, wants] of [["", QUIZLET, "NO_DECK_NAME"], ["x".repeat(61), QUIZLET, "NO_DECK_NAME"], ["Few", "a\tb", "TOO_FEW_CARDS"]]) {
  assert.equal(code(await api("POST", "/api/decks", K.Ann, { name, text: text2 })), wants);
}
assert.equal((await api("POST", "/api/decks", K.Ann, { name: 3, text: QUIZLET })).status, 400);
assert.equal((await api("POST", "/api/decks", K.Ann, { name: "Long", text: "x".repeat(90_000) })).status, 413);
assert.equal((await api("POST", "/api/mind/add", K.Ann, { text: "x".repeat(20_000), isVerse: false })).status, 413);
m = await command(ID.Ann, "Ann", "cards");
assert(!ids(m).includes("deck-add"));
ok("edited, what was known stays known; a full shelf and broken decks say so");

// A deck that's gone in the middle of a round
a = await api("POST", "/api/cards", K.Ann, { deck: id });
round = a.state.cards.round;
await api("POST", "/api/decks/drop", K.Ann, { id });
await sleep(8 * C.CARDS.FASTEST_MS);
a = await api("POST", "/api/cards/done", K.Ann, { id: round.id, choices: round.asks.map(({ right }) => right) });
assert.equal(a.status, 200);
assert.equal(sql("SELECT count(*) n FROM deck_progress WHERE deck_id = ?", id)[0].n, 0);
ok("a deck that's thrown away in the middle of a round leaves nothing behind");
console.log("ALL PASSED");
process.exit(0);
