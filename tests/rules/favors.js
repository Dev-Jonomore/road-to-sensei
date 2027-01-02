// Favors: who asks whom, done well, wrong, twice and too late, the carrot beds, and where to look in Discord.
import assert from "node:assert";
const ROOT = new URL("../..", import.meta.url).pathname;
const R = await import(ROOT + "/shared/rules.js"),
  F = await import(ROOT + "/shared/favors.js"),
  W = await import(ROOT + "/shared/world.js");
const ok = (t) => console.log("  ok " + t);
const M = R.MINUTE,
  H = R.HOUR,
  D = R.DAY;
const T = Date.UTC(2027, 0, 8, 12);
const out = (place = "street", at = T, seed = 5) => R.goOutside({ ...R.createState(at), seed }, W.restIn(place), at);
const d = F.describeFavors;
// the data
for (const [id, f] of Object.entries(F.FAVORS)) {
  assert(W.PLACES[f.at], id);
  assert([f.steps, f.answers, f.harvest].filter(Boolean).length === 1, id);
  for (const {
    at: [p, s],
  } of f.steps ?? [])
    assert(W.PLACES[p]?.spots[s], `${id}: ${p}.${s}`);
  assert(f.minutes > 0 && f.asks && f.late);
}
ok(`${Object.keys(F.FAVORS).length} favors, and every place in them exists`);
// who asks
{
  const sets = new Set();
  for (let seed = 1; seed < 40; seed++) {
    const a = d(out("street", T, seed), T).asking;
    assert(a[0].id === "carrots" && a.length <= 4 && a.length >= 3);
    const two = a.map((x) => `${x.who} ${x.at}`);
    assert.equal(new Set(two).size, two.length);
    sets.add(a.map((x) => x.id).join());
  }
  assert(sets.size > 8, String(sets.size));
  const s = out();
  assert.deepEqual(d(s, T).asking, d(s, T + H).asking);
  assert.notDeepEqual(
    Array.from({ length: 6 }, (_, i) =>
      d(s, T + i * D)
        .asking.map((x) => x.id)
        .join(),
    ).filter((x, i, a) => x !== a[0]).length,
    0,
  );
  ok(`everybody gets others, ${sets.size} kinds of days among 39 players, and the same all day`);
}
const find = (id, at = T) => {
  for (let seed = 1; seed < 500; seed++) {
    const s = out(F.FAVORS[id].at, at, seed);
    if (d(s, at).asking.some((x) => x.id === id)) return s;
  }
  throw new Error(id);
};
// every kind, done well
for (const id of Object.keys(F.FAVORS).filter((x) => x !== "carrots")) {
  let at = T;
  if (F.FAVORS[id].when) while (R.weatherAt(at) !== F.FAVORS[id].when) at += D;
  let s = find(id, at);
  const coins = R.describe(s, at).coins;
  let r = F.takeFavor(s, id, at);
  assert(r.ok && r.news === "took");
  assert.deepEqual(d(r.state, at).asking, []);
  let n = 0;
  while (true) {
    const { open } = d(r.state, at);
    at += 5000;
    const where = [open.place, open.spot].filter(Boolean).join(".");
    r = F.goOnWithFavor(r.state, { step: open.step, where, answer: F.FAVORS[open.id].answers?.[0] }, at);
    assert(r.ok, r.code);
    n++;
    if (r.news === "done") break;
    assert.equal(r.news, "step");
  }
  const { steps = [] } = F.FAVORS[id];
  assert.equal(n, steps.length + (steps.at(-1)?.ends ? 0 : 1), id);
  assert.equal(r.coins, 20);
  assert(Math.abs(R.describe(r.state, at).coins - coins - 20) < 1e-9);
  const e = d(r.state, at);
  assert.equal(e.open, null);
  assert.equal(e.name, 1);
  assert(!e.asking.some((x) => x.id === id));
  assert(r.says, id);
}
ok("each of them, done well: coins, a better name, and it isn't asked again today");
// wrong, twice, late
{
  const s = F.takeFavor(find("soup"), "soup", T).state;
  let r = F.goOnWithFavor(s, { step: 0, where: "street.dark_path" }, T + 1000);
  assert.equal(r.news, "wrong");
  assert.equal(d(r.state, T).open.until, T + 4 * M);
  assert.equal(F.goOnWithFavor(r.state, { step: 1, where: "market" }, T).news, "again");
  r = F.goOnWithFavor(r.state, { step: 0, where: "street.ramen_stand" }, T + 2000);
  assert.equal(r.state.outside.place, "street");
  assert.equal(d(r.state, T).open.carries, "soup");
  const late = T + 4 * M;
  const e = d(r.state, late);
  assert.equal(e.open, null);
  assert.equal(e.missed.id, "soup");
  assert.match(e.missed.says, /hungry/);
  assert.deepEqual(e.sulks, ["uncle"]);
  assert.equal(e.name, 0);
  const l = F.goOnWithFavor(r.state, { step: 1, where: "market" }, late);
  assert.equal(l.news, "late");
  assert(l.says);
  assert.equal(F.goOnWithFavor(l.state, { step: 1, where: "market" }, late).code, "NOBODY_ASKED");
  assert(!d(l.state, late).asking.some((x) => x.id === "soup"));
  ok("the wrong place costs a minute, and too late is too late");
  let t = l.state;
  for (let day = 1; day < 60; day++) {
    const at = T + day * D;
    t = R.goOutside(t, W.restIn("market"), at);
    const a = d(t, at).asking.find((x) => x.who === "uncle");
    if (!a) continue;
    assert(a.isSulky && a.wants === "noodle" && a.coins === 0);
    assert.match(a.asks, /single noodle/);
    let r2 = F.takeFavor(t, a.id, at);
    while (r2.news !== "done") {
      const { open } = d(r2.state, at);
      r2 = F.goOnWithFavor(r2.state, { step: open.step, where: [open.place, open.spot].filter(Boolean).join(".") }, at);
    }
    assert.equal(r2.coins, 0);
    assert.deepEqual(r2.state.favors.sulks, []);
    ok("he sulks until you've made up for it, for nothing");
    break;
  }
}
// answers
{
  const s = F.takeFavor(find("glasses"), "glasses", T).state;
  const r = F.goOnWithFavor(s, { step: 0, where: "street", answer: "In the planter" }, T);
  assert.equal(r.news, "wrong");
  assert.match(r.says, /slowly/);
  assert.equal(F.goOnWithFavor(r.state, { step: 0, where: "street", answer: "On your head" }, T).news, "done");
  let t = s;
  for (let i = 0; i < 5; i++) t = F.goOnWithFavor(t, { step: 0, where: "street", answer: "x" }, T).state;
  assert.equal(d(t, T).open, null);
  assert.equal(d(t, T).missed.id, "glasses");
  ok("something to say, and five wrong answers are too many");
}
// the beds
{
  let n = 0.5;
  const dice = () => n;
  let s = out("fields");
  let r;
  let got = [];
  for (let i = 0; i < 10; i++) {
    r = F.pullBed(s, "bed_1", false, dice, T);
    got.push(r.what);
    s = r.state;
  }
  assert.deepEqual(got, [...Array(9).fill("carrot"), "radish"]);
  assert.equal(F.pullBed(s, "bed_1", false, dice, T).what, null);
  assert.equal(d(s, T).beds.bed_1, 0);
  n = 0;
  assert.equal(F.pullBed(s, "bed_2", false, dice, T).what, "mole");
  assert.equal(F.pullBed(s, "bed_2", true, dice, T).what, "radish");
  assert.equal(F.pullBed(s, "bed_9", false, dice, T).code, "UNKNOWN_BED");
  assert.equal(F.pullBed(out("street"), "bed_1", false, dice, T).code, "NOT_OUT_THERE");
  const gave = F.takeFavor(s, "carrots", T);
  assert.equal(gave.news, "done");
  assert.match(gave.says, /Nine carrots and a radish.*always like that/);
  assert.deepEqual(d(gave.state, T).harvest, { carrot: 0, radish: 0 });
  assert.equal(d(gave.state, T + D).beds.bed_1, 10);
  const few = F.takeFavor({ ...s, favors: { ...s.favors, harvest: { carrot: 3, radish: 0 } } }, "carrots", T);
  assert.equal(few.news, "took");
  const more = F.goOnWithFavor(few.state, { step: 0, where: "fields" }, T);
  assert.equal(more.news, "more");
  assert.match(more.says, /Three\. I asked/);
  assert.deepEqual(d(R.goOutside(s, { place: "fields", x: 3, y: 9 }, T), T).harvest, { carrot: 0, radish: 0 });
  assert.equal(d(R.goOutside(s, W.restIn("street"), T), T).harvest.carrot, 9);
  assert.equal(d(R.setActivity(s, "meditation", T).state ?? s, T).harvest.carrot, 0);
  ok("ten a bed, one of them a radish, and she takes them");
}
// looking in DMs
for (const id of Object.keys(F.FAVORS).filter((x) => F.FAVORS[x].steps && !F.FAVORS[x].when)) {
  let r = F.takeFavor(find(id), id, T);
  for (;;) {
    const { open } = d(r.state, T);
    const three = F.placesToLook(open, r.state.seed);
    assert.equal(three.length, 3);
    assert.equal(new Set(three.map((x) => x.where)).size, 3);
    assert(three.every((x) => x.name));
    const right = [open.place, open.spot].filter(Boolean).join(".");
    assert(three.some((x) => x.where === right));
    assert.deepEqual(three, F.placesToLook(open, r.state.seed));
    r = F.goOnWithFavor(r.state, { step: open.step, where: right }, T);
    if (r.news === "done") break;
  }
}
ok("three places to look at, one of them right");
assert.equal(F.takeFavor(R.createState(T), "carrots", T).code, "NOT_OUT_THERE");
assert.equal(F.takeFavor(out(), "__proto__", T).code, "NOBODY_ASKED");
assert.equal(F.takeFavor(F.takeFavor(out(), "carrots", T).state, "carrots", T).code, "ALREADY_ON_IT");
const old = { ...out(), favors: { ...out().favors, open: { id: "gone", step: 0, since: T, until: T + H } } };
assert.equal(d(old, T).open, null);
ok("refusals, and a favor that was taken out of the game");
console.log("rules favors: all good");
