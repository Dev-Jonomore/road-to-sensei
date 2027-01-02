// the dojo with the music on: Neon Kata plays wherever you are, its beat is the one the row is shown on, and every cut is a note
import { api, BASE as B, join, sleep } from "../lib.js";
import { chromium } from "../browser.js";
import assert from "node:assert";
const ok = (t) => console.log("  ok " + t);
const key = await join("300000000000000007", "Mu", "ninja");
await api("POST", "/api/outside", key, { outside: { place: "dojo", x: 255, y: 380 }, seen: true });
const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const c = await b.newContext({ viewport: { width: 900, height: 700 } });
const p = await c.newPage();
const errs = [],
  got = [];
p.on("pageerror", (e) => errs.push(e.message));
p.on(
  "request",
  (r) =>
    /\.mp3/.test(r.url()) &&
    got.push(
      r
        .url()
        .split("/")
        .pop()
        .replace(/-[\w-]{8}\.mp3$/, ""),
    ),
);
await p.addInitScript(() => {
  localStorage.setItem("sensei.music", "on");
  localStorage.setItem("sensei.kata", "seen");
  window.notes = [];
  window.ctxs = [];
  const A = window.AudioContext;
  window.AudioContext = class extends A {
    constructor(o) {
      super(o);
      window.ctxs.push(this);
      this.hint = o.latencyHint;
    }
    createBufferSource() {
      const s = super.createBufferSource(),
        start = s.start.bind(s),
        me = this;
      s.start = (w, ...r) => {
        window.notes.push({ hint: me.hint, when: w, now: me.currentTime, at: performance.now(), long: s.buffer?.duration, offset: r[0] });
        return start(w, ...r);
      };
      return s;
    }
  };
});
await p.goto(`${B}/#key=${key}`);
await p.waitForSelector(".hud");
await sleep(800);
for (let i = 0; i < 3 && (await p.$("dialog[open]")); i++) {
  await p.locator("dialog[open] button").last().click();
  await sleep(250);
}
await p.mouse.click(450, 300);
await sleep(2500);
assert(got.includes("leave-the-light-on"), got.join());
assert(!got.includes("neon-kata"));
ok("outside: " + got.join(", "));
await p.keyboard.press("m");
await p.click(".train-yourself button:last-child");
await p.waitForSelector("dialog.kata");
await sleep(3500);
assert(got.includes("neon-kata") && got.includes("neon-kata-drums"), got.join());
ok("on the mat: " + got.slice(-2).join(", "));
await p.click("text=Start a round");
await p.waitForSelector('.cuts[data-on="true"]', { timeout: 15000 });
const { notes, n } = await p.evaluate(() => ({ notes: window.notes, n: window.ctxs.length }));
const shown = notes.filter((x) => x.hint === "interactive");
assert.equal(n, 2);
assert.equal(shown.length, 3);
const song = notes.filter((x) => x.hint !== "interactive" && x.long > 100).at(-2);
const gaps = shown.slice(1).map((x, i) => x.at - shown[i].at);
assert(
  gaps.every((g) => Math.abs(g - 480) < 45),
  gaps.join(),
);
const began = song.at + (song.when - song.now - (song.offset ?? 0)) * 1000;
const lead = song.long > 153.61 ? 80 : 0;
const off = shown.map((x) => {
  const d = (((x.at - began - lead) % 480) + 480) % 480;
  return Math.round(d > 240 ? d - 480 : d);
});
console.log("    ms after the beat of the song:", off.join(), "between two cuts:", gaps.map(Math.round).join());
assert(
  off.every((d) => d > -40 && d < 130),
  off.join(),
);
ok("shown on the beat of the song, one note each");
const rows = (await api("GET", "/api/state", key)).state.kata.round.rows.map((r) => r.map(([, x]) => x).join(""));
await p.keyboard.press({ L: "ArrowLeft", U: "ArrowUp", R: "ArrowRight", D: "ArrowDown" }[rows[0][0]]);
await sleep(150);
assert.equal(await p.evaluate(() => window.notes.filter((x) => x.hint === "interactive").length), 4);
ok("and mine is a note, too");
await p.keyboard.press("Escape");
await p.waitForSelector("dialog.kata", { state: "detached" });
await sleep(2500);
assert.equal(got.at(-1), "leave-the-light-on", got.join());
assert.equal(await p.evaluate(() => window.ctxs[1].state), "closed");
ok("back outside the other song goes on");
assert.deepEqual(errs, []);
await b.close();
console.log("ALL PASSED");
