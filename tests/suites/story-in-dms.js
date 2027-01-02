// The story in DMs: the button under the link, every card, its picture, and the way out
import { BASE, calls, command, DIR, press, sleep } from "../lib.js";
import assert from "node:assert/strict";
const { STORY } = await import(DIR + "/shared/story.js");
const ok = (n) => console.log("ok " + n),
  id = "471000000000000001";
await command(id, "Story", "play", {}, { guild: true });
let dm;
for (let i = 0; i < 100 && !dm; i++) {
  dm = (await calls(false)).find((x) => x.path === `/channels/dm-${id}/messages`)?.body;
  await sleep(50);
}
assert.equal(dm.components[0].components[0].custom_id, "intro:0");
ok("the first DM has the button under the link");
const beats = STORY.map(({ seconds }) => seconds / 0.8);
assert(beats.every((b) => Math.abs(b - Math.round(b)) < 1e-9));
assert.equal(Math.round(STORY.reduce((s, x) => s + x.seconds, 0) * 10), 512);
ok("every shot is a whole number of beats, 51.2 s in all");
let next = "intro:0";
for (let n = 0; n < STORY.length; n++) {
  const { status, json } = await press(id, "Story", next);
  assert.equal(status, 200);
  assert.equal(json.type, n === 0 ? 4 : 7, `card ${n} type ${json.type}`);
  const [e] = json.data.embeds;
  for (const [, text] of STORY[n].says) assert(e.description.includes(text));
  const r = await fetch(e.image.url.replace(/^https?:\/\/[^/]+/, BASE));
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-type"), n === 0 ? /gif/ : /png/);
  assert.equal(e.footer.text, `${n + 1} of ${STORY.length}`);
  const b = json.data.components[0].components;
  assert.equal(b.length, n === STORY.length - 1 ? 1 : 2);
  next = b[0].custom_id;
  assert.equal(b.at(-1).custom_id, n === STORY.length - 1 ? "who" : "status");
}
assert.equal(next, "who");
ok("all eight cards come one after the other, with their lines and pictures, and end in the dojo");
for (const bad of ["intro:99", "intro:-3", "intro:abc", "intro:1.7"]) {
  const { status, json } = await press(id, "Story", bad);
  assert.equal(status, 200);
  assert(json.data.embeds[0].image.url.match(/\/[1-8]\.(gif|png)$/));
}
ok("made-up numbers still lead to a card");
console.log("ALL PASSED");
