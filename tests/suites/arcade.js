// the arcade: the cabinets on the page, every game in its frame under our rules, and in DMs the card with the links and the files
import { api, BASE as B, calls, command, DIR, join, press, SHOTS, sleep } from "../lib.js";
import { chromium } from "../browser.js";
import assert from "node:assert";
import fs from "node:fs";
const { CABINETS } = await import(DIR + "/shared/arcade.js");
const ok = (t) => console.log("  ok " + t);
const S = SHOTS + "/";
const ID = "300000000000000033",
  key = await join(ID, "Nine", "ninja");
const NAMES = Object.values(CABINETS).map((c) => c.name);
const original = (id) => fs.readFileSync(`${DIR}/arcade/${id}.html`);

// the headers
for (const id in CABINETS) {
  const game = await fetch(`${B}/arcade/${id}/`),
    csp = game.headers.get("content-security-policy"),
    html = await game.text();
  assert(!html.includes('id="root"'), id);
  assert(/frame-ancestors 'self'/.test(csp) && !/'none', default|frame-ancestors 'none'|unsafe-eval|http/.test(csp), csp);
  assert.equal(csp.split("default-src").length, 2, csp);
  assert.equal(game.headers.get("content-disposition"), null);
  const file = await fetch(`${B}/arcade/${id}.html`);
  assert.equal(file.headers.get("content-disposition"), `attachment; filename="${id}.html"`, file.url);
  assert(Buffer.from(await file.arrayBuffer()).equals(original(id)), id);
}
const main = (await fetch(B + "/")).headers.get("content-security-policy");
assert(/frame-src 'self'/.test(main) && /frame-ancestors 'none'/.test(main), main);
ok("one policy each, and the files download as they are");

// the page
const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
for (const [w, h, touch] of [
  [1280, 720, false],
  [390, 844, true],
]) {
  await api("POST", "/api/outside", key, { outside: { place: "market", x: 425, y: 250 }, seen: true });
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, acceptDownloads: true });
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => /error|warning/.test(m.type()) && errs.push(m.text().slice(0, 200)));
  p.on("requestfailed", (r) => !/\.mp3/.test(r.url()) && errs.push("failed " + r.url()));
  p.on("response", (r) => r.status() >= 400 && errs.push(r.status() + " " + r.url()));
  await p.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => console.error("refused by the policy: " + e.violatedDirective + " " + e.blockedURI));
    if (window !== window.top) return;
    localStorage.setItem("sensei.music", "on");
    window.outs = [];
    const connect = GainNode.prototype.connect;
    GainNode.prototype.connect = function (to, ...r) {
      if (to === this.context.destination) window.outs.push(this);
      return connect.call(this, to, ...r);
    };
  });
  await p.goto(`${B}/#key=${key}`);
  await p.waitForSelector(".hud");
  await sleep(600);
  for (let i = 0; i < 3 && (await p.$("dialog[open]")); i++) {
    await p.locator("dialog[open] button").last().click();
    await sleep(250);
  }
  await p.locator(".outside canvas").focus();
  await p.keyboard.press("e");
  await p.waitForSelector("dialog.arcade");
  await sleep(900);
  const loud = () => p.evaluate(() => window.outs[0]?.gain.value);
  assert.equal(await loud(), 1, "music before");
  const wide = () => p.evaluate(() => [document.documentElement.scrollWidth, document.querySelector("dialog.arcade").scrollWidth, innerWidth]);
  const fits = async () => {
    const [page, dialog, view] = await wide();
    assert(page <= view && dialog <= view, `sideways ${page} ${dialog} ${view}`);
  };
  await fits();
  assert.deepEqual(await p.$$eval(".arcade li b", (x) => x.map((e) => e.textContent)), NAMES);
  assert(await p.$$eval(".arcade img", (x) => x.every((i) => i.naturalWidth === 480 && i.naturalHeight === 300)));
  await p.screenshot({ path: `${S}arcade-${w}-room.png` });
  if (w === 390) {
    await p.$eval("dialog.arcade", (d) => d.scrollTo(0, d.scrollHeight));
    await p.screenshot({ path: `${S}arcade-${w}-room-end.png` });
  }
  const [down] = await Promise.all([p.waitForEvent("download"), p.click('a[download="shurikat.html"]')]);
  assert.equal(down.suggestedFilename(), "shurikat.html");
  assert(fs.readFileSync(await down.path()).equals(original("shurikat")));
  const tap = (where) => (touch ? where.tap() : where.click());
  for (const [id, { name }] of Object.entries(CABINETS)) {
    await tap(p.getByRole("button", { name: `Play ${name}` }));
    const el = await p.waitForSelector("iframe");
    const f = await el.contentFrame();
    await f.waitForLoadState("load");
    await sleep(900);
    assert.equal(await el.getAttribute("title"), name);
    assert.equal(await f.$("#root"), null);
    assert.equal(await p.evaluate(() => document.activeElement.tagName), "IFRAME", "focus");
    await fits();
    assert(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth), id + " is wider than the screen");
    const box = await el.boundingBox(),
      back = await p.getByRole("button", { name: "Back" }).boundingBox();
    assert(back.y + back.height <= box.y + 0.5 && Math.abs(box.y + box.height - h) < 1 && box.width === w, JSON.stringify([box, back]));
    await f.evaluate(() => {
      window.heard = [];
      addEventListener("keydown", (e) => window.heard.push(e.code), true);
    });
    if (id === "copykata") {
      const pressed = () => f.getAttribute("#mute", "aria-pressed");
      const before = await pressed();
      await p.keyboard.press("m");
      assert.notEqual(await pressed(), before, "key");
      await p.keyboard.press("m");
      await tap(f.locator("#begin"));
      await sleep(2500);
      assert(!(await f.locator("#title").isVisible()), "tap");
    } else if (id === "nine-tells") {
      await tap(f.locator("#learn"));
      await sleep(1500);
      assert.notEqual(await f.getAttribute("#title", "data-on"), "1", "tap");
      await p.keyboard.press("ArrowLeft");
      await sleep(600);
    } else {
      await tap(f.locator("#board"));
      const before = await f.textContent("#aim");
      await p.keyboard.press("ArrowLeft");
      await p.keyboard.press("ArrowLeft");
      assert.notEqual(await f.textContent("#aim"), before, "key");
      await p.keyboard.press(" ");
      await sleep(900);
    }
    assert((await f.evaluate(() => window.heard.length)) > 0, "keys");
    assert((await loud()) < 0.01, "music steps aside: " + (await loud()));
    await p.screenshot({ path: `${S}arcade-${w}-${id}.png` });
    if (id === "nine-tells") await tap(p.getByRole("button", { name: "Back" }));
    else await p.keyboard.press("Escape");
    await p.waitForSelector("iframe", { state: "detached" });
    assert(await p.$("dialog.arcade"), "still in the arcade");
    await sleep(1100);
    assert.equal(await loud(), 1, "music returns");
    ok(`${w}x${h}: ${name} runs, takes a key and a tap, and the music stepped aside and came back`);
  }
  await tap(p.getByRole("button", { name: "Play Shurikat" }));
  await (await (await p.waitForSelector("iframe")).contentFrame()).waitForLoadState("load");
  await sleep(300);
  await p.keyboard.press("Escape");
  await p.waitForSelector("iframe", { state: "detached" });
  await p.keyboard.press("Escape");
  await p.waitForSelector("dialog.arcade", { state: "detached" });
  await sleep(300);
  assert.equal((await api("GET", "/api/state", key)).state.outside.place, "market");
  assert(await p.$(".outside canvas"));
  assert.deepEqual(errs, []);
  ok(`${w}x${h}: Escape twice leads back outside, and nothing was refused or went wrong`);
  await c.close();
}
await b.close();

// in DMs
const data = (r) => {
  assert.equal(r.status, 200, r.text);
  return r.json.data;
};
const parts = (d) => d.components.flatMap((x) => x.components);
let r = await command(ID, "Nine", "arcade"),
  d = data(r);
assert.equal(d.flags, undefined);
assert.equal(d.embeds[0].title, "The arcade");
for (const { name, says } of Object.values(CABINETS)) assert(d.embeds[0].description.includes(`**${name}.** ${says}`));
assert(d.components.length <= 5);
const links = parts(d).filter((x) => x.style === 5);
assert.deepEqual(
  links.map((x) => [x.label, x.url, x.custom_id]),
  Object.values(CABINETS).map((x) => [x.name, x.link, undefined]),
);
assert.deepEqual(
  parts(d)
    .filter((x) => x.custom_id?.startsWith("arcade-file:"))
    .map((x) => [x.custom_id, x.label]),
  Object.entries(CABINETS).map(([id, x]) => [`arcade-file:${id}`, `${x.name} as a file`]),
);
assert.equal(data(await command(ID, "Nine", "arcade", {}, { guild: true })).flags, 64);
r = await press(ID, "Nine", "look:market.arcade_door");
assert.equal(r.json.type, 7);
assert.deepEqual(data(r).components, d.components);
ok("the card, from /arcade and from the door at the market");
for (const [id, guild] of [
  ["copykata", false],
  ["nine-tells", true],
  ["shurikat", false],
]) {
  await calls();
  r = await press(ID, "Nine", `arcade-file:${id}`, { guild });
  assert.equal(r.json.type, 5);
  assert.equal(r.json.data.flags, guild ? 64 : undefined);
  let sent;
  for (let i = 0; i < 100 && !sent; i++) {
    sent = (await calls(false)).find((x) => x.method === "PATCH" && x.path.endsWith("/messages/@original"));
    await sleep(50);
  }
  assert(sent, "no edit");
  assert.equal(sent.auth, undefined);
  assert.match(sent.path, /^\/webhooks\/900000000000000001\/tok\d+\/messages\/@original$/);
  assert.match(sent.body.content, /The whole game in one file\. Save it on a computer and open it with a browser\./);
  assert.deepEqual(sent.body.attachments, [{ id: 0, filename: `${id}.html` }]);
  assert.equal(sent.files.length, 1);
  assert.equal(sent.files[0].name, "files[0]");
  assert.equal(sent.files[0].filename, `${id}.html`);
  assert(Buffer.from(sent.files[0].base64, "base64").equals(original(id)), "bytes differ: " + id);
}
ok("each file arrives, byte for byte");
for (const bad of ["arcade-file:pong", "arcade-file:__proto__", "arcade-file:"]) {
  await calls();
  d = data(await press(ID, "Nine", bad));
  assert.equal(d.flags, 64);
  assert.match(d.content || d.embeds[0].description, /no such cabinet/);
  await sleep(100);
  assert.deepEqual(await calls(), []);
}
ok("a wrong id is refused in words");
fs.renameSync(`${DIR}/dist/arcade/shurikat.html`, `${DIR}/dist/arcade/gone`);
await sleep(1500);
await calls();
await press(ID, "Nine", "arcade-file:shurikat");
await sleep(1000);
const edit = (await calls()).find((x) => x.method === "PATCH");
console.log("    without the file:", JSON.stringify(edit?.body).slice(0, 220), edit?.files ? "with a file" : "no file");
assert(edit && !edit.files && /couldn't get Shurikat/.test(JSON.stringify(edit.body)));
ok("a file that can't be read is said in words");
console.log("ALL PASSED");
