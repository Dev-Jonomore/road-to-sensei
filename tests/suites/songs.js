// The songs: shuffling seam by seam with a fast clock, choosing, unlocking, and the panel.
import { api, BASE as B, DIR, join, SHOTS, sleep, sql } from "../lib.js";
import { chromium, AXE } from "../browser.js";
import assert from "node:assert";
const { RULES_VERSION } = await import(DIR + "/shared/rules.js");
const errs = [],
  results = [];
const at = BigInt(Date.now()) * 1000n;
const ID = {},
  K = {};
for (const [i, n] of ["Many", "Two", "Newbie", "Pins", "Real", "Theme"].entries()) {
  ID[n] = String(840000000000000000n + at + BigInt(i));
  K[n] = await join(ID[n], n);
  await api("POST", "/api/activity", K[n], { activityId: "meditation" });
}
const level = async (n, progress) => {
  for (const [a, x] of Object.entries(progress))
    sql(
      "insert into activity_progress (player_id, activity_id, progress, seen_progress) values (?, ?, ?, ?) on conflict (player_id, activity_id) do update set progress = excluded.progress, seen_progress = excluded.seen_progress",
      ID[n],
      a,
      x,
      x,
    );
  sql("update players set oil_until = ? where id = ?", Date.now() + 90 * 3600000, ID[n]);
  await api("POST", "/api/sync", K[n], { seen: true });
};
await level("Many", { meditation: 20000, martial_arts: 20000 });
await level("Two", { meditation: 3000 });
await level("Newbie", { meditation: 10 });
await level("Pins", { meditation: 20000 });
await level("Real", { meditation: 20000 });
await level("Theme", { meditation: 10 });
const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const test = async (name, f) => {
  const t = Date.now();
  try {
    const x = await f();
    results.push(`  ok ${name}${x ? ": " + x : ""} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
  } catch (e) {
    results.push(`FAIL ${name}: ${e.message.split("\n").slice(0, 4).join(" | ")}`);
  }
};
const fake = () => {
  const T = (window.__a = { sources: [], t: 0 });
  const now = () => T.t + performance.now() / 1000;
  class Param {
    constructor(v) {
      this.v = v;
      this.plan = [];
    }
    get value() {
      return this.at(T.ctx.currentTime);
    }
    set value(v) {
      this.v = v;
      this.plan = [];
    }
    at(t) {
      let v = this.v;
      for (const p of this.plan) {
        if (p.k === "set" && p.t <= t) v = p.v;
        if (p.k === "ramp") {
          if (t >= p.t) v = p.v;
          else if (t > p.from) {
            v = p.fv + ((p.v - p.fv) * (t - p.from)) / (p.t - p.from);
            break;
          }
        }
      }
      return v;
    }
    cancelScheduledValues(t) {
      this.v = this.at(t);
      this.plan = this.plan.filter((p) => p.t < t);
    }
    setValueAtTime(v, t) {
      this.plan.push({ k: "set", v, t });
    }
    linearRampToValueAtTime(v, t) {
      const last = this.plan.at(-1);
      this.plan.push({ k: "ramp", v, t, from: last.t, fv: last.v });
    }
  }
  class Node {
    connect(to) {
      this.to = to;
      return to;
    }
  }
  window.AudioContext = class {
    constructor() {
      this.t0 = now();
      this.state = "running";
      this.destination = new Node();
      T.ctx = this;
    }
    get currentTime() {
      return now() - this.t0;
    }
    resume() {
      this.state = "running";
    }
    suspend() {
      this.state = "suspended";
    }
    createGain() {
      const g = new Node();
      g.gain = new Param(1);
      return g;
    }
    createBufferSource() {
      const s = new Node();
      s.start = (when, offset) => {
        Object.assign(s, { when, offset });
        T.sources.push(s);
      };
      s.stop = (when) => {
        s.end = when;
      };
      return s;
    }
    async decodeAudioData(data) {
      return { duration: 153.6, name: new TextDecoder().decode(data) };
    }
  };
  T.list = () => T.sources.map((s) => ({ name: s.buffer.name, when: s.when, offset: s.offset, end: s.end ?? null }));
  T.loud = (t) =>
    T.sources
      .filter((s) => s.when <= t && (s.end ?? 1e9) > t)
      .map((s) => [s.buffer.name, +(s.to.gain.at(t) * s.to.to.gain.at(t)).toFixed(3)])
      .filter(([, v]) => v > 0.001);
};
const open = async (who, opts = {}) => {
  const c = await b.newContext({ viewport: { width: 1200, height: 800 }, bypassCSP: true, ...opts });
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(`${who}: ${e.message}`));
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && errs.push(`${who}: ${m.text().slice(0, 160)}`));
  p.mp3 = [];
  if (!opts.real) {
    await p.clock.install();
    await p.addInitScript(fake);
    await p.route("**/*.mp3", (r) => {
      const n = r
        .request()
        .url()
        .split("/")
        .pop()
        .replace(/-[\w-]{8}\.mp3$/, "");
      p.mp3.push(n);
      return r.fulfill({ status: 200, contentType: "audio/mpeg", body: n });
    });
  }
  await p.goto(`${B}/#key=${K[who]}`);
  await p.waitForSelector(".hud");
  if (!opts.real) await p.clock.runFor(800);
  else await sleep(600);
  for (let i = 0; i < 2 && (await p.$("dialog[open]")); i++) {
    await p.locator("dialog[open] button").last().click();
    await sleep(150);
  }
  return { c, p };
};
const panel = async (p) => {
  await p.click(".tools .music");
  await p.waitForSelector(".card .songs");
};
const rows = (p) =>
  p.$$eval(".card .songs li", (l) =>
    l.map((x) => `${x.querySelector("input").checked ? "(x)" : x.querySelector("input").disabled ? "(-)" : "( )"} ${x.textContent.trim()}`),
  );
await Promise.all([
  test("what's locked says when it opens, and can't be chosen", async () => {
    for (const [who, want] of [
      [
        "Two",
        [
          "(x) Shuffle one after the other, in any order",
          "( ) Midnight Oil new",
          "( ) Still Water new",
          "(-) Lantern River at level 15 in meditation",
        ],
      ],
      [
        "Newbie",
        [
          "(x) Shuffle as soon as there's more than one",
          "( ) Midnight Oil new",
          "(-) Still Water at level 5 in meditation",
          "(-) Lantern River at level 15 in meditation",
        ],
      ],
    ]) {
      const { c, p } = await open(who, { real: true });
      await panel(p);
      assert.deepEqual(await rows(p), want);
      await c.close();
    }
  }),
  test("choose, hear, reload, one click, and it's the same song", async () => {
    const { c, p } = await open("Pins", { real: true });
    await panel(p);
    await p.click(".card label:has-text('Still Water')");
    await p.waitForSelector(".card li:has-text('Still Water') >> text=playing");
    await p.waitForSelector(".tools .music >> text=Still Water");
    await p.keyboard.press("Escape");
    await sleep(100);
    assert.equal(await p.$(".card"), null, "Escape doesn't close the panel");
    assert.equal(await p.$eval(".tools .music", (e) => e.dataset.new), "true");
    await p.reload();
    await p.waitForSelector(".hud");
    await sleep(600);
    await p.mouse.click(600, 20);
    await p.waitForSelector(".tools .music >> text=Still Water");
    await p.click(".sign-you");
    await p.click(".card .scroll:has-text('Martial Arts')");
    await p.waitForSelector(".tools .music >> text=Neon Kata");
    await panel(p);
    assert.match(await p.textContent(".card .songs"), /Music for martial arts/);
    await p.click("text=Turn it off");
    await p.waitForSelector(".card >> text=Turn it on");
    assert.equal(await p.evaluate(() => localStorage.getItem("sensei.music")), "off");
    await c.close();
  }),
  test("panel and menu side by side, keyboard, accessibility", async () => {
    const { c, p } = await open("Real", { real: true });
    await panel(p);
    await p.click(".card label:has-text('Lantern River')");
    await p.waitForSelector(".card li:has-text('Lantern River') >> text=playing");
    await p.screenshot({ path: `${SHOTS}/songs-desk.png` });
    await p.addScriptTag({ path: AXE });
    const v = await p.evaluate(async () =>
      (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] })).violations.map(
        (q) =>
          q.id +
          ": " +
          q.nodes
            .slice(0, 2)
            .map((n) => n.target.join(" "))
            .join("; "),
      ),
    );
    assert.deepEqual(v, []);
    await p.keyboard.press("ArrowUp");
    await p.waitForSelector(".card li:has-text('Still Water') >> text=playing");
    await p.keyboard.press("m");
    await p.waitForSelector(".menu .songs");
    assert.equal(await p.$$eval(".songs input:checked", (x) => x.length), await p.$$eval(".songs", (x) => x.length));
    await c.close();
    const f = await open("Real", { real: true, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await f.p.tap(".tools .music");
    await sleep(300);
    await f.p.screenshot({ path: `${SHOTS}/songs-phone.png` });
    await f.c.close();
  }),
  test("outside: the theme, the market's song, the menu's, and keeping your own", async () => {
    const { c, p } = await open("Theme", { real: true });
    const got = [];
    p.on("request", (r) => {
      if (r.url().endsWith(".mp3")) got.push(r.url().split("/").at(-1));
    });
    await panel(p);
    await p.click("text=Turn it on");
    await p.waitForSelector(".tools .music >> text=Midnight Oil");
    await p.keyboard.press("Escape");
    assert(!got.some((u) => /leave|exact/.test(u)), "downloads too early");
    await p.keyboard.press("o");
    await p.waitForSelector(".tools .music >> text=Leave the Light On");
    await panel(p);
    assert.match(await p.textContent(".card .songs"), /Music outside/);
    await sleep(400);
    await p.screenshot({ path: `${SHOTS}/songs-outside.png` });
    await p.addScriptTag({ path: AXE });
    const v = await p.evaluate(async () =>
      (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] })).violations.map(
        (q) =>
          q.id +
          ": " +
          q.nodes
            .slice(0, 2)
            .map((n) => n.target.join(" "))
            .join("; "),
      ),
    );
    assert.deepEqual(v, []);
    // In front of the dojo he trains, whatever he did before, and the song goes with what he does.
    await p.waitForSelector(".card .songs >> text=your songs for martial arts");
    await p.click(".card label:has-text('What plays inside')");
    await p.waitForSelector(".tools .music >> text=Neon Kata");
    await p.click(".card label:has-text('Leave the Light On')");
    await p.waitForSelector(".tools .music >> text=Leave the Light On");
    await p.keyboard.press("Escape");
    assert(!got.some((u) => /grows/.test(u)));
    await p.keyboard.press("m");
    for (let i = 0; i < 40 && !got.some((u) => /grows/.test(u)); i++) await sleep(50);
    assert(
      got.some((u) => /grows/.test(u)),
      "no music for the menu",
    );
    await p.keyboard.press("m");
    await p.keyboard.press("o");
    await p.waitForSelector(".tools .music >> text=Midnight Oil");
    {
      const r = await api("POST", "/api/outside", K.Theme, { outside: { place: "market", x: 316, y: 420 }, seen: true });
      assert.equal(r.status, 200);
    }
    await p.reload();
    await p.waitForSelector(".hud");
    await sleep(600);
    await p.mouse.click(600, 20);
    await p.waitForSelector(".tools .music >> text=Exact Change");
    await c.close();
  }),
  test("the rules list the songs for everyone who asks", async () => {
    const r = await (await fetch(B + "/api/rules")).json();
    assert.equal(r.rulesVersion, RULES_VERSION);
    assert.equal(Object.values(r.activities).flatMap((a) => a.songs).length, 9);
  }),
]);
console.log(results.join("\n"));
console.log(errs.length ? "FAIL page errors: " + [...new Set(errs)].join(" | ") : "  ok no errors on any page");
await b.close();
process.exit(results.some((r) => r.startsWith("FAIL")) || errs.length ? 1 : 0);
