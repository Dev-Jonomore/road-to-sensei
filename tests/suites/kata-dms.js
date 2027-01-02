// Kata in DMs: a whole round by buttons, three a day, choosing a move, and the API routes.
import { api, command, DIR, join, press, sleep, sql, warp } from "../lib.js";
import assert from "node:assert";
const ok = (x) => console.log("  ok " + x);
const src = DIR;
const { MOVES, arrowsOf } = await import(`${src}/shared/kata.js`);
const ID = Object.fromEntries(["Ka", "Bo"].map((n, i) => [n, String(870000000000000000n + BigInt(Date.now()) * 1000n + BigInt(i))]));
const K = {};
for (const n in ID) K[n] = await join(ID[n], n);
const state = (n) => api("GET", "/api/state", K[n]),
  post = (path, n, body) => api("POST", path, K[n], body);
const data = (r) => r.json.data,
  text = (r) => {
    const d = data(r);
    return (d.content ?? "") + "\n" + (d.embeds ?? []).map((e) => [e.title, e.description].join("\n")).join("\n");
  };
const parts = (r) => (data(r).components ?? []).flatMap((x) => x.components),
  ids = (r) => parts(r).map((c) => c.custom_id),
  labels = (r) => parts(r).map((c) => c.label);
const limits = (r) => {
  const rows = data(r).components ?? [];
  assert(rows.length <= 5);
  for (const x of rows) assert(x.components.length <= 5, "row too long");
  const all = ids(r);
  assert.equal(new Set(all).size, all.length, "ids twice");
  for (const id of all) assert(id.length <= 100);
  for (const e of data(r).embeds ?? []) assert((e.description ?? "").length <= 4096);
};
const P = (id, values) =>
  press(ID.Ka, "Ka", id, values && { values }).then((r) => {
    assert.equal(r.status, 200, r.text);
    limits(r);
    return r;
  });
const round = async () => (await state("Ka")).state.kata.round,
  wanted = (row) => row.map(([, c]) => c).join("");
const startsWith = (r, prefix) => ids(r).find((id) => id.startsWith(prefix));
const cutId = (r, cut) => ids(r).find((id) => id.startsWith("kata-cut:") && id.endsWith(`.${cut}`));
const other = (cut) => (cut === "L" ? "R" : "L");
/** The row isn't in the message while it's your turn, beyond what's been done. */
const hidden = (r, now) => {
  const cuts = wanted(now.rows[now.row]),
    d = data(r).embeds[0].description;
  const line = d.split("\n").find((l) => l.startsWith("# "));
  assert.equal(line, "# " + [...cuts].map((c, i) => (i < now.cuts ? arrowsOf(c) : "▫️")).join(" "));
  assert.equal((d.match(/[←↑→↓]/g) ?? []).length, now.cuts);
  for (const id of ids(r)) assert.match(id, /^kata-cut:[0-9a-z]{6}\.\d\.\d+\.\d\.[LURD]$/);
  assert(!JSON.stringify(data(r)).includes(cuts));
  for (const [m] of now.rows[now.row]) if (m) assert(!d.includes(MOVES[m].name));
};

/** Looks at the row and does it. Returns the message after the last cut. */
async function playRow(look) {
  const ready = startsWith(look, "kata-ready:");
  assert(ready, text(look));
  let r = await P(ready);
  let now = await round();
  hidden(r, now);
  assert.deepEqual(
    parts(r).map((c) => c.emoji.name),
    ["⬅️", "⬆️", "⬇️", "➡️"],
  );
  const cuts = wanted(now.rows[now.row]);
  for (let i = 0; i < cuts.length; i++) {
    r = await P(cutId(r, cuts[i]));
    if (i < cuts.length - 1) {
      now = await round();
      assert.equal(now.cuts, i + 1);
      hidden(r, now);
    }
  }
  return r;
}
async function playRound(start = "kata-start") {
  let r = await P(start);
  for (let i = 0; i < 3; i++) {
    assert.match(text(r), new RegExp(`Row ${i + 1} of 3\\. Look at it`));
    r = await playRow(r);
    if (i < 2) assert.match(text(r), /Right\. Next one\./);
  }
  return r;
}

// The command and the card
let m = await command(ID.Ka, "Ka", "kata");
limits(m);
console.log(text(m).replace(/^/gm, "    | "));
assert.match(text(m), /^\nKata\n/);
assert.match(text(m), /3 rounds count today, whatever you play, each worth 1h/);
assert.match(text(m), /don't know any moves yet\. The next one to choose comes at level 5/);
assert.deepEqual(labels(m), ["Start a round", "Back", "Spar", "Flashcards"]);
let g = await command(ID.Ka, "Ka", "kata", {}, { guild: true });
assert.equal(g.json.data.flags, 64);
m = await command(ID.Ka, "Ka", "status");
limits(m);
assert(!ids(m).includes("kata"), "not doing martial arts");
m = await P("train:martial_arts");
assert(ids(m).includes("kata"));
assert.equal(parts(m).find((c) => c.custom_id === "kata").emoji.name, "🥋");
m = await P("kata");
assert.match(text(m), /Kata/);
m = await P("status");
ok("/kata, the card, and the button on the status card");

// A miss, a double press, the third mistake
m = await P("kata-start");
let now = await round();
console.log(text(m).replace(/^/gm, "    | "));
assert.match(text(m), /Row 1 of 3\. Look at it, then press the button\./);
assert(text(m).includes("# " + arrowsOf(wanted(now.rows[0]))));
assert.deepEqual(labels(m), ["I've got it"]);
const look = startsWith(m, "kata-ready:");
m = await P(look);
console.log(text(m).replace(/^/gm, "    | "));
let cuts = wanted(now.rows[0]);
const first = cutId(m, cuts[0]);
m = await P(first);
const again = await P(first);
assert.equal((await round()).cuts, 1);
assert.deepEqual(data(again), data(m));
hidden(again, await round());
ok("a button pressed twice counts once, and the row stays hidden");
const wrong = cutId(m, other(cuts[1]));
m = await P(wrong);
assert.match(text(m), /Not quite\. That's 1 of 3 mistakes\./);
assert.match(text(m), /Row 1 of 3\. Look/);
const twice = await P(wrong);
assert.deepEqual(data(twice), data(m));
assert.equal((await round()).misses, 1);
// A miss on the very first cut: the step is the same as before it, and still it counts once
m = await P(look);
const early = cutId(m, other(cuts[0]));
m = await P(early);
const early2 = await P(early);
assert.equal((await round()).misses, 2);
assert.match(text(m), /2 of 3 mistakes/);
assert.deepEqual(data(early2), data(m));
ok("a miss goes back to the row, and counts once when pressed twice, on the first cut too");
m = await P(look);
m = await P(cutId(m, other(cuts[0])));
assert.match(text(m), /Three mistakes, so that round is over\. It costs nothing\./);
assert.deepEqual(labels(m), ["Once more", "Back"]);
let after = (await state("Ka")).state;
assert.equal(after.kata.round, null);
assert(!after.today.rounds.martial_arts);
ok("the third mistake ends it, and costs nothing");
m = await P(look);
assert.match(text(m), /That round is over/);
m = await P(early);
assert.match(text(m), /That round is over/);
m = await P("kata-cut:zzzzzz.0.0.0.L");
assert.match(text(m), /That round is over/);
ok("old buttons are refused");

// Another round replaces the open one
m = await P("kata-start");
const old = startsWith(m, "kata-ready:");
m = await P("kata-start");
const fresh = startsWith(m, "kata-ready:");
assert.notEqual(old, fresh);
assert.match(text(await P(old)), /That round is over/);

// Good rounds, three a day
const art = async () => (await state("Ka")).state.progress.martial_arts ?? 0;
let was = await art();
const worth = (await state("Ka")).summary.perHour;
m = await playRound("kata-start");
console.log(text(m).replace(/^/gm, "    | "));
assert.match(text(m), /Well done\. That's worth 1h of training\./);
assert((await art()) - was > 90, `${await art()} ${was} ${worth}`);
assert.equal((await state("Ka")).state.today.rounds.martial_arts, 1);
assert.equal((await state("Ka")).state.kata.round, null);
ok("a good round adds progress");
m = await P("kata");
assert.match(text(m), /2 more rounds count today/);
await playRound();
m = await P("kata");
assert.match(text(m), /1 more round counts today/);
await playRound();
m = await P("kata");
console.log(text(m).replace(/^/gm, "    | "));
assert.match(text(m), /Today's three are done\. More are just for fun, until <t:\d+:R>/);
m = await P("status");
assert(!ids(m).includes("kata"));
was = await art();
m = await playRound();
assert.match(text(m), /already counted, so this one was for the beauty of it/);
assert((await art()) - was < 5);
ok("three a day count, more are for fun");
warp(24);
m = await P("kata");
assert.match(text(m), /3 rounds count today/);
m = await P("status");
assert(ids(m).includes("kata"));
ok("the next day they count again");
m = await P("kata-start");
const stale = startsWith(m, "kata-ready:");
sql("UPDATE players SET more=json_set(more,'$.kata.round.at',json_extract(more,'$.kata.round.at')-3700000) WHERE id=?", ID.Ka);
assert.match(text(await P(stale)), /That round is over/);
ok("a round is kept for an hour");

// Choosing a move
sql(
  "INSERT INTO activity_progress (player_id, activity_id, progress, seen_progress) VALUES (?,?,?,?) ON CONFLICT (player_id, activity_id) DO UPDATE SET progress=excluded.progress, seen_progress=excluded.seen_progress",
  ID.Ka,
  "tea_ceremony",
  4000,
  4000,
);
assert((await state("Ka")).summary.level >= 5);
await P("train:meditation");
m = await P("status");
assert(ids(m).includes("kata"), "a move to choose");
m = await P("kata");
assert.match(text(m), /new one to choose/);
assert.deepEqual(labels(m), ["Start a round", "Choose a new move", "Back", "Spar", "Flashcards"]);
m = await P("kata-choose");
console.log(text(m).replace(/^/gm, "    | "));
const offer = ids(m).filter((id) => id.startsWith("kata-learn:"));
assert.equal(offer.length, 3);
for (const id of offer) {
  const move = MOVES[id.split(":")[1]];
  assert(text(m).includes(move.says) && text(m).includes(arrowsOf(move.cuts)));
}
m = await P("kata");
assert.deepEqual(ids(await P("kata-choose")).slice(0, 3), offer);
const chosen = offer[0].split(":")[1];
m = await P(offer[0]);
console.log(text(m).replace(/^/gm, "    | "));
assert(text(m).includes(`You know **${MOVES[chosen].name}** now.`));
assert.match(text(m), /You know 1 move\./);
assert.deepEqual(labels(m), ["Start a round", "Your moves", "Back", "Spar", "Your kata", "Flashcards"]);
assert.match(text(await P(offer[1])), /can't choose that one now/);
assert.match(text(await P("kata-learn:nonsense")), /can't choose that one now/);
m = await P("kata-choose");
assert.match(text(m), /You know 1 move/);
m = await P("kata-moves");
console.log(text(m).replace(/^/gm, "    | "));
assert(text(m).includes(MOVES[chosen].says));
assert.deepEqual(ids(m), ["kata"]);
ok("choosing a move, and the list of them");
m = await P("kata-start");
now = await round();
assert(now.rows[0].some(([id]) => id === chosen));
assert(text(m).includes(MOVES[chosen].name));
console.log(text(m).replace(/^/gm, "    | "));
m = await playRow(m);
ok("the new one turns up in the next round");
sql("UPDATE players SET more=json_set(more,'$.kata.moves',json(?)) WHERE id=?", JSON.stringify(Object.keys(MOVES)), ID.Ka);
m = await P("kata-moves");
for (const { name } of Object.values(MOVES)) assert(text(m).includes(name), name);
assert(text(m).length <= 4096 + 20);
const some = Object.keys(MOVES).slice(-25);
sql("UPDATE players SET more=json_set(more,'$.kata.moves',json(?)) WHERE id=?", JSON.stringify(some), ID.Ka);
m = await P("kata-moves");
for (const id of some) assert(text(m).includes(MOVES[id].name) && text(m).includes(MOVES[id].says), id);
ok(`all ${Object.keys(MOVES).length} moves fit on the card, and 25 with what people say`);

// The API
let r = await post("/api/kata", "Bo", {});
assert.equal(r.status, 200);
const play = r.state.kata.round,
  answers = play.rows.map(wanted),
  done = (body) => post("/api/kata/done", "Bo", body);
for (const bad of [
  {},
  { id: play.id },
  { id: play.id, answers, misses: -1 },
  { id: play.id, answers, misses: 1.5 },
  { id: play.id, answers: "LUR", misses: 0 },
  { id: play.id, answers: ["X"], misses: 0 },
  { id: play.id, answers: [...answers, "L", "L", "L"], misses: 0 },
  { id: play.id, answers, misses: "0" },
])
  assert.equal((await done(bad)).status, 400, JSON.stringify(bad));
assert.equal((await done({ id: "nope00", answers, misses: 0 })).error.code, "ROUND_IS_OVER");
assert.equal((await done({ id: play.id, answers, misses: 0 })).error.code, "NOT_A_ROUND");
await sleep(answers.join("").length * 90 + 100);
assert.equal((await done({ id: play.id, answers: [...answers].reverse(), misses: 0 })).error.code, "NOT_A_ROUND");
r = await done({ id: play.id, answers, misses: 0 });
assert.equal(r.status, 200);
assert.equal(r.round.news, "done");
assert(r.round.worthMs >= 3600000 && r.round.worthMs % 300000 === 0);
assert.equal((await done({ id: play.id, answers, misses: 0 })).error.code, "ROUND_IS_OVER");
r = await post("/api/kata", "Bo");
r = await done({ id: r.state.kata.round.id, answers: [], misses: 3 });
assert.equal(r.round.news, "over");
assert.equal(r.round.worthMs, 0);
for (const body of [{}, { move: "nonsense" }, { move: "__proto__" }, { move: "palm" }])
  assert.equal((await post("/api/kata/move", "Bo", body)).error.code, "NOT_OFFERED", JSON.stringify(body));
assert.equal((await post("/api/kata", "Bo", { seen: "yes" })).status, 400);
for (const path of ["/api/kata", "/api/kata/done", "/api/kata/move"]) assert.equal((await api("POST", path, "nope", {})).status, 401);
ok("the routes, with good and bad input");
console.log("ALL PASSED");
