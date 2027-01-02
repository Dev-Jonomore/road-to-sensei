// The world outside: out of the dojo, down to the street, over to the market, in through doors, and back to work.
import { api, BASE as B, DIR, join, SHOTS, sleep, warp } from "../lib.js";
import { chromium, AXE } from "../browser.js";
import assert from "node:assert";
const { ALONE } = await import(DIR + "/shared/format.js");
const { restIn } = await import(DIR + "/shared/world.js");
const errs = [],
  results = [];
const at = BigInt(Date.now()) * 1000n;
const NAMES = [
  "Walker0",
  "Walker1",
  "Walker2",
  "Walker3",
  "Walker4",
  "Walker5",
  "Walker6",
  "Walker7",
  "Walker8",
  "Walker9",
  "Walker10",
  "Walker11",
  "Keeper",
  "Fighter",
  "Thinker",
  "Poet",
];
const ID = Object.fromEntries(NAMES.map((n, i) => [n, String(840000000000000000n + at + BigInt(i))]));
const K = {};
for (const n of NAMES) K[n] = await join(ID[n], n);
for (const n of NAMES)
  await api("POST", "/api/activity", K[n], {
    activityId: n === "Keeper" || n === "Walker4" ? "tea_ceremony" : n === "Fighter" ? "martial_arts" : "meditation",
  });
warp(3);
for (const n of NAMES) await api("POST", "/api/sync", K[n], { seen: true });
const b = await chromium.launch();
const ONLY = process.env.ONLY && new RegExp(process.env.ONLY);
let last = [];
const test = async (name, f) => {
  if (ONLY && !ONLY.test(name)) return;
  const t = Date.now();
  try {
    const x = await f();
    results.push(`  ok ${name}${x ? ": " + x : ""} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
  } catch (e) {
    if (ONLY)
      for (const q of last)
        if (!q.isClosed()) await q.screenshot({ path: `${SHOT}/t21-fail-${q.who}-${q.viewportSize().width}.png` }).catch(() => {});
    results.push(`FAIL ${name}: ${e.message.split("\n").slice(0, 16).join(" | ")}`);
  }
};
const open = async (who, width, height, more = {}, before) => {
  const touch = width < 600 || height < 450;
  const c = await b.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, bypassCSP: true, ...more });
  const p = await c.newPage();
  last.push(p);
  p.who = who;
  await before?.(p);
  p.setDefaultTimeout(9000);
  p.on("pageerror", (e) =>
    errs.push(
      `${who} ${width}: ${e.message} ${e.stack
        .split("\n")
        .slice(1, 5)
        .join(" ")
        .replace(/http:..127.0.0.1:[0-9]+/g, "")}`,
    ),
  );
  p.on(
    "console",
    (m) =>
      ["error", "warning"].includes(m.type()) &&
      !/willReadFrequently|didn't load|ERR_FAILED/.test(m.text()) &&
      errs.push(`${who} ${width}: ${m.text().slice(0, 160)}`),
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
const out = async (p, place = "dojo") => {
  await p.keyboard.press("o");
  await p.waitForSelector(`.outside[data-place="${place}"]`);
  await sleep(900);
};
const hold = async (p, key, until, ms = 9000) => {
  await p.keyboard.down(key);
  try {
    await p.waitForSelector(until, { timeout: ms });
  } finally {
    await p.keyboard.up(key);
  }
};
const state = async (who) => (await api("GET", "/api/state", K[who])).state;
const until = async (f, what, ms = 6000) => {
  const end = Date.now() + ms;
  for (;;) {
    const x = await f();
    if (x) return x;
    if (Date.now() > end) throw new Error("never: " + what);
    await sleep(150);
  }
};
const fast = (ms) => (q) =>
  q.addInitScript((m) => {
    const real = window.setTimeout;
    window.setTimeout = (f, t, ...a) => real(f, t === 20000 ? m : t, ...a);
  }, ms);
const activity = async (who) => (await api("GET", "/api/state", K[who])).summary.activityId;
const SHOT = SHOTS;
await Promise.all([
  test("on foot: dojo, street, market, and the tea merchant opens the shop", async () => {
    const { c, p } = await open("Walker0", 1300, 800);
    await p.click('[data-spot="window"]');
    await p.waitForSelector('.outside[data-place="dojo"]');
    await sleep(1000);
    await hold(p, "ArrowDown", '.outside[data-place="street"]');
    await sleep(900);
    await hold(p, "ArrowDown", '.here:has-text("Up to the dojo")', 3000).catch(() => {});
    await p.keyboard.down("ArrowDown");
    await sleep(2200);
    await p.keyboard.up("ArrowDown");
    await p.screenshot({ path: `${SHOT}/t21-street.png` });
    await hold(p, "ArrowRight", '.outside[data-place="market"]');
    await sleep(900);
    await p.keyboard.down("ArrowUp");
    await hold(p, "ArrowRight", '.here:has-text("The tea merchant")');
    await p.keyboard.up("ArrowUp");
    await p.screenshot({ path: `${SHOT}/t21-near.png` });
    await p.keyboard.press("e");
    await p.waitForSelector(".card >> text=Fill the tea chest");
    await sleep(300);
    await p.screenshot({ path: `${SHOT}/t21-card.png` });
    const r = await p.$eval(".card", (e) => {
      const q = e.getBoundingClientRect();
      return q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight;
    });
    assert(r, "the panel is cut off");
    await p.keyboard.press("Escape");
    await sleep(150);
    assert.equal(await p.$(".card"), null);
    assert(await p.$(".outside"), "Escape also went home");
    await p.keyboard.down("ArrowUp");
    await hold(p, "ArrowRight", '.here:has-text("Cups and bowls")');
    await p.keyboard.up("ArrowUp");
    await p.keyboard.press("Escape");
    await p.waitForSelector('.scene:not(.outside) [data-spot="you"]');
    await until(async () => !(await state("Walker0")).outside, "home again");
    assert.equal(await activity("Walker0"), "meditation");
    await c.close();
  }),
  test("into the tea house on foot, and the shop opens; out again, and the list waits", async () => {
    const { c, p } = await open("Walker1", 1300, 800);
    await out(p);
    await hold(p, "ArrowDown", '.outside[data-place="street"]');
    await until(async () => (await state("Walker1")).outside?.place === "street", "the server knows the street");
    await sleep(700);
    await p.keyboard.down("ArrowDown");
    await sleep(2000);
    await p.keyboard.up("ArrowDown");
    await hold(p, "ArrowLeft", '.here:has-text("Into your tea house")');
    await p.keyboard.press("e");
    await p.waitForSelector(".tea");
    await sleep(600);
    await p.screenshot({ path: `${SHOT}/t21-shop.png` });
    await until(async () => !(await state("Walker1")).outside, "inside");
    assert.equal(await activity("Walker1"), "tea_ceremony");
    assert.equal(await p.$(".sign-visit"), null);
    await p.click('[data-spot="door"]');
    await p.waitForSelector('.outside[data-place="street"]');
    await until(async () => (await state("Walker1")).outside, "out again");
    assert.equal(await activity("Walker1"), "meditation");
    await p.keyboard.press("m");
    await p.waitForSelector("text=You're outside, so all of this waits until you're back in.");
    assert.match(await p.textContent(".lamp-status"), /for when you're back inside\. Out here you meditate half as fast/);
    await p.screenshot({ path: `${SHOT}/t21-menu.png` });
    await c.close();
  }),
  test("the dojo's door from outside: training, whatever he did before", async () => {
    const { c, p } = await open("Walker4", 1300, 800);
    await p.waitForSelector(".tea");
    await out(p, "street");
    await p.keyboard.press("Escape");
    await p.waitForSelector(".tea");
    await until(async () => !(await state("Walker4")).outside, "home");
    assert.equal(await activity("Walker4"), "tea_ceremony", "home is where the list starts");
    await p.keyboard.press("o");
    await p.waitForSelector(".outside");
    await sleep(900);
    await p.reload();
    await p.waitForSelector('.outside[data-place="street"]', { timeout: 9000 });
    await p.waitForSelector(".here >> text=Meditating");
    await c.close();
    return "and after a reload he still sits there";
  }),
  test("the house next door is your friends' list, and from a visit you step out there", async () => {
    const { c, p } = await open("Walker2", 1300, 800);
    await p.click('[data-spot="cat"]');
    await p.click('.card .plate:has(b:text-is("Keeper")) .visit');
    await p.waitForSelector(".sign-visit >> text=Keeper's tea shop");
    await sleep(600);
    await p.click('[data-spot="door"]');
    await p.waitForSelector('.outside[data-place="street"]');
    await sleep(1200);
    await p.keyboard.down("ArrowUp");
    await p.waitForSelector(".card .plates");
    await p.keyboard.up("ArrowUp");
    await sleep(300);
    await p.screenshot({ path: `${SHOT}/t21-next-door.png` });
    await p.click('.card .plate:has(b:text-is("Keeper")) .visit');
    await p.waitForSelector(".sign-visit >> text=Keeper's tea shop");
    await p.click("text=Go home");
    await p.waitForSelector('.scene:not(.outside) [data-spot="you"]');
    await c.close();
  }),
  test("friends are out there: the fighter in front of the dojo, and a tap on them opens their lamp", async () => {
    const { c, p } = await open("Walker3", 1300, 800);
    await out(p);
    await p.waitForSelector('.outside .tea-name:text-is("Fighter")');
    const names = await p.$$eval(".outside .tea-name", (l) => l.map((e) => e.textContent));
    assert(names.includes("Fighter") && names.every((n) => ["Fighter", "Poet", "Walker11"].includes(n)), names.join());
    let taps = 0;
    for (; taps < 4 && !(await p.$(".card")); taps++) {
      const q = await p.$eval('.outside .tea-name:text-is("Fighter")', (e) => {
        const r = e.getBoundingClientRect();
        return [r.left + r.width / 2, r.bottom + 45];
      });
      if (q[1] > 730) {
        await sleep(700);
        taps--;
        continue;
      }
      await p.mouse.click(...q);
      const end = Date.now() + 5000;
      while (Date.now() < end && !(await p.$(".card"))) await sleep(100);
      if (!(await p.$(".card"))) await p.screenshot({ path: `${SHOT}/t21-missed-${taps}.png` });
    }
    await p.waitForSelector('.card .plate:has(b:text-is("Fighter"))');
    await sleep(200);
    await p.screenshot({ path: `${SHOT}/t21-friend.png` });
    await c.close();
    return `${taps} tap(s)`;
  }),
  test("left alone in front of the dojo he trains, and stops when you want something", async () => {
    const { c, p } = await open("Walker5", 1300, 800, {}, fast(2500));
    await p.keyboard.press("o");
    await p.waitForSelector(".outside");
    await sleep(600);
    await p.keyboard.down("ArrowDown");
    await sleep(1500);
    await p.keyboard.up("ArrowDown");
    const first = (await state("Walker5")).outside;
    await p.waitForSelector(`.here >> text=${ALONE}`, { timeout: 9000 });
    assert.match(await p.textContent(".here"), /(?:Half as fast as in your room|because the sky is clear tonight)\. Your lamp at home waits for you\./);
    await sleep(500);
    await p.screenshot({ path: `${SHOT}/t21-trains.png` });
    const there = await until(async () => {
      const o = (await state("Walker5")).outside;
      return o && o.y !== first?.y && o;
    }, "the server knows where he sits");
    await p.keyboard.down("ArrowUp");
    await sleep(300);
    await p.keyboard.up("ArrowUp");
    await p.waitForSelector(`.here >> text=${ALONE}`, { state: "detached" });
    await p.waitForSelector(`.here >> text=${ALONE}`, { timeout: 9000 });
    await c.close();
    return `at ${there.x}, ${there.y}`;
  }),
  test("friends sit where they left off, and can be tapped", async () => {
    await api("POST", "/api/outside", K.Poet, { outside: { place: "dojo", x: 230, y: 300 } });
    const { c, p } = await open("Walker9", 1300, 800);
    await out(p);
    await p.waitForSelector('.outside .tea-name:text-is("Poet")');
    const q = await p.$eval('.outside .tea-name:text-is("Poet")', (e) => {
      const r = e.getBoundingClientRect();
      return [r.left + r.width / 2, r.bottom + 30];
    });
    await p.mouse.click(...q);
    await p.waitForSelector('.card .plate:has(b:text-is("Poet")) >> text=outside');
    await sleep(200);
    await p.screenshot({ path: `${SHOT}/t21-poet.png` });
    await c.close();
  }),
  test("leaving the page while he's walking: he sits down right there, and gets up later", async () => {
    const { c, p } = await open("Walker10", 1300, 800);
    await out(p);
    await until(async () => (await state("Walker10")).outside, "out");
    assert.deepEqual((await state("Walker10")).outside, restIn("dojo"), "while he walks he's seen out of the way");
    await p.keyboard.down("ArrowDown");
    await sleep(1200);
    await p.keyboard.up("ArrowDown");
    await p.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    const there = await until(async () => {
      const { outside: o } = await state("Walker10");
      return o.x !== restIn("dojo").x && o;
    }, "saved where he sits");
    await p.evaluate(() => {
      delete document.visibilityState;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await p.waitForSelector(`.here >> text=${ALONE}`);
    await p.keyboard.down("ArrowLeft");
    await sleep(200);
    await p.keyboard.up("ArrowLeft");
    await p.waitForSelector(`.here >> text=${ALONE}`, { state: "detached" });
    await c.close();
    return `at ${there.x}, ${there.y}`;
  }),
  test("phone: taps, the sign and the buttons fit, and nothing overlaps", async () => {
    for (const [w, h] of [
      [390, 844],
      [320, 568],
      [844, 390],
    ]) {
      await api("POST", "/api/activity", K.Walker6, { activityId: "meditation" });
      const { c, p } = await open("Walker6", w, h, {}, fast(3000));
      await p.tap('.tool[aria-label="Go outside"]');
      await p.waitForSelector(".outside");
      await p.waitForSelector(".here", { timeout: 25000 });
      assert.match(await p.textContent(".here"), new RegExp(`Into the dojo|${ALONE}`));
      await sleep(600);
      const m = await p.evaluate(() => {
        const box = (s) => document.querySelector(s)?.getBoundingClientRect();
        const hit = (a, z) => a && z && a.left < z.right && z.left < a.right && a.top < z.bottom && z.top < a.bottom;
        const here = box(".here");
        return {
          here: here.left >= 0 && here.right <= innerWidth && here.bottom <= innerHeight,
          stock: hit(here, box(".stock")),
          tools: hit(box(".sign-you"), box(".tools")),
          out: [...document.querySelectorAll(".tools > *")].filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width < 44 || r.left < 0 || r.right > innerWidth;
          }).length,
          wide: document.documentElement.scrollWidth > innerWidth,
        };
      });
      await p.screenshot({ path: `${SHOT}/t21-phone-${w}.png` });
      assert.deepEqual(m, { here: true, stock: false, tools: false, out: 0, wide: false }, `${w}x${h} ${JSON.stringify(m)}`);
      await c.close();
    }
  }),
  test("no accessibility problems outside and with still pictures it works, too", async () => {
    const { c, p } = await open("Walker7", 1300, 800, { reducedMotion: "reduce" });
    await out(p);
    await p.addScriptTag({ path: AXE });
    const axe = async (what) => {
      const found = await p.evaluate(async () => {
        const { violations } = await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] });
        const about = (n) => `${n.target.join(" ")} ${n.any[0]?.message ?? n.all[0]?.message ?? n.none[0]?.message ?? ""}`;
        return violations.map(({ id, nodes }) => `${id}: ${nodes.slice(0, 3).map(about).join("; ")}`);
      });
      assert(found.length === 0, `${what}: ${found.join(" | ")}`);
    };
    assert.equal(await p.locator("h1").count(), 1, "one main heading, also with the menu closed"); // axe lets a big picture pass as a dialog
    await axe("outside");
    await hold(p, "ArrowDown", '.here:has-text("The training ground")');
    await p.keyboard.press("e");
    await p.waitForSelector("dialog.kata");
    await p.waitForTimeout(600);
    await axe("the dojo from close up");
    await p.click("text=Step on the mat");
    await p.waitForSelector(".cuts");
    await p.waitForTimeout(400);
    await axe("in a round");
    await p.keyboard.press("Escape");
    await p.waitForSelector("dialog.kata", { state: "detached" });
    await hold(p, "ArrowDown", '.outside[data-place="street"]');
    await c.close();
  }),
  test("without the pictures he's simply back inside", async () => {
    const { c, p } = await open("Walker8", 1300, 800, {}, (q) => q.route(/ground-.*\.png/, (r) => r.abort()));
    await p.keyboard.press("o");
    await p.waitForSelector(".outside");
    await p.waitForSelector('.scene:not(.outside) [data-spot="you"]');
    await c.close();
  }),
]);
// By itself: with two more pages at once the walks above take too long.
await test("on the stairs and on the quiet rock he sits down and meditates", async () => {
  for (const [name, x, y] of [["stairs", 255, 430], ["rock", 406, 344]]) {
    await api("POST", "/api/outside", K.Walker11, { outside: { place: "dojo", x, y } });
    const { c, p } = await open("Walker11", 900, 700, {}, fast(2500));
    await p.waitForSelector(".here >> text=Meditating", { timeout: 9000 });
    await sleep(500);
    await p.screenshot({ path: `${SHOT}/t21-${name}.png` });
    assert.equal(await activity("Walker11"), "meditation", name);
    await c.close();
  }
});
await test("somebody who went for a walk in Discord is there when the page opens, too, and when it comes back", async () => {
  await api("POST", "/api/outside", K.Walker11, { outside: { place: "dojo", x: 300, y: 300 } });
  const { c, p } = await open("Walker11", 900, 700);
  await p.waitForSelector('.outside[data-place="dojo"]');
  await p.goto("about:blank");
  await sleep(300);
  await api("POST", "/api/outside", K.Walker11, { outside: { place: "market", x: 200, y: 420 } });
  await p.goto(`${B}/#key=${K.Walker11}`);
  await p.waitForSelector('.outside[data-place="market"]');
  const isVisible = (state) =>
    p.evaluate((now) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => now });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  await isVisible("hidden");
  await sleep(500);
  await api("POST", "/api/outside", K.Walker11, { outside: { place: "street", x: 97, y: 250 } });
  await isVisible("visible");
  await p.waitForSelector('.outside[data-place="street"]');
  assert.deepEqual((await state("Walker11")).outside, { place: "street", x: 97, y: 250 });
  await c.close();
});
console.log(results.join("\n"));
console.log(errs.length ? "FAIL page errors: " + [...new Set(errs)].join(" | ") : "  ok no errors on any page");
if (!results.some((r) => r.startsWith("FAIL")) && !errs.length) console.log("ALL PASSED");
await b.close();
process.exit(results.some((r) => r.startsWith("FAIL")) || errs.length ? 1 : 0);
