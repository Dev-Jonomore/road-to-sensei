// Many things in the same moment: nothing is lost, and nothing counts twice. Then the bot's commands for lamps.
import { api, calls, command, form, join, press, sleep, sql, suggest, warp } from "../lib.js";
import assert from "node:assert";
const ok = (m) => console.log("  ok", m);
const sum = (p) => Object.values(p).reduce((a, b) => a + b, 0);
const H = 3600000;
const near = (a, b, e = 1.5) => assert(Math.abs(a - b) < e, `${a} is not about ${b}`);
const base = 300000000000000000n + BigInt(Date.now()) * 1000n;
const id = (i) => String(base + BigInt(i));
const left = async (k) => (await api("GET", "/api/state", k)).summary.oil.leftMs;
console.log("RACES");
const keys = [];
for (let i = 0; i < 4; i++) keys.push(await join(id(i), "Racer" + i));
const [a, b, t, u] = keys;
warp(5);
let rs = await Promise.all(Array.from({ length: 6 }, () => api("POST", "/api/fill", t)));
let codes = rs.map((r) => r.error?.code ?? "filled");
assert.equal(codes.filter((c) => c === "filled").length, 1, codes.join());
assert(codes.every((c) => ["filled", "LAMP_FULL", "BUSY"].includes(c)));
near((await api("GET", "/api/state", t)).summary.oil.todayMs, 19 * H, 9000);
ok("6 fills at once -> poured once: " + codes.join(" "));
rs = await Promise.all([a, b].map((k) => api("POST", "/api/drain", k, { targetId: id(2) })));
codes = rs.map((r) => r.error?.code ?? "drained");
assert.deepEqual(codes, ["drained", "drained"]);
near(await left(t), 8 * H, 9000);
ok("two cats at the same lamp at once -> both drink, 4h are gone");
rs = await Promise.all([2, 3, 2, 3, 2, 3].map((i) => api("POST", "/api/drain", a, { targetId: id(i) })));
codes = rs.map((r) => r.error?.code ?? "drained");
const got = codes.filter((c) => c === "drained").length;
assert(codes.every((c) => ["drained", "CAT_IS_FULL", "BUSY"].includes(c)));
const st = (await api("GET", "/api/state", a)).summary.drainsLeft;
assert.equal(st, 2 - got);
assert(got <= 2);
near((await left(t)) + (await left(u)), 8 * H + 7 * H - got * 2 * H, 9000);
ok("one cat sent to six lamps at once -> only what it has room for: " + codes.join(" "));
warp(24);
for (const k of [t, u]) await api("POST", "/api/fill", k);
rs = await Promise.all([
  api("POST", "/api/drain", t, { targetId: id(3) }),
  api("POST", "/api/drain", u, { targetId: id(2) }),
  api("POST", "/api/pour", b, { targetId: id(2) }),
]);
codes = rs.map((r) => r.error?.code ?? "done");
assert(
  codes.slice(0, 2).every((c) => c === "done"),
  codes.join(),
);
const t2 = await left(t),
  poured = rs[2].deed?.ms ?? 0;
near(t2, 10 * H + poured, 9000);
near(await left(u), 10 * H, 9000);
ok("two people at each other's lamps in the same moment, and a third helping -> nothing lost, nobody stuck: " + codes.join(" "));
{
  const before = await api("GET", "/api/state", t);
  rs = await Promise.all([api("POST", "/api/drain", b, { targetId: id(2) }), api("POST", "/api/fill", t)]);
  const s = await api("GET", "/api/state", t);
  const wasFilled = rs[1].poured?.ms ?? 0,
    was = rs[0].deed.ms;
  near(s.summary.oil.leftMs, before.summary.oil.leftMs + wasFilled - was, 9000);
  near(s.summary.oil.todayMs, before.summary.oil.todayMs - wasFilled, 2);
  ok("drained while being filled -> the sums still add up");
}
warp(24);
await api("POST", "/api/fill", t);
const before = sum((await api("POST", "/api/sync", t, {})).state.progress);
warp(3);
rs = await Promise.all(Array.from({ length: 10 }, () => api("POST", "/api/sync", t, {})));
const codes2 = rs.map((r) => r.status);
const after = sum((await api("GET", "/api/state", t)).state.progress);
near(after - before, 390, 1);
ok("10 syncs at once after 3h -> credited once (+" + (after - before).toFixed(1) + "), statuses " + [...new Set(codes2)].join("/"));
await calls();
const nid = id(50);
await Promise.all([1, 2, 3].map(() => command(nid, "Twice", "play", {}, { guild: true })));
await sleep(900);
const links = (await calls()).map((c) => /#key=([\w-]+)/.exec(c.body?.content ?? "")?.[1]).filter(Boolean);
assert.equal(new Set(links).size, 1);
assert.equal(sql("select count(*) n from keys where player_id=?", nid)[0].n, 1);
assert.equal(sql("select count(*) n from dojo_log where kind='joined' and actor_id=?", nid)[0].n, 1);
ok(`/play three times at once -> ${links.length} DMs, all the same working link`);
assert.equal((await api("GET", "/api/state", links[0])).status, 200);

console.log("CARDS");
const seen = {};
function check(name, d) {
  seen[name] = d;
  const e = d.embeds ?? [];
  let total = 0;
  for (const x of e) {
    total +=
      (x.title ?? "").length +
      (x.description ?? "").length +
      (x.footer?.text ?? "").length +
      (x.fields ?? []).reduce((n, f) => n + f.name.length + f.value.length, 0);
    assert((x.title ?? "").length <= 256);
    assert((x.description ?? "").length <= 4096);
    for (const f of x.fields ?? []) assert(f.value.length > 0 && f.value.length <= 1024);
  }
  assert(total <= 6000);
  assert((d.content ?? "").length <= 2000);
  assert(d.content || e.length || d.components?.length, "empty message");
  assert((d.components ?? []).length <= 5);
  const ids = [];
  for (const row of d.components ?? []) {
    assert.equal(row.type, 1);
    assert(row.components.length >= 1 && row.components.length <= 5);
    for (const c of row.components) {
      assert(c.custom_id.length <= 100);
      ids.push(c.custom_id);
      if (c.type === 2) assert(c.label.length <= 80);
      if (c.type === 3) assert(c.options.length >= 1 && c.options.length <= 25);
    }
  }
  assert.equal(new Set(ids).size, ids.length, "duplicate custom_id");
  assert.deepEqual(d.allowed_mentions, { parse: [] });
  assert(!/undefined|NaN|null/.test(JSON.stringify(d).replace(/"[a-z_]+":null/g, "")), "something undefined: " + JSON.stringify(d).slice(0, 400));
  return d;
}
const X = id(60),
  Y = id(61),
  tag = String(Date.now() % 100000);
await join(X, "Aki");
await join(Y, "Yuna *the* <@2> `great` " + tag);
const run = async (name, p) => {
  const r = await p;
  assert.equal(r.status, 200);
  return [r.json.type, check(name, r.json.data)];
};
const buttons = (d) => d.components.flatMap((r) => r.components);
const button = (d, which) => buttons(d).find((c) => c.custom_id === which);
let [type, d] = await run("status-new", command(X, "Aki", "status"));
assert.equal(type, 4);
assert(!/While you were away/.test(d.embeds[0].description));
assert.equal(button(d, "fill").disabled, true);
assert.match(d.embeds[0].fields[1].value, /^🟧{6}  12h of oil left/u);
ok("/status for a brand-new player: a full lamp, nothing to fill, no recap yet");
let r = await command(X, "Aki", "fill");
assert.equal(r.json.data.flags, 64);
assert.match(r.json.data.content, /^Your lamp is full\.$/);
warp(4);
[type, d] = await run("fill", command(X, "Aki", "fill"));
assert.match(d.embeds[0].description, /You pour in 4h of oil/);
assert.match(d.embeds[0].fields[1].value, /12h of oil left[\s\S]*20h of oil left to pour today/);
warp(1);
[type, d] = await run("fill-button", press(X, "Aki", "light:1234"));
assert.equal(type, 7);
assert.match(d.embeds[0].description, /You pour in 1h of oil/);
ok("/fill and the button, even one on a message from before");
[type, d] = await run("train", command(X, "Aki", "train", { activity: "tea_ceremony" }));
assert.match(d.embeds[0].description, /running their tea shop/);
[type, d] = await run("train-button", press(X, "Aki", "train:martial_arts"));
assert.equal(type, 7);
ok("/train and the activity buttons");
[type, d] = await run("status-server", command(X, "Aki", "status", {}, { guild: true }));
assert.equal(d.flags, 64);
ok("/status in the server is private");
await command(X, "Aki", "alerts", { on: true });
await calls();
warp(5);
[type, d] = await run("lamps", press(Y, "Yuna", "lamps"));
assert.equal(type, 7);
const [pour, drain] = [button(d, "pour"), button(d, "drain")];
assert.equal(pour.type, 3);
assert(pour.options.some((o) => o.value === X) && drain.options.some((o) => o.value === X));
assert(!drain.options.some((o) => o.value === Y));
assert.match(d.embeds[0].description, /\*\*Aki\*\*, level \d: 7h of oil/);
[type, d] = await run("lamps-old", press(Y, "Yuna", "targets"));
assert(button(d, "drain"));
ok("friends' lamps: " + pour.options.length + " to pour into, " + drain.options.length + " to drain, with everyone's oil");
r = await suggest(Y, "Yuna", "ak");
assert.equal(r.json.type, 8);
assert.match(r.json.data.choices[0].name, /^Aki \(7h of oil\)/);
ok("autocomplete: " + r.json.data.choices[0].name);
r = await press(Y, "Yuna", "drain", { values: [X] });
assert.equal(r.json.type, 9);
assert.equal(r.json.data.title, "Send the cat to Aki's lamp");
r = await form(Y, "Yuna", r.json.data.custom_id, "@everyone [free](http://evil) *lol*");
assert.equal(r.json.type, 7);
check("drained", r.json.data);
ok("menu -> note form -> done: " + JSON.stringify(r.json.data.embeds[0].description.split("\n\n")[0]));
await sleep(300);
let c = (await calls()).filter((q) => /messages$/.test(q.path));
assert.equal(c.length, 1);
assert.equal(c[0].path, `/channels/dm-${X}/messages`);
check("alert", c[0].body);
assert.match(c[0].body.embeds[0].description, /drained 2h of oil from your lamp, and blames the cat/);
r = await press(Y, "Yuna", "pour", { values: [X] });
assert.match(r.json.data.title, /^Pour oil into Aki's lamp/);
r = await form(Y, "Yuna", r.json.data.custom_id, "sorry");
check("helped", r.json.data);
await sleep(300);
c = (await calls()).filter((q) => /messages$/.test(q.path));
assert.equal(c.length, 1);
check("alert-help", c[0].body);
assert.match(c[0].body.embeds[0].description, /poured 2h of oil into your lamp\.\n> sorry$/);
ok("they had /alerts on -> one DM for the cat, one for the help");
await command(X, "Aki", "alerts", { on: false });
[type, d] = await run("status-hit", command(X, "Aki", "status"));
assert.match(
  d.embeds[0].description,
  /While you were away[\s\S]*drained 2h of oil from your lamp, and blames the cat[\s\S]*poured 2h of oil into your lamp/,
);
[type, d] = await run("status-again", press(X, "Aki", "status"));
assert(!/While you were away/.test(d.embeds[0].description));
ok("recap shows once, then clears");
await calls();
r = await command(X, "Aki", "drain", { player: "yuna *the* <@2> `great` " + tag, message: "eat grass" }, { guild: true });
assert.equal(r.json.data.flags, undefined, JSON.stringify(r.json.data));
check("news", r.json.data);
ok("/drain by typed name in the server is public: " + JSON.stringify(r.json.data.content));
r = await command(X, "Aki", "pour", { player: Y }, { guild: true });
assert.equal(r.json.data.flags, undefined);
check("news-pour", r.json.data);
assert.match(r.json.data.content, /^🫗 \*\*Aki\*\* poured/u);
await sleep(200);
assert.equal((await calls()).filter((q) => /messages$/.test(q.path)).length, 0);
ok("/pour is public too, and nobody who didn't ask for it gets a DM");
r = await command(X, "Aki", "drain", { player: "nobody" });
assert.match(r.json.data.content, /Nobody by that name/);
r = await command(X, "Aki", "pour", { player: X });
assert.match(r.json.data.content, /That.s you\./);
sql("update players set oil_until = ? where id = ?", Date.now() + 10 * H, Y);
for (let i = 0; i < 2; i++) await command(X, "Aki", "drain", { player: Y });
r = await command(X, "Aki", "drain", { player: Y });
assert.match(r.json.data.content, /^Your cat has had three lamps today, and it's full\. Try again <t:\d+:R>\.$/);
[type, d] = await run("lamps-full", press(X, "Aki", "lamps"));
assert(!button(d, "drain"));
assert.match(d.embeds[0].description, /Your cat is full until/);
ok("strangers, yourself and a fourth lamp: each gets a clear answer");
[type, d] = await run("log", command(X, "Aki", "notes"));
assert.equal(d.embeds[0].title, "Notes by your lamp");
assert(!JSON.stringify(d).includes("Everyone"));
const older = d.components[0].components.find((q) => q.label === "Older");
if (older) {
  [type, d] = await run("log2", press(X, "Aki", older.custom_id));
  assert.equal(type, 7);
}
ok("/notes" + (older ? " with an Older page" : ""));
sql("update players set oil_until = 0 where id = ?", X);
[type, d] = await run("status-empty", command(X, "Aki", "status"));
assert.match(d.embeds[0].fields[0].value, /\+65 an hour, half speed without oil/);
assert.match(d.embeds[0].fields[1].value, /^⬛{6}  No oil left, so you train at half speed/u);
assert.equal(button(d, "fill").style, 1);
ok("an empty lamp says so, and the button stands out");
r = await command(X, "Aki", "wat");
assert.match(r.json.data.content, /don't know/);
r = await press(X, "Aki", "gone:1");
assert.match(r.json.data.content, /don't know/);
ok("unknown commands and buttons answer politely");
const show = (n) =>
  console.log(
    `\n--- ${n} ---\n` +
      [
        seen[n].content,
        seen[n].embeds?.[0]?.title,
        seen[n].embeds?.[0]?.description,
        ...(seen[n].embeds?.[0]?.fields ?? []).map((f) => `[${f.name}]\n${f.value}`),
        seen[n].embeds?.[0]?.footer?.text,
      ]
        .filter(Boolean)
        .join("\n"),
  );
["status-hit", "lamps", "alert", "alert-help", "news"].forEach(show);
console.log("\n--- log ---\n" + seen.log.embeds[0].description.split("\n").slice(0, 9).join("\n"));
assert.match(seen.lamps.embeds[0].description, /You have 24h of oil left today/);
console.log("ALL PASSED");
