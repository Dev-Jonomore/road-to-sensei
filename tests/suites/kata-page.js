// the dojo from close up: a round of kata on the page
import { api, BASE as B, DIR, join, SHOTS, sleep, sql } from "../lib.js";
import { chromium } from "../browser.js";
import assert from "node:assert";
const { MOVES } = await import(DIR + "/shared/kata.js");
const { progressForLevel } = await import(DIR + "/shared/rules.js");
const ok = (t) => console.log("  ok " + t);
const S = SHOTS + "/";
const ID = { Ann: "300000000000000001", Cy: "300000000000000003" };
const K = {};
for (const n in ID) K[n] = await join(ID[n], n, n === "Ann" ? "student" : "robot");
const state = async (n) => await api("GET", "/api/state", K[n]);
process.env.PART ??= "desktop";
const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const errs = [];
const ARROW = { L: "ArrowLeft", U: "ArrowUp", R: "ArrowRight", D: "ArrowDown" };
const rowsOf = async (n) => (await state(n)).state.kata.round?.rows.map((r) => r.map(([, c]) => c).join(""));
const wrong = (c) => "LURD".replace(c, "")[0];
async function open(you, w, h, o = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, ...o });
  const p = await c.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (q) => q.type() === "error" && !/409|Failed to load|ERR_INTERNET/.test(q.text()) && errs.push(q.text().slice(0, 150)));
  await p.goto(`${B}/#key=${K[you]}`);
  await p.waitForSelector(".hud");
  await sleep(700);
  for (let i = 0; i < 3 && (await p.$("dialog[open]")); i++) {
    await p.locator("dialog[open] button").last().click();
    await sleep(250);
  }
  return p;
}
const myTurn = async (p) => {
  await sleep(350);
  await p.waitForSelector('.cuts[data-on="true"]', { timeout: 25000 });
};
const says = (p) => p.textContent(".kata p:not(.aloud)");
async function desktop() {
  const p = await open("Ann", 1280, 720);
  await p.keyboard.press("m");
  await p.waitForSelector(".menu");
  await p.click(".train-yourself button:last-child");
  await p.waitForSelector("dialog.kata");
  await sleep(700);
  assert.match(await says(p), /Nobody is in it/);
  await p.screenshot({ path: S + "dojo-1280-door.png" });
  await p.click("text=Step on the mat >> visible=true");
  for (const row of ["R", "UL", "DRU"]) {
    await myTurn(p);
    if (row === "UL") {
      await p.keyboard.press("ArrowDown");
      await sleep(300);
      assert.match(await says(p), /Not quiteIt went up there/);
      await myTurn(p);
    }
    for (const c of row) {
      await p.keyboard.press(ARROW[c]);
      await sleep(60);
    }
  }
  await p.waitForSelector("text=That's all there is to it");
  await sleep(900);
  await p.screenshot({ path: S + "dojo-1280-lesson.png" });
  ok("the first steps, learned by doing");
  assert.equal((await state("Ann")).state.kata.round, null);
  const before = (await state("Ann")).state.progress.martial_arts ?? 0;
  await p.click("text=Start a round");
  await p.waitForSelector(".cuts");
  await p.keyboard.press("ArrowLeft");
  let rows;
  for (let i = 0; i < 20 && !rows; i++) {
    rows = await rowsOf("Ann");
    await sleep(100);
  }
  assert.equal(rows.length, 3);
  await p.waitForFunction(() => /Row 1: (left|up|right|down)/.test(document.querySelector(".aloud").textContent));
  await sleep(1100);
  await p.screenshot({ path: S + "dojo-1280-look.png" });
  await myTurn(p);
  await p.keyboard.press(ARROW[wrong(rows[0][0])]);
  await sleep(250);
  await p.screenshot({ path: S + "dojo-1280-miss.png" });
  for (const [i, row] of rows.entries()) {
    await myTurn(p);
    assert.equal((await p.textContent("dialog.kata")).includes("←, "), false);
    for (const c of row) {
      await p.keyboard.press(ARROW[c]);
      await sleep(90);
    }
    if (i === 1) await p.screenshot({ path: S + "dojo-1280-row.png" });
  }
  await p.waitForSelector("text=/worth 1h of training/");
  await sleep(700);
  await p.screenshot({ path: S + "dojo-1280-done.png" });
  const after = (await state("Ann")).state.progress.martial_arts;
  assert(after - before > 60, `${before} ${after}`);
  assert.match(await p.textContent("dialog.kata small"), /2 more rounds count/);
  ok(`a round with one mistake: ${before} to ${after}`);
  await p.click("text=Once more");
  await sleep(300);
  for (let i = 0; i < 3; i++) {
    await myTurn(p);
    const now = await rowsOf("Ann");
    await p.keyboard.press(ARROW[wrong(now[0][0])]);
    await sleep(200);
  }
  await p.waitForSelector("text=Three mistakes");
  await sleep(600);
  await p.screenshot({ path: S + "dojo-1280-over.png" });
  assert.match(await p.textContent("dialog.kata small"), /2 more rounds count/);
  ok("three mistakes, and it costs nothing");
  await p.keyboard.press("Escape");
  await p.waitForSelector("dialog.kata", { state: "detached" });
  await p.keyboard.press("o");
  await p.waitForSelector(".scene.outside");
  ok("out with Escape, and the other keys work again");
  await p.context().close();
}
async function phone() {
  sql("UPDATE players SET rev=rev+1, activity_id='martial_arts', list='[\"martial_arts\"]' WHERE id=?", ID.Cy);
  sql(
    "INSERT INTO activity_progress (player_id, activity_id, progress, seen_progress) VALUES (?1,'meditation',?2,?2) ON CONFLICT DO UPDATE SET progress=?2, seen_progress=?2",
    ID.Cy,
    progressForLevel(5) + 1,
  );
  const p = await open("Cy", 390, 844, { hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  await p.evaluate(() => localStorage.setItem("sensei.kata", "seen"));
  if (!(await p.$(".menu"))) await p.click(".menu-button");
  await sleep(400);
  await p.locator(".train-yourself").evaluate((e) => e.scrollIntoView({ block: "center" }));
  await sleep(200);
  await p.screenshot({ path: S + "dojo-390-menu.png" });
  await p.click(".train-yourself button:last-child");
  await p.waitForSelector("dialog.kata");
  await sleep(900);
  await p.screenshot({ path: S + "dojo-390-door.png" });
  await p.click("text=Choose a new move");
  await p.waitForSelector(".kata section");
  assert.equal(await p.locator(".kata li button").count(), 3);
  await sleep(300);
  await p.screenshot({ path: S + "dojo-390-choose.png" });
  const name = await p.textContent(".kata li b");
  await p.locator(".kata li button").first().click();
  await p.waitForFunction((n) => document.querySelector(".kata p b")?.textContent === n, name);
  const mine = (await state("Cy")).state.kata.moves;
  assert.equal(MOVES[mine[0]].name, name);
  ok("a new move: " + mine);
  const swipe = async (c) => {
    const [dx, dy] = { L: [-60, 4], R: [60, -5], U: [3, -60], D: [-4, 60] }[c];
    await p.mouse.move(195, 480);
    await p.mouse.down();
    await p.mouse.move(195 + dx / 2, 480 + dy / 2);
    await p.mouse.move(195 + dx, 480 + dy);
    await p.mouse.up();
  };
  for (let round = 0; round < 2; round++) {
    await p.click(round ? "text=Once more" : "text=Start a round");
    await p.waitForSelector(".cuts");
    await sleep(300);
    const rows = await rowsOf("Cy");
    assert(rows[0].includes(MOVES[mine[0]].cuts));
    for (const [i, row] of rows.entries()) {
      await myTurn(p);
      for (const [n, c] of [...row].entries()) {
        if (n % 2) await p.click(`.cuts button[aria-label=${{ L: "left", U: "up", R: "right", D: "down" }[c]}]`);
        else await swipe(c);
        await sleep(60);
      }
      if (!round && !i) {
        await sleep(120);
        await p.screenshot({ path: S + "dojo-390-move.png" });
      }
    }
    await p.waitForSelector("text=/worth 1h/");
    if (!round) {
      await p.evaluate(() => 0);
      sql("UPDATE players SET rev=rev+1, more=json_set(more,'$.rounds.martial_arts',2) WHERE id=?", ID.Cy);
    }
  }
  await sleep(300);
  assert.match(await p.textContent("dialog.kata small"), /Today's 3 rounds are done/);
  await p.screenshot({ path: S + "dojo-390-done.png" });
  ok("with swipes and buttons, until the day's rounds are done");
  await p.click("text=Leave");
  await p.waitForSelector("dialog.kata", { state: "detached" });
  await p.click(".menu-button");
  assert.match(await p.textContent(".train-yourself"), /rounds are done/);
  await p.context().close();
}
await (process.env.PART === "phone" ? phone() : process.env.PART === "desktop" ? desktop() : Promise.all([desktop(), phone()]));
assert.deepEqual(errs, []);
await b.close();
ok("no errors on the page");
console.log("ALL PASSED");
