// Serving tea in DMs, button by button, and the same round over the API
import { api, command, DIR, join, press, sleep, sql } from "../lib.js";
import assert from "node:assert";
const { SERVE, NEIGHBORS, POTS, cupAt, sayingOf } = await import(DIR + "/shared/serve.js");
const ok = (t) => console.log("  ok " + t);
const at = BigInt(Date.now()) * 1000n;
const ID = Object.fromEntries(["Dm", "Page"].map((n, i) => [n, String(870000000000000000n + at + BigInt(i))]));
const K = { Dm: await join(ID.Dm, "Dm"), Page: await join(ID.Page, "Page") };
const data = (r) => r.json.data;
const text = (r) => [data(r).content, ...data(r).embeds.flatMap((e) => [e.title, e.description, e.footer?.text])].filter(Boolean).join("\n");
const parts = (r) => data(r).components.flatMap((row) => row.components);
const ids = (r) => parts(r).map((c) => c.custom_id);
const state = async (n) => await api("GET", "/api/state", K[n]);
const P = async (id) => {
  const r = await press(ID.Dm, "Dm", id);
  assert.equal(r.status, 200);
  return r;
};
const round = async (n = "Dm") => (await state(n)).state.serve.round;

let m = await command(ID.Dm, "Dm", "serve");
assert.match(text(m), /3 rounds count today, whatever you play, each worth 1h\./);
assert.match(text(m), /until level 5 of tea ceremony/);
assert.deepEqual(ids(m), ["serve-start", "shop", "status"]);
m = await command(ID.Dm, "Dm", "serve", {}, { guild: true });
assert.equal(data(m).flags, 64);
await api("POST", "/api/activity", K.Dm, { activityId: "tea_ceremony" });
m = await command(ID.Dm, "Dm", "status");
assert(ids(m).includes("serve"));
m = await command(ID.Dm, "Dm", "shop");
assert(ids(m).includes("serve"));
ok("/serve says how it goes, and the way there is on the cards about tea");

/** Plays one to its end. @param wrong so many wrong cups first */
async function play(wrong = 0) {
  let r = await P("serve-start");
  const { id, trays } = await round();
  assert.equal(trays.length, SERVE.SHORT);
  let misses = 0;
  for (const [t, { orders, turns }] of trays.entries()) {
    for (const order of orders) assert(text(r).includes(`**${NEIGHBORS[order.who].name}:** ${sayingOf(order)}`), text(r));
    assert(text(r).includes(`Table ${t + 1} of ${trays.length}`));
    assert.deepEqual(ids(r), [`serve-pour:${id}`]);
    r = await P(`serve-pour:${id}`);
    for (const [n, turn] of turns.entries()) {
      const { who, tea } = orders[turn];
      assert(text(r).includes(`**${NEIGHBORS[who].name}** holds out a cup.`), text(r));
      assert(text(r).includes(`Cup ${n + 1} of ${turns.length}`));
      for (const order of orders) assert(!text(r).includes(sayingOf(order)), "it's still there to read");
      assert.deepEqual(parts(r).map((c) => c.label.toLowerCase()), [...POTS]);
      while (misses < wrong) {
        const button = ids(r)[(tea + 1) % 3];
        r = await P(button);
        misses += 1;
        if (misses === SERVE.MISSES) return r;
        assert(text(r).includes(`looks into the cup, and then at you. That's ${misses} of 3.`), text(r));
        const twice = await P(button);
        assert.equal(text(twice), text(r));
        assert.equal((await round()).misses, misses);
      }
      const button = ids(r)[tea];
      r = await P(button);
      if (n + 1 < turns.length) assert.match(text(r), /That was it\./);
    }
    if (t + 1 < trays.length) assert.match(text(r), /nobody says a word/);
  }
  return r;
}
const before = (await state("Dm")).state.progress.tea_ceremony ?? 0;
m = await play();
assert.match(text(m), /bow on their way out/);
assert.match(text(m), /That's worth 1h of training/);
assert.deepEqual(ids(m), ["serve-start", "status"]);
let s = await state("Dm");
assert(s.state.progress.tea_ceremony - before > 50);
assert.equal(s.state.serve.round, null);
ok("a round: they say it, it's gone, you pour, and it's worth an hour");
m = await play(2);
assert.match(text(m), /That's worth 1h of training/);
m = await play(3);
assert.match(text(m), /The kettle has gone cold/);
assert.equal((await round()), null);
ok("two wrong cups are fine, a button pressed twice counts once, and the third ends it");
m = await play();
assert.match(text(m), /That's worth/);
m = await play();
assert.match(text(m), /for the beauty of it/);
m = await command(ID.Dm, "Dm", "status");
assert(!ids(m).includes("serve"));
ok("the fourth good one isn't worth anything, and the card doesn't ask for it");
m = await P("serve-pour:nothing");
assert.match(text(m), /That round is over/);
m = await P("serve-cup:nothing.0.0.0.1");
assert.match(text(m), /That round is over/);
for (const bad of ["serve-cup", "serve-cup:", "serve-cup:a.b.c.d.e", "serve-pour"]) assert.match(text(await P(bad)), /That round is over/);
ok("old and broken buttons say so");

// The page's way
await api("POST", "/api/sync", K.Page, { seen: true });
let a = await api("POST", "/api/serve", K.Page, {});
assert.equal(a.status, 200);
let r = a.state.serve.round;
assert.deepEqual(r.trays.map(({ orders }) => orders.length), SERVE.STEPS[0].trays);
const pours = r.trays.map(({ turns }, tray) => turns.map((_, turn) => cupAt(r, tray, turn).tea));
a = await api("POST", "/api/serve/done", K.Page, { id: r.id, pours, misses: 0 });
assert.equal(a.error?.code ?? a.code, "NOT_A_ROUND", "nobody is that fast");
await sleep(1500);
for (const bad of [{ pours: "x", misses: 0 }, { pours: [[9]], misses: 0 }, { pours: [[0, 1, 2, 0, 1]], misses: 0 }, { pours, misses: -1 }, { pours }]) {
  assert.equal((await api("POST", "/api/serve/done", K.Page, { id: r.id, ...bad })).status, 400, JSON.stringify(bad));
}
a = await api("POST", "/api/serve/done", K.Page, { id: r.id, pours: pours.with(0, pours[0].toReversed().map((tea) => (tea + 1) % 3)), misses: 0 });
assert.equal(a.error?.code ?? a.code, "NOT_A_ROUND");
a = await api("POST", "/api/serve/done", K.Page, { id: r.id, pours, misses: 1 });
assert.equal(a.round.worthMs, 3600e3);
assert.equal(JSON.parse(sql("SELECT more FROM players WHERE id = ?", ID.Page)[0].more).serve.round, null);
ok("over the API: too fast, wrong or broken doesn't count, and a good round does");
console.log("ALL PASSED");
process.exit(0);
