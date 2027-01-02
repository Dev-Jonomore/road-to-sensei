// The umbrella and the things on your head: rules, API, bot and page.
import { api, BASE as B, calls, command, join, press, SHOTS, sleep, warp } from "../lib.js";
import { chromium, AXE } from "../browser.js";
import assert from "node:assert";
const ok = (x) => console.log("  ok " + x);
const ID = Object.fromEntries(
  ["Sit", "Kind", "Mean", "Late"].map((n, i) => [n, String(890000000000000000n + BigInt(Date.now()) * 1000n + BigInt(i))]),
);
const K = {};
for (const n in ID) K[n] = await join(ID[n], n);
const state = (n) => api("GET", "/api/state", K[n]);
const near = (a, b, e) => assert(Math.abs(a - b) <= e, `${a} isn't ${b}`);
const post = (path, n, body) => api("POST", path, K[n], body);
const text = (r) => {
  const d = r.json.data;
  return (
    (d.content ?? "") + "\n" + (d.embeds ?? []).map((e) => [e.title, e.description, ...(e.fields ?? []).map((f) => f.value)].join("\n")).join("\n")
  );
};
const parts = (r) => (r.json.data.components ?? []).flatMap((x) => x.components);
const place = { place: "market", x: 300, y: 420 };
// Refusals
let r = await post("/api/umbrella", "Kind", { targetId: ID.Sit });
assert.equal(r.status, 409);
assert.equal(r.error.code, "THEY_ARE_INSIDE");
r = await post("/api/head", "Kind", { targetId: ID.Sit, what: "radish" });
assert.equal(r.error.code, "THEY_ARE_INSIDE");
await post("/api/outside", "Sit", { outside: place });
for (const what of [undefined, null, "sword", "__proto__", "toString", 5, ["radish"]])
  assert.equal((await post("/api/head", "Kind", { targetId: ID.Sit, what })).status, 400, String(what));
for (const path of ["/api/umbrella", "/api/head"]) {
  assert.equal((await post(path, "Sit", { targetId: ID.Sit, what: "radish" })).status, 400);
  assert.equal((await post(path, "Kind", { targetId: "123456789012345678", what: "radish" })).status, 404);
  assert.equal((await api("POST", path, "nope", { targetId: ID.Sit, what: "radish" })).status, 401);
}
ok("nobody inside, nothing that isn't on the list, not yourself, not without a key");
// The umbrella: 8 hours at full speed, then half
const full = (await state("Kind")).summary.perHour,
  lamp = (await state("Sit")).state.oilUntil;
r = await post("/api/umbrella", "Kind", { targetId: ID.Sit, message: "stay dry" });
assert.equal(r.status, 200);
assert.equal(r.summary.umbrellasLeft, 0);
near((await state("Sit")).summary.perHour, full, 1e-9);
r = await post("/api/umbrella", "Mean", { targetId: ID.Sit });
assert.equal(r.error.code, "ALREADY_DRY");
await post("/api/outside", "Late", { outside: place });
r = await post("/api/umbrella", "Kind", { targetId: ID.Late });
assert.equal(r.error.code, "UMBRELLA_IS_OUT");
assert(r.error.retryAt > Date.now());
assert.equal((await state("Mean")).summary.umbrellasLeft, 1);
ok("one umbrella a day, one over each head, and nobody loses theirs over a refusal");
const was = (await state("Sit")).state.progress.meditation ?? 0;
warp(12);
r = await state("Sit");
near(r.state.progress.meditation - was, 8 * full + (4 * full) / 2, 2);
near(r.summary.perHour, full / 2, 1e-9);
near(r.state.oilUntil - r.serverTime, lamp - Date.now(), 20000);
ok("eight hours at full speed, four at half, and the oil at home is untouched");
warp(12);
r = await state("Kind");
assert.equal(r.summary.umbrellasLeft, 1);
await post("/api/umbrella", "Kind", { targetId: ID.Sit });
await post("/api/outside", "Sit", { outside: { place: "dojo", x: 200, y: 340 } });
r = await state("Sit");
near(r.summary.perHour, full, 1e-9);
assert(r.state.outside.umbrella);
await post("/api/activity", "Sit", { activityId: "meditation" });
await post("/api/outside", "Sit", { outside: place });
r = await state("Sit");
assert(!r.state.outside.umbrella);
near(r.summary.perHour, full / 2, 1e-9);
ok("the umbrella comes along on a walk, and goes back once he's been inside");
// Heads
const before = (await state("Sit")).state.progress.meditation;
for (const [n, what] of [
  ["Kind", "radish"],
  ["Mean", "cat"],
])
  assert.equal((await post("/api/head", n, { targetId: ID.Sit, what, message: n })).status, 200);
r = await post("/api/head", "Mean", { targetId: ID.Sit, what: "bowl" });
assert.equal(r.error.code, "ALREADY_ON_HEAD");
r = await state("Sit");
assert.deepEqual(r.state.outside.head, [
  { what: "radish", by: ID.Kind },
  { what: "cat", by: ID.Mean },
]);
near(r.summary.perHour, full / 2, 1e-9);
assert(r.state.progress.meditation >= before);
const seen = (await api("GET", "/api/players", K.Late)).players.find((p) => p.id === ID.Sit);
assert.deepEqual(
  seen.outside.head.map((h) => h.what),
  ["radish", "cat"],
);
ok("they stack in order, one each, and cost nothing");
const both = await Promise.all(["leaf", "towel", "sardine"].map((what) => post("/api/head", "Late", { targetId: ID.Sit, what })));
assert.equal(both.filter((x) => x.status === 200).length, 1);
assert.equal((await state("Sit")).state.outside.head.length, 3);
ok("three at the same moment: only one lands");
r = await post("/api/sync", "Sit", { changes: [{ outside: place, secondsAgo: 9999 }] });
assert.equal(r.state.outside.head.length, 3);
r = await post("/api/outside", "Sit", { outside: { ...place, x: 302, head: [{ what: "cat", by: "1" }], umbrella: { until: 9e15 } } });
assert.deepEqual(r.state.outside, { ...place, x: 302 });
ok("all of it falls off when he gets up, and nobody can send an umbrella for himself");
const notes = (await api("GET", "/api/log", K.Sit)).entries;
assert(notes.some((e) => e.kind === "umbrella" && e.message === "stay dry") && notes.some((e) => e.kind === "head" && e.what === "radish"));
assert((await state("Sit")).recap.lamp.some((e) => e.kind === "head"));
ok("there's a note about each, and it's in the recap");
// The bot
await command(ID.Sit, "Sit", "alerts", { on: true });
await calls();
let m = await command(ID.Mean, "Mean", "outside", { place: "market" });
let menu = parts(m).find((c) => c.custom_id === "meet");
assert(menu.options.some((o) => o.label === "Sit"));
m = await press(ID.Mean, "Mean", "meet", { values: [ID.Sit] });
console.log(text(m).replace(/^/gm, "    | "));
assert.match(text(m), /Sits (?:in the rain|in the snow|under the stars) and meditates, half as fast/);
const lend = parts(m).find((c) => c.custom_id === `umbrella:${ID.Sit}`);
assert(lend);
const put = parts(m).find((c) => c.custom_id === "head");
assert.equal(put.options.length, 7);
m = await press(ID.Mean, "Mean", lend.custom_id);
assert.match(text(m), /(?:☂️|🧶|🌂) \*\*Mean\*\* (?:left an umbrella (?:over|at)|put a blanket around) \*\*Sit\*\*'s (?:head|shoulders|side)/);
assert.match(text(m), /Sits (?:under|beside) a friend's (?:umbrella|blanket)/);
assert(!parts(m).some((c) => c.custom_id === lend.custom_id));
m = await press(ID.Mean, "Mean", "head", { values: [put.options[0].value] });
assert.match(text(m), /🎩 \*\*Mean\*\* put a radish on \*\*Sit\*\*'s head\./);
assert.match(text(m), /One of those is yours/);
assert(!parts(m).some((c) => c.custom_id === "head"));
m = await press(ID.Mean, "Mean", "outside");
assert.match(text(m), /\*\*Sit\*\* \((?:under an umbrella|under a blanket|with an umbrella, just in case), a radish on the head\)/);
await sleep(300);
const dms = (await calls()).filter((c) => c.path === `/channels/dm-${ID.Sit}/messages`).map((c) => c.body.embeds[0]);
assert.deepEqual(
  dms.map((d) => d.title.replace(/You're warm all of a sudden|There's an umbrella beside you/, "You're dry all of a sudden")),
  ["You're dry all of a sudden", "There's something on your head"],
);
ok("in DMs: over to somebody, the umbrella, the radish, and they hear about it");
m = await command(ID.Sit, "Sit", "outside");
assert.match(text(m), /On your head: a radish\. It falls off/);
assert.match(text(m), /(?:keeps you dry|keeps you warm|lies beside you) for another 8h/);
m = await command(ID.Sit, "Sit", "status");
assert.match(text(m), /dry under an umbrella|warm under a blanket|with an umbrella, just in case/);
m = await command(ID.Kind, "Kind", "head", { player: ID.Sit, thing: "cat", message: "meow" }, { guild: true });
assert.match(text(m), /put the cat on \*\*Sit\*\*'s head\.\n> meow/);
assert.equal(m.json.data.flags, undefined);
m = await command(ID.Kind, "Kind", "umbrella", { player: ID.Sit });
assert.match(text(m), /keeps them (?:dry|warm) already|They have one already/);
m = await press(ID.Kind, "Kind", "head", { values: ["nonsense"] });
assert.match(text(m), /must be one of/);
await press(ID.Sit, "Sit", "inside");
m = await press(ID.Kind, "Kind", "meet", { values: [ID.Sit] });
assert.match(text(m), /has gone inside/);
assert(!parts(m).some((c) => c.custom_id === "head"));
ok("/umbrella and /head, also in the server, where everybody sees it");
// The page
warp(25);
for (const n of ["Sit", "Kind", "Mean", "Late"]) await post("/api/sync", n, { seen: true });
const b = await chromium.launch();
const errs = [];
await Promise.all(
  [
    ["Sit", "Kind", 1280, 800, "dojo", 300, 330],
    ["Mean", "Late", 390, 844, "market", 316, 420],
  ].map(async ([you, pal, w, h, where, X, Y]) => {
    const open = async (who) => {
      const x = await b.newContext({ viewport: { width: w, height: h }, bypassCSP: true });
      const p = await x.newPage();
      p.setDefaultTimeout(9000);
      p.on("pageerror", (e) => errs.push(e.message));
      p.on("console", (q) => q.type() === "error" && errs.push(q.text().slice(0, 150)));
      await p.goto(`${B}/#key=${K[who]}`);
      await p.waitForSelector(".hud");
      await sleep(600);
      for (let i = 0; i < 2 && (await p.$("dialog[open]")); i++) {
        await p.locator("dialog[open] button").last().click();
        await sleep(250);
      }
      return p;
    };
    await post("/api/outside", pal, { outside: { place: where, x: X, y: Y } });
    await post("/api/outside", you, { outside: { place: where, x: X - 34, y: Y + 6 } });
    const p = await open(you);
    await p.waitForSelector(".scene.outside canvas");
    await sleep(900);
    const name = p.locator(".tea-name", { hasText: pal });
    const box = await name.boundingBox();
    await p.mouse.click(box.x + box.width / 2, box.y + box.height + 30);
    await p.waitForSelector(".card .friend");
    assert.equal(await p.textContent("#friend-title"), pal);
    await sleep(400);
    await p.screenshot({ path: `${SHOTS}/friend-${w}-0.png` });
    await p.addScriptTag({ path: AXE });
    const bad = await p.evaluate(async () =>
      (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] })).violations.map(
        (v) => v.id + " " + v.nodes[0].html.slice(0, 120),
      ),
    );
    assert.deepEqual(bad, []);
    await p.click(".friend >> text=/Leave your (umbrella|blanket)/");
    await p.waitForSelector(`.friend >> text=/${where === "dojo" ? "Trains" : "Sits"} (under|beside) a friend's (umbrella|blanket) for another 8h/`);
    await p.click('.friend [aria-label="a soup bowl"]');
    await p.waitForSelector(".card", { state: "detached" });
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${SHOTS}/friend-${w}-2.png` });
    const again = await name.boundingBox();
    await p.mouse.click(again.x + again.width / 2, again.y + again.height + 34);
    await p.waitForSelector(".friend >> text=/You've put a soup bowl on their head/");
    await sleep(400);
    await p.screenshot({ path: `${SHOTS}/friend-${w}-1.png` });
    const s = (await state(pal)).state.outside;
    assert.equal(s.head[0].what, "bowl");
    assert(s.umbrella.until > Date.now());
    await p.keyboard.press("Escape");
    await p.context().close();
    // And the one it was done to
    await post("/api/outside", you, { outside: { place: "street", x: 10, y: 400 } });
    const other = { Sit: "Mean", Mean: "Sit" }[you];
    await post("/api/head", other, { targetId: ID[pal], what: "cat" });
    await post("/api/sync", pal, { seen: true });
    const q = await open(pal);
    await sleep(900);
    assert.match(await q.textContent(".here"), /On your head: a soup bowl and the cat\. As fast as in your room/);
    await q.screenshot({ path: `${SHOTS}/pal-${w}-0.png` });
    assert.equal((await state(pal)).state.outside.head.length, 2, "opening the page shook it off");
    await q.mouse.click(w / 2 + 90, h / 2 + 60);
    await sleep(650);
    await q.screenshot({ path: `${SHOTS}/pal-${w}-1.png` });
    await sleep(900);
    await q.screenshot({ path: `${SHOTS}/pal-${w}-2.png` });
    await q.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await sleep(600);
    const t = (await state(pal)).state.outside;
    assert(!t.head, JSON.stringify(t));
    assert(t.umbrella, "the umbrella should have come along");
    await q.context().close();
    console.log("  ok page " + w);
  }),
);
assert.deepEqual(errs, []);
await b.close();
ok("no errors on the page");
console.log("ALL PASSED");
