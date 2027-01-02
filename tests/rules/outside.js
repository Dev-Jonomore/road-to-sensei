// Sitting outside: half as much in the rain, the oil waits, and after three days he goes home.
import assert from "node:assert";
const R = new URL("../..", import.meta.url).pathname;
const r = await import(`${R}/shared/rules.js`);
const w = await import(`${R}/shared/world.js`);
const H = r.HOUR,
  D = 24 * H,
  T = Date.UTC(2027, 0, 5, 15); // the season has begun, and it rains in Japan until T + 24 hours
const at = w.restIn("market");
const near = (a, b, e = 1e-6) => assert(Math.abs(a - b) < e, `${a} is not ${b}`);
const B = r.PROGRESSION.BASE_PER_HOUR;
const sum = (s) => Object.values(s.progress).reduce((a, b) => a + b, 0);
let s = r.createState(T);
// 1. five hours outside: half speed, as meditation, and the oil waits
let o = r.goOutside(r.setActivity(s, "tea_ceremony", T).state, at, T);
let a = r.settle(o, T + 5 * H);
near(a.progress.meditation, 2.5 * B);
assert.equal(a.progress.tea_ceremony ?? 0, 0);
near(r.oilLeft(a, T + 5 * H), 12 * H);
assert.equal(a.shop.guests, 0);
assert.deepEqual(a.outside, at);
// 2. one long settle equals many short ones
let b = o;
for (let t = T; t <= T + 100 * H; t += 37 * 60000) b = r.settle(b, t);
b = r.settle(b, T + 100 * H);
const c = r.settle(o, T + 100 * H);
near(sum(b), sum(c), 1e-3);
assert.equal(b.outside, null);
assert.deepEqual(b.list, c.list);
assert.equal(b.oilUntil, c.oilUntil);
// 3. after three days he goes home and runs his shop, with the oil that waited
const home = r.settle(o, T + 3 * D + H);
assert.equal(home.outside, null);
assert.equal(home.list[0], "tea_ceremony");
near(home.progress.tea_ceremony, B);
near(home.shop.guests, r.SHOP.UPGRADES.cup[0].has * r.SHOP.GUESTS_PER_CUP);
near(r.oilLeft(home, T + 3 * D + H), 11 * H);
// 4. going in starts the activity, and keeps the rest of the list
const ins = r.setActivity(a, r.workBehind("dojo", a), T + 5 * H).state;
assert.equal(ins.outside, null);
assert.equal(ins.list[0], "meditation");
assert.deepEqual(ins.list, ["meditation", "tea_ceremony"]);
assert.equal(r.workBehind("tea_house", a), "tea_ceremony");
// 5. outside is never better than inside, whatever the oil
for (const oil of [0, 1, 5, 12])
  for (const h of [1, 6, 20]) {
    const base = { ...s, oilUntil: T + oil * H };
    const i = r.settle(r.setActivity(base, "meditation", T).state, T + h * H);
    const x = r.settle(r.goOutside(base, at, T), T + h * H);
    assert(sum(i) >= sum(x) - 1e-6);
    near(r.oilLeft(x, T + h * H), oil * H);
  }
// 6. replay: out, in, out again; older ones are skipped, repeating changes nothing
const now = T + 10 * H;
const ch = [
  { outside: at, agoMs: 9 * H },
  { activityId: "martial_arts", agoMs: 6 * H },
  { outside: { place: "dojo", x: 10, y: 10 }, agoMs: 2 * H },
];
const p = r.replayChanges(s, ch, now);
near(p.progress.meditation, B * (1 + 1.5 + 1));
near(p.progress.martial_arts, 4 * B);
assert.equal(p.outside.place, "dojo");
assert.deepEqual(r.replayChanges(p, ch, now), p);
near(r.oilLeft(p, now), (12 - 1 - 4) * H);
const q = r.replayChanges(r.setActivity(s, "meditation", T + 9.5 * H).state, [{ outside: at, agoMs: H }], now);
assert.equal(q.outside, null, "an older change won");
// 7. coming by keeps him outside and starts the three days again; the list can be changed out there
let v = r.checkIn(o, T + 2 * D);
v = r.settle(v, T + 4 * D);
assert(v.outside);
const l = r.setList(v, ["martial_arts", "meditation"], T + 4 * D).state;
assert(l.outside);
assert.equal(r.describe(l, T + 4 * D).list[0].startsAt, T + 7 * D);
const d = r.describe(v, T + 4 * D);
assert.equal(d.activityId, "meditation");
near(d.perHour, B / 2);
assert.equal(d.outside.place, "market");
near(d.oil.leftMs, 12 * H);
// 8. no leaves: still fine
const dry = { ...r.setActivity(s, "tea_ceremony", T).state };
dry.shop = { ...dry.shop, leavesUsed: 1e9 };
const e = r.settle(r.goOutside(dry, at, T), T + 20 * D);
assert.equal(e.outside, null);
assert(r.isAsleep(e));
// three days outside: rain, a clear one and snow, so 12 + 24 + 12 hours
near(e.progress.meditation, 48 * B + 12 * B + ((r.ACTIVITIES.meditation.limitMs / H - 12) * B) / 2, 1e-3);
// 9. friends pour and drain while he's out
const dr = r.drain(r.createState(T), r.settle(o, T + H), T + H);
near(r.oilLeft(dr.them, T + H), 10 * H);
const later = r.settle(dr.them, T + 3 * H);
near(r.oilLeft(later, T + 3 * H), 10 * H);
assert(
  w.isOutside(at) &&
    !w.isOutside({ place: "moon", x: 1, y: 1 }) &&
    !w.isOutside(null) &&
    !w.isOutside({ place: "dojo", x: 1.5, y: 1 }) &&
    !w.isOutside({ place: "dojo", x: 480, y: 1 }) &&
    !w.isOutside({ place: "toString", x: 1, y: 1 }),
);
// 10. in front of the dojo he trains, and on the stairs, on the path into the bamboo and on the quiet rock he meditates
const spotOf = async (name) => (await import(`${R}/src/scene/pixel/places/dojo/places.js`)).PLACES.spots[name].at;
const does = (x, y, place = "dojo") => r.activityAt({ place, x, y });
for (const name of ["yard", "dummy_1", "dummy_2", "dummy_3", "sword_rack", "name_board", "well", "bench", "lookout"]) assert.equal(does(...await spotOf(name)), "martial_arts", name);
for (const name of ["steps_down", "grove_path", "quiet_rock"]) assert.equal(does(...await spotOf(name)), "meditation", name);
assert.equal(does(255, 430), "meditation", "on the stairs");
assert.equal(does(255, 345, "street"), "meditation", "only up there");
assert(r.isInYard(w.restIn("dojo")), "whoever comes from Discord trains, too");
const y = r.goOutside(s, w.restIn("dojo"), T);
const up = r.settle(y, T + 5 * H);
near(up.progress.martial_arts, 2.5 * B);
assert.equal(up.progress.meditation ?? 0, 0);
near(r.oilLeft(up, T + 5 * H), 12 * H);
assert.equal(r.describe(up, T + 5 * H).activityId, "martial_arts");
const down = r.settle(r.goOutside(up, { place: "dojo", x: 255, y: 430 }, T + 5 * H), T + 7 * H);
near(down.progress.martial_arts, 2.5 * B);
near(down.progress.meditation, B);
const umb = r.settle({ ...y, outside: { ...y.outside, umbrella: { by: "1", until: T + 2 * H } } }, T + 4 * H);
near(umb.progress.martial_arts, (2 + 1) * B);
console.log("rules outside: all good");
