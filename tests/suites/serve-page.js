// Serving tea on the page: the lesson, a round with the counter, the keys, mistakes, phones, still pictures and no accessibility problems
import { api, BASE as B, DIR, join, SHOTS, sleep } from "../lib.js";
import { AXE, chromium } from "../browser.js";
import assert from "node:assert";
const { SERVE, NEIGHBORS, cupAt, sayingOf } = await import(DIR + "/shared/serve.js");
const at = BigInt(Date.now()) * 1000n;
const NAMES = ["Tea0", "Tea1", "Tea2", "Tea3"];
const ID = Object.fromEntries(NAMES.map((n, i) => [n, String(880000000000000000n + at + BigInt(i))]));
const K = {};
for (const n of NAMES) {
  K[n] = await join(ID[n], n);
  await api("POST", "/api/sync", K[n], { seen: true });
}
const state = async (n) => (await api("GET", "/api/state", K[n])).state;
const b = await chromium.launch();
const errs = [];
let failed = 0;
const began = Date.now();
const test = async (name, run) => {
  try {
    console.log(`  ok ${name}: ${(await run()) ?? "fine"} (${Math.round((Date.now() - began) / 1000)} s)`);
  } catch (error) {
    failed += 1;
    console.log(`FAIL ${name}: ${String(error.message).split("\n").slice(0, 6).join(" | ")}`);
  }
};
const open = async (who, width, height, options = {}, { knows = false } = {}) => {
  const c = await b.newContext({ viewport: { width, height }, ...options });
  if (knows) await c.addInitScript(() => window.localStorage.setItem("sensei.serve", "seen"));
  const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(`${who}: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error") errs.push(`${who}: ${m.text()}`); });
  await p.goto(`${B}/#key=${K[who]}`);
  await p.waitForSelector(".hud");
  return { c, p };
};
const toCounter = async (p) => {
  await p.click('[data-spot="you"]');
  await p.click('.card .train-yourself button:has-text("Serve tea")');
  await p.waitForSelector("dialog.serve");
};
const says = (p) => p.textContent(".serve p[role=status]");
const fits = async (p) => p.evaluate(() => {
  const dialog = document.querySelector("dialog.serve");
  const out = [...dialog.querySelectorAll("canvas, p, button, small")].filter((one) => {
    const { left, right, top, bottom } = one.getBoundingClientRect();
    return left < -0.5 || top < -0.5 || right > window.innerWidth + 0.5 || bottom > window.innerHeight + 0.5;
  }).map((one) => `${one.tagName} ${one.textContent.slice(0, 20)}`);
  return [...out, ...(dialog.scrollHeight > dialog.clientHeight + 1 ? [`it scrolls: ${dialog.scrollHeight} > ${dialog.clientHeight}`] : [])];
});
/** Plays what the server has made up. @param wrong so many wrong cups first. byKey: with 1 to 3 and Enter */
const play = async (p, who, { wrong = 0, byKey = false, shot, check } = {}) => {
  await p.waitForSelector(".serve .pots button");
  const round = (await state(who)).serve.round;
  let misses = 0;
  const go = async (label, key) => { await (byKey ? p.keyboard.press(key) : p.click(`.serve .pots button:has-text("${label}")`)); };
  for (const [t, { orders, turns }] of round.trays.entries()) {
    for (const order of orders) {
      await p.waitForSelector(`.serve p:has-text("${sayingOf(order)}")`);
      assert.equal(await says(p), `${NEIGHBORS[order.who].name}“${sayingOf(order)}”`);
      await sleep(230);
      if (shot && t === round.trays.length - 1 && order === orders.at(-1)) {
        await sleep(1700);
        await p.screenshot({ path: `${SHOTS}/${shot}-orders.png` });
      }
      if (check) assert.deepEqual(await fits(p), []);
      await go("Coming right up", "Enter");
    }
    for (const [n] of turns.entries()) {
      const { who: whose, tea } = cupAt(round, t, n);
      await p.waitForSelector(`.serve p:has-text("${NEIGHBORS[whose].name} holds out a cup")`);
      const words = await p.textContent("dialog.serve");
      for (const order of orders) assert(!words.includes(sayingOf(order)), "it's still there to read");
      if (check) assert.deepEqual(await fits(p), []);
      const pots = ["Green", "Roasted", "Cherry"];
      for (const bad of [0, 1, 2].filter((pot) => pot !== tea)) { // there are two wrong ones for every cup
        if (misses === wrong) break;
        await sleep(230);
        await go(pots[bad], `Digit${bad + 1}`);
        misses += 1;
        if (misses === SERVE.MISSES) return round;
        await p.waitForSelector(`.serve p:has-text("That's ${misses} of 3.")`);
        assert.equal(await p.getAttribute(`.serve .pots button:has-text("${pots[bad]}")`, "aria-disabled"), "true");
      }
      await sleep(230);
      await go(pots[tea], `Digit${tea + 1}`);
      if (shot && t === round.trays.length - 1 && n < 2) {
        await sleep(n === 0 ? 430 : 1000);
        await p.screenshot({ path: `${SHOTS}/${shot}-${n === 0 ? "pours" : "drinks"}.png` });
      }
    }
    if (t + 1 < round.trays.length) {
      await p.waitForSelector(".serve p:has-text('Everybody drinks')");
      await sleep(230);
      await go("Next, please", "Enter");
    }
  }
  return round;
};

await Promise.all([
  test("the lesson, then a round, and the server counts it", async () => {
    const { c, p } = await open("Tea0", 1300, 800);
    await toCounter(p);
    await p.click("text=Put the kettle on");
    await p.waitForSelector(".serve p:has-text('Keep it in your head')");
    await sleep(1500);
    await p.screenshot({ path: `${SHOTS}/serve-lesson.png` });
    await p.click("text=Coming right up");
    await p.waitForSelector(".serve p:has-text('No, wait. Cherry.')");
    await sleep(230);
    await p.click("text=Coming right up");
    await p.waitForSelector(".serve p:has-text('The kid holds out a cup')");
    for (let n = 0; n < 2; n += 1) { // wrong cups don't end a lesson
      await sleep(230);
      await p.click(`.serve .pots button:has-text("${["Green", "Roasted"][n]}")`);
    }
    await sleep(230);
    await p.click('.serve .pots button:has-text("Cherry")');
    await p.waitForSelector(".serve p:has-text('Grandma holds out a cup')");
    await sleep(230);
    await p.click('.serve .pots button:has-text("Green")');
    await p.waitForSelector("text=That's all there is to it");
    assert.equal((await state("Tea0")).serve.round, null);
    const before = (await state("Tea0")).progress.tea_ceremony ?? 0;
    await p.click("text=Once more");
    await play(p, "Tea0", { shot: "serve" });
    await p.waitForSelector("text=That's worth 1h of training");
    await p.screenshot({ path: `${SHOTS}/serve-done.png` });
    const after = await state("Tea0");
    assert(after.progress.tea_ceremony - before > 50);
    assert.equal(after.serve.round, null);
    assert.match(await p.textContent(".serve .doors"), /2 more rounds count today/);
    await p.click(".serve .doors >> text=Leave");
    await p.waitForSelector("dialog.serve", { state: "detached" });
    await c.close();
  }),
  test("with the keys alone, and a wrong cup; then three, and the kettle is cold", async () => {
    const { c, p } = await open("Tea1", 1100, 700, {}, { knows: true });
    await toCounter(p);
    await p.click("text=Start a round");
    await play(p, "Tea1", { wrong: 2, byKey: true });
    await p.waitForSelector("text=That's worth 1h of training");
    await p.click("text=Once more");
    await play(p, "Tea1", { wrong: 3 });
    await p.waitForSelector("text=The kettle has gone cold");
    await sleep(400);
    assert.equal((await state("Tea1")).serve.round, null);
    await p.keyboard.press("Escape");
    await p.waitForSelector("dialog.serve", { state: "detached" });
    await c.close();
  }),
  test("a double tap pours one cup", async () => {
    const { c, p } = await open("Tea3", 1000, 700, {}, { knows: true });
    await toCounter(p);
    await p.click("text=Start a round");
    await p.waitForSelector(".serve .pots button");
    const { orders } = (await state("Tea3")).serve.round.trays[0];
    await p.dblclick("text=Coming right up");
    assert.match(await says(p), new RegExp(`^${NEIGHBORS[orders[1].who].name}`));
    await c.close();
  }),
  test("phones: everything fits, lying down and standing up, and with still pictures", async () => {
    for (const [width, height, options] of [[320, 568, {}], [390, 844, {}], [740, 360, { reducedMotion: "reduce" }]]) {
      const { c, p } = await open("Tea2", width, height, { hasTouch: true, isMobile: true, ...options }, { knows: true });
      await toCounter(p);
      assert.deepEqual(await fits(p), [], `door ${width}`);
      await p.click("text=Start a round");
      await play(p, "Tea2", { check: true, shot: `serve-${width}` });
      await p.waitForSelector("text=Well done");
      await sleep(300);
      assert.deepEqual(await fits(p), [], `over ${width}`);
      await c.close();
    }
  }),
]);
await test("no accessibility problems, before a round, in it and after", async () => {
  const { c, p } = await open("Tea3", 1000, 700, { bypassCSP: true }, { knows: true });
  await p.addScriptTag({ path: AXE });
  const check = async (when) => {
    const found = await p.evaluate(async () => (await window.axe.run(document)).violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`));
    assert.deepEqual(found, [], when);
  };
  await toCounter(p);
  await sleep(500);
  await check("door");
  await p.click("text=Start a round");
  await p.waitForSelector("text=Coming right up");
  await check("orders");
  const { orders } = (await state("Tea3")).serve.round.trays[0];
  for (const order of orders) {
    await p.waitForSelector(`.serve p:has-text("${sayingOf(order)}")`);
    await sleep(230);
    await p.click("text=Coming right up");
  }
  await p.waitForSelector(".serve [data-tea]");
  await check("pours");
  await c.close();
});
console.log(errs.length === 0 ? "  ok no errors on any page" : `FAIL errors: ${[...new Set(errs)].join(" | ")}`);
await b.close();
console.log(failed + errs.length === 0 ? "ALL PASSED" : `${failed} FAILED`);
process.exit(failed + errs.length === 0 ? 0 : 1);
