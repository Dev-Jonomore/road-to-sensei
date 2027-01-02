// The bamboo, its hot spring and the towel, and the versions.
import { api, BASE as B, command, DIR, join, press, SHOTS, sleep, warp } from "../lib.js";
import { chromium } from "../browser.js";
import assert from "node:assert";
import fs from "node:fs";
const ok = (x) => console.log("  ok " + x);
const src = DIR;
const { OUTSIDE, isInSpring } = await import(`${src}/shared/rules.js`);
const { planGrove } = await import(`${src}/src/scene/pixel/places/grove/maze.js`);
const { PLACES, weekOf } = await import(`${src}/shared/world.js`);
const { VERSION, shortVersion } = await import(`${src}/shared/versions.js`);
const ID = Object.fromEntries(["Wet", "Dry", "Pal"].map((n, i) => [n, String(880000000000000000n + BigInt(Date.now()) * 1000n + BigInt(i))]));
const K = {};
for (const n in ID) K[n] = await join(ID[n], n);
const state = (n) => api("GET", "/api/state", K[n]),
  post = (path, n, body) => api("POST", path, K[n], body),
  near = (a, b, e) => assert(Math.abs(a - b) <= e, `${a} isn't ${b}`);
const text = (r) => {
    const d = r.json.data;
    return (
      (d.content ?? "") + "\n" + (d.embeds ?? []).map((e) => [e.title, e.description, ...(e.fields ?? []).map((f) => f.value)].join("\n")).join("\n")
    );
  },
  parts = (r) => (r.json.data.components ?? []).flatMap((x) => x.components);
const { place, x, y } = OUTSIDE.SPRING,
  spring = { place, x, y };
// The plan and the rules agree, for the next two years
for (let week = 1; week <= 104; week += 1) {
  const { spots } = planGrove(week);
  assert.deepEqual(spots.hot_spring.at, [x, y], `week ${week}`);
  for (const [name, { at }] of Object.entries(spots))
    assert(name === "hot_spring" || !isInSpring({ place, x: at[0], y: at[1] }), `${name} is in the water in week ${week}`);
  for (const name of Object.keys(spots)) assert(PLACES.grove.spots[name], `${name} has no words`);
}
assert.equal(weekOf(Date.UTC(2026, 11, 28)), 1);
assert.equal(weekOf(Date.UTC(2027, 0, 3, 23, 59)), 1);
assert.equal(weekOf(Date.UTC(2027, 0, 4)), 2);
ok("the spring is where the rules say, in every week's maze");
const full = (await state("Wet")).summary.perHour;
await post("/api/outside", "Wet", { outside: { place, x: 448, y: 350 } });
near((await state("Wet")).summary.perHour, full / 2, 1e-9);
let r = await post("/api/outside", "Wet", { outside: spring });
near(r.summary.perHour, full, 1e-9);
assert.equal(r.state.outside.towel, true);
const was = r.state.progress.meditation ?? 0;
r = await post("/api/umbrella", "Dry", { targetId: ID.Wet });
assert.equal(r.error.code, "IN_HOT_WATER");
assert.equal((await state("Dry")).summary.umbrellasLeft, 1);
warp(5);
near((await state("Wet")).state.progress.meditation - was, 5 * full, 2);
r = await post("/api/outside", "Wet", { outside: { place: "street", x: 334, y: 283 } });
assert.equal(r.state.outside.towel, true);
near(r.summary.perHour, full / 2, 1e-9);
await post("/api/umbrella", "Dry", { targetId: ID.Wet });
r = await post("/api/outside", "Wet", { outside: { place: "dojo", x: 200, y: 340 } });
assert(r.state.outside.towel && r.state.outside.umbrella);
r = await post("/api/activity", "Wet", { activityId: "meditation" });
assert.equal(r.state.outside, null);
r = await post("/api/outside", "Wet", { outside: { place: "street", x: 334, y: 283, towel: true } });
assert.deepEqual(r.state.outside, { place: "street", x: 334, y: 283 });
ok("full speed in the water, the towel comes along until he's inside, and nobody can just claim one");
// DMs
let m = await command(ID.Pal, "Pal", "outside", { place: "grove" });
assert.match(text(m), /^\nThe bamboo\n/);
assert.match(text(m), /fireflies come to whoever sits still/);
assert(!/hot spring|flat rock/i.test(text(m) + JSON.stringify(parts(m))));
assert(parts(m).some((c) => c.custom_id === "fireflies"));
m = await press(ID.Pal, "Pal", "fireflies");
assert.match(text(m), /It's dark\.\*\* All you see/);
assert.equal((await state("Pal")).state.outside.x, PLACES.grove.rest[0]);
warp(0.06);
m = await press(ID.Pal, "Pal", "outside");
m = await press(ID.Pal, "Pal", "fireflies");
console.log(text(m).replace(/^/gm, "    | "));
assert.match(text(m), /♨️ You sit in the hot spring/);
assert.match(text(m), /towel on your head/);
assert(!parts(m).some((c) => c.custom_id === "fireflies"));
assert.match(text(await command(ID.Pal, "Pal", "status")), /warm in the hot spring/);
await post("/api/outside", "Dry", { outside: { place, x: 448, y: 350 } });
m = await press(ID.Dry, "Dry", "outside");
assert.match(text(m), /\*\*Pal\*\* \(in the hot spring\)/);
m = await press(ID.Dry, "Dry", "meet", { values: [ID.Pal] });
assert.match(text(m), /Sits in the hot spring/);
assert(!parts(m).some((c) => /^umbrella/.test(c.custom_id)));
m = await press(ID.Dry, "Dry", "fireflies");
assert.match(text(m), /It's dark/);
await press(ID.Dry, "Dry", "inside");
m = await press(ID.Dry, "Dry", "fireflies");
assert.match(text(m), /The bamboo/);
assert.equal((await state("Dry")).state.outside.x, 448);
ok("in DMs: wait, follow the fireflies, and an old button only leads to the way in");
m = await command(ID.Pal, "Pal", "news");
assert.equal(m.json.data.embeds.length, 3);
assert(text(m).includes(`${shortVersion(VERSION)}: `));
assert.equal((await api("GET", "/api/health")).version, VERSION);
assert.equal((await api("GET", "/api/rules")).version, VERSION);
assert.equal(JSON.parse(fs.readFileSync(`${src}/package.json`)).version, VERSION);
ok("the version is the same everywhere");
// The page
const b = await chromium.launch();
const errs = [];
for (const [you, w, h] of [
  ["Wet", 1280, 800],
  ["Dry", 390, 844],
]) {
  await post("/api/outside", you, { outside: { place, x: 292, y: 303 } });
  const c = await b.newContext({ viewport: { width: w, height: h } });
  const open = async () => {
    const p = await c.newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errs.push(e.message));
    p.on("console", (q) => q.type() === "error" && errs.push(q.text().slice(0, 150)));
    await p.goto(`${B}/#key=${K[you]}`);
    await p.waitForSelector(".hud");
    await sleep(600);
    for (let i = 0; i < 2 && (await p.$("dialog[open]")); i++) {
      await p.locator("dialog[open] button").last().click();
      await sleep(250);
    }
    return p;
  };
  const p = await open();
  await p.waitForSelector(".scene.outside[data-place=grove] canvas");
  await sleep(900);
  assert.match(await p.textContent(".here"), /Half as fast/);
  await p.focus("canvas");
  await p.keyboard.down("ArrowLeft");
  await sleep(900);
  await p.keyboard.up("ArrowLeft");
  await sleep(200);
  await p.screenshot({ path: `${SHOTS}/grove-${w}-0.png` });
  assert.match(await p.textContent(".here"), /hot spring/i);
  await p.keyboard.press("e");
  await p.waitForSelector(".here >> text=/because the water is hot/", { timeout: 15000 });
  await sleep(600);
  await p.screenshot({ path: `${SHOTS}/grove-${w}-1.png` });
  let s = (await state(you)).state.outside;
  assert(isInSpring(s) && s.towel, JSON.stringify(s));
  await p.close();
  const q = await open();
  await q.waitForSelector(".here >> text=/because the water is hot/");
  await sleep(900);
  await q.screenshot({ path: `${SHOTS}/grove-${w}-2.png` });
  await q.keyboard.down("ArrowDown");
  await sleep(900);
  await q.keyboard.up("ArrowDown");
  await sleep(500);
  await q.screenshot({ path: `${SHOTS}/grove-${w}-3.png` });
  await q.keyboard.press("m");
  await q.waitForSelector(".extras");
  await q.click(".extras >> text=/New in 1./");
  await q.waitForSelector("dialog[open] >> text=What's new");
  await sleep(300);
  await q.screenshot({ path: `${SHOTS}/news-${w}.png` });
  await c.close();
  console.log("  ok page " + w);
}
assert.deepEqual(errs, []);
await b.close();
ok("no errors on the page");
console.log("ALL PASSED");
