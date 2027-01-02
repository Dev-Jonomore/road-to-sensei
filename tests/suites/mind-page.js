// Meditating yourself on the page, and what's on your mind.
import { api, BASE as B, DIR, join, SHOTS, sleep, sql } from "../lib.js";
import { chromium, AXE } from "../browser.js";
import assert from "node:assert";
const M = await import(DIR + "/shared/mind.js"),
  { HAIKU } = await import(DIR + "/shared/verses.js");
const errs = [],
  results = [];
const at = BigInt(Date.now()) * 1000n;
const NAMES = ["Mind0", "Mind1", "Mind2", "Mind3", "Mind4", "Mind5"];
const ID = Object.fromEntries(NAMES.map((n, i) => [n, String(850000000000000000n + at + BigInt(i))]));
const K = {};
for (const n of NAMES) K[n] = await join(ID[n], n);
for (const n of NAMES) await api("POST", "/api/activity", K[n], { activityId: "meditation" });
const SHOT = SHOTS;
const b = await chromium.launch();
const test = async (name, f) => {
  const t = Date.now();
  try {
    const x = await f();
    results.push(`  ok ${name}${x ? ": " + x : ""} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
  } catch (e) {
    results.push(`FAIL ${name}: ${e.message.split("\n").slice(0, 5).join(" | ")}`);
  }
};
const open = async (who, width, height, more = {}, { knows = false } = {}) => {
  const touch = width < 600 || height < 450;
  const c = await b.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, bypassCSP: true, ...more });
  const p = await c.newPage();
  p.setDefaultTimeout(9000);
  if (knows) await p.addInitScript(() => localStorage.setItem("sensei.mind", "seen"));
  p.on("pageerror", (e) => errs.push(`${who} ${width}: ${e.message}`));
  p.on(
    "console",
    (m) => ["error", "warning"].includes(m.type()) && !/willReadFrequently/.test(m.text()) && errs.push(`${who} ${width}: ${m.text().slice(0, 200)}`),
  );
  await p.goto(`${B}/#key=${K[who]}`);
  await p.waitForSelector(".hud");
  await sleep(400);
  for (let i = 0; i < 2 && (await p.$("dialog[open]")); i++) {
    await p.locator("dialog[open] button").last().click();
    await sleep(250);
  }
  return { c, p };
};
const state = async (who) => (await api("GET", "/api/state", K[who])).state;
const sit = async (p) => {
  await p.click('[data-spot="you"]');
  await p.click('.card .train-yourself button:has-text("Meditate")');
  await p.waitForSelector("dialog.mind");
};
/** plays what's on the screen with the answers from the server's round. @param wrong so many wrong picks first */
const play = async (p, who, { wrong = 0, shot } = {}) => {
  await p.waitForSelector(".mind .words button"); // the server has answered, so there is a round to ask for
  const r = (await state(who)).mind.round;
  for (const [n, gaps] of r.passes.entries()) {
    const go = p.locator(".mind .words .quiet");
    if (await go.count()) await go.click();
    await p.waitForSelector('.mind .words[data-on="true"] button');
    for (const [g, gap] of gaps.entries()) {
      const right = gap[1].findIndex((_, i) => M.isRight(r, gap, i));
      if (wrong > 0) {
        const bad = (right + 1) % 3;
        await p.keyboard.press(String(bad + 1));
        wrong--;
        if (await p.waitForSelector("text=Your mind has wandered off", { timeout: 300 }).catch(() => null)) return r;
        await p.waitForSelector(`.words button:nth-child(${bad + 1})[aria-disabled="true"]`);
      }
      if (shot && n === 2 && g === Math.min(2, gaps.length - 1)) await p.screenshot({ path: `${SHOT}/${shot}.png` });
      await sleep(170);
      if (g % 2) await p.keyboard.press(String(right + 1));
      else await p.locator(".mind .words button").nth(right).click();
    }
  }
  return r;
};
await Promise.all([
  test("the lesson, then a round, and the server counts it", async () => {
    const { c, p } = await open("Mind0", 1300, 800);
    await sit(p);
    await sleep(300);
    await p.screenshot({ path: `${SHOT}/t36-door.png` });
    await p.click(".mind button:has-text('Sit down')");
    await p.waitForSelector(".mind >> text=Breathe in");
    await sleep(1500);
    await p.screenshot({ path: `${SHOT}/t36-lesson.png` });
    await p.click("text=I've read it");
    await p.click('.words button:has-text("tea")');
    await p.waitForSelector("text=Not that one");
    await p.click('.words button:has-text("lamp")');
    await p.click('.words button:has-text("nothing")');
    await p.waitForSelector(".mind >> text=Breathe");
    await p.click("text=Go on");
    for (const w of ["warm", "room", "until", "ready"]) await p.click(`.words button:has-text("${w}")`);
    await p.waitForSelector("text=That's all there is to it");
    assert.equal((await state("Mind0")).mind.round, null);
    await p.click("text=Once more");
    await p.waitForSelector("text=I've read it");
    const before = (await api("GET", "/api/state", K.Mind0)).state.progress.meditation;
    const r = await play(p, "Mind0", { shot: "t36-round" });
    await p.waitForSelector("text=/That's worth .* of training/");
    await sleep(300);
    await p.screenshot({ path: `${SHOT}/t36-done.png` });
    assert.equal((await p.textContent(".mind blockquote")).replace(HAIKU[r.verse].by, ""), r.text);
    const s = await state("Mind0");
    assert.equal(s.mind.learned[r.verse].stage, 1);
    assert(s.progress.meditation > before + 100, `${before} ${s.progress.meditation}`);
    await p.click(".mind >> text=Leave");
    await p.waitForSelector("dialog.mind", { state: "detached" });
    await c.close();
    return r.verse;
  }),
  test("three mistakes, and it's over; then the same one again", async () => {
    const { c, p } = await open("Mind1", 1300, 800, {}, { knows: true });
    await sit(p);
    await p.click("text=Start a round");
    const r = await play(p, "Mind1", { wrong: 3 });
    await p.waitForSelector("text=Your mind has wandered off");
    await sleep(400);
    const s = await state("Mind1");
    assert.equal(s.mind.round, null);
    assert.deepEqual(s.mind.learned, {});
    await p.click("text=Once more");
    await p.waitForSelector("text=I've read it");
    assert.equal((await state("Mind1")).mind.round.verse, r.verse);
    await p.keyboard.press("Escape");
    await p.waitForSelector("dialog.mind", { state: "detached" });
    await c.close();
  }),
  test("writing something down, meditating on it, letting go of it", async () => {
    const { c, p } = await open("Mind2", 1300, 800, {}, { knows: true });
    await p.keyboard.press("m");
    await p.click(".menu >> text=Learn something");
    await p.keyboard.type("My own words, which");
    await p.keyboard.press("Enter");
    await p.keyboard.type("nobody else will ever read.");
    await p.click("text=Put it on your mind");
    await p.waitForSelector(".mind-list li >> text=To know by heart, new");
    await p.click(".menu >> text=Remind me");
    await p.keyboard.type("Call grandma");
    const d = new Date(Date.now() + 864e5);
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    await p.fill('input[type="date"]', day);
    await p.click("text=Put it on your mind");
    await p.waitForSelector("text=A reminder, tomorrow");
    await p.locator(".mind-list").scrollIntoViewIfNeeded();
    await sleep(200);
    await p.screenshot({ path: `${SHOT}/t36-list.png` });
    await p.click("text=Meditate on it");
    await p.waitForSelector("text=From your own mind");
    await p.click("text=Start a round");
    await p.waitForSelector("text=I've read it");
    const r = await play(p, "Mind2");
    assert.equal(r.text, "My own words, which\nnobody else will ever read.");
    await p.waitForSelector("text=/That's worth/");
    await p.click(".mind >> text=Leave");
    await p.keyboard.press("m");
    await p.waitForSelector(".mind-list li >> text=To know by heart, 1 of 6");
    await p.locator(".mind-list li").first().getByText("Let go").click();
    await p.click("text=Let it go");
    await p.waitForFunction(() => document.querySelectorAll(".mind-list li").length === 1);
    const s = await state("Mind2");
    assert.equal(s.mind.thoughts.length, 1);
    assert.equal(new Date(s.mind.thoughts[0].until).getDate(), d.getDate());
    const others = JSON.stringify(await api("GET", "/api/players", K.Mind3)) + JSON.stringify(sql("SELECT * FROM dojo_log"));
    assert(!/grandma|own words/.test(others));
    await c.close();
  }),
  test("a reminder drifts by while he meditates, and a silly thought goes away with a tap", async () => {
    await api("POST", "/api/mind/add", K.Mind3, { text: "Water the plants", isVerse: false, until: null });
    const { c, p } = await open("Mind3", 1300, 800, {}, { knows: true });
    const wait = 180000 - (Date.now() % 180000);
    await p.clock.install().catch(() => {});
    await c.close();
    const q = await open("Mind3", 1300, 800, {}, { knows: true });
    await sit(q.p);
    await q.p.click("text=Start a round");
    await q.p.click("text=I've read it");
    await q.p.waitForSelector(".silly button", { timeout: 9000 });
    await sleep(4500);
    await q.p.screenshot({ path: `${SHOT}/t36-silly.png` });
    const box = await q.p.locator(".silly button").first().boundingBox();
    await q.p.mouse.click(box.x + box.width / 2 + 4, box.y + box.height / 2);
    await q.p.waitForFunction(() => document.querySelectorAll(".silly button:not([data-gone='true'])").length === 0);
    await q.c.close();
    return `the next one drifts by in ${(wait / 1000).toFixed(0)} s`;
  }),
  test("phones: everything fits, also with a long text", async () => {
    const text =
      "For everything there is a season, and a time for every matter under heaven:\na time to be born, and a time to die;\na time to plant, and a time to pluck up what is planted;\na time to weep, and a time to laugh.";
    await api("POST", "/api/mind/add", K.Mind4, { text, isVerse: true, until: null });
    const bad = [];
    for (const [w, h] of [
      [390, 844],
      [320, 568],
      [844, 390],
    ]) {
      const { c, p } = await open("Mind4", w, h, {}, { knows: true });
      await p.tap('[data-spot="you"]');
      await p.tap('.card .train-yourself button:has-text("Meditate")');
      await p.tap("text=Start a round");
      await p.tap("text=I've read it");
      await p.waitForSelector('.words[data-on="true"]');
      await sleep(400);
      await p.screenshot({ path: `${SHOT}/t36-phone-${w}.png` });
      const m = await p.evaluate(() => {
        const out = (e) => {
          const r = e.getBoundingClientRect();
          return r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5;
        };
        const list = [...document.querySelectorAll(".mind > :not(.silly), .mind button")].filter((e) => !e.closest(".silly"));
        const now = document.querySelector('.mind i[data-now="true"]').getBoundingClientRect(),
          paper = document.querySelector(".mind blockquote").getBoundingClientRect();
        return {
          out: list.filter(out).map((e) => e.className || e.tagName),
          small: [...document.querySelectorAll(".mind .words button, .mind .doors button")].filter((e) => e.getBoundingClientRect().height < 44)
            .length,
          seen: now.top >= paper.top && now.bottom <= paper.bottom,
        };
      });
      if (m.out.length || m.small || !m.seen) bad.push(`${w}x${h} ${JSON.stringify(m)}`);
      await c.close();
    }
    assert.deepEqual(bad, []);
  }),
  test("no accessibility problems, and with still pictures it works, too", async () => {
    const { c, p } = await open("Mind5", 1300, 800, { reducedMotion: "reduce" }, { knows: true });
    await p.addScriptTag({ path: AXE });
    const axe = async (what) =>
      assert.deepEqual(
        await p.evaluate(async () =>
          (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] })).violations.map(
            (q) =>
              q.id +
              ": " +
              q.nodes
                .slice(0, 3)
                .map((n) => n.target.join(" ") + " " + (n.any[0]?.message ?? n.all[0]?.message ?? ""))
                .join("; "),
          ),
        ),
        [],
        what,
      );
    await p.keyboard.press("m");
    await p.click("text=Remind me");
    await axe("the list with its form");
    await p.keyboard.press("Escape");
    await sleep(300);
    if (await p.$(".menu")) await p.click('.menu [aria-label*="lose"]');
    await sit(p);
    await axe("before a round");
    await p.click("text=Start a round");
    await p.waitForSelector("text=I've read it");
    await axe("breathing");
    await p.click("text=I've read it");
    await p.waitForSelector('.words[data-on="true"] button');
    await axe("in a round");
    await c.close();
  }),
]);
console.log(results.join("\n"));
console.log(errs.length ? "FAIL page errors: " + [...new Set(errs)].join(" | ") : "  ok no errors on any page");
const isBad = results.some((r) => r.startsWith("FAIL")) || errs.length;
if (!isBad) console.log("ALL PASSED");
await b.close();
process.exit(isBad ? 1 : 0);
