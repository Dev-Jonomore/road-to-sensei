// The to-do list through the API, the bot and the page.
import { api, BASE, command, join, press, SHOTS, sleep, sql, warp } from "../lib.js";
import { withMenu as chromium } from "../browser.js";
import assert from "node:assert";
const B = BASE + "/";
const ok = (m) => console.log("  ok " + m);
const A = String(710000000000000000n + BigInt(Date.now()) * 1000n),
  a = await join(A, "Lister");
let s = await api("GET", "/api/state", a);
assert.deepEqual(s.state.list, ["meditation"]);
assert.equal(s.player.isNew, true);
assert.equal(s.summary.listFits, 2);
warp(10);
s = await api("POST", "/api/sync", a, { seen: true });
assert(Math.abs(s.state.progress.meditation - 1300) < 1);
ok("someone new trains at full speed right away: 1,300 in 10 hours");
s = await api("POST", "/api/list", a, { list: ["martial_arts", "meditation"] });
assert.deepEqual(
  s.summary.list.map((i) => i.id),
  ["martial_arts", "meditation"],
);
assert.equal(s.summary.list[1].endsAt - s.summary.list[0].startsAt, 4 * 86400000);
ok("a list of two covers 4 days");
for (const [list, code] of [
  [[], "LIST_EMPTY"],
  [["meditation", "meditation"], "LIST_REPEATS"],
  [["meditation", "martial_arts", "tea_ceremony"], "LIST_TOO_LONG"],
  ["meditation", "BAD_REQUEST"],
  [["nope"], "BAD_REQUEST"],
  [Array(9).fill("meditation"), "BAD_REQUEST"],
]) {
  const r = await api("POST", "/api/list", a, { list });
  assert.equal(r.error?.code, code, JSON.stringify(list) + " " + JSON.stringify(r.error));
}
ok("six bad lists refused");
warp(24 * 6);
const g = await api("GET", "/api/state", a);
assert.equal(g.summary.asleep, true);
assert.equal(g.summary.perHour, 0);
assert(Math.abs(g.state.progress.martial_arts - 2 * 130 - 22 * 65) < 1, String(g.state.progress.martial_arts));
assert(Math.abs(g.state.progress.meditation - 1300 - 72 * 65) < 1, String(g.state.progress.meditation));
const again = await api("GET", "/api/state", a);
assert.equal(again.summary.asleep, true);
s = await api("POST", "/api/sync", a, {});
assert.equal(s.summary.asleep, false);
assert.deepEqual(Object.keys(s.recap.progress).sort(), ["martial_arts", "meditation"]);
ok("gone 6 days: 4 days of training, then asleep until the next visit. Looking without saving changes nothing");
assert.deepEqual(s.state.list, ["martial_arts", "meditation"]);
warp(30);
const mid = await api("GET", "/api/state", a);
assert.deepEqual([mid.summary.activityId, mid.state.finished], ["meditation", 1]);
s = await api("POST", "/api/sync", a, {});
assert.deepEqual([s.summary.activityId, s.state.list, s.state.finished], ["martial_arts", ["martial_arts", "meditation"], 0]);
assert.equal(sql("select activity_id from players where id = ?", A)[0].activity_id, "martial_arts");
await api("POST", "/api/sync", a, { seen: true });
ok("after 30 hours he's on to the second thing, and a visit starts the list from the top again");
const others = (await api("GET", "/api/players", await join(String(BigInt(A) + 1n), "Watcher"))).players.find((p) => p.id === A);
assert.equal(others.asleep, false);
warp(24 * 5);
const later = (await api("GET", "/api/players", await join(String(BigInt(A) + 1n), "Watcher"))).players.find((p) => p.id === A);
assert.equal(later.asleep, true);
assert(later.oilUntil < Date.now());
ok("others can see who's asleep");
await api("POST", "/api/list", a, { list: ["meditation"] });
let m = (await command(A, "Lister", "list")).json.data;
assert.match(m.embeds[0].description, /1\. 🧘 Meditation, for 3d/);
assert.match(m.embeds[0].footer.text, /white belt fits 2|yellow belt fits 3|orange belt fits 4|green belt fits 5/);
const ids = (x) => x.components.flatMap((r) => r.components).map((c) => c.custom_id);
assert(ids(m).includes("list-add"));
assert(!ids(m).includes("list-drop"));
m = (await press(A, "Lister", "list-add", { values: ["tea_ceremony"] })).json.data;
assert.match(m.embeds[0].description, /2\. 🍵 Tea Shop, for 1d/);
m = (await press(A, "Lister", "list-now", { values: ["tea_ceremony"] })).json.data;
assert.match(m.embeds[0].description, /1\. 🍵 Tea Shop/);
m = (await press(A, "Lister", "list-drop", { values: ["meditation"] })).json.data;
assert.doesNotMatch(m.embeds[0].description, /Meditation/);
ok("the whole list can be changed with the bot's menus");
m = (await command(A, "Lister", "status")).json.data;
assert.match(m.embeds[0].fields[0].value, /\+65 an hour, half speed without oil\nUntil <t:\d+:f>\nThen asleep/);
await command(A, "Lister", "fill");
m = (await command(A, "Lister", "status")).json.data;
assert.match(m.embeds[0].fields[0].value, /\+130 an hour\n/);
ok("/status says when each thing ends, and how fast it goes");
console.log("    " + m.embeds[0].fields[0].value.split("\n").join("\n    "));
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
c.setDefaultTimeout(6000);
const p = await c.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
await p.goto(B + "#key=" + a);
await p.waitForSelector(".plan");
await sleep(600);
if (await p.$("dialog[open] .primary")) await p.click("dialog[open] .primary");
await p.click("text=Add Meditation");
await sleep(500);
assert.deepEqual((await api("GET", "/api/state", a)).state.list, ["tea_ceremony", "meditation"]);
await p.click('[aria-label="Move Meditation up"]');
await sleep(500);
assert.deepEqual((await api("GET", "/api/state", a)).state.list, ["meditation", "tea_ceremony"]);
await c.setOffline(true);
await p.click('[aria-label="Take Tea Shop off"]');
await p.waitForSelector("text=Add Tea Shop");
await sleep(1200);
await c.setOffline(false);
await p.evaluate(() => window.dispatchEvent(new Event("online")));
await sleep(900);
assert.deepEqual((await api("GET", "/api/state", a)).state.list, ["meditation"]);
assert.deepEqual(errs, []);
ok("on the page: add, move and take off, offline too");
await p.screenshot({ path: `${SHOTS}/list-phone.png`, fullPage: true });
const fresh = await join(String(BigInt(A) + 2n), "Newbie");
warp(30);
const c2 = await b.newContext();
const q = await c2.newPage();
await q.goto(B + "#key=" + fresh);
await q.click(".intro-door .quiet");
assert.match(await q.textContent("dialog.note h2"), /Welcome to the dojo/);
ok("someone who joined yesterday still gets the welcome note, not a recap");
await b.close();
console.log("ALL PASSED");
