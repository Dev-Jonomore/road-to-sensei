// The closed door: what someone without a link sees.
import { BASE, SHOTS } from "../lib.js";
import { withMenu as chromium, AXE } from "../browser.js";
import assert from "node:assert";
const B = BASE + "/";
const b = await chromium.launch();
const errs = [];
for (const [w, h] of [
  [1280, 800],
  [390, 844],
  [320, 568],
]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
  c.setDefaultTimeout(6000);
  const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 150)));
  await p.goto(B);
  await p.waitForSelector(".gate img.brand");
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(500);
  const m = await p.evaluate(() => {
    const i = document.querySelector("img.brand"),
      r = i.getBoundingClientRect();
    return { loaded: i.naturalWidth, shown: [r.width, r.height], sideways: document.documentElement.scrollWidth > innerWidth, alt: i.alt };
  });
  assert.equal(m.loaded, 211);
  assert.deepEqual(m.shown, [211, 97]);
  assert.equal(m.sideways, false);
  assert.equal(m.alt, "Road to Sensei");
  await p.screenshot({ path: `${SHOTS}/gate-${w}.png` });
}
assert.deepEqual(errs, []);
{
  const c = await b.newContext({ bypassCSP: true, reducedMotion: "reduce" });
  const p = await c.newPage();
  await p.goto(B);
  await p.waitForSelector(".gate img.brand");
  await p.addScriptTag({ path: AXE });
  const v = await p.evaluate(async () => (await window.axe.run()).violations.map((x) => x.id + ": " + x.nodes[0].html.slice(0, 80)));
  assert.deepEqual(v, []);
}
console.log("ok the closed door shows the sign at 1280, 390 and 320 wide, pixel for pixel, and passes the accessibility scan");
await b.close();
