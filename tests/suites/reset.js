// The reset, on a server and with a page open: everybody begins again, and it feels like the first evening. run.js moves noon to a moment after the start.
import { api, BASE as B, command, DIR, join, press, SHOTS, sleep, sql, warp } from "../lib.js";
import { chromium } from "../browser.js";
import assert from "node:assert";
const R = await import(DIR + "/shared/rules.js");
const NOON = R.SEASON.STARTS_AT;
const ok = (t) => console.log("  ok " + t);
const S = SHOTS;
const at = BigInt(Date.now()) * 1000n;
const ID = Object.fromEntries(["Open", "Away", "Dm", "Late", "Pal", "Btn"].map((n, i) => [n, String(860000000000000000n + at + BigInt(i))]));
const K = {};
for (const n of ["Open", "Away", "Dm", "Pal", "Btn"]) K[n] = await join(ID[n], n);
const text = (r) => {
  const d = r.json.data;
  return [d.content, ...d.embeds.flatMap((e) => [e.title, e.description, ...(e.fields ?? []).map((f) => f.name + "\n" + f.value)])].join("\n");
};
for (const n of ["Open", "Away", "Dm", "Pal", "Btn"]) {
  await api("POST", "/api/activity", K[n], { activityId: "tea_ceremony" });
  await api("POST", "/api/sync", K[n], { seen: true });
}
warp(70);
for (const n of ["Open", "Away", "Dm", "Pal", "Btn"]) await api("POST", "/api/sync", K[n], { seen: true });
assert.equal((await api("POST", "/api/pour", K.Pal, { targetId: ID.Open, message: "before noon" })).status, 200);
assert.equal((await api("GET", "/api/log", K.Open)).entries.length, 1);
await api("POST", "/api/mind/add", K.Away, { text: "one two three four", isVerse: true });
const b4 = await api("GET", "/api/state", K.Away);
assert(b4.summary.level > 5 && b4.summary.coins > 10, `${b4.summary.level} ${b4.summary.coins}`);
assert(Date.now() < NOON - 12000, "too late already");
let r = await command(ID.Dm, "Dm", "status");
assert.match(text(r), /This is still the rehearsal\. Everybody begins again at level 1 on <t:\d+:F>/);
ok(`before: level ${b4.summary.level}, ${Math.floor(b4.summary.coins)} coins, and the card says what's coming`);
const errs = [];
const b = await chromium.launch(),
  c = await b.newContext({ viewport: { width: 1300, height: 800 } }),
  p = await c.newPage();
p.on("pageerror", (e) => errs.push(e.message));
await p.goto(`${B}/#key=${K.Open}`);
await p.waitForSelector(".hud");
await sleep(500);
for (let i = 0; i < 3 && (await p.$("dialog[open]")); i++) {
  await p.locator("dialog[open] button").last().click();
  await sleep(300);
}
assert.match(await p.textContent(".sign-you"), /level [1-9]\d?/);
await p.keyboard.press("m");
await p.waitForSelector("text=This is still the rehearsal");
await p.screenshot({ path: `${S}/t37-before.png` });
await p.keyboard.press("m");
const beforeSign = await p.textContent(".sign-you");
await p.evaluate(() => ["intro", "kata", "bout", "mind"].forEach((name) => window.localStorage.setItem(`sensei.${name}`, "seen")));
await p.keyboard.press("o"); // out for a walk, and with the menu open
await p.waitForSelector(".outside");
await sleep(500);
assert((await api("GET", "/api/state", K.Open)).state.outside);
await p.keyboard.press("m");
await p.click("text=New in"); // reading the news while waiting for it
await p.waitForSelector("dialog:has-text(\"What's new\")");
await c.route("**/api/sync", async (route) => { await sleep(400); await route.continue(); }); // a server as far away as a phone has it
await p.evaluate(() => {
  window.doorsFirst = 0; // frames with the front door before the story
  const look = () => {
    const open = [...document.querySelectorAll("dialog[open]")].map((d) => d.className);
    if (open.includes("intro")) return;
    if (open.includes("intro arrival")) window.doorsFirst++;
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
});
await p.waitForSelector("text=It starts with a light going out", { timeout: NOON - Date.now() + 8000 });
const took = Date.now() - NOON;
await c.unroute("**/api/sync");
assert.equal(await p.evaluate(() => window.doorsFirst), 0, "the door came before the story");
await sleep(400);
await p.screenshot({ path: `${S}/t37-the-story.png` });
assert.match(await p.textContent(".sign-you"), /level 1$/);
assert.equal(await p.$(".outside"), null, "still outside");
assert.equal(await p.$(".menu"), null);
assert.equal(await p.locator("dialog[open]").count(), 1, "something from before is still open");
assert.deepEqual(await p.evaluate(() => ["kata", "bout", "mind"].map((name) => window.localStorage.getItem(`sensei.${name}`))), ["", "", ""]);
await p.click("text=Watch the story");
await p.waitForSelector("text=Every valley used to have a light at night.");
await p.keyboard.press("Escape");
await p.waitForSelector(".arrival");
await p.click(".arrival-turn[data-side=right]");
await p.waitForSelector(".arrival-name >> text=The duelist");
await p.screenshot({ path: `${S}/t37-who.png` });
await p.reload(); // not read to the end yet, so it comes again
await p.waitForSelector("text=Skip it");
await p.click("text=Skip it");
await p.waitForSelector(".arrival");
await p.click(".arrival-turn[data-side=right]");
await p.click("text=That's me");
await p.waitForSelector("dialog:has-text('Day one')");
await sleep(300);
await p.screenshot({ path: `${S}/t37-day-one.png` });
const note = await p.textContent("dialog[open]");
assert.match(note, /real road has begun/);
assert.match(note, /Keep your lamp filled/);
assert(!/the way/.test(note), note);
await p.click("text=Step inside");
await sleep(800);
assert.equal(await p.$("dialog[open]"), null);
await p.reload();
await p.waitForSelector(".hud");
await sleep(1500);
assert.equal(await p.$("dialog[open]"), null, "told twice");
const open = await api("GET", "/api/state", K.Open);
assert.equal(open.state.skin, "duelist");
assert.equal(open.state.outside, null);
assert.equal(open.recap.isNewRoad, false);
assert.deepEqual(open.recap.lamp, []);
assert.deepEqual((await api("GET", "/api/log", K.Open)).entries, []);
r = await command(ID.Open, "Open", "status");
assert(!/Day one/.test(text(r)));
ok(`the open page: "${beforeSign}", and ${(took / 1000).toFixed(1)} s after noon the story, the door, level 1 and the note, once`);
const g = await api("GET", "/api/state", K.Away);
assert.equal(g.summary.level, 1);
assert.equal(g.recap.isNewRoad, true);
assert.equal(sql("SELECT count(*) n FROM activity_progress WHERE player_id = ?", ID.Away)[0].n > 0, true);
const list = (await api("GET", "/api/players", K.Open)).players;
assert.deepEqual(
  list.map((x) => x.level),
  [1, 1, 1, 1],
);
assert(list.every((x) => x.belt === "white" && x.shop.guests < 50));
ok("whoever hasn't come by yet is at level 1 for everybody, too, and nothing is saved by looking");
let z = await api("POST", "/api/sync", K.Away, {});
assert.equal(z.recap.isNewRoad, true);
z = await api("POST", "/api/sync", K.Away, { seen: true });
z = await api("POST", "/api/sync", K.Away, {});
assert.equal(z.recap.isNewRoad, true, "looking isn't reading");
z = await api("POST", "/api/sync", K.Away, { seen: true, sawRoad: true });
z = await api("POST", "/api/sync", K.Away, {});
assert.equal(z.recap.isNewRoad, false);
assert.equal(z.state.season, 1);
assert.equal(z.state.mind.thoughts.length, 1);
assert(z.summary.coins < 5, z.summary.coins);
assert.equal(z.summary.nextBelt.level, 30);
const more = JSON.parse(sql("SELECT more FROM players WHERE id = ?", ID.Away)[0].more);
const had = more.rehearsal.progress.tea_ceremony - b4.state.progress.tea_ceremony;
assert(had > 0 && had < 5, had);
assert(more.rehearsal.shop.earned >= b4.state.shop.earned - 1e-6);
const rows = sql("SELECT * FROM activity_progress WHERE player_id = ?", ID.Away);
assert(
  rows.every((x) => x.progress < 20),
  JSON.stringify(rows),
);
ok("saved: the old rows are gone, a copy of them is kept, and the thought is still there");
const buttons = (answer) => answer.json.data.components.flatMap((row) => row.components).map((one) => one.custom_id);
r = await command(ID.Dm, "Dm", "list");
assert.equal(r.json.data.embeds[0].title, "Day one");
assert.match(r.json.data.embeds[0].image.url, /intro\/1\.gif$/);
assert.deepEqual(buttons(r), ["intro:0", "who"]);
r = await press(ID.Dm, "Dm", "intro:0");
assert.match(text(r), /Every valley used to have a light at night/);
r = await command(ID.Dm, "Dm", "status");
assert(!/Day one|rehearsal/.test(text(r)));
assert.match(text(r), /level 1\b/);
assert(buttons(r).includes("who"));
assert.equal((await api("GET", "/api/state", K.Dm)).recap.isNewRoad, true, "the page hasn't told the story yet");
r = await press(ID.Dm, "Dm", "that-is-me:cat");
assert.match(text(r), /Your shoes are on the shelf/);
ok("in DMs it's the story and the door, too, and only once");
r = await press(ID.Btn, "Btn", "chest");
assert.equal(r.json.type, 7);
assert.match(text(r), /Day one/);
r = await command(ID.Btn, "Btn", "play", {}, { guild: true });
assert.equal(r.json.type, 5, "the link comes in a moment, and nothing is in its way");
ok("a button from before noon says it as well");
{
  const d = await (await b.newContext()).newPage();
  d.on("pageerror", (e) => errs.push(e.message));
  await d.goto(`${B}/#key=${K.Dm}`);
  await d.click("text=Skip it");
  await d.waitForSelector("dialog:has-text('Day one')");
  assert.equal(await d.$(".arrival"), null, "they said who they are already");
  await d.close();
}
ok("the page tells the story even if Discord was first, and asks nobody twice");
K.Late = await join(ID.Late, "Late");
r = await command(ID.Late, "Late", "status");
assert(!/Day one|rehearsal/.test(text(r)));
const l = await api("GET", "/api/state", K.Late);
assert.equal(l.state.season, 1);
assert.equal(l.recap.isNewRoad, false);
assert.equal(JSON.parse(sql("SELECT more FROM players WHERE id = ?", ID.Late)[0].more).rehearsal, undefined);
ok("somebody new isn't told about any of it");
await api("POST", "/api/pour", K.Open, { targetId: ID.Pal });
z = await api("POST", "/api/drain", K.Open, { targetId: ID.Pal });
assert.equal(z.status, 200, JSON.stringify(z.error));
const q = await api("GET", "/api/state", K.Pal);
assert.equal(q.state.season, 1);
assert.equal(q.recap.isNewRoad, true);
assert(JSON.parse(sql("SELECT more FROM players WHERE id = ?", ID.Pal)[0].more).rehearsal.progress.tea_ceremony > 100);
ok("a friend's cat can be the first to come by, and nothing gets lost");
const rules = await api("GET", "/api/rules");
assert.equal(rules.progression.MAX_LEVEL, 240);
assert.equal(rules.belts[1].level, 30);
assert.equal(rules.season.STARTS_AT, NOON);
assert.equal(sql("SELECT count(*) n FROM dojo_log WHERE kind = 'ranked_up' AND at >= ?", NOON)[0].n, 0);
ok("nobody was congratulated on losing a belt");
warp(13);
{
  const d = await (await b.newContext()).newPage();
  d.on("pageerror", (e) => errs.push(e.message));
  await d.goto(`${B}/#key=${K.Btn}`);
  await d.click("text=Skip it");
  await d.click("text=That's me");
  await d.waitForSelector("dialog:has-text('Day one')");
  const late = await d.textContent("dialog[open]");
  assert.match(late, /You're at level [2-9] already/);
  assert.match(late, /It's empty by now/, "the lamp burned out an hour ago");
  await d.screenshot({ path: `${S}/t37-half-a-day-later.png` });
  await d.close();
}
ok("half a day later the note knows that the lamp has burned out");
assert.deepEqual(errs, []);
await b.close();
console.log("ALL PASSED");
process.exit(0);
