// Flashcards on the page: the lesson, a deck out of Quizlet, rounds by finger and by key, mistakes, sharing, phones and no accessibility problems
import { api, BASE as B, DIR, join, SHOTS, sleep } from "../lib.js";
import { AXE, chromium } from "../browser.js";
import assert from "node:assert";
const { CARDS, FIRST_WORDS } = await import(DIR + "/shared/cards.js");
const { roundWorthMs } = await import(DIR + "/shared/rules.js");
const { duration } = await import(DIR + "/shared/format.js");
const at = BigInt(Date.now()) * 1000n;
const NAMES = ["Card0", "Card1", "Card2", "Card3"];
const ID = Object.fromEntries(NAMES.map((n, i) => [n, String(870000000000000000n + at + BigInt(i))]));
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
  if (knows) await c.addInitScript(() => window.localStorage.setItem("sensei.cards", "seen"));
  const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(`${who}: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error") errs.push(`${who}: ${m.text()}`); });
  await p.goto(`${B}/#key=${K[who]}`);
  await p.waitForSelector(".hud");
  return { c, p };
};
const toDummies = async (p) => {
  await p.click('[data-spot="you"]');
  await p.click('.card .train-yourself button:has-text("Flashcards")');
  await p.waitForSelector("dialog.flashcards .decks summary");
};
const title = (p) => p.textContent(".flashcards p[role=status] b");
const says = (p) => p.textContent(".flashcards p[role=status]");
const fits = (p, { mayScroll = false } = {}) => p.evaluate((scrolls) => {
  const dialog = document.querySelector("dialog.flashcards");
  const rows = [...dialog.children].filter((one) => one.tagName !== "CANVAS").map((one) => one.getBoundingClientRect());
  if (rows.some(({ top }, i) => i > 0 && top < rows[i - 1].bottom - 0.5) || [...dialog.querySelectorAll("p, button")].some((one) => one.scrollHeight > one.clientHeight + 2)) return ["something lies on top of something else"];
  const out = [...dialog.querySelectorAll("canvas, p, button, small, summary, input, textarea")].filter((one) => {
    const { left, right, top, bottom, width } = one.getBoundingClientRect();
    return width > 0 && (left < -0.5 || right > window.innerWidth + 0.5 || (!scrolls && (top < -0.5 || bottom > window.innerHeight + 0.5)));
  }).map((one) => `${one.tagName} ${one.textContent.slice(0, 20)}`);
  return [...out, ...(!scrolls && dialog.scrollHeight > dialog.clientHeight + 1 ? [`it scrolls: ${dialog.scrollHeight} > ${dialog.clientHeight}`] : [])];
}, mayScroll);
const take = async (p, name, button = "Start a round") => {
  await p.click(`.decks summary:has-text("${name}")`);
  await p.click(`.decks details[open] button:has-text("${button}")`);
};
/** Plays what the server has made up. @param wrong so many wrong ones first. byKey: with 1 to 3 and Enter */
const play = async (p, who, { wrong = 0, byKey = false, shot, check, answers } = {}) => {
  await p.waitForSelector(".flashcards .answers button");
  const { asks } = (await state(who)).cards.round;
  const queue = asks.map((_, i) => i);
  let misses = 0;
  while (queue.length > 0 && misses < CARDS.MISSES) {
    const n = queue.shift();
    const { question, choices, right } = asks[n];
    await p.waitForFunction((q) => document.querySelector(".flashcards p[role=status] b").textContent === q && !document.querySelector(".flashcards .answers [data-is]"), question);
    assert.deepEqual(await p.locator(".flashcards .answers button span").allTextContents(), choices);
    if (check) assert.deepEqual(await fits(p, { mayScroll: answers === "long" }), []);
    await sleep(CARDS.FASTEST_MS); // the server doesn't believe in faster hands
    const isWrong = misses < wrong;
    const choice = isWrong ? (right + 1) % 3 : right;
    await (byKey ? p.keyboard.press(String(choice + 1)) : p.locator(".flashcards .answers button").nth(choice).click());
    if (!isWrong) {
      if (shot && queue.length === 2) {
        await sleep(330);
        await p.screenshot({ path: `${SHOTS}/${shot}-right.png` });
      }
      continue;
    }
    misses += 1;
    queue.push(n);
    await p.waitForSelector(".flashcards .doors button:has-text('Go on')");
    assert.equal(await says(p), `${question}It's “${choices[right]}”, not “${choices[choice]}”.`);
    assert.deepEqual(await p.locator(".flashcards .answers button").evaluateAll((all) => all.map((one) => one.dataset.is)), [0, 1, 2].map((i) => (i === right ? "right" : i === choice ? "wrong" : "other")));
    if (shot && misses === 1) {
      await sleep(420);
      await p.screenshot({ path: `${SHOTS}/${shot}-wrong.png` });
    }
    await (byKey ? p.keyboard.press("Enter") : p.click(".flashcards .doors button:has-text('Go on')"));
  }
  return asks;
};

const QUIZLET = "mitochondria\tthe powerhouse of the cell\nribosome\tmakes proteins\nnucleus\tkeeps the DNA\nvacuole\tstores water and waste\ngolgi\tpacks and ships";

await test("the first time: the dojo has a deck, and somebody new is shown how it goes", async () => {
  const { c, p } = await open("Card0", 1280, 800);
  await toDummies(p);
  await sleep(900);
  await p.screenshot({ path: `${SHOTS}/cards-door.png` });
  assert.match(await says(p), /^Flashcards3 rounds count today, whatever you play, 1h of training each\.$/);
  assert.deepEqual(await p.locator(".decks summary").allTextContents(), ["First words of JapaneseFrom the dojo, 30 cards, all new"]);
  assert.deepEqual(await fits(p), []);
  await take(p, "First words");
  await p.waitForSelector(".flashcards small:has-text('The answers hang on the dummies')");
  assert.equal(await title(p), "ocha · お茶");
  await p.keyboard.press("1");
  await p.waitForSelector(".flashcards small:has-text('the card comes again at the end')");
  await p.keyboard.press("Enter");
  for (const key of ["1", "3", "1", "2"]) {
    await p.waitForSelector(".flashcards .answers button[aria-disabled=false]");
    await sleep(230);
    await p.keyboard.press(key);
    await p.waitForSelector(".flashcards p:has-text('Right')");
  }
  await p.waitForSelector("text=That's all there is to it");
  assert.equal((await state("Card0")).cards.round, null, "the lesson isn't a round");
  await p.click(".flashcards .doors button:has-text('Start a round')");
  const asks = await play(p, "Card0", { wrong: 2, shot: "cards" });
  assert(asks.every(({ question }) => FIRST_WORDS.cards.some(([q]) => q === question)));
  await p.waitForSelector("text=All of them are down");
  await p.waitForSelector(`text=That's worth ${duration(roundWorthMs(await state("Card0")))} of training.`);
  await sleep(500);
  await p.screenshot({ path: `${SHOTS}/cards-over.png` });
  await p.click("text=Your decks");
  await p.waitForSelector(".decks summary:has-text('30 cards, 2 due again, 22 new')");
  await p.click(".flashcards .doors button:has-text('Leave')");
  await p.waitForSelector("dialog.flashcards", { state: "detached" });
  await c.close();
});

await test("a deck out of Quizlet, changed, shared and thrown away; played by key, the other way round", async () => {
  const { c, p } = await open("Card1", 1100, 760, {}, { knows: true });
  await toDummies(p);
  await p.click("text=New deck");
  await p.fill(".decks input", "The cell");
  const save = p.locator(".decks form button[type=submit]");
  await p.fill(".decks textarea", "one - card\njust a line");
  assert.match(await p.textContent(".decks form small"), /^1 card, and 1 line isn't one\. Three dummies need three different answers\.$/);
  assert(await save.isDisabled());
  await p.fill(".decks textarea", QUIZLET);
  assert.equal(await p.textContent(".decks form small"), "5 cards.");
  await p.screenshot({ path: `${SHOTS}/cards-write.png` });
  await save.click();
  await p.waitForSelector(".decks summary:has-text('5 cards, all new')");
  await take(p, "The cell", "The other way round");
  const asks = await play(p, "Card1", { byKey: true, wrong: 1 });
  assert.equal(asks.length, 5);
  assert(QUIZLET.includes(`\t${asks[0].question}`), "the answers are asked");
  await p.waitForSelector("text=All of them are down");
  await p.click("text=Your decks");
  await p.click('.decks summary:has-text("The cell")');
  await p.click("text=Share it");
  await p.waitForSelector(".decks summary:has-text('1 due again, shared')");
  const { c: c2, p: p2 } = await open("Card2", 900, 700, {}, { knows: true });
  await toDummies(p2);
  await p2.waitForSelector(".decks summary:has-text('From Card1, 5 cards, all new')");
  await p2.click('.decks summary:has-text("The cell")');
  assert.deepEqual(await p2.locator(".decks details[open] button").allTextContents(), ["Start a round", "The other way round"]);
  await c2.close();
  await p.click("text=Change it");
  assert.equal(await p.inputValue(".decks textarea"), QUIZLET);
  await p.fill(".decks textarea", `${QUIZLET}\nlysosome\ttakes things apart`);
  await save.click();
  await p.waitForSelector(".decks summary:has-text('6 cards, 1 due again, 1 new, shared')");
  if (!(await p.$(".decks details[open]"))) await p.click('.decks summary:has-text("The cell")');
  await p.click(".decks details[open] button:has-text('Throw away')");
  await p.waitForSelector("text=With everything anybody has learned of it?");
  await p.click("text=Throw it away");
  await p.waitForSelector(".decks summary:has-text('The cell')", { state: "detached" });
  assert.match(await p.textContent(".decks"), /0 of 5 places/);
  await c.close();
});

await test("five wrong ones end it, and nothing is counted", async () => {
  const { c, p } = await open("Card2", 1000, 700, {}, { knows: true });
  await toDummies(p);
  await take(p, "First words");
  await play(p, "Card2", { wrong: 5 });
  await p.waitForSelector("text=That's 5 wrong");
  await p.waitForSelector("text=What you've learned on the way stays");
  await sleep(600);
  assert.equal((await state("Card2")).cards.round, null);
  await p.click("text=Once more");
  await p.waitForSelector(".flashcards .answers button");
  await p.click("text=Leave");
  await c.close();
});

await test("from the mat to the dummies and back, and the dummies outside", async () => {
  const { c, p } = await open("Card3", 1280, 800, {}, { knows: true });
  await p.evaluate(() => window.localStorage.setItem("sensei.kata", "seen"));
  await p.click('[data-spot="you"]');
  await p.click('.card .train-yourself button:has-text("Step on the mat")');
  await p.click(".kata button:has-text('Flashcards')");
  await p.waitForSelector("dialog.flashcards");
  await p.click("text=To the mat");
  await p.waitForSelector("dialog.kata");
  await p.click(".kata button:has-text('Leave')");
  await c.close();
});

await test("phones: everything fits at 320 pixels, on a bigger one, and in landscape without motion; long answers too", async () => {
  const long = (n) => `${n} is a rather long explanation of something that somebody has to know for an exam, with a comma and a second half`;
  await api("POST", "/api/decks", K.Card3, { name: "Long ones", text: ["a", "b", "c", "d"].map((q) => `What is ${q}, and why does everybody in this course have to know it by Monday?\t${long(q)}`).join("\n") });
  await Promise.all([[320, 568, {}, "Card0"], [390, 844, {}, "Card1"], [740, 360, { reducedMotion: "reduce" }, "Card2"]].map(async ([width, height, options, who]) => {
    const { c, p } = await open(who, width, height, { hasTouch: true, isMobile: true, ...options }, { knows: true });
    await toDummies(p);
    await sleep(700);
    await p.screenshot({ path: `${SHOTS}/cards-door-${width}.png` });
    assert.deepEqual(await fits(p, { mayScroll: true }), []);
    await take(p, "First words");
    await play(p, who, { check: true, wrong: 1, shot: `cards-${width}` });
    await p.waitForSelector("text=All of them are down");
    await sleep(400);
    assert.deepEqual(await fits(p), []);
    await c.close();
  }));
  const { c, p } = await open("Card3", 320, 568, { hasTouch: true, isMobile: true }, { knows: true });
  await toDummies(p);
  await take(p, "Long ones");
  await p.waitForSelector(".flashcards .answers button");
  await sleep(500);
  await p.screenshot({ path: `${SHOTS}/cards-long-320.png` });
  await play(p, "Card3", { check: true, answers: "long" });
  await p.waitForSelector("text=All of them are down");
  await c.close();
});

await test("axe finds nothing, neither at the shelf nor in a round nor while writing", async () => {
  const c = await b.newContext({ viewport: { width: 1100, height: 760 }, bypassCSP: true });
  await c.addInitScript(() => window.localStorage.setItem("sensei.cards", "seen"));
  const p = await c.newPage();
  await p.goto(`${B}/#key=${K.Card3}`);
  await p.waitForSelector(".hud");
  await p.addScriptTag({ path: AXE });
  const look = async (where) => {
    await sleep(450);
    const found = await p.evaluate(async () => (await window.axe.run(document)).violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`));
    assert.deepEqual(found, [], where);
  };
  await toDummies(p);
  await p.click('.decks summary:has-text("Long ones")');
  await look("the shelf");
  await p.click("text=New deck");
  await look("writing");
  await p.click("text=Never mind");
  await take(p, "First words");
  await p.waitForSelector(".flashcards .answers button");
  await look("a card");
  const { right } = (await state("Card3")).cards.round.asks[0];
  await p.keyboard.press(String(((right + 1) % 3) + 1));
  await p.waitForSelector("text=Go on");
  await look("a wrong one");
  await c.close();
});

assert.deepEqual(errs, []);
await b.close();
if (failed) {
  console.log(`${failed} FAILED`);
  process.exit(1);
}
console.log("ALL PASSED");
process.exit(0);
