// Clear nights: as good outside as in your room, and a night that changes at midnight in Japan.
import assert from "node:assert";
const DIR = new URL("../..", import.meta.url).pathname;
const R = await import(DIR + "/shared/rules.js"),
  F = await import(DIR + "/shared/format.js"),
  W = await import(DIR + "/shared/weather.js");
const ok = (t) => console.log("  ok " + t);
const H = R.HOUR;
const old = ["rain", "snow", "snow", "snow"];
const jst = (y, m, d, h = 0) => Date.UTC(y, m, d, h) - 9 * H;
const week = Array.from({ length: 12 }, (_, i) => R.weatherAt(jst(2027, 0, 1 + i, 12)));
console.log("   ", week.join(" "));
assert.deepEqual(week.slice(0, 6), [...old, "clear", "rain"]);
ok("the same weather as before");
const sit = (at, more = {}) => ({ ...R.createState(at), outside: { place: "street", x: 100, y: 300, ...more } });
const B = R.PROGRESSION.BASE_PER_HOUR;
{
  const s = sit(jst(2027, 0, 5, 1));
  const e = R.settle(s, jst(2027, 0, 5, 5));
  assert(Math.abs(e.progress.meditation - 4 * B) < 1e-6);
  assert.equal(R.describe(e, e.settledAt).perHour, B);
  assert.match(F.outsideText(R.describe(e, e.settledAt), e.settledAt), /sky is clear/);
  ok("a clear night is as fast as his room");
}
{
  const s = sit(jst(2027, 0, 4, 22));
  const e = R.settle(s, jst(2027, 0, 6, 2));
  const want = B * (2 * 0.5 + 24 + 2 * 0.5);
  assert(Math.abs(e.progress.meditation - want) < 1e-6, `${e.progress.meditation} ${want}`);
  let t = s;
  for (let at = s.settledAt; at < e.settledAt; at += 37 * R.MINUTE) t = R.settle(t, at);
  t = R.settle(t, e.settledAt);
  assert(Math.abs(t.progress.meditation - want) < 1e-6);
  ok("from snow to a clear night to rain: each hour counts as it was, in one go or in many");
}
{
  const at = jst(2027, 0, 5, 20),
    s = sit(at, { umbrella: { by: "1", until: at + 8 * H } });
  const e = R.settle(s, at + 12 * H);
  assert(Math.abs(e.progress.meditation - B * (8 + 4 * 0.5)) < 1e-6);
  ok("an umbrella that was left on a clear night helps once it rains");
  assert.equal(R.comfortOf(s, at), "umbrella");
}
{
  const inside = R.settle(R.createState(jst(2027, 0, 4, 1)), jst(2027, 0, 7));
  assert(inside.progress.meditation > 0);
  const y = R.settle(sit(jst(2027, 0, 1)), jst(2027, 11, 1));
  assert(y.settledAt === jst(2027, 11, 1));
  const all = { rain: 0, snow: 0, clear: 0 };
  for (let d = 0; d < 365; d++) all[R.weatherAt(jst(2027, 0, 1 + d))]++;
  console.log("   ", JSON.stringify(all));
  ok("a whole year in one go");
}
assert.match(F.giftText(jst(2027, 0, 5, 3)), /clear night/);
assert.match(F.giftText(jst(2027, 0, 3, 3)), /as fast as in a room, for 8h/);
assert(W.wordsAt(jst(2027, 0, 5, 3)).emoji === "🌙");
ok("the words");
console.log("ALL PASSED");
