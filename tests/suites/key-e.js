// The key E at the lamp and at the door of a tea shop: in your own, and in a friend's.
import { api, BASE as B, join, SHOTS, sleep } from "../lib.js";
import { chromium } from "../browser.js";
import assert from "node:assert";
const ID = Object.fromEntries(["Mine", "Theirs"].map((n, i) => [n, String(860000000000000000n + BigInt(Date.now()) * 1000n + BigInt(i))]));
const K = {};
for (const n in ID) {
  K[n] = await join(ID[n], n);
  await api("POST", "/api/activity", K[n], { activityId: "tea_ceremony" });
  await api("POST", "/api/sync", K[n], { seen: true });
}
const b = await chromium.launch();
const errs = [];
const open = async () => {
  const c = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(`${B}/#key=${K.Mine}`);
  await p.waitForSelector(".hud");
  await sleep(500);
  for (let i = 0; i < 2 && (await p.$("dialog[open]")); i++) {
    await p.locator("dialog[open] button").last().click();
    await sleep(250);
  }
  return { c, p };
};
const go = async (p, keys, ms) => {
  for (const k of keys) await p.keyboard.down(k);
  await sleep(ms);
  for (const k of keys) await p.keyboard.up(k);
};
await Promise.all([
  (async () => {
    const { c, p } = await open();
    await p.waitForSelector('[data-spot="lamp"]');
    await sleep(900);
    await go(p, ["ArrowRight"], 2200);
    await go(p, ["ArrowDown"], 1200);
    for (let i = 0; i < 6 && !(await p.$(".card")); i++) {
      await go(p, [["ArrowDown", "ArrowRight", "ArrowUp"][i % 3]], 250);
      await p.keyboard.press("e");
      await sleep(250);
    }
    await p.screenshot({ path: `${SHOTS}/s1/e-mine.png` });
    await p.waitForSelector(".card .lamp-status");
    await p.keyboard.press("Escape");
    await sleep(200);
    assert.equal(await p.$(".card"), null);
    assert(await p.$('[data-spot="chest"]'));
    console.log("  ok E at your own lamp opens it");
    await c.close();
  })(),
  (async () => {
    const { c, p } = await open();
    await p.keyboard.press("m");
    await p.click('.plate:has(b:text-is("Theirs")) .visit');
    await p.waitForSelector(".sign-visit");
    if (await p.$(".menu")) await p.keyboard.press("m");
    await sleep(3500);
    await go(p, ["ArrowUp"], 1500);
    await go(p, ["ArrowRight"], 1100);
    for (let i = 0; i < 12 && !(await p.$(".card")); i++) {
      await go(p, [["ArrowRight", "ArrowDown", "ArrowUp"][i % 3]], 250);
      await p.keyboard.press("e");
      await sleep(250);
    }
    await p.screenshot({ path: `${SHOTS}/s1/e-theirs.png` });
    await p.waitForSelector(".card .plates");
    console.log("  ok and at a friend's it opens theirs");
    await c.close();
  })(),
]);
assert.deepEqual(errs, []);
console.log("ALL PASSED");
await b.close();
