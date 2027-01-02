// Meditating yourself in DMs: the card, the two forms, rounds by buttons, the status card, and the API routes.
import { api, command, DIR, GUILD, join, press, SERVER_LOG, raw, sleep, sql, warp } from "../lib.js";
import assert from "node:assert";
import fs from "node:fs";
const ok = (x) => console.log("  ok " + x);
const src = DIR;
const { wordsOf, piecesOf } = await import(`${src}/shared/mind.js`);
const { HAIKU } = await import(`${src}/shared/verses.js`);
const ID = Object.fromEntries(["Ka", "Bo"].map((n, i) => [n, String(875000000000000000n + BigInt(Date.now()) * 1000n + BigInt(i))]));
const K = {};
for (const n in ID) K[n] = await join(ID[n], n);
const state = (n) => api("GET", "/api/state", K[n]),
  post = (path, n, body) => api("POST", path, K[n], body);
const data = (r) => r.json.data,
  text = (r) => {
    const d = data(r);
    return (d.content ?? "") + "\n" + (d.embeds ?? []).map((e) => [e.title, e.description, e.footer?.text].join("\n")).join("\n");
  };
const parts = (r) => (data(r).components ?? []).flatMap((x) => x.components),
  ids = (r) => parts(r).map((c) => c.custom_id),
  labels = (r) =>
    parts(r)
      .filter((c) => c.type === 2)
      .map((c) => c.label);
const menu = (r, id) => parts(r).find((c) => c.type === 3 && c.custom_id === id);
const show = (r) =>
  console.log(
    (
      text(r) +
      "\n[" +
      parts(r)
        .map((c) => c.label ?? `${c.placeholder}: ${c.options?.map((o) => `${o.label} (${o.description ?? ""})`).join(" | ")}`)
        .join("] [") +
      "]"
    ).replace(/^/gm, "    | "),
  );
const limits = (r) => {
  if (r.json.type === 9) {
    const d = data(r);
    assert(d.title.length <= 45 && d.components.length <= 5);
    for (const c of d.components) {
      assert(c.label.length <= 45, c.label);
      assert(c.description.length <= 100);
    }
    return;
  }
  const rows = data(r).components ?? [];
  assert(rows.length <= 5);
  for (const x of rows) assert(x.components.length <= 5, "row too long");
  const all = ids(r).filter(Boolean);
  assert.equal(new Set(all).size, all.length, "ids twice " + all);
  for (const id of all) assert(id.length <= 100);
  for (const e of data(r).embeds ?? []) assert((e.description ?? "").length <= 4096);
  for (const c of parts(r)) {
    if (c.label) assert(c.label.length <= 80);
    if (c.options) {
      assert(c.options.length >= 1 && c.options.length <= 25);
      for (const o of c.options) assert(o.label.length >= 1 && o.label.length <= 100 && (o.description ?? "").length <= 100);
    }
  }
};
const done = (r) => {
  assert.equal(r.status, 200, r.text);
  limits(r);
  return r;
};
const P = (id, values) => press(ID.Ka, "Ka", id, values && { values }).then(done);
const submit = (id, fields, { guild = false } = {}) =>
  raw({
    id: "9",
    type: 5,
    token: "t",
    message: { id: "m", flags: 64 },
    ...(guild ? { guild_id: GUILD, member: { nick: null, user: { id: ID.Ka, username: "ka" } } } : { user: { id: ID.Ka, username: "ka" } }),
    data: { custom_id: id, components: Object.entries(fields).map(([k, v]) => ({ type: 18, component: { type: 4, custom_id: k, value: v } })) },
  }).then(done);
const mind = async (n = "Ka") => (await state(n)).state.mind;
const plain = (t) => t.replace(/[!-/:-@[-`{-~]/g, "\\$&");
const med = async () => (await state("Ka")).state.progress.meditation ?? 0;

// The command and the card
let m = done(await command(ID.Ka, "Ka", "mind"));
show(m);
assert.match(text(m), /^\nOn your mind\n3 rounds count today, whatever you play, each worth 1h\./);
assert.match(text(m), /Nothing of your own on your mind yet\./);
const ALL = Object.keys(HAIKU).length;
assert(text(m).includes(`0 of 3 places taken. You know 0 of ${ALL} haiku by heart.`), text(m));
assert.match(text(m), /Next round: “.+”, a haiku by /);
assert.deepEqual(labels(m), ["Meditate", "Learn something", "Remind me", "Back"]);
assert.deepEqual(ids(m), ["mind-start", "mind-add:verse", "mind-add:reminder", "status"]);
const g = done(await command(ID.Ka, "Ka", "mind", {}, { guild: true }));
assert.equal(data(g).flags, 64);
ok("/mind, empty, private in a server");

// The status card
m = done(await command(ID.Ka, "Ka", "status"));
let st = await state("Ka");
if (st.summary.activityId !== "meditation") m = await P("train:meditation");
assert(ids(m).includes("mind"));
assert.equal(parts(m).find((c) => c.custom_id === "mind").emoji.name, "🧘");
assert(!text(m).includes("💭"));
assert.match(text(await P("mind")), /On your mind/);
m = await P("train:martial_arts");
assert(!ids(m).includes("mind"));
await P("train:meditation");
ok("the button on the status card, only while meditating");

// The forms
m = await P("mind-add:verse");
assert.equal(m.json.type, 9);
assert.equal(data(m).custom_id, "mind-add:verse");
assert.equal(data(m).components.length, 1);
assert.equal(data(m).components[0].component.max_length, 240);
assert.equal(data(m).components[0].component.style, 2);
m = await P("mind-add:reminder");
assert.equal(data(m).components.length, 2);
assert.equal(data(m).components[1].component.required, false);
ok("the two forms");
const SECRET = 'Quokka "says" *stars* and _under_ scores,\r\n# not a heading\r\n\r\n- nor @everyone ||hidden||.';
m = await submit("mind-add:verse", { text: "Too few words" });
assert.match(text(m), /at least four words/);
assert.equal(data(m).flags, 64);
m = await submit("mind-add:verse", { text: SECRET });
show(m);
assert.match(text(m), /It's on your mind now\. Meditate/);
assert(text(m).includes(`• ${plain('Quokka "says" *stars* and _under_ scores,')} · new`));
const tv = (await mind()).thoughts[0];
assert.equal(tv.isVerse, true);
assert.equal(tv.until, null);
assert(tv.text.includes("\n\n- nor"));
for (const days of ["x", "-1", "1.5", "3651", "1e3", "two"]) {
  const r = await submit("mind-add:reminder", { text: "Zebra rent", days });
  assert.match(text(r), /whole number from 0 to 3650/, days);
}
assert.equal((await mind()).thoughts.length, 1);
m = await submit("mind-add:reminder", { text: "Zebra rent *now*\nsecond line", days: " 2 " });
const DAY = 86400000;
let tr = (await mind()).thoughts[1];
assert.equal(tr.until % DAY, 0);
assert.equal(tr.until, (Math.floor(Date.now() / DAY) + 3) * DAY);
assert(text(m).includes(`• Zebra rent \\*now\\* second line · <t:${(tr.until - DAY / 2) / 1000}:D>`));
assert.match(text(m), /drifts by while you meditate/);
m = await submit("mind-add:reminder", { text: "Yak without a day", days: "" });
show(m);
assert.equal((await mind()).thoughts[2].until, null);
assert.match(text(m), /3 of 3 places taken/);
assert.deepEqual(labels(m), ["Meditate", "Back"]);
assert.match(text(await P("mind-add:verse")), /That's all that fits/);
assert.match(text(await submit("mind-add:verse", { text: "one two three four five" })), /That's all that fits/);
assert.deepEqual(menu(m, "mind-forget").options.map((o) => o.value).length, 3);
assert.deepEqual(
  menu(m, "mind-start:choose").options.map((o) => o.value),
  [tv.id],
);
ok("adding both kinds, bad days, full");

// The thought on the status card
m = await P("status");
assert.match(text(m), /💭 /);
const line = data(m)
  .embeds[0].description.split("\n")
  .find((l) => l.startsWith("💭"));
assert(["Quokka", "Zebra", "Yak"].some((w) => line.includes(w)) && !line.includes("second line") && !line.includes("heading"));
if (line.includes("Zebra")) assert.match(line, /<t:\d+:D>/);
m = await P("outside:street");
m = await P("status");
assert.match(text(m), /💭 /);
await P("inside:dojo");
await P("train:martial_arts");
m = await P("status");
assert(!text(m).includes("💭"));
await P("train:meditation");
g.x = done(await command(ID.Ka, "Ka", "status", {}, { guild: true }));
assert.equal(data(g.x).flags, 64);
ok("one thought goes by, inside and outside, and the card is ephemeral");
const others = await api("GET", "/api/players", K.Bo);
assert(!/Quokka|Zebra|Yak/.test(JSON.stringify(others)));
const his = done(await command(ID.Bo, "Bo", "mind"));
assert(!/Quokka|Zebra|Yak/.test(JSON.stringify(data(his))));
const meet = done(await press(ID.Bo, "Bo", "meet", { values: [ID.Ka] }));
assert(!/Quokka|Zebra|Yak/.test(JSON.stringify(data(meet))));
ok("nobody else sees them");

// Rounds
const round = async () => (await mind()).round;
const pickId = (r, now, isRight) => {
  const [word, choices] = now.passes[now.pass][now.gap];
  const want = wordsOf(now.text)
    .slice(word, word + now.passes[now.pass][now.gap][2])
    .join(" ")
    .toLowerCase();
  const i = choices.findIndex((c) => (c.toLowerCase() === want) === isRight);
  return ids(r).find((id) => id.startsWith("mind-pick:") && id.endsWith(`.${i}`));
};
/** The text with its gaps: done ones bold, this one asked, the rest alike. */
const looks = (r, now) => {
  const gaps = now.passes[now.pass];
  const want = piecesOf(now.text, gaps)
    .map((p) => {
      const n = p.n;
      const s = n === undefined ? plain(p.word) : n < now.gap ? `**${plain(p.word)}**` : n === now.gap ? "\\_\\_ \\? \\_\\_" : "\\_\\_\\_\\_";
      return p.gap + plain(p.open) + s + plain(p.close);
    })
    .join("");
  assert(data(r).embeds[0].description.endsWith(want), data(r).embeds[0].description + "\n---\n" + want);
  assert(data(r).embeds[0].footer.text.startsWith(`${gaps[0][2] > 1 ? "Part" : "Word"} ${now.gap + 1} of ${gaps.length}`));
  assert.equal(parts(r).length, 3);
  assert.deepEqual(
    parts(r).map((c) => c.label),
    gaps[now.gap][1],
  );
  for (const id of ids(r)) assert.match(id, /^mind-pick:[0-9a-z]{6}\.\d\.\d+\.\d\.\d$/);
};
async function play(first) {
  let r = first;
  for (;;) {
    const now = await round();
    looks(r, now);
    await sleep(10);
    const last = now.gap + 1 === now.passes[now.pass].length;
    r = await P(pickId(r, now, true));
    if (last) return { r, now };
  }
}

m = await P("mind-start:choose", [tv.id]);
show(m);
let now = await round();
assert.equal(now.verse, tv.id);
assert.equal(now.passes.length, 1);
assert(now.passes[0].length <= 8);
looks(m, now);
const right = pickId(m, now, true);
m = await P(right);
const again = await P(right);
assert.deepEqual(data(again), data(m));
assert.equal((await round()).gap, 1);
ok("a button pressed twice counts once");
now = await round();
const wrong = pickId(m, now, false);
m = await P(wrong);
show(m);
assert.match(text(m), /Not that one\. That's 1 of 3\./);
const twice = await P(wrong);
assert.deepEqual(data(twice), data(m));
assert.equal((await round()).misses, 1);
assert.equal((await round()).gap, 1);
ok("a wrong one: the same gap again, counted once");
now = await round();
m = await P(pickId(m, now, false));
now = await round();
let r = await P(pickId(m, now, false));
show(r);
assert.match(text(r), /Your mind has wandered off\. It happens to everybody, and it costs nothing\./);
assert.deepEqual(ids(r), [`mind-start:${tv.id}`, "mind"]);
assert.deepEqual(labels(r), ["Once more", "On your mind"]);
assert.equal(await round(), null);
assert(!(await state("Ka")).state.today.rounds.meditation);
ok("the third ends it, for nothing");
assert.match(text(await P(wrong)), /That round is over/);
assert.match(text(await P("mind-pick:zzzzzz.0.0.0.0")), /That round is over/);

let was = await med();
m = await P(`mind-start:${tv.id}`);
let out = await play(m);
show(out.r);
assert(text(out.r).includes(plain((await mind()).thoughts[0].text)));
assert.match(text(out.r), /Well done\. That's worth 1h of training\./);
assert.match(text(out.r), /Next time more of it is missing\./);
assert.deepEqual(ids(out.r), ["mind-start", "mind"]);
assert((await med()) - was > 50);
ok("a good round: the whole text and what it was worth");
m = await P("mind");
assert.match(text(m), /2 more rounds count today/);
assert.match(text(m), /· 1 of 6/);
const learnt = (s, next = 0) =>
  sql("UPDATE players SET more=json_set(more,'$.mind.learned',json(?)) WHERE id=?", JSON.stringify({ [tv.id]: { stage: s, times: 0, next } }), ID.Ka);
learnt(4);
out = await play(await P(`mind-start:${tv.id}`));
assert.match(text(out.r), /Next time all of it is missing\./);
learnt(6);
out = await play(await P(`mind-start:${tv.id}`));
show(out.r);
assert.match(text(out.r), /You know this one by heart\. It comes back in 1 day\./);
m = await P("mind");
assert.match(text(m), /by heart, back in (1 day|23h)/);
assert.match(menu(m, "mind-start:choose").options[0].description, /by heart, back in (1 day|23h)/);
assert.match(text(m), /Today's three are done/);
assert(!ids(await P("status")).includes("mind"));
learnt(7, 1);
m = await P("mind");
assert.match(text(m), /by heart, and due again/);
learnt(7, Date.now() - 1000);
out = await play(await P(`mind-start:${tv.id}`));
assert.match(text(out.r), /comes back in 3 days\./);
assert.match(text(out.r), /already counted/);
ok("what comes next, up to by heart");
// A haiku: its author, and it turns up in the menu
m = await P("mind-start:choose", ["pond"]);
now = await round();
assert.match(data(m).embeds[0].footer.text, /· Basho/);
out = await play(m);
assert.match(text(out.r), /An old pond/);
assert.match(text(out.r), /\*Basho\*/);
m = await P("mind");
assert(menu(m, "mind-start:choose").options.some((o) => o.value === "pond" && o.description === "by Basho, 1 of 6"));
ok("a haiku, with its author");
sql(
  "UPDATE players SET more=json_set(more,'$.mind.learned',json(?)) WHERE id=?",
  JSON.stringify(Object.fromEntries(Object.keys(HAIKU).map((id) => [id, { stage: 7, times: 0, next: Date.now() + 1e9 }]))),
  ID.Ka,
);
m = await P("mind");
assert(text(m).includes(`You know ${ALL} of ${ALL} haiku by heart.`), text(m));
assert.equal(menu(m, "mind-start:choose").options.length, Math.min(25, ALL + 1), "Discord takes no more than 25");

// Forgetting, and an old button for something that's gone
m = await P("mind-forget", [tv.id]);
assert.match(text(m), /You've let it go\./);
assert.equal((await mind()).thoughts.length, 2);
assert(!text(m).includes("Quokka"));
m = await P("mind-forget", [tv.id]);
assert.equal((await mind()).thoughts.length, 2);
assert.match(text(await P(`mind-start:${tv.id}`)), /isn't on your mind any more/);
ok("letting go");
warp(24);
assert.match(text(await P("mind")), /3 rounds count today/);
m = await P("mind-start");
const stale = pickId(m, await round(), true);
sql("UPDATE players SET more=json_set(more,'$.mind.round.at',json_extract(more,'$.mind.round.at')-3700000) WHERE id=?", ID.Ka);
assert.match(text(await P(stale)), /That round is over/);
ok("a round is kept for an hour");
// The fullest card: ten long reminders of nothing but punctuation
sql(
  "UPDATE players SET more=json_set(more,'$.mind.thoughts',json(?)) WHERE id=?",
  JSON.stringify(Array.from({ length: 10 }, (_, i) => ({ id: "x" + i, text: "*".repeat(240), isVerse: i % 2 === 0, since: 0, until: null }))),
  ID.Ka,
);
done(await command(ID.Ka, "Ka", "mind"));
m = await P("mind-start:choose", ["x0"]);
ok("the card stays within Discord's limits");
// A move to choose while he meditates: one button more than fits in a row
sql(
  "INSERT INTO activity_progress (player_id, activity_id, progress, seen_progress) VALUES (?,?,?,?) ON CONFLICT (player_id, activity_id) DO UPDATE SET progress=excluded.progress, seen_progress=excluded.seen_progress",
  ID.Ka,
  "tea_ceremony",
  4000,
  4000,
);
await P("train:meditation");
m = await P("status");
assert(ids(m).includes("kata") && ids(m).includes("mind"));
ok("kata and meditation buttons together fit");

// The API
assert.equal((await post("/api/mind/add", "Bo", { text: 'Narwhal *a* _b_ "c"\nd e f', isVerse: true })).status, 200);
let b = await mind("Bo");
const bid = b.thoughts[0].id;
assert.equal(b.thoughts[0].text, 'Narwhal *a* _b_ "c"\nd e f');
for (const body of [
  {},
  { text: 5 },
  { text: "a\u0000b", isVerse: false },
  { text: "x", isVerse: "yes" },
  { text: "x", until: -1 },
  { text: "x", until: 1.5 },
])
  assert.equal((await post("/api/mind/add", "Bo", body)).status, 400, JSON.stringify(body));
assert.equal((await post("/api/mind/add", "Bo", { text: "too short", isVerse: true })).error.code, "NOT_A_VERSE");
assert.equal((await post("/api/mind/add", "Bo", { text: "y".repeat(241) })).error.code, "THOUGHT_TOO_LONG");
const { describeMind } = await import(`${src}/shared/mind.js`);
const holds = describeMind((await state("Bo")).state, Date.now()).holds;
for (let i = 1; i < holds; i++) assert.equal((await post("/api/mind/add", "Bo", { text: `Ibex ${i}`, until: i === 2 ? 5 : null })).status, 200);
assert.equal((await post("/api/mind/add", "Bo", { text: "Ibex too many" })).error.code, "MIND_FULL");
assert.equal((await post("/api/mind/forget", "Bo", { id: (await mind("Bo")).thoughts.at(-1).id })).state.mind.thoughts.length, holds - 1);
assert.equal((await post("/api/mind", "Bo", { verse: "nope" })).error.code, "NO_VERSE");
assert.equal((await post("/api/mind", "Bo", { verse: "__proto__" })).error.code, "NO_VERSE");
const answersOf = (p) =>
  p.passes.map((gaps) =>
    gaps.map(([w, c, n]) =>
      c.findIndex(
        (x) =>
          x.toLowerCase() ===
          wordsOf(p.text)
            .slice(w, w + n)
            .join(" ")
            .toLowerCase(),
      ),
    ),
  );
let a = await post("/api/mind", "Bo", { verse: bid });
let pl = a.state.mind.round;
assert.equal(pl.passes.length, 3);
let answers = answersOf(pl);
const fin = (body) => post("/api/mind/done", "Bo", body);
for (const bad of [
  {},
  { id: pl.id },
  { id: pl.id, answers, misses: -1 },
  { id: pl.id, answers: [[3]], misses: 0 },
  { id: pl.id, answers: "x", misses: 0 },
])
  assert.equal((await fin(bad)).status, 400, JSON.stringify(bad));
assert.equal((await fin({ id: pl.id, answers, misses: 0 })).error.code, "NOT_A_ROUND");
await sleep(answers.flat().length * 150 + 100);
assert.equal((await fin({ id: pl.id, answers: answers.map((p) => p.map((c) => (c + 1) % 3)), misses: 0 })).error.code, "NOT_A_ROUND");
a = await fin({ id: pl.id, answers, misses: 1 });
assert.equal(a.round.news, "done");
assert(a.round.worthMs >= 3600000);
assert.equal(a.state.mind.learned[bid].stage, 1);
assert.equal((await fin({ id: pl.id, answers, misses: 0 })).error.code, "ROUND_IS_OVER");
a = await post("/api/mind", "Bo");
a = await fin({ id: a.state.mind.round.id, answers: [], misses: 3 });
assert.equal(a.round.news, "over");
assert.equal(a.round.worthMs, 0);
a = await post("/api/mind", "Bo", { isShort: true });
assert.equal(a.state.mind.round.passes.length, 1);
a = await post("/api/mind/forget", "Bo", { id: bid });
assert(!a.state.mind.learned[bid] && !a.state.mind.thoughts.some((t) => t.id === bid));
for (const path of ["/api/mind", "/api/mind/done", "/api/mind/add", "/api/mind/forget"])
  assert.equal((await api("POST", path, "nope", {})).status, 401);
ok("the routes: long round, a wrong one, adding, forgetting, full, too short");
assert(!/Narwhal|Ibex/.test(JSON.stringify(await api("GET", "/api/players", K.Ka))));
await sleep(300);
const log = fs.readFileSync(SERVER_LOG, "utf8");
assert(log.includes("/discord/interactions") || log.length > 0);
assert(!/Quokka|Zebra|Yak|Narwhal|Ibex/.test(log), "a text in the log");
assert(!/Quokka|Zebra|Yak|Narwhal|Ibex/.test(JSON.stringify(sql("SELECT * FROM dojo_log"))));
ok("no text in the server's log, the dojo's log or anybody else's list");
console.log("ALL PASSED");
