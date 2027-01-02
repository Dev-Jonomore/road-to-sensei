// The tutorial in the tea room: follow the arrow, skip it, and see it again.
import { api, BASE as B, join, SHOTS, sleep } from "../lib.js";
import { chromium, AXE } from "../browser.js";
import assert from "node:assert";
let n = 0;
const ok = (t) => console.log("  ok " + ++n + " " + t);
const errs = [];
const at = BigInt(Date.now()) * 1000n;
const ID = {},
  K = {};
for (const [i, name] of ["Learner", "Skipper", "Calm", "Lazy"].entries()) {
  ID[name] = String(860000000000000000n + at + BigInt(i));
  K[name] = await join(ID[name], name);
  await api("POST", "/api/activity", K[name], { activityId: "tea_ceremony" });
  await api("POST", "/api/sync", K[name], { seen: true });
}
const b = await chromium.launch();
const open = async (who, opts = {}) => {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 }, bypassCSP: true, ...opts }),
    p = await c.newPage();
  p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => errs.push(`${who}: ${e.message}`));
  p.on("console", (m) => m.type() === "error" && errs.push(`${who}: ${m.text().slice(0, 200)}`));
  await p.goto(`${B}/#key=${K[who]}`);
  await p.waitForSelector(".hud");
  await sleep(600);
  for (let i = 0; i < 2 && (await p.$("dialog[open]")); i++) {
    await p.locator("dialog[open] button").last().click();
    await sleep(150);
  }
  return { c, p };
};
const THINGS = { pot: [122, 64], guest: null, sink: [54, 78] };
// Finds the arrow on the canvas by its colour, and taps a bit below its tip.
const arrow = (p) =>
  p.evaluate(() => {
    const c = document.querySelector("canvas.pixels"),
      g = c.getContext("2d"),
      { width, height } = c;
    const d = g.getImageData(0, 0, width, height).data;
    const hits = new Map();
    const is = (i) => d[i] > 235 && d[i + 1] > 195 && d[i + 1] < 250 && d[i + 2] < 150;
    const unit = Math.max(1, Math.round(width / c.getBoundingClientRect().width));
    void unit;
    let best = null;
    const cell = (window.__cell ??= 1);
    void cell;
    for (let y = 0; y < height; y += 2)
      for (let x = 0; x < width; x += 2)
        if (is((y * width + x) * 4)) {
          const k = `${Math.round(x / 24)},${Math.round(y / 24)}`;
          hits.set(k, (hits.get(k) ?? 0) + 1);
        }
    void best;
    return { width, height, most: [...hits].sort((a, z) => z[1] - a[1]).slice(0, 3) };
  });
void arrow;
void THINGS;
await Promise.all([
  (async () => {
    const { c, p } = await open("Learner");
    await sleep(4000);
    assert.equal(await p.$(".lesson"), null, "it came by itself");
    await p.keyboard.press("m");
    await p.click("text=How to make tea");
    await p.waitForSelector(".lesson >> text=1 of 3");
    await sleep(2500);
    await p.screenshot({ path: `${SHOTS}/lesson-1.png` });
    await p.addScriptTag({ path: AXE });
    const v = await p.evaluate(async () =>
      (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] })).violations.map(
        (q) =>
          q.id +
          ": " +
          q.nodes
            .slice(0, 2)
            .map((x) => x.target.join(" "))
            .join("; "),
      ),
    );
    assert.deepEqual(v, []);
    const box = await p.$eval("canvas.pixels", (e) => {
      const r = e.getBoundingClientRect();
      return [r.width, r.height];
    });
    const at = (x, y) => [(x * box[0]) / 1280, (y * box[1]) / 800];
    const steps = [];
    const t0 = Date.now();
    const step = async () => ((await p.$(".lesson")) ? await p.textContent(".lesson b") : "gone");
    const tap = async (x, y) => p.mouse.click(...at(x, y));
    // Kettle and first pot stand left on the sideboard (1280 x 800: about 560, 240), the guest at the first table, the sink at the left.
    await tap(560, 240);
    await p.waitForSelector(".lesson >> text=2 of 3", { timeout: 15000 });
    steps.push(`made after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await p.screenshot({ path: `${SHOTS}/lesson-2.png` });
    await sleep(3200);
    for (let i = 0; i < 6 && /2 of 3/.test(await step()); i++) {
      await tap(375, 385);
      await sleep(3500);
    }
    await p.waitForSelector(".lesson >> text=3 of 3", { timeout: 9000 });
    steps.push(`served after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await sleep(6500);
    for (let i = 0; i < 6 && /3 of 3/.test(await step()); i++) {
      await tap(375, 385);
      await sleep(2600);
      await tap(355, 250);
      await sleep(3800);
    }
    await p.waitForSelector(".lesson >> text=Well done", { timeout: 9000 });
    steps.push(`washed after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await sleep(400);
    await p.screenshot({ path: `${SHOTS}/lesson-3.png` });
    {
      const w = await p.evaluate(async () => (await window.axe.run(".lesson", { runOnly: ["wcag2aa"] })).violations.map((q) => q.id));
      assert.deepEqual(w, []);
    }
    await p.click("text=Got it");
    await sleep(150);
    assert.equal(await p.$(".lesson"), null);
    await p.reload();
    await p.waitForSelector(".hud");
    await sleep(900);
    assert.equal(await p.$(".lesson"), null);
    ok("following it: " + steps.join(", ") + ", and it only comes when you ask for it");
    await p.keyboard.press("Escape");
    await p.keyboard.press("m");
    await p.click("text=How to make tea");
    await p.waitForSelector(".lesson >> text=1 of 3");
    assert.equal(await p.$(".menu"), null);
    ok("the menu brings it back");
    await c.close();
  })(),
  (async () => {
    const { c, p } = await open("Skipper", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await p.tap(".menu-button");
    await p.locator("text=How to make tea").tap();
    await p.waitForSelector(".lesson");
    await sleep(2500);
    await p.touchscreen.tap(20, 300);
    await sleep(700);
    await p.screenshot({ path: `${SHOTS}/lesson-phone.png` });
    const box = await p.locator(".lesson button").boundingBox();
    assert(box.height >= 44);
    const over = await p.evaluate(() => {
      const a = document.querySelector(".lesson").getBoundingClientRect(),
        s = document.querySelector(".stock").getBoundingClientRect();
      return a.bottom > s.top;
    });
    assert.equal(over, false, "it lies over the oil");
    await p.tap(".lesson button");
    await sleep(200);
    assert.equal(await p.$(".lesson"), null);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    ok("skipped with one tap, on a phone");
    await c.close();
  })(),
  (async () => {
    const { c, p } = await open("Calm", { reducedMotion: "reduce" });
    await p.keyboard.press("m");
    await p.waitForSelector(".menu");
    assert.equal(await p.$("text=How to make tea"), null);
    ok("nobody gets it who wants no movement");
    await c.close();
  })(),
  (async () => {
    const { c, p } = await open("Lazy");
    await p.keyboard.press("m");
    await p.click("text=How to make tea");
    await p.waitForSelector(".lesson");
    await sleep(34000);
    assert.match(await p.textContent(".lesson b"), /1 of 3/);
    ok("what he does by himself doesn't count as learned");
    await c.close();
  })(),
]);
await b.close();
assert.deepEqual(errs, []);
ok("no errors on any page");
console.log("ALL PASSED");
