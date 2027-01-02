// Favors on the page: the picture over somebody's head, what they ask, doing it, too late, and the carrot beds.
// On a computer and on phones, also a small one and a turned one.
import { api, BASE, DIR, join, SHOTS, sleep, sql } from "../lib.js";
import { AXE, chromium } from "../browser.js";
import assert from "node:assert";
const F = await import(DIR + "/shared/favors.js");
const R = await import(DIR + "/shared/rules.js");
const { PLACES: STREET } = await import(DIR + "/src/scene/pixel/places/street/places.js");
const now = Date.now();
let last = 870000000000000000n + BigInt(now) * 1000n;
// The seed says who asks, and it's made from the id, as in worker/store.js.
const seedOf = (id) => [...id].reduce((sum, letter) => (Math.imul(sum, 31) + letter.charCodeAt(0)) >>> 0, 7);
const whoGets = (...wanted) => {
  for (let i = 0; i < 4000; i++) {
    const id = String(++last);
    const asking = F.describeFavors({ ...R.createState(now), seed: seedOf(id) }, now).asking.map((x) => x.id);
    if (wanted.every((x) => asking.includes(x))) return id;
  }
  throw new Error("nobody gets " + wanted);
};
const stateOf = (key) => api("GET", "/api/state", key);
const errors = [];
const b = await chromium.launch();

async function open(key, [width, height, more]) {
  const c = await b.newContext({ viewport: { width, height }, bypassCSP: true, ...more });
  const p = await c.newPage();
  p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (q) => q.type() === "error" && !/409|Failed to load/.test(q.text()) && errors.push(q.text().slice(0, 200)));
  // Where the bubbles are. People walk around, so the test listens to what's drawn: 13 x 11 cells is what somebody wants.
  await p.addInitScript(() => {
    const real = CanvasRenderingContext2D.prototype.drawImage;
    window.bubbles = [];
    CanvasRenderingContext2D.prototype.drawImage = function (...a) {
      if (a.length === 9 && a[3] === 13 && a[4] === 11 && this.canvas.isConnected) {
        const m = this.getTransform();
        window.bubbles.push({ at: performance.now(), cut: a[1], x: a[5] + m.e, y: a[6] + m.f });
        if (window.bubbles.length > 300) window.bubbles.splice(0, 200);
      }
      return real.apply(this, a);
    };
  });
  await p.goto(`${BASE}/#key=${key}`);
  await ready(p);
  return p;
}
async function ready(p) {
  await p.waitForSelector(".scene.outside canvas");
  await sleep(1000);
  for (let i = 0; i < 3 && (await p.$("dialog[open]")); i++) { // the news
    await p.locator("dialog[open] button").last().click();
    await sleep(250);
  }
}
/** Puts him somewhere else, without the walk. The page saves where he is when it closes, so that comes first. */
async function jump(p, key, place, x, y) {
  await p.goto("about:blank");
  await sleep(300);
  await api("POST", "/api/outside", key, { outside: { place, x, y } });
  await p.goto(`${BASE}/#key=${key}`);
  await ready(p);
}
const KINDS = { glasses: 0, soup: 14, coin: 28, carrot: 42, train: 56, fish: 70, umbrella: 84, heart: 98, angry: 112, noodle: 126 };
/** Where somebody stands who wants this, on the screen. */
const find = (p, kind) =>
  p.evaluate((cut) => {
    const one = window.bubbles.findLast((x) => x.cut === cut && performance.now() - x.at < 150);
    if (!one) return null;
    const c = document.querySelector(".outside canvas");
    const box = c.getBoundingClientRect();
    const part = box.width / c.width;
    return [box.left + (one.x + 6.5) * part, box.top + (one.y + 11 + 26) * part];
  }, KINDS[kind]);
/** Goes up to whoever wants this, until it says something. Who isn't in the picture is walked after, and if somebody else answers it's "Not now". */
async function goTo(p, kind, until, name) {
  const { width, height } = p.viewportSize();
  for (const end = Date.now() + 25000; Date.now() < end; ) {
    // Somebody else, or the drinks machine, was right behind them, and the tap was theirs.
    if (await p.$(".card, dialog[open]")) {
      await p.keyboard.press("Escape");
      await sleep(400);
    }
    const at = await find(p, kind);
    const far = at && [at[0] < 4 ? "ArrowLeft" : at[0] > width - 4 && "ArrowRight", at[1] < 60 ? "ArrowUp" : at[1] > height - 90 && "ArrowDown"].filter(Boolean);
    if (far?.length) {
      await p.keyboard.down(far[0]);
      await sleep(400);
      await p.keyboard.up(far[0]);
    } else if (at) {
      // The sign may lie over them. Then he's next to them, and E does the same.
      if (await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName === "CANVAS", at)) await p.mouse.click(...at);
      else await p.keyboard.press("e");
      for (let n = 0; n < 20; n++) {
        if (await p.$(until)) {
          if (!name || (await p.textContent(".here")).startsWith(name)) return;
          await p.click(".here button >> text=Not now", { timeout: 1000 }).catch(() => {});
          break;
        }
        await sleep(150);
      }
    } else await sleep(200);
  }
  const sign = await p.$eval(".here", (e) => e.textContent).catch(() => "no sign");
  const over = await p.$$eval("dialog[open]", (all) => all.map((e) => e.className)).catch(() => []);
  throw new Error(`never got to "${kind}", ${JSON.stringify(await find(p, kind))}, the sign: "${sign}", open: ${over}`);
}
/** Nothing lies over it, and it isn't cut off. */
const isFree = async (p, what) => {
  const bad = await p.$$eval(what, (all) =>
    all
      .filter((e) => {
        const { left, right, top, bottom } = e.getBoundingClientRect();
        const corners = [
          [left + 6, top + 6],
          [right - 6, top + 6],
          [left + 6, bottom - 6],
          [right - 6, bottom - 6],
        ];
        return corners.some(([x, y]) => !e.contains(document.elementFromPoint(x, y)));
      })
      .map((e) => e.textContent),
  );
  assert.deepEqual(bad, [], `something is in the way of ${what}`);
};
/** Done here. Whoever stays sits in the way of the others, they all share one street. */
async function goHome(p, key) {
  await p.context().close();
  await api("POST", "/api/activity", key, { activityId: "meditation" });
}
const says = (p, words) => p.waitForSelector(`.here >> text=${words}`);
const choose = (p, words) => p.click(`.here button >> text=${words}`);

const TOUCH = { hasTouch: true, isMobile: true };
const SCREENS = { desktop: [1280, 720, {}], phone: [390, 844, TOUCH], small: [320, 568, TOUCH], landscape: [844, 390, TOUCH] };
const results = [];
const ONLY = process.env.ONLY && new RegExp(process.env.ONLY); // to look at one alone
const test = async (name, f) => {
  if (ONLY && !ONLY.test(name)) return;
  const began = Date.now();
  try {
    await f();
    results.push(`  ok ${name} (${Math.round((Date.now() - began) / 1000)} s)`);
  } catch (e) {
    results.push(`FAIL ${name}: ${e.message.split("\n").slice(0, 8).join(" | ")}`);
    for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${SHOTS}/fail-${p.viewportSize().width}-${results.length}.png` }).catch(() => {});
  }
};
const shotOf = (screen) => (p, name) => p.screenshot({ path: `${SHOTS}/${screen}-${name}.png` });

async function coin(screen) {
  const shot = shotOf(screen);
  const id = whoGets("coin");
  const key = await join(id, "Coin");
  await api("POST", "/api/outside", key, { outside: { place: "street", x: screen === "phone" ? 300 : 110, y: 262 } });
  const p = await open(key, SCREENS[screen]);
  await goTo(p, "coin", ".here button >> text=I'll do it", "A kid");
  await shot(p, "1-asks");
  assert.match(await p.textContent(".here"), /ate my coin/);
  await isFree(p, ".here .choices button");
  await choose(p, "I'll do it");
  await p.waitForSelector(".waits");
  assert.match(await p.textContent(".waits"), /A kid [34]:\d\d/);
  await isFree(p, ".waits");
  const { state, summary } = await stateOf(key);
  assert.equal(state.favors.open.id, "coin");

  // Over to the machine. It's kicked, and doesn't open.
  const [x, y] = STREET.spots.drinks_machine.at;
  await jump(p, key, "street", x, y);
  await p.focus(".outside canvas");
  await p.keyboard.press("e");
  await says(p, "/You kick it/");
  await shot(p, "2-kicks");
  assert(!(await p.$("dialog[open]")), "the machine opened");

  await jump(p, key, "street", 110, 262);
  await goTo(p, "coin", ".here >> text=/right into the machine again/");
  await shot(p, "3-thanks");
  assert.match(await p.textContent(".here"), /\+20 coins\. A few people out there nod at you/);
  await sleep(2500);
  assert.match((await p.textContent(".here")) ?? "", /right into the machine again/, "the thanks were gone before anybody could read them");
  const after = await stateOf(key);
  assert.equal(after.state.favors.open, null);
  assert(after.summary.coins >= summary.coins + 19);
  assert(!(await p.$(".waits")));

  assert.equal(await find(p, "coin"), null, "the picture is still there");
  assert.equal(await find(p, "heart"), null, "the heart is still there");
  await goHome(p, key);
}

async function glasses(screen) {
  const key = await join(whoGets("glasses"), "Near");
  await api("POST", "/api/outside", key, { outside: { place: "street", x: screen === "small" ? 160 : 240, y: 262 } });
  const p = await open(key, SCREENS[screen]);
  await goTo(p, "glasses", ".here button >> text=I'll do it", "Grandma");
  await isFree(p, ".here .choices button");
  await choose(p, "I'll do it");
  await p.waitForSelector(".waits");
  await isFree(p, ".waits");
  await goTo(p, "glasses", ".here button >> text=On your head");
  await shotOf(screen)(p, "4-answers");
  await isFree(p, ".here .choices button");
  await p.addScriptTag({ path: AXE });
  const wrong = await p.evaluate(async () =>
    (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] })).violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`),
  );
  assert.deepEqual(wrong, []);
  await choose(p, "In the planter");
  await says(p, "/slowly/");
  await choose(p, "On your head");
  await says(p, "/smaller than I thought/");
  await goHome(p, key);
}

async function tooLate(screen) {
  const id = whoGets("fish");
  const key = await join(id, "Late");
  await api("POST", "/api/outside", key, { outside: { place: "market", x: 330, y: 300 } });
  const p = await open(key, SCREENS[screen]);
  await goTo(p, "fish", ".here button >> text=I'll do it");
  await choose(p, "Not now");
  assert(!(await p.$(".waits")));
  assert.equal((await stateOf(key)).state.favors.open, null);
  await goTo(p, "fish", ".here button >> text=I'll do it");
  await choose(p, "I'll do it");
  await p.waitForSelector(".waits");
  sql("UPDATE players SET more=json_set(more,'$.favors.open.until',?), rev=rev+1 WHERE id=?", Date.now() + 4000, id);
  await p.reload();
  await ready(p);
  await says(p, "/It isn't happy, and it remembers faces/");
  await shotOf(screen)(p, "5-too-late");
  assert(!(await p.$(".waits")));
  await goHome(p, key);
}

async function carrots(screen) {
  const key = await join(whoGets("carrots"), "Farm");
  await api("POST", "/api/outside", key, { outside: { place: "fields", x: 276, y: 262 } });
  const p = await open(key, SCREENS[screen]);
  await p.focus(".outside canvas");
  const pulled = async () => Object.values((await stateOf(key)).state.favors.harvest).reduce((a, c) => a + c, 0);
  for (let i = 0; i < 16 && (await pulled()) < 2; i++) {
    await p.keyboard.press("e");
    await sleep(1700);
  }
  assert((await pulled()) >= 2, "nothing came out of the bed");
  await shotOf(screen)(p, "6-carrots");
  await goHome(p, key);
}

// A few at a time: people run around, and a page that draws slowly never catches them.
await Promise.all([
  test("desktop: asked, yes, the machine, and thanks", () => coin("desktop")),
  test("phone: asked, yes, the machine, and thanks", () => coin("phone")),
  test("small: grandma's glasses, and nothing in the way", () => glasses("small")),
  test("landscape: grandma's glasses, and nothing in the way", () => glasses("landscape")),
]);
await Promise.all([
  ...["desktop", "phone"].map((screen) => test(`${screen}: not now, yes, and too late while the page watches`, () => tooLate(screen))),
  ...["desktop", "phone"].map((screen) => test(`${screen}: carrots come out of the server's beds`, () => carrots(screen))),
]);
console.log(results.join("\n"));
if (errors.length) console.log("FAIL page errors: " + [...new Set(errors)].join(" | "));
await b.close();
const isGood = !errors.length && !results.some((r) => r.startsWith("FAIL"));
if (isGood) console.log("ALL PASSED");
process.exit(isGood ? 0 : 1);
