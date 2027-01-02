// The reset, on a server and with a page open. Needs noon.sh with NOON_IN=50.
import { api, BASE as B, command, DIR, join, SHOTS, sleep, sql, warp } from "../lib.js";
import { chromium } from "../browser.js";
import assert from "node:assert";
const R = await import(DIR + "/shared/rules.js");
const NOON = R.SEASON.STARTS_AT;
const ok = (t) => console.log("  ok " + t);
const S = SHOTS;
const at = BigInt(Date.now()) * 1000n;
const ID = Object.fromEntries(["Open", "Away", "Dm", "Late", "Pal"].map((n, i) => [n, String(860000000000000000n + at + BigInt(i))]));
const K = {};
for (const n of ["Open", "Away", "Dm", "Pal"]) K[n] = await join(ID[n], n);
const text = (r) => {
  const d = r.json.data;
  return [d.content, ...d.embeds.flatMap((e) => [e.title, e.description, ...(e.fields ?? []).map((f) => f.name + "\n" + f.value)])].join("\n");
};
for (const n of ["Open", "Away", "Dm", "Pal"]) {
  await api("POST", "/api/activity", K[n], { activityId: "tea_ceremony" });
  await api("POST", "/api/sync", K[n], { seen: true });
}
warp(70);
for (const n of ["Open", "Away", "Dm", "Pal"]) await api("POST", "/api/sync", K[n], { seen: true });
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
await p.waitForSelector("dialog:has-text('Day one')", { timeout: NOON - Date.now() + 8000 });
const took = Date.now() - NOON;
await sleep(400);
await p.screenshot({ path: `${S}/t37-day-one.png` });
assert.match(await p.textContent(".sign-you"), /level 1$/);
await p.locator("dialog[open] button").last().click();
await sleep(800);
assert.equal(await p.$("dialog[open]"), null);
await p.reload();
await p.waitForSelector(".hud");
await sleep(1500);
assert.equal(await p.$("dialog[open]"), null, "told twice");
ok(`the open page: "${beforeSign}", and ${(took / 1000).toFixed(1)} s after noon level 1 and the note, once`);
const g = await api("GET", "/api/state", K.Away);
assert.equal(g.summary.level, 1);
assert.equal(g.recap.isNewRoad, true);
assert.equal(sql("SELECT count(*) n FROM activity_progress WHERE player_id = ?", ID.Away)[0].n > 0, true);
const list = (await api("GET", "/api/players", K.Open)).players;
assert.deepEqual(
  list.map((x) => x.level),
  [1, 1, 1],
);
assert(list.every((x) => x.belt === "white" && x.shop.guests < 50));
ok("whoever hasn't come by yet is at level 1 for everybody, too, and nothing is saved by looking");
let z = await api("POST", "/api/sync", K.Away, {});
assert.equal(z.recap.isNewRoad, true);
z = await api("POST", "/api/sync", K.Away, { seen: true });
assert.equal(z.recap.isNewRoad, true);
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
r = await command(ID.Dm, "Dm", "status");
assert.match(text(r), /\*\*Day one\*\*/);
assert.match(text(r), /level 1\b/);
console.log(
  text(r)
    .split("\n")
    .slice(0, 9)
    .map((l) => "    | " + l)
    .join("\n"),
);
r = await command(ID.Dm, "Dm", "status");
assert(!/Day one|rehearsal/.test(text(r)));
ok("in DMs it's said once, too");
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
assert.deepEqual(errs, []);
await b.close();
console.log("ALL PASSED");
process.exit(0);
