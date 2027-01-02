// Broken saves, two players in one browser, and no storage at all: the page still opens.
import { api, BASE, join, sleep, warp } from "../lib.js";
import { withMenu as chromium } from "../browser.js";
import assert from "node:assert";
const B = BASE + "/";
const base = 650000000000000000n + BigInt(Date.now()) * 1000n;
const a = await join(String(base), "Anna"),
  z = await join(String(base + 1n), "Zoe");
warp(2);
for (const k of [a, z]) await api("POST", "/api/sync", k, { seen: true });
const b = await chromium.launch();
const errs = [];
await Promise.all([
  (async () => {
    const c = await b.newContext({ reducedMotion: "reduce" });
    c.setDefaultTimeout(5000);
    const p1 = await c.newPage();
    c.setDefaultTimeout(6000);
    await p1.clock.install();
    await p1.goto(B + "#key=" + a);
    await p1.waitForSelector(".panel");
    await sleep(400);
    const p2 = await c.newPage();
    p2.on("pageerror", (e) => errs.push(e.message));
    await p2.goto(B + "#key=" + z);
    await p2.waitForSelector(".panel");
    await sleep(300);
    await p1.route("**/api/**", (r) => r.abort());
    await p1.click("text=Tea Shop");
    await p1.clock.fastForward(61_000);
    await sleep(200);
    await p2.route("**/api/**", async (r) => {
      await sleep(900);
      await r.continue();
    });
    await p2.reload();
    await sleep(450);
    const early = await p2.evaluate(() => document.querySelector(".standing h2")?.textContent ?? "(waiting)");
    await p2.waitForSelector(".panel");
    await sleep(1900);
    assert.notEqual(early, "Anna");
    assert.equal(await p2.textContent(".standing h2"), "Zoe");
    assert.equal((await api("GET", "/api/state", z)).summary.activityId, "meditation");
    console.log(`ok two players, one browser: Zoe's tab first shows "${early}", never Anna, and Anna's offline switch isn't sent as Zoe's`);
  })(),
  (async () => {
    const c = await b.newContext({ reducedMotion: "reduce" });
    c.setDefaultTimeout(5000);
    const p = await c.newPage();
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(B + "#key=" + a);
    await p.waitForSelector(".panel");
    for (const bad of [
      "{not json",
      '{"mark":"' + a.slice(-8) + '"}',
      '{"mark":"' + a.slice(-8) + '","rulesVersion":"1.0.0","state":{"progress":5},"clock":{},"switches":"x"}',
      '"text"',
      "null",
    ]) {
      await p.goto(B + "icon.svg");
      await p.evaluate((x) => localStorage.setItem("sensei.save", x), bad);
      await p.goto(B);
      await p.waitForSelector(".panel");
    }
    assert.equal(await p.textContent(".standing h2"), "Anna");
    console.log("ok five kinds of mangled save: the page still opens");
  })(),
  (async () => {
    const c = await b.newContext({ reducedMotion: "reduce" });
    c.setDefaultTimeout(5000);
    await c.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new Error("blocked");
        },
      });
    });
    const p = await c.newPage();
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(B + "#key=" + a);
    await p.waitForSelector(".panel");
    console.log("ok local storage blocked: still playable");
  })(),
]);
assert.deepEqual(errs, []);
await b.close();
