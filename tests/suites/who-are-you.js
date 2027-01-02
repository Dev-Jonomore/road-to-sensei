// Who are you: server, bot, names, and the door on the page.
import { api, BASE as B, command, DIR, join, press, SHOTS, sleep, sql, warp } from "../lib.js";
import { chromium, AXE } from "../browser.js";
import assert from "node:assert";
const ok = (x) => console.log("  ok " + x);
const src = DIR;
const { SKINS } = await import(`${src}/shared/skins.js`);
const ID = Object.fromEntries(
  ["Aki", "Ben", "Cho", "Dai", "Emi", "Fey"].map((n, i) => [n, String(870000000000000000n + BigInt(Date.now()) * 1000n + BigInt(i))]),
);
const K = {};
for (const n in ID) K[n] = await join(ID[n], n, null);
const state = (n) => api("GET", "/api/state", K[n]),
  post = (path, n, body) => api("POST", path, K[n], body);
const text = (r) => {
    const d = r.json.data;
    return (
      (d.content ?? "") + "\n" + (d.embeds ?? []).map((e) => [e.title, e.description, ...(e.fields ?? []).map((f) => f.value)].join("\n")).join("\n")
    );
  },
  parts = (r) => (r.json.data.components ?? []).flatMap((x) => x.components);
// API
let r = await state("Aki");
assert.equal(r.summary.skin, null);
for (const skin of [undefined, null, "", "sensei", "__proto__", "constructor", 3, ["robot"], {}])
  assert.equal((await post("/api/skin", "Aki", { skin })).status, 400, String(skin));
assert.equal((await api("POST", "/api/skin", "nope", { skin: "robot" })).status, 401);
const perHour = r.summary.perHour;
const many = await Promise.all(["robot", "cat", "ninja"].map((skin) => post("/api/skin", "Aki", { skin })));
assert.equal(many.filter((x) => x.status === 200).length, 1);
assert(many.filter((x) => x.status === 409).every((x) => x.error.code === "ALREADY_SOMEBODY"));
r = await state("Aki");
assert(["robot", "cat", "ninja"].includes(r.summary.skin));
assert.equal(r.summary.perHour, perHour);
const aki = r.summary.skin;
r = await post("/api/sync", "Aki", { changes: [{ activityId: "martial_arts", secondsAgo: 0 }], skin: "cook" });
assert.equal(r.summary.skin, aki);
ok("once and for all, one of the eight, and it changes no number");
await post("/api/skin", "Ben", { skin: "robot" });
const seen = (await api("GET", "/api/players", K.Cho)).players;
assert.equal(seen.find((p) => p.id === ID.Ben).skin, "robot");
assert.equal(seen.find((p) => p.id === ID.Ben).rank, "spare parts");
assert.equal(seen.find((p) => p.id === ID.Dai).skin, "student");
assert.equal(seen.find((p) => p.id === ID.Dai).rank, "Minarai");
ok("friends see who it is");
// A new belt, in his own words
{
  const R = await import(DIR + "/shared/rules.js"),
    road = R.roadOf({ season: R.seasonOf(Date.now()) });
  await post("/api/sync", "Ben", { seen: true });
  if (road.top > 50)
    sql(
      "INSERT INTO activity_progress (player_id, activity_id, progress, seen_progress) VALUES (?1, 'tea_ceremony', ?2, 0) ON CONFLICT DO UPDATE SET progress = ?2",
      ID.Ben,
      R.progressForLevel(road.belts[1].level) - 300,
    );
}
warp(11);
await post("/api/fill", "Ben", {});
for (let i = 0; i < 3; i++) {
  warp(11);
  await post("/api/sync", "Ben", { seen: true });
  await post("/api/fill", "Ben", {});
}
r = await state("Ben");
assert.notEqual(r.summary.belt, "white");
const row = sql("SELECT detail FROM dojo_log WHERE kind='ranked_up' AND actor_id=? ORDER BY id LIMIT 1", ID.Ben)[0];
assert.equal(JSON.parse(row.detail).skin, "robot");
let m = await command(ID.Ben, "Ben", "status");
assert.match(text(m), /Ben · flicker, level/);
assert.match(text(m), /they call you flicker\./);
assert.match(text(m), /new name: night light\./);
assert.match(m.json.data.embeds[0].thumbnail.url, /\/art\/who\/robot-yellow\.png$/);
assert(!parts(m).some((c) => c.custom_id === "who"));
const pic = await fetch(m.json.data.embeds[0].thumbnail.url.replace(/^https?:\/\/[^/]+/, B));
assert.equal(pic.headers.get("content-type"), "image/png");
ok("a belt brings his own next name, and the card has his portrait");
// The bot
m = await command(ID.Cho, "Cho", "status");
assert.match(text(m), /Cho · [A-Z]\w+, level/);
assert(parts(m).some((c) => c.custom_id === "who"));
m = await press(ID.Cho, "Cho", "intro:7");
assert(parts(m).some((c) => c.custom_id === "who" && c.label === "Go in"));
m = await press(ID.Cho, "Cho", "who");
assert.match(text(m), /The student/);
const menu = parts(m).find((c) => c.custom_id === "who");
assert.equal(menu.options.length, 8);
m = await press(ID.Cho, "Cho", "who", { values: ["knitter"] });
console.log(text(m).replace(/^/gm, "    | "));
assert.match(text(m), /Grandma\n/);
assert.match(m.json.data.embeds[0].thumbnail.url, /knitter-\w+/);
const yes = parts(m).find((c) => c.label === "That's me");
m = await press(ID.Cho, "Cho", yes.custom_id);
assert.match(text(m), /You're Grandma\./);
assert.match(text(m), /they'll still call you grandma\./);
m = await press(ID.Cho, "Cho", "that-is-me:cat");
assert.match(text(m), /already said who you are/);
m = await command(ID.Cho, "Cho", "who");
assert.match(text(m), /^\nYou're Grandma\./);
assert(!parts(m).some((c) => c.custom_id === "who"));
m = await press(ID.Cho, "Cho", "who", { values: ["robot"] });
assert.match(text(m), /You're Grandma/);
m = await press(ID.Cho, "Cho", "intro:7");
assert(parts(m).some((c) => c.label === "Look around"));
m = await press(ID.Dai, "Dai", "that-is-me:nobody");
assert.match(text(m), /must be one of/);
assert.equal((await state("Dai")).summary.skin, null);
m = await command(ID.Dai, "Dai", "who", {}, { guild: true });
assert.equal(m.json.data.flags, 64);
ok("in DMs: the door after the story, the menu, that's me, and never again");
for (const [id, { names }] of Object.entries(SKINS))
  for (const belt of ["white", "yellow", "orange", "green", "blue", "purple", "brown", "black"]) {
    const x = await fetch(`${B}/art/who/${id}-${belt}.png`, { method: "HEAD" });
    assert.equal(x.headers.get("content-type"), "image/png", `${id} ${belt}`);
    assert.equal(names.length, 9);
  }
ok("a portrait for everybody at every belt");
// The page
const b = await chromium.launch();
const errs = [];
const open = async (who, w, h, more = {}, before) => {
  const x = await b.newContext({ viewport: { width: w, height: h }, bypassCSP: true, ...more });
  await before?.(x);
  const p = await x.newPage();
  p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => errs.push(`${who}: ${e.message}`));
  p.on("console", (q) => q.type() === "error" && !/409/.test(q.text()) && errs.push(`${who}: ${q.text().slice(0, 150)}`));
  await p.goto(`${B}/#key=${K[who]}`);
  return p;
};
const axe = async (p) => {
  await p.addScriptTag({ path: AXE });
  return p.evaluate(async () =>
    (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] })).violations.map(
      (v) => v.id + " " + v.nodes[0].html.slice(0, 120),
    ),
  );
};
await post("/api/outside", "Ben", { outside: { place: "dojo", x: 330, y: 344 } });
await Promise.all([
  (async () => {
    // somebody new, on a phone: story, door, welcome
    const p = await open("Emi", 390, 844);
    await p.click("text=Skip it");
    await p.waitForSelector(".arrival");
    await sleep(900);
    await p.screenshot({ path: `${SHOTS}/who-390-0.png` });
    assert.deepEqual(await axe(p), []);
    await p.click(".arrival-turn[data-side=right]");
    await p.click(".arrival-turn[data-side=right]");
    await p.waitForSelector(".arrival-name >> text=The robot");
    await sleep(1500);
    await p.screenshot({ path: `${SHOTS}/who-390-1.png` });
    const boxes = await p.evaluate(() =>
      [".arrival-name", ".arrival-foot p", ".arrival .primary"].map((q) => {
        const r = document.querySelector(q).getBoundingClientRect();
        return [r.left, r.top, r.right, r.bottom].map(Math.round);
      }),
    );
    for (const [l, t, rr, bb] of boxes) assert(l >= 0 && t >= 0 && rr <= 390 && bb <= 844, JSON.stringify(boxes));
    await p.click("text=That's me");
    await p.waitForSelector("text=Step inside", { timeout: 9000 });
    assert.equal((await state("Emi")).summary.skin, "robot");
    await p.click("text=Step inside");
    await sleep(900);
    assert.match(await p.textContent(".sign-you"), /(Spare parts|Flicker), level/);
    await p.screenshot({ path: `${SHOTS}/who-390-2.png` });
    await p.reload();
    await p.waitForSelector(".hud");
    await sleep(900);
    assert.equal(await p.$(".arrival"), null);
    await p.context().close();
    console.log("  ok new on a phone");
  })(),
  (async () => {
    // somebody who was here before: asked once per visit, not now, then from the menu, with the keyboard
    await post("/api/sync", "Dai", { seen: true });
    const p = await open("Dai", 1280, 800, {}, (x) => x.addInitScript(() => localStorage.setItem("sensei.intro", "seen")));
    await p.waitForSelector(".arrival");
    await p.keyboard.press("Escape");
    await p.waitForSelector(".arrival", { state: "detached" });
    assert.equal((await state("Dai")).summary.skin, null);
    await p.keyboard.press("m");
    await p.click(".extras >> text=Who are you?");
    await p.waitForSelector(".arrival");
    await sleep(600);
    for (let i = 0; i < 6; i++) await p.keyboard.press("ArrowRight");
    await p.waitForSelector(".arrival-name >> text=The cat");
    await sleep(1400);
    await p.screenshot({ path: `${SHOTS}/who-1280-0.png` });
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("ArrowRight");
    await p.waitForSelector(".arrival-name >> text=The student");
    await p.keyboard.press("ArrowLeft");
    await p.keyboard.press("ArrowLeft");
    await p.click("text=That's me");
    await sleep(500);
    await p.screenshot({ path: `${SHOTS}/who-1280-1.png` });
    await p.waitForSelector(".arrival", { state: "detached" });
    assert.equal((await state("Dai")).summary.skin, "cat");
    await p.keyboard.press("Escape");
    await sleep(1300);
    await p.screenshot({ path: `${SHOTS}/who-1280-2.png` });
    await p.keyboard.press("o");
    await p.waitForSelector(".scene.outside canvas");
    await sleep(1400);
    await p.screenshot({ path: `${SHOTS}/who-1280-3.png` });
    const ctx = p.context();
    await p.close();
    await sleep(300);
    await post("/api/fill", "Dai", {});
    await post("/api/activity", "Dai", { activityId: "tea_ceremony" });
    const q = await ctx.newPage();
    q.on("pageerror", (e) => errs.push("tea: " + e.message));
    await q.goto(`${B}/#key=${K.Dai}`);
    await q.waitForSelector(".scene.tea canvas");
    await sleep(2500);
    await q.screenshot({ path: `${SHOTS}/who-1280-4.png` });
    await ctx.close();
    console.log("  ok not now, then the cat");
  })(),
  (async () => {
    // the server says no, and without pictures
    const p = await open("Fey", 1000, 420, { reducedMotion: "reduce" }, (x) => x.route(/arrive-.*\.js/, (q) => q.abort()));
    await p.click("text=Skip it");
    await p.waitForSelector(".arrival");
    await sleep(500);
    await p.screenshot({ path: `${SHOTS}/who-1000.png` });
    let no = true;
    await p.route("**/api/skin", (q) => (no ? q.abort() : q.continue()));
    await p.click("text=That's me");
    await sleep(700);
    assert(await p.$(".arrival .primary:not(:disabled)"));
    assert.match(await p.textContent(".arrival .problem"), /can't be reached/);
    no = false;
    await p.click("text=That's me");
    await p.waitForSelector("text=Step inside");
    assert.equal((await state("Fey")).summary.skin, "student");
    await p.context().close();
    console.log("  ok without the picture, and after an error");
  })(),
]);
const real = errs.filter((e) => !/Fey: .*(Failed to load|ERR_FAILED|didn't load)/.test(e));
assert.deepEqual(real, []);
await b.close();
ok("no errors on the page");
console.log("ALL PASSED");
