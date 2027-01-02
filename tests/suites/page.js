// The page is the scene: signs that fade, panels next to what you tap, the menu, hotkeys, and every size.
import { api, BASE as B, join, SHOTS, sleep, sql, warp } from "../lib.js";
import { chromium, AXE } from "../browser.js";
import assert from "node:assert";
const errs = [];
const results = [];
const at = BigInt(Date.now()) * 1000n;
const ID = Object.fromEntries(
  ["Scenic", "Shopper", "Buddy", "Fresh", ...Array.from({ length: 9 }, (_, i) => "Scenic" + i)].map((n, i) => [
    n,
    String(830000000000000000n + at + BigInt(i)),
  ]),
);
const K = {};
for (const n of Object.keys(ID)) K[n] = await join(ID[n], n);
for (const n of Object.keys(ID).filter((x) => x.startsWith("Scenic"))) {
  const pal = await join(String(BigInt(ID[n]) + 100n), "Buddy");
  await api("POST", "/api/drain", pal, { targetId: ID[n], message: "psst" });
  await api("POST", "/api/pour", pal, { targetId: ID[n], message: "" });
  await api("POST", "/api/activity", K[n], { activityId: "meditation" });
}
await api("POST", "/api/activity", K.Shopper, { activityId: "tea_ceremony" });
warp(3);
sql("update players set more = json_set(more, '$.shop.earned', 500, '$.shop.leavesUsed', 20) where id = ?", ID.Shopper);
for (const n of Object.keys(ID).filter((x) => x !== "Fresh")) await api("POST", "/api/sync", K[n], { seen: true });
const b = await chromium.launch();
const test = async (name, f) => {
  const t = Date.now();
  try {
    const x = await f();
    results.push(`  ok ${name}${x ? ": " + x : ""} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
  } catch (e) {
    results.push(`FAIL ${name}: ${e.message.split("\n").slice(0, 4).join(" | ")}`);
  }
};
const open = async (who, width, height, more = {}) => {
  const touch = width < 600 || height < 450;
  const c = await b.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, bypassCSP: true, ...more });
  const p = await c.newPage();
  p.setDefaultTimeout(7000);
  p.on("pageerror", (e) => errs.push(`${who} ${width}: ${e.message}`));
  p.on(
    "console",
    (m) => ["error", "warning"].includes(m.type()) && !/willReadFrequently/.test(m.text()) && errs.push(`${who} ${width}: ${m.text().slice(0, 160)}`),
  );
  await p.goto(`${B}/#key=${K[who]}`);
  await p.waitForSelector(".hud");
  await sleep(500);
  for (let i = 0; i < 2 && (await p.$("dialog[open]")); i++) {
    await p.locator("dialog[open] button").last().click();
    await sleep(250);
  }
  await p.waitForSelector(who === "Shopper" ? '.tea [data-spot="shelf"]' : '[data-spot="lamp"]');
  return { c, p };
};
const shown = (p, s) => p.$eval(s, (e) => Number(getComputedStyle(e).opacity));
await Promise.all([
  test("the picture fills the window, nothing scrolls, at any size", async () => {
    for (const [w, h] of [
      [1440, 900],
      [1000, 600],
      [390, 844],
      [844, 390],
      [320, 568],
      [2560, 1080],
    ]) {
      const { c, p } = await open("Scenic0", w, h);
      const m = await p.evaluate(() => {
        const r = document.querySelector(".scene").getBoundingClientRect(),
          cv = document.querySelector(".scene canvas").getBoundingClientRect();
        scrollTo(0, 300);
        return {
          scene: [r.left, r.top, r.width, r.height],
          canvas: [cv.width >= r.width - 0.5, cv.height >= r.height - 0.5],
          scrolled: scrollY,
          wide: document.documentElement.scrollWidth <= innerWidth,
          outside: [...document.querySelectorAll(".hud > *, .tools > *, .stock > *")].filter((e) => {
            const q = e.getBoundingClientRect();
            return q.width && (q.left < 0 || q.top < 0 || q.right > innerWidth + 0.5 || q.bottom > innerHeight + 0.5);
          }).length,
          overlap: (() => {
            const a = document.querySelector(".sign-you").getBoundingClientRect(),
              t = document.querySelector(".tools").getBoundingClientRect();
            return a.right > t.left;
          })(),
          small: [...document.querySelectorAll(".hud button")].filter((e) => {
            const q = e.getBoundingClientRect();
            return q.width < 44 || q.height < 43.5;
          }).length,
        };
      });
      assert.deepEqual(m.scene, [0, 0, w, h], `${w}: ${m.scene}`);
      assert.deepEqual(m.canvas, [true, true], `${w}: canvas`);
      assert.equal(m.scrolled, 0);
      assert.equal(m.wide, true);
      assert.equal(m.outside, 0, `${w}: something is outside`);
      assert.equal(m.overlap, false, `${w}: the signs overlap`);
      assert.equal(m.small, 0, `${w}: a button is too small`);
      await c.close();
    }
  }),
  test("quiet after a few seconds, awake with a move", async () => {
    const { c, p } = await open("Scenic1", 1200, 800);
    await p.mouse.move(300, 300);
    await sleep(300);
    assert.equal(await shown(p, ".hud"), 1);
    assert.equal(await shown(p, '[data-spot="lamp"]'), 1);
    await sleep(7200);
    assert.equal(await shown(p, ".hud"), 0);
    assert.equal(await shown(p, '[data-spot="lamp"]'), 0);
    assert.equal(await p.$eval(".scene", (e) => getComputedStyle(e).cursor), "none");
    await p.screenshot({ path: `${SHOTS}/t16-quiet.png` });
    await p.mouse.move(310, 320);
    await sleep(800);
    assert.equal(await shown(p, ".hud"), 1);
    await p.click('[data-spot="lamp"]');
    await sleep(7200);
    assert.equal(await shown(p, ".hud"), 1, "fades although a panel is open");
    await c.close();
  }),
  test("M, Escape and the button open and close the menu, and the picture makes room", async () => {
    const { c, p } = await open("Scenic2", 1300, 800);
    assert.equal(await p.$(".menu"), null);
    await p.keyboard.press("m");
    await p.waitForSelector(".menu");
    await sleep(300);
    assert.equal(await p.$eval(".scene", (e) => e.getBoundingClientRect().width), 1300 - 496);
    assert.equal(await p.$eval(".menu-button", (e) => e.getAttribute("aria-expanded")), "true");
    await p.evaluate(() => document.querySelector(".menu").scrollTo(0, 99999));
    assert((await p.$eval(".menu", (e) => e.scrollTop)) > 200, "the menu doesn't scroll");
    assert.equal(await p.evaluate(() => scrollY), 0);
    for (const t of ["Training", "While you're away", "Your tea shop", "In the dojo", "Notes by your lamp", "Watch the story", "Fill your lamp"])
      assert(await p.$(`.menu >> text=${t}`), t);
    await p.keyboard.press("m");
    await sleep(100);
    assert.equal(await p.$(".menu"), null);
    assert.equal(await p.$eval(".scene", (e) => e.getBoundingClientRect().width), 1300);
    await p.click(".menu-button");
    await p.waitForSelector(".menu");
    await p.keyboard.press("Escape");
    await sleep(100);
    assert.equal(await p.$(".menu"), null);
    assert.equal(await p.evaluate(() => document.activeElement.className), "tool menu-button");
    await p.click(".menu-button");
    await p.click(".menu .close");
    assert.equal(await p.$(".menu"), null);
    await c.close();
  }),
  test("typing an M into a note doesn't open anything", async () => {
    const { c, p } = await open("Scenic3", 1300, 800);
    await p.click('[data-spot="cat"]');
    await p.click('.card .plate:has(b:text-is("Buddy")):has-text("of oil") >> nth=0 >> text=Drain');
    await p.waitForSelector("dialog[open] #note-text");
    await p.click("#note-text");
    await p.keyboard.type("mmm fff");
    assert.equal(await p.inputValue("#note-text"), "mmm fff");
    assert.equal(await p.$(".menu"), null);
    await p.keyboard.press("Escape");
    await sleep(150);
    assert.equal(await p.$("dialog[open]"), null);
    assert(await p.$(".card"), "Escape closed the card under the note too");
    await p.keyboard.press("Escape");
    await sleep(100);
    assert.equal(await p.$(".card"), null);
    await c.close();
  }),
  test("the lamp: fill it and read the notes, right there", async () => {
    const { c, p } = await open("Scenic4", 1300, 800);
    await p.click('[data-spot="lamp"]');
    await p.waitForSelector(".card");
    assert.match(await p.textContent(".card"), /of oil left/);
    assert.match(await p.textContent(".card .slip"), /^Buddy poured/);
    const fits = await p.$eval(".card", (e) => {
      const r = e.getBoundingClientRect();
      return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
    });
    assert(fits);
    await p.click(".card >> text=Fill your lamp");
    await p.waitForSelector(".card >> text=It's full");
    await p.click('[data-spot="lamp"]', { force: true });
    await sleep(100);
    assert.equal(await p.$(".card"), null, "a second tap doesn't close it");
    await p.click('[data-spot="notes"]');
    await p.waitForSelector(".card .slip");
    await p.mouse.click(640, 30);
    await sleep(100);
    assert.equal(await p.$(".card"), null, "a tap elsewhere doesn't close it");
    await c.close();
  }),
  test("yourself: into the tea room and back out, without the menu", async () => {
    const { c, p } = await open("Scenic5", 1300, 800);
    await p.click('[data-spot="you"]');
    await p.click(".card .scroll:has-text('Tea Shop')");
    await p.waitForSelector('.tea [data-spot="shelf"]');
    assert.equal(await p.$(".card"), null);
    await sleep(400);
    assert.equal((await api("GET", "/api/state", K.Scenic5)).summary.activityId, "tea_ceremony");
    await p.click(".sign-you");
    await p.click(".card .scroll:has-text('Martial Arts')");
    await p.waitForSelector('.scene:not(.tea) [data-spot="you"]');
    await sleep(400);
    assert.equal((await api("GET", "/api/state", K.Scenic5)).summary.activityId, "martial_arts");
    assert.equal(await p.$(".menu"), null);
    await p.click('[data-spot="tux"]');
    await c.close();
  }),
  test("the tea room: fill the chest and buy a cup, right there", async () => {
    const { c, p } = await open("Shopper", 1300, 800);
    const before = (await api("GET", "/api/state", K.Shopper)).summary.shop;
    await p.click('[data-spot="chest"]');
    await sleep(900);
    const after = (await api("GET", "/api/state", K.Shopper)).summary.shop;
    assert(before.leavesLeft < 45 && after.leavesLeft > 59, `${before.leavesLeft} to ${after.leavesLeft}`);
    assert.match(await p.textContent('[data-spot="chest"]'), /The tea chest is full/);
    await p.click('[data-spot="shelf"]');
    await p.click('.card [aria-label="Buy another cup for 60 coins"]');
    await p.waitForSelector(".card >> text=2 cups");
    await p.screenshot({ path: `${SHOTS}/t16-shop.png` });
    await p.keyboard.press("Escape");
    const x0 = await p.evaluate(() => document.querySelector(".tea canvas").width);
    assert(x0 > 200);
    await p.keyboard.down("ArrowLeft");
    await sleep(700);
    await p.keyboard.up("ArrowLeft");
    assert.equal(await p.evaluate(() => scrollY), 0);
    await c.close();
  }),
  test("phone: tap the lamp, the panel sits at the bottom, the menu covers the picture", async () => {
    const { c, p } = await open("Scenic7", 390, 844);
    await p.tap('[data-spot="lamp"]');
    await p.waitForSelector(".card");
    const r = await p.$eval(".card", (e) => {
      const q = e.getBoundingClientRect();
      return [q.left, q.right, innerHeight - q.bottom, q.height];
    });
    assert(r[0] >= 8 && r[1] <= 382 && r[2] >= 8 && r[3] < 620, r.join());
    await p.tap(".card .close");
    await p.tap(".menu-button");
    await p.waitForSelector(".menu");
    await sleep(300);
    assert.equal(await p.$eval(".menu", (e) => e.getBoundingClientRect().width), 390);
    await p.tap(".menu .close");
    await sleep(100);
    assert.equal(await p.$(".menu"), null);
    await c.close();
  }),
  test("with the keyboard alone: tab to the lamp, Enter, fill, Escape, and the focus is back", async () => {
    const { c, p } = await open("Buddy", 1300, 800);
    let found = false;
    for (let i = 0; i < 14; i++) {
      await p.keyboard.press("Tab");
      if (await p.evaluate(() => document.activeElement?.dataset.spot === "lamp")) {
        found = true;
        break;
      }
    }
    assert(found, "the lamp can't be reached");
    assert.equal(await shown(p, '[data-spot="lamp"] span'), 1);
    await p.keyboard.press("Enter");
    await p.waitForSelector(".card");
    await p.keyboard.press("Tab");
    await p.keyboard.press("Tab");
    assert.equal(await p.evaluate(() => Boolean(document.activeElement.closest(".card"))), true);
    await p.keyboard.press("Escape");
    await sleep(100);
    assert.equal(await p.evaluate(() => document.activeElement?.dataset.spot), "lamp");
    await c.close();
  }),
  test("full screen with F and back", async () => {
    const { c, p } = await open("Scenic0", 1300, 800);
    const can = await p.evaluate(() => document.fullscreenEnabled);
    if (!can) return "not possible in this browser";
    await p.keyboard.press("f");
    await sleep(500);
    const full = await p.evaluate(() => Boolean(document.fullscreenElement));
    await p.keyboard.press("f");
    await sleep(400);
    assert.equal(await p.evaluate(() => Boolean(document.fullscreenElement)), false);
    await c.close();
    return full ? "works" : "the browser said no, and nothing broke";
  }),
  test("no accessibility problems: the room, a panel, the menu, the tea room", async () => {
    for (const [who, w, acts] of [
      ["Scenic1", 1300, [null, '[data-spot="lamp"]', "m"]],
      ["Scenic1", 390, [null, "m"]],
      ["Shopper", 1300, [null, '[data-spot="shelf"]']],
    ]) {
      const { c, p } = await open(who, w, 800);
      await p.addScriptTag({ path: AXE });
      for (const act of acts) {
        if (act?.length === 1) await p.evaluate(() => document.querySelector(".menu-button").click());
        else if (act) await p.click(act);
        await sleep(400);
        const v = await p.evaluate(async () =>
          (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] })).violations.map(
            (q) =>
              q.id +
              ": " +
              q.nodes
                .slice(0, 3)
                .map((n) => n.target.join(" ") + " " + (n.any[0]?.message ?? n.all[0]?.message ?? ""))
                .join("; "),
          ),
        );
        assert.deepEqual(v, [], `${who} ${w} ${act}`);
        if (act && act.length > 1) await p.keyboard.press("Escape");
      }
      await c.close();
    }
  }),
  test("someone new: the story, the welcome, then the room", async () => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const p = await c.newPage();
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => errs.push("fresh: " + e.message));
    await p.goto(`${B}/#key=${K.Fresh}`);
    await p.tap(".intro-door .quiet");
    await p.waitForSelector("dialog.note >> text=Tap what glints.");
    await p.screenshot({ path: `${SHOTS}/t16-welcome.png` });
    await p.tap("dialog.note .primary");
    await sleep(300);
    await p.tap('[data-spot="you"]');
    await p.waitForSelector(".card >> text=Meditation");
    await c.close();
  }),
]);
console.log(results.join("\n"));
console.log(errs.length ? "FAIL page errors: " + [...new Set(errs)].join(" | ") : "  ok no errors on any page");
if (!results.some((r) => r.startsWith("FAIL")) && !errs.length) console.log("ALL PASSED");
await b.close();
process.exit(results.some((r) => r.startsWith("FAIL")) || errs.length ? 1 : 0);
