// What a new player is told, in Discord and by the rules the page uses.
import { api, calls, command, DIR, sleep } from "../lib.js";
import assert from "node:assert/strict";
const rules = await import(DIR + "/shared/rules.js"),
  format = await import(DIR + "/shared/format.js");
const ok = (name) => console.log("ok " + name);
const dms = async (id) => (await calls(false)).filter((x) => x.path === `/channels/dm-${id}/messages`).map((x) => x.body.content);
const waitFor = async (id, n) => {
  for (let i = 0; i < 100; i++) {
    const d = await dms(id);
    if (d.length >= n) return d;
    await sleep(50);
  }
  throw new Error("no DM");
};
const id = "470000000000000001";
await command(id, "Kai_*new*", "play", {}, { guild: true });
const first = (await waitFor(id, 1))[0];
assert(first.startsWith("**Welcome to the dojo, Kai\\_\\*new\\*.** " + format.GOAL));
assert(/Keep your lamp filled/.test(first) && /It's full now, which lasts 12h/.test(first) && /Send the cat to your friends' lamps/.test(first));
ok("the first DM says what it's for, and names are escaped");
assert(/<http[^>]*\/#key=[\w-]{43}>/.test(first));
assert(first.length < 2000, String(first.length));
ok("it has the link and fits in one message (" + first.length + " characters)");
await command(id, "Kai_*new*", "play", {}, { guild: true });
const second = (await waitFor(id, 2))[1];
assert(second.startsWith("**Your way into the dojo:**") && !second.includes("Welcome"));
ok("asking for the link again skips the welcome");
const key = /#key=([\w-]+)/.exec(second)[1];
const me = await api("POST", "/api/sync", key, { switches: [], progress: {}, seen: true });
assert.equal(me.summary.belt, "white");
assert.deepEqual(me.summary.nextBelt, rules.roadOf({ season: rules.seasonOf(Date.now()) }).belts[1]);
ok("the API knows the next belt");
const card = (await command(id, "Kai", "status")).json.data.embeds[0];
assert(
  card.description.includes(
    `You wear the white belt, and they call you Minarai (apprentice). The yellow belt comes at level ${me.summary.nextBelt.level}, and with it a new name: Deshi (pupil).`,
  ),
  card.description,
);
assert(card.title.endsWith("Minarai, level 1"));
ok("/status shows it too");
const at = (level, styles = 0) => {
  const s = rules.createState(0);
  s.stylesMastered = styles;
  s.progress = { ...s.progress, meditation: rules.progressForLevel(level) };
  return s;
};
for (const [level, belt, next] of [
  [3, "white", "yellow"],
  [4, "yellow", "orange"],
  [8, "yellow", "orange"],
  [9, "orange", "green"],
  [39, "purple", "brown"],
  [49, "brown", "black"],
]) {
  const s = rules.describe(at(level), 0);
  assert.equal(s.level, level);
  assert.equal(s.belt, belt);
  assert.equal(s.nextBelt.id, next);
  assert.equal(s.rank.belt, belt);
  assert(format.nextBeltText(s).startsWith(`The ${next} belt comes at level ${s.nextBelt.level}, and with it a new name: `));
}
assert.equal(rules.rankOf(at(1, 1)).id, "sensei");
assert.equal(rules.rankOf(at(50)).id, "shogun");
assert.equal(
  format.logSentence({ kind: "ranked_up", rankId: "ashigaru", actor: { name: "Mori" } }),
  "Mori earned the green belt and is called Ashigaru (foot soldier) now.",
);
assert.equal(format.logSentence({ kind: "ranked_up", rankId: "sensei", actor: { name: "Mori" } }), "Mori came home, and is the sensei now.");
assert.equal(format.logSentence({ kind: "ranked_up", rankId: "what", actor: { name: "Mori" } }), "Mori has a new name.");
assert.equal(format.logSentence({ kind: "blew_out", forfeitedMs: 1, actor: { name: "A" }, target: { name: "B" } }), "A blew out B's lamp.");
ok("a name for every belt, and the log can say so, old entries included");
assert.equal(rules.describe(at(50), 0).nextBelt, null);
assert.equal(format.nextBeltText({ nextBelt: null }), "");
ok("right on both sides of every border, and nothing after black");
console.log("ALL PASSED");
