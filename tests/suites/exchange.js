// The exchange try-out, served by the real server with its security rules: 30 days, on a phone and a computer.
import { BASE as B, SHOTS, sleep } from "../lib.js";
import { chromium } from "../browser.js";
import assert from "node:assert";
const b = await chromium.launch();
const errs = [];
await Promise.all(
  [
    ["phone", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }],
    ["desk", { viewport: { width: 1280, height: 800 } }],
  ].map(async ([name, opts]) => {
    const T = Date.now();
    const c = await b.newContext(opts),
      p = await c.newPage();
    p.setDefaultTimeout(6000);
    p.on("pageerror", (e) => errs.push(`${name}: ${e.message}`));
    p.on("console", (m) => m.type() === "error" && errs.push(`${name}: ${m.text().slice(0, 200)}`));
    await p.goto(`${B}/tools/exchange/`);
    await p.waitForSelector("#goods button");
    await sleep(900);
    const buttons = await p.$$eval("#goods button", (l) =>
      l.slice(0, 8).map((x) => `${x.textContent.trim()}|${x.getAttribute("aria-label") ?? ""}|${Math.round(x.getBoundingClientRect().height)}`),
    );
    console.log("    " + name + ": " + buttons.join("  "));
    await p.screenshot({ path: `${SHOTS}/exchange-${name}.png` });
    let rings = 0;
    for (let day = 0; day < 40; day++) {
      const plus = p.locator("#goods button:not([disabled])");
      const n = await plus.count();
      if (n && day % 3 === 0)
        await plus
          .nth((day * 5) % n)
          .click({ timeout: 1500 })
          .catch(() => {});
      if (await p.isVisible("#ask")) await p.click("#no");
      const ring = p.locator("#ring");
      if (!(await ring.isVisible()) || !(await ring.isEnabled())) {
        await sleep(500);
        if (!(await ring.isVisible()) || !(await ring.isEnabled())) {
          await sleep(1500);
        }
      }
      if (!(await ring.isEnabled().catch(() => false))) break;
      const before = await p.textContent("#day");
      await ring.click().catch(() => {});
      await p
        .waitForFunction((d) => document.querySelector("#day").textContent !== d, before, { timeout: 3000 })
        .then(
          () => rings++,
          () => {},
        );
      await p.waitForFunction(() => !window.exchange.busy && !window.exchange.wet, null, { timeout: 4000 }).catch(() => {});
      if (day % 5 === 0) console.log(`    ${name} ${await p.textContent("#day")} after ${((Date.now() - T) / 1000).toFixed(1)} s`);
      if ((await p.textContent("#day")).includes("30/30")) break;
    }
    const end = `${await p.textContent("#day")}, all in all ${await p.textContent("#worth")}`;
    assert(rings >= 25, `${name}: only ${rings} bells, ${end}`);
    await sleep(1200);
    await p.screenshot({ path: `${SHOTS}/exchange-${name}-end.png` });
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    console.log(`  ok ${name}: ${rings} bells, ${end}`);
    await c.close();
  }),
);
await b.close();
assert.deepEqual([...new Set(errs)], []);
console.log("  ok no errors under the live site's security rules");
