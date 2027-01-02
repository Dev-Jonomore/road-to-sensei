// sparring on the page: the lesson, a bout won, one lost, one walked away from, the slow kind, your own kata, and phones
import { api, BASE as B, DIR, join, SHOTS, sleep, sql } from "../lib.js";
import { chromium } from "../browser.js";
import assert from "node:assert";
const { MOVES } = await import(DIR + "/shared/kata.js");
const ok = (t) => console.log("  ok " + t);
const S = SHOTS + "/";
const ID = Object.fromEntries(["Ann", "Bo", "Cy", "Dee"].map((n, i) => [n, String(880000000000000000n + BigInt(Date.now()) * 1000n + BigInt(i))]));
const K = {};
for (const n in ID) K[n] = await join(ID[n], n, n === "Ann" ? "student" : "robot");
const teach = (n, moves) => sql("UPDATE players SET more=json_set(more,'$.kata.moves',json(?)), rev=rev+1 WHERE id=?", JSON.stringify(moves), ID[n]);
teach("Ann", ["front_kick", "floor_sweep", "palm", "roundhouse"]);
teach("Bo", ["palm", "roundhouse"]);
teach("Cy", ["kiai", "stomp"]);
const state = async (n) => (await api("GET", "/api/state", K[n])).state;
const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const errs = [];
async function open(you, w, h, o = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, ...o });
  const p = await c.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (q) => q.type() === "error" && !/409|Failed to load|ERR_INTERNET/.test(q.text()) && errs.push(q.text().slice(0, 150)));
  await p.goto(`${B}/#key=${K[you]}`);
  await p.evaluate(() => localStorage.setItem("sensei.kata", "seen"));
  await p.waitForSelector(".hud");
  await sleep(700);
  for (let i = 0; i < 3 && (await p.$("dialog[open]")); i++) {
    await p.locator("dialog[open] button").last().click();
    await sleep(250);
  }
  return p;
}
const says = (p) => p.textContent(".kata p:not(.aloud)");
/** Plays a fast bout by ear: it hears when one begins, and knows the beat. @param passes how many to play, then it lets go */
const robot = (p, rows, { passes = rows.length, touch, steps = [2, 1, 1] } = {}) =>
  p.evaluate(
    async ({ rows, passes, touch, steps }) => {
      const B = 480,
        KEY = { L: "ArrowLeft", U: "ArrowUp", R: "ArrowRight", D: "ArrowDown" },
        NAME = { L: "left", U: "up", R: "right", D: "down" },
        sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const hit = (c) =>
        touch
          ? document.querySelector(`.cuts button[aria-label=${NAME[c]}]`).click()
          : document.querySelector("dialog.kata").dispatchEvent(new KeyboardEvent("keydown", { code: KEY[c], bubbles: true, cancelable: true }));
      const aloud = () => document.querySelector(".kata .aloud")?.textContent;
      let heard = "";
      for (let i = 0; i < passes; i++) {
        const t0 = performance.now();
        while (!aloud() || aloud() === heard) {
          if (performance.now() - t0 > 12000) return "nothing said in pass " + i;
          await sleep(4);
        }
        heard = aloud();
        let lands = Math.round((performance.now() - 8) / B) * B + 3 * B;
        for (const cuts of rows[i]) {
          for (const c of cuts) {
            await sleep(Math.max(0, lands - performance.now() + 5));
            hit(c);
            lands += steps[i] * B;
          }
          lands += B;
        }
      }
      return "played";
    },
    { rows, passes, touch, steps },
  );
async function toMat(p) {
  if (!(await p.$(".menu"))) await p.click(".menu-button");
  await p.waitForSelector(".menu");
  await sleep(300);
  await p.locator(".train-yourself button").last().click();
  await p.waitForSelector("dialog.kata");
  await sleep(900);
}
const part = process.env.PART;
async function desktop() {
  const p = await open("Ann", 1280, 720);
  await toMat(p);
  assert.match(await p.textContent(".kata div"), /Spar/);
  await p.screenshot({ path: S + "spar-door.png" });
  await p.click(".kata div >> text=Spar");
  await p.waitForSelector(".kata section");
  await sleep(200);
  await p.screenshot({ path: S + "spar-friends.png" });
  const list = await p.textContent(".kata section");
  assert.match(list, /Bo2 moves\. Nobody has tried it this week\./);
  assert.match(list, /DeeNo kata yet/);
  ok("the friends, and who has no kata yet");
  await p.click(".kata li >> text=Bo");
  await p.waitForSelector(".cuts");
  const lesson = robot(p, [["R", "U"], ["LD"]], { steps: [4, 3] });
  await p.waitForFunction(() => /Press the side it comes from/.test(document.querySelector(".kata p").textContent));
  assert.equal((await state("Ann")).kata.round, null);
  await sleep(1000);
  await p.screenshot({ path: S + "spar-lesson.png" });
  assert.equal(await lesson, "played");
  await p.waitForFunction(() => /Bo's kata/.test(document.querySelector(".kata p").textContent));
  ok("the lesson, and straight into the bout");
  let r;
  for (let i = 0; i < 20 && !r; i++) {
    r = (await state("Ann")).kata.round;
    await sleep(60);
  }
  assert.equal(r.with.name, "Bo");
  assert.equal(r.rows.length, 3);
  const rows = r.rows.map((row) => row.map(([, c]) => c));
  const playing = robot(p, rows);
  await sleep(2300);
  for (let i = 0; i < 5; i++) {
    await p.screenshot({ path: `${S}spar-fly${i}.png` });
    await sleep(900);
  }
  assert.equal(await playing, "played");
  await p.waitForFunction(() =>
    /You got past Bo's kata.*worth 1h of training.*Bo has the broom today/.test(document.querySelector(".kata p").textContent),
  );
  await sleep(500);
  await p.screenshot({ path: S + "spar-won.png" });
  ok("won: " + (await says(p)));
  assert.match(await p.textContent(".kata small"), /2 more rounds count/);
  await p.click("text=Bo again");
  await p.waitForSelector(".cuts");
  await p.waitForSelector("text=/Bo's kata held/", { timeout: 30000 });
  await sleep(300);
  assert.doesNotMatch(await says(p), /broom/);
  ok("lost by standing there, and a second bout moves no broom: " + (await says(p)));
  await p.click("text=Somebody else");
  await p.waitForSelector(".kata section");
  assert.match(await p.textContent(".kata section"), /You got past it today/);
  await p.click(".kata li >> text=Cy");
  await p.waitForSelector(".cuts");
  await sleep(2500);
  await p.click("text=Give up");
  await p.waitForSelector("text=/Cy's kata held/");
  await sleep(700);
  const log = await api("GET", "/api/log", K.Cy);
  assert(
    log.entries.some((e) => e.kind === "sparred" && !e.isWon && e.actor.name === "Ann"),
    JSON.stringify(log.entries[0]),
  );
  ok("walking away is a loss, and the friend hears about it");
  await p.click("text=Somebody else");
  await p.check(".kata section input");
  await sleep(200);
  assert.match(await p.textContent(".kata section"), /You have the broom today, after losing to Cy/);
  await p.click(".kata li >> text=Bo");
  await p.waitForSelector(".cuts");
  await sleep(200);
  const slow = (await state("Ann")).kata.round;
  assert.equal(slow.isSlow, true);
  assert.equal(slow.rows.length, 2);
  for (const row of slow.rows) {
    await sleep(350);
    await p.waitForSelector('.cuts[data-on="true"]');
    for (const c of row.map(([, x]) => x).join("")) {
      await p.keyboard.press({ L: "ArrowLeft", U: "ArrowUp", R: "ArrowRight", D: "ArrowDown" }[c]);
      await sleep(150);
    }
  }
  await p.waitForSelector("text=/You got past Bo's kata/");
  await p.waitForFunction(() => /worth 1h/.test(document.querySelector(".kata p").textContent));
  ok("one move at a time");
  await p.keyboard.press("Escape");
  await p.waitForSelector("dialog.kata", { state: "detached" });
  await toMat(p);
  await p.screenshot({ path: S + "spar-broom.png" });
  await p.click("text=Your moves");
  await p.waitForSelector(".kata section");
  await sleep(200);
  await p.screenshot({ path: S + "spar-moves.png" });
  assert.match(await p.textContent(".kata section"), /These are just your newest/);
  const first = (await state("Ann")).kata.own;
  assert.deepEqual(first, []);
  await p.click(".kata li >> text=" + MOVES.roundhouse.name);
  await p.click(".kata section >> text=Keep this kata");
  await p.waitForSelector("text=Use my newest again");
  const own = (await state("Ann")).kata.own;
  assert(!own.includes("roundhouse") && own.length > 0, own.join());
  await sleep(150);
  await p.screenshot({ path: S + "spar-own.png" });
  await p.click("text=Use my newest again");
  await sleep(500);
  assert.deepEqual((await state("Ann")).kata.own, []);
  ok("her own kata: kept, and back to the newest: " + own);
  await p.click(".kata section >> text=Back");
  await p.click(".kata div >> text=Spar");
  await p.uncheck(".kata section input").catch(() => {});
  await p.click(".kata li >> text=Cy");
  await p.waitForSelector(".cuts");
  await sleep(1500);
  await p.keyboard.press("Escape");
  await p.waitForSelector("dialog.kata", { state: "detached" });
  await sleep(600);
  assert.equal((await state("Ann")).kata.round, null);
  ok("Escape ends a bout, too");
  await p.context().close();
}
async function phone() {
  for (const [who, w, h] of [
    ["Cy", 390, 844],
    ["Bo", 320, 568],
    ["Dee", 844, 390],
  ]) {
    const p = await open(who, w, h, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    await p.evaluate(() => localStorage.setItem("sensei.bout", "seen"));
    await toMat(p);
    await p.screenshot({ path: `${S}spar-${w}-door.png` });
    await p.click(".kata div >> text=Spar");
    await p.waitForSelector(".kata section");
    await sleep(200);
    await p.screenshot({ path: `${S}spar-${w}-friends.png` });
    await p.click(".kata li >> text=Ann");
    await p.waitForSelector(".cuts");
    let r;
    for (let i = 0; i < 20 && !r; i++) {
      r = (await state(who)).kata.round;
      await sleep(60);
    }
    const rows = r.rows.map((row) => row.map(([, c]) => c));
    const playing = robot(p, rows, { touch: true, passes: who === "Cy" ? 3 : 1 });
    await sleep(3600);
    await p.screenshot({ path: `${S}spar-${w}-fly.png` });
    assert.equal(await playing, "played");
    if (who === "Cy") {
      await p.waitForSelector("text=/You got past Ann's kata/");
      await sleep(400);
      await p.screenshot({ path: `${S}spar-${w}-won.png` });
      await p.click("text=Leave");
    } else await p.keyboard.press("Escape");
    await p.waitForSelector("dialog.kata", { state: "detached" });
    if (who !== "Dee") {
      await toMat(p);
      await p.click("text=Your moves");
      await sleep(300);
      await p.screenshot({ path: `${S}spar-${w}-moves.png` });
    }
    const wide = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert(!wide);
    await p.context().close();
    ok(`${w}x${h}`);
  }
}
await (part === "phone" ? phone() : part === "desktop" ? desktop() : Promise.all([desktop(), phone()]));
assert.deepEqual(errs, []);
await b.close();
ok("no errors on the page");
console.log("ALL PASSED");
process.exit(0);
