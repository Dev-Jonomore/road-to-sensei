// Sparring in DMs: the spar card, bouts won, lost and not counting, your own kata, the alert, /spar, and the API's slow and fast bout.
import { api, calls, command, DIR, join, press, sleep, sql } from "../lib.js";
import assert from "node:assert";
const ok = (x) => console.log("  ok " + x);
const src = DIR;
const { MOVES, arrowsOf } = await import(`${src}/shared/kata.js`);
const NAMES = { Ka: "Ka", Bo: "Bo_b", Cy: "Cy", Dee: "Dee" };
const ID = Object.fromEntries(Object.keys(NAMES).map((n, i) => [n, String(870000000000000000n + BigInt(Date.now()) * 1000n + BigInt(i))]));
const K = {};
for (const n in ID) K[n] = await join(ID[n], NAMES[n]);
const teach = (n, moves) => sql("UPDATE players SET more=json_set(more,'$.kata.moves',json(?)), rev=rev+1 WHERE id=?", JSON.stringify(moves), ID[n]);
teach("Ka", ["front_kick", "floor_sweep", "palm", "roundhouse"]);
teach("Bo", ["palm", "roundhouse", "counter", "stomp"]);
teach("Dee", ["kiai"]);
const state = async (n) => (await api("GET", "/api/state", K[n])).state;
const data = (r) => r.json.data,
  text = (r) => {
    const d = data(r);
    return (d.content ?? "") + "\n" + (d.embeds ?? []).map((e) => [e.title, e.description].join("\n")).join("\n");
  };
const show = (r) =>
  console.log(
    [
      text(r),
      parts(r)
        .map((c) => `[${c.label ?? c.placeholder ?? c.emoji?.name}]`)
        .join(" "),
    ]
      .join("\n")
      .replace(/^/gm, "    | "),
  );
const parts = (r) => (data(r).components ?? []).flatMap((x) => x.components),
  ids = (r) => parts(r).map((c) => c.custom_id),
  labels = (r) => parts(r).map((c) => c.label);
const limits = (r) => {
  const rows = data(r).components ?? [];
  assert(rows.length <= 5);
  for (const x of rows) assert(x.components.length >= 1 && x.components.length <= 5, "row");
  const all = ids(r).filter(Boolean);
  assert.equal(new Set(all).size, all.length, "ids twice");
  for (const c of parts(r)) {
    if (c.label) assert(c.label.length <= 80);
    if (c.options) assert(c.options.length >= 1 && c.options.length <= 25);
  }
  for (const e of data(r).embeds ?? []) assert((e.description ?? "").length <= 4096);
};
const P = (id, values, n = "Ka") =>
  press(ID[n], NAMES[n], id, values && { values }).then((r) => {
    assert.equal(r.status, 200, r.text);
    limits(r);
    return r;
  });
const C = (name, options, guild) =>
  command(ID.Ka, "Ka", name, options, { guild }).then((r) => {
    assert.equal(r.status, 200, r.text);
    limits(r);
    return r;
  });
const cutsOf = (row) => row.map(([, c]) => c).join(""),
  other = (cut) => (cut === "L" ? "R" : "L");
const startsWith = (r, prefix) => ids(r).find((id) => id.startsWith(prefix));
const cutId = (r, cut) => ids(r).find((id) => id.startsWith("kata-cut:") && id.endsWith(`.${cut}`));
/** Does every move of the bout that `look` opened. With `lose`, three wrong first cuts instead. */
async function bout(look, who, { lose = false } = {}) {
  let r = look;
  const { rows } = (await state("Ka")).kata.round;
  for (let i = 0; i < rows.length; i++) {
    assert(text(r).includes(`${who}'s kata, move ${i + 1} of ${rows.length}. Look at it`), text(r));
    assert(text(r).includes(MOVES[rows[i][0][0]].name));
    assert(text(r).includes("# " + arrowsOf(cutsOf(rows[i]))));
    const ready = startsWith(r, "kata-ready:");
    r = await P(ready);
    assert(text(r).includes(`${who}'s kata, move ${i + 1} of ${rows.length}. Your turn.`));
    assert(!text(r).includes(MOVES[rows[i][0][0]].name));
    const cuts = cutsOf(rows[i]);
    if (lose) {
      for (let miss = 0; miss < 3; miss++) {
        r = await P(cutId(r, other(cuts[0])));
        if (miss < 2) r = await P(startsWith(r, "kata-ready:"));
      }
      return r;
    }
    for (const cut of cuts) r = await P(cutId(r, cut));
  }
  return r;
}
const alerts = async (n) => {
  await sleep(300);
  return (await calls()).filter((x) => x.path === `/channels/dm-${ID[n]}/messages`).map((x) => x.body);
};

// The kata card
let m = await C("kata");
show(m);
assert.deepEqual(labels(m), ["Start a round", "Your moves", "Back", "Spar", "Your kata", "Flashcards"]);
assert(!text(m).includes("broom"));
m = await P("kata", undefined, "Cy");
assert.deepEqual(labels(m), ["Start a round", "Back", "Spar", "Flashcards"]);
ok("the kata card has Spar, and Your kata once a move is known");

// The spar card
m = await P("spar");
show(m);
let t = text(m);
assert(t.includes("**Bo\\_b**: 3 moves. Nobody has tried it this week."));
assert(t.includes("**Dee**: 1 move. Nobody"));
assert(t.includes("**Cy**: no kata yet."));
assert.deepEqual(ids(m).sort(), [`spar-with:${ID.Bo}`, `spar-with:${ID.Dee}`, "kata"].sort());
for (const move of Object.values(MOVES)) assert(!t.includes(move.name));
assert(!/[←↑→↓]/.test(t));
m = await C("spar");
assert.match(text(m), /Sparring/);
let g = await C("spar", {}, true);
assert.equal(g.json.data.flags, 64);
ok("the spar card: who can be sparred with, and nothing of their kata");

// A bout won, with alerts on
await command(ID.Bo, NAMES.Bo, "alerts", { on: true });
await calls();
const before = (await state("Ka")).progress.martial_arts ?? 0;
m = await P(`spar-with:${ID.Bo}`);
show(m);
assert.equal((await state("Ka")).kata.round.rows.length, 3);
assert.equal((await state("Ka")).kata.round.isSlow, true);
m = await P("spar");
assert(text(m).includes("It held against you today."), "while it's going on");
m = await P(`spar-with:${ID.Bo}`); // starts over, which no longer counts
assert.equal((await state("Ka")).kata.round.counts, false);
sql("UPDATE players SET more=json_set(more,'$.kata.bouts',json(?)), rev=rev+1 WHERE id=?", JSON.stringify({ day: 0, with: {} }), ID.Ka);
m = await bout(await P(`spar-with:${ID.Bo}`), "Bo\\_b");
show(m);
assert(text(m).includes("**You got past Bo\\_b's kata.** That's worth 1h of training."));
assert(text(m).includes("Bo\\_b has the broom today."));
assert.match(text(m), /\n-# Another bout with Bo\\_b today/);
assert.deepEqual(labels(m), ["Again", "Back"]);
assert.deepEqual(ids(m), [`spar-with:${ID.Bo}`, "spar"]);
assert(((await state("Ka")).progress.martial_arts ?? 0) - before > 90);
assert.equal((await state("Ka")).today.rounds.martial_arts, 1);
ok("a bout won, with its worth and who has the broom");
let dm = await alerts("Bo");
assert.equal(dm.length, 1);
console.log(JSON.stringify(dm[0].embeds[0]).replace(/^/, "    | "));
assert.equal(dm[0].embeds[0].title, "Somebody got past your kata");
assert.equal(dm[0].embeds[0].description, "**Ka** got past your kata. So you have the broom today.");
assert.deepEqual(
  dm[0].components[0].components.map((c) => [c.custom_id, c.label]),
  [
    ["kata-own", "See your kata"],
    ["status", "See my training"],
  ],
);
m = await P("kata-own", undefined, "Bo");
assert.match(text(m), /Your kata/);
ok("the alert for a kata somebody got past, and its button");
m = await P("log", undefined, "Bo");
show(m);
assert(text(m).includes("**Ka** got past your kata. So you have the broom today."));
ok("the friend's note");
m = await P("kata");
assert(text(m).includes("Bo\\_b has the broom today, after losing to you."));
m = await P("kata", undefined, "Bo");
assert(text(m).includes("You have the broom today, after losing to Ka."));
ok("the sweeper on the kata card");

// A bout lost
await command(ID.Dee, "Dee", "alerts", { on: true });
await calls();
m = await bout(await P(`spar-with:${ID.Dee}`), "Dee", { lose: true });
show(m);
assert(text(m).includes("**Dee's kata held.**"));
assert(text(m).includes("You have the broom today."));
assert.deepEqual(ids(m), [`spar-with:${ID.Dee}`, "spar"]);
dm = await alerts("Dee");
assert.equal(dm[0].embeds[0].title, "Your kata held");
assert.equal(dm[0].embeds[0].description, "**Ka** ran into your kata, and lost. So they have the broom today.");
ok("a bout lost, and the alert for a kata that held");
m = await P("spar");
show(m);
assert(text(m).includes("**Bo\\_b**: 3 moves. This week it held 0 of 1 times. You got past it today."));
assert(text(m).includes("**Dee**: 1 move. This week it held 1 of 1 times. It held against you today."));
ok("how it went today and this week");

// A second one doesn't count
m = await bout(await P(`spar-with:${ID.Bo}`), "Bo\\_b", { lose: true });
show(m);
assert(text(m).includes("kata held.**"));
assert(!text(m).includes("broom today."));
assert.match(text(m), /leaves no note/);
assert.equal((await alerts("Bo")).length, 0);
assert.equal(sql("SELECT COUNT(*) AS n FROM dojo_log WHERE kind='sparred'")[0].n, 2);
ok("a second bout a day leaves no note and moves no broom");

// No moves, yourself, strangers
assert.match(text(await P(`spar-with:${ID.Cy}`)), /don't know any moves yet, so there's nothing to get past/);
assert.match(text(await P(`spar-with:${ID.Ka}`)), /spar with yourself/);
assert.match(text(await C("spar", { player: ID.Ka })), /That's you/);
assert.match(text(await C("spar", { player: "Nobody" })), /Nobody by that name/);
assert.match(text(await C("spar", { player: "cy" })), /nothing to get past/);
ok("a friend without moves, and yourself");
m = await C("spar", { player: ID.Dee });
assert.match(text(m), /Dee's kata, move 1 of 1\./);
m = await C("spar", { player: "bo_b" }, true);
assert.equal(data(m).flags, 64);
assert.match(text(m), /Bo\\_b's kata, move 1 of 3\./);
ok("/spar player: starts right away, by id or name");

// Your own kata
m = await P("kata-own");
show(m);
t = text(m);
assert.match(t, /newest ones for now/);
assert.match(t, /Nobody sees what's in it until it comes at them\./);
assert.match(t, /of 8 cuts used/);
const menu = () => parts(m).find((c) => c.custom_id === "kata-own-add");
assert.deepEqual(
  menu().options.map((o) => o.value),
  ["roundhouse", "palm", "floor_sweep", "front_kick"],
);
assert.equal(menu().options[0].description, arrowsOf(MOVES.roundhouse.cuts));
assert.equal(parts(m).find((c) => c.custom_id === "kata-own-clear").disabled, true);
m = await P("kata-own-add", ["front_kick"]);
show(m);
assert.deepEqual((await state("Ka")).kata.own, ["front_kick"]);
assert(!text(m).includes("newest ones"));
m = await P("kata-own-add", ["floor_sweep"]);
m = await P("kata-own-add", ["floor_sweep"]);
assert.deepEqual((await state("Ka")).kata.own, ["front_kick", "floor_sweep"]);
assert.match(text(m), /1\. \*\*Front kick\*\*[^]*2\. \*\*Floor sweep\*\*/);
assert.match(text(m), /6 of 8 cuts used/);
assert.deepEqual(
  menu().options.map((o) => o.value),
  ["palm"],
);
ok("adding moves, newest first, only what still fits, and a double press counts once");
assert.match(text(await P("kata-own-add", ["roundhouse"])), /more than fits into your kata/);
assert.match(text(await P("kata-own-add", ["nonsense"])), /don't know one of those moves/);
assert.deepEqual((await state("Ka")).kata.own, ["front_kick", "floor_sweep"]);
ok("too long is refused");
m = await P("kata-own-add", ["palm"]);
assert.equal(menu(), undefined);
assert.match(text(m), /8 of 8 cuts/);
m = await P("kata-own-clear");
assert.deepEqual((await state("Ka")).kata.own, []);
assert.match(text(m), /newest ones for now/);
m = await P("kata-own", undefined, "Cy");
show(m);
assert.match(text(m), /don't know any moves yet/);
assert.deepEqual(labels(m), ["Start over", "Back"]);
ok("start over, and somebody without moves");

// More than twenty friends: a menu
for (let i = 0; i < 22; i++)
  sql(
    `INSERT INTO players (id, kind, name, activity_id, list, activity_since, started_at, settled_at, seen_at, created_at, oil_until, more) SELECT ?, kind, ?, activity_id, list, activity_since, started_at, settled_at, seen_at, created_at, oil_until, more FROM players WHERE id=?`,
    String(880000000000000000n + BigInt(i)),
    `Extra number ${i} with a long name`,
    ID.Bo,
  );
m = await P("spar");
assert.deepEqual(ids(m), ["spar-with", "kata"]);
assert.equal(parts(m)[0].options.length, 24);
m = await P("spar-with", [ID.Dee]);
assert.match(text(m), /Dee's kata, move 1 of 1/);
ok("more than twenty make a menu");

// The API, as docs/API.md says it
let r = await api("POST", "/api/spar", K.Cy, { targetId: ID.Dee });
assert.equal(r.status, 200, JSON.stringify(r));
let round = r.state.kata.round;
assert.equal(round.rows.length, 3);
assert.equal(round.isSlow, false);
await sleep(round.rows.map(cutsOf).join("").length * 350 + 100);
r = await api("POST", "/api/kata/done", K.Cy, { id: round.id, answers: round.rows.map(cutsOf), misses: 0 });
assert.equal(r.round?.bout?.isWon, true, JSON.stringify(r.error));
assert.equal(r.round.bout.counts, true);
r = await api("GET", "/api/players", K.Cy);
assert(r.yours && "sweeps" in r && r.players[0].kata);
ok("the fast bout by the API");
r = await api("POST", "/api/spar", K.Cy, { targetId: ID.Bo, isSlow: true });
round = r.state.kata.round;
await sleep(round.rows.map(cutsOf).join("").length * 90 + 100);
r = await api("POST", "/api/kata/done", K.Cy, { id: round.id, answers: round.rows.map(cutsOf), misses: 0 });
console.log(`    | slow bout of ${round.rows.length} moves by the API: ${r.status} ${r.error?.message ?? r.round.news}`);
console.log("ALL PASSED");
