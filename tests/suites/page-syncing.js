// The page and the server: saving, syncing, going offline, two tabs, a wrong clock.
import { api, BASE, join, SHOTS, sleep, warp } from "../lib.js";
import { withMenu as chromium } from "../browser.js";
import assert from "node:assert";
import fs from "node:fs";
const B = BASE + "/";
const base = 500000000000000000n + BigInt(Date.now()) * 1000n;
let n = 0;
const mk = async (name) => {
  const id = String(base + BigInt(++n));
  return { id, name, key: await join(id, name) };
};
const names = ["Url", "Timer", "Offline", "Tamper", "Clock", "Two", "Version", "Double", "Hash1", "Hash2", "Hit", "Hitter", "Axe"];
const P = {};
for (const x of names) P[x] = await mk(x);
warp(3);
for (const x of names) await api("POST", "/api/sync", P[x].key, { seen: true });
const b = await chromium.launch();
setTimeout(() => {
  console.log(results.join("\n"));
  console.log("TIMED OUT");
  process.exit(2);
}, 55_000).unref();
const results = [];
const errs = [];
async function open(p, { init, clock, opts = {} } = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", ...opts });
  const page = await c.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errs.push(p.name + ": " + e.message));
  const reqs = [];
  page.on("request", (r) => r.url().includes("/api/") && reqs.push({ url: r.url(), body: r.postDataJSON?.(), auth: r.headers().authorization }));
  if (init) await c.addInitScript(init);
  if (clock) await page.clock.install({ time: new Date() });
  await page.goto(B + "#key=" + p.key);
  await page.waitForSelector(".panel");
  await sleep(500);
  if (await page.$(".intro-door")) await page.click(".intro-door .quiet");
  return { c, page, reqs };
}
const test = (name, fn) =>
  fn().then(
    (m) => results.push("  ok " + name + (m ? ": " + m : "")),
    (e) => results.push("FAIL " + name + ": " + e.message.split("\n").slice(0, 4).join(" | ")),
  );
const hide = (page, state) =>
  page.evaluate((s) => {
    Object.defineProperty(document, "visibilityState", { value: s, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);
await Promise.all([
  test("key leaves the address bar and never appears in a request URL", async () => {
    const { page, reqs, c } = await open(P.Url);
    assert.equal(page.url(), B);
    assert(reqs.every((r) => !r.url.includes(P.Url.key) && r.auth === "Bearer " + P.Url.key));
    await page.reload();
    await page.waitForSelector(".panel");
    const storage = await page.evaluate(() => Object.keys(localStorage));
    await c.close();
    return "reload still works; stored: " + storage.join(", ");
  }),
  test("saves every minute, syncs every 5, syncs on hide, pauses while hidden", async () => {
    const { page, reqs, c } = await open(P.Timer, { clock: true });
    await page.evaluate(() => localStorage.removeItem("sensei.save"));
    await page.clock.runFor(50_000);
    assert.equal(await page.evaluate(() => localStorage.getItem("sensei.save")), null);
    await page.clock.runFor(12_000);
    assert(await page.evaluate(() => localStorage.getItem("sensei.save")));
    const syncs = () => reqs.filter((r) => r.url.endsWith("/api/sync")).length;
    let a = syncs();
    await page.clock.runFor(230_000);
    assert.equal(syncs(), a);
    await page.clock.runFor(15_000);
    await sleep(300);
    assert.equal(syncs(), a + 1);
    a = syncs();
    await hide(page, "hidden");
    await sleep(300);
    assert.equal(syncs(), a + 1);
    assert.equal(reqs.at(-1).body.seen, false);
    await page.clock.fastForward(900_000);
    await sleep(200);
    assert.equal(syncs(), a + 1);
    await hide(page, "visible");
    await sleep(400);
    assert(syncs() > a + 1);
    await c.close();
  }),
  test("offline: switching works at once, and the server gets it at the right time later", async () => {
    const { c, page, reqs } = await open(P.Offline);
    await c.setOffline(true);
    await page.click("text=Tea Shop");
    await page.waitForSelector('.scroll[aria-pressed="true"] >> text=Tea Shop');
    await page.waitForSelector("text=Offline. You keep training");
    await page.click(".light button");
    await page.waitForSelector("text=The dojo can't be reached");
    await sleep(1500);
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem("sensei.save")));
    assert.equal(saved.changes.length, 1);
    assert.equal((await api("GET", "/api/state", P.Offline.key)).summary.activityId, "meditation");
    await c.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await sleep(700);
    const s = await api("GET", "/api/state", P.Offline.key);
    assert.equal(s.summary.activityId, "tea_ceremony");
    const sent = reqs.filter((r) => r.body?.changes?.length).at(-1).body.changes[0];
    assert(sent.secondsAgo > 1.5);
    await c.close();
    return `sent "${sent.secondsAgo.toFixed(1)}s ago"`;
  }),
  test("offline, then the page is closed: the switch survives in local storage", async () => {
    const p = P.Url;
    const c = await b.newContext();
    const page = await c.newPage();
    await page.goto(B + "#key=" + p.key);
    await page.waitForSelector(".panel");
    await sleep(500);
    await page.route("**/api/**", (r) => r.abort());
    await page.click("text=Martial Arts");
    await sleep(300);
    await page.close();
    const page2 = await c.newPage();
    await page2.goto(B);
    await page2.waitForSelector(".panel");
    await sleep(700);
    assert.equal((await api("GET", "/api/state", p.key)).summary.activityId, "martial_arts");
    await c.close();
  }),
  test("edited local storage is overruled by the server", async () => {
    const { page, c } = await open(P.Tamper);
    const logs = [];
    page.on("console", (m) => logs.push(m.text()));
    const truth = (await api("GET", "/api/state", P.Tamper.key)).state.progress.meditation;
    await page.route("**/api/**", (r) => r.abort());
    await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("sensei.save"));
      s.state.progress.meditation = 5e6;
      localStorage.setItem("sensei.save", JSON.stringify(s));
      window.addEventListener("pagehide", (e) => e.stopImmediatePropagation(), true);
    });
    await page.goto("about:blank");
    await page.unroute("**/api/**");
    await page.goto(B);
    await page.waitForSelector(".panel");
    await sleep(900);
    const shown = await page.textContent(".scroll-total");
    const server = (await api("GET", "/api/state", P.Tamper.key)).state.progress.meditation;
    assert(Math.abs(server - truth) < 2, server + " " + truth);
    assert(Number(shown.replace(",", "")) < 1000, shown);
    await c.close();
    return `page shows ${shown}, server never moved${logs.some((l) => l.includes("differed")) ? ", correction logged" : ""}`;
  }),
  test("device clock 3 days fast: countdown is still right", async () => {
    const { page, c } = await open(P.Clock, {
      init: () => {
        const real = Date.now.bind(Date);
        Date.now = () => real() + 3 * 86400000;
      },
    });
    const t = await page.textContent(".timer");
    assert.match(t, /^(8h 59m|9h)$/);
    const s = await api("GET", "/api/state", P.Clock.key);
    assert(Math.abs(s.state.progress.meditation - 390) < 3);
    await c.close();
    return "shows " + t;
  }),
  test("phone and PC open together: latest choice wins on both", async () => {
    const a = await open(P.Two),
      z = await open(P.Two, { clock: true });
    await a.page.click("text=Martial Arts");
    await sleep(400);
    await z.page.clock.fastForward(301_000);
    await sleep(500);
    assert.equal(await z.page.getAttribute('.scroll:has-text("Martial Arts")', "aria-pressed"), "true");
    await a.c.close();
    await z.c.close();
  }),
  test("a new deploy reloads an open page, once", async () => {
    const { page, c } = await open(P.Version, { clock: true });
    let loads = 0;
    page.on("load", () => loads++);
    await page.route("**/api/sync", async (r) => {
      const res = await r.fetch();
      await r.fulfill({ json: { ...(await res.json()), version: "newer" } });
    });
    const from = Date.now(),
      again = page.waitForEvent("load", { timeout: 9000 });
    await page.clock.fastForward(301_000);
    await again;
    const took = Date.now() - from;
    await sleep(1200);
    assert.equal(loads, 1);
    await c.close();
    return `after ${took} ms`;
  }),
  test("double-tapping Fill pours once, and the picture and the numbers follow", async () => {
    const { page, c } = await open(P.Double);
    assert.match(await page.textContent(".light button"), /Pours in 3h/);
    await page.dblclick(".light button");
    await sleep(600);
    const s = await api("GET", "/api/state", P.Double.key);
    assert(Math.abs(s.summary.oil.todayMs - 21 * 3600000) < 25000, String(s.summary.oil.todayMs / 3600000));
    assert.match(await page.textContent(".timer"), /^(12h|11h 59m)$/);
    assert.match(await page.textContent(".light button"), /It's full\. It holds 12h/);
    assert.equal(await page.isDisabled(".light button"), true);
    assert.match(await page.textContent(".flasks"), /^21h of oil left to pour today$/);
    assert.equal(await page.$(".notice"), null);
    await c.close();
  }),
  test("opening another link in the same tab changes player", async () => {
    const { page, c } = await open(P.Hash1);
    assert.equal(await page.textContent("h1"), "Hash1");
    await page.evaluate((k) => {
      location.hash = "key=" + k;
    }, P.Hash2.key);
    await page.waitForFunction(() => document.querySelector("h1")?.textContent === "Hash2");
    assert.equal(page.url(), B);
    await c.close();
  }),
]);
warp(1.5);
await Promise.all([
  test("drained while watching: a notice says who, and the oil drops by 2 hours", async () => {
    const { page, c } = await open(P.Hit, { clock: true });
    if (await page.$("dialog[open]")) await page.click("dialog .primary");
    const was = await page.textContent(".timer");
    const r = await api("POST", "/api/drain", P.Hitter.key, { targetId: P.Hit.id, message: "gotcha" });
    assert.equal(r.status, 200, JSON.stringify(r.error));
    await page.clock.fastForward(301_000);
    await page.waitForSelector(".notice >> text=gotcha");
    assert.match(await page.textContent(".notice"), /^Hitter drained 2h of oil from your lamp, and blames the cat\./);
    const now = await page.textContent(".timer");
    assert.match(was, /^7h (29|30)m$/);
    assert.match(now, /^5h (2[345]|30|29)m$/);
    await page.screenshot({ path: `${SHOTS}/notice.png` });
    await c.close();
    return was + " -> " + now;
  }),
  test("pour and drain from the page, with a note", async () => {
    const { page, c } = await open(P.Hitter);
    if (await page.$("dialog[open]")) await page.click("dialog .primary");
    const plate = (n) => `.plate:has(b:text-is("${n}"))`;
    await page.click(`${plate("Version")} >> text=Drain`);
    await page.waitForSelector("text=Send the cat to Version's lamp?");
    await page.fill("#note-text", "psst");
    await page.click("dialog .primary");
    {
      await page.waitForSelector(`${plate("Version")} >> text=5h 30m of oil`);
      const left = (await api("GET", "/api/state", P.Hitter.key)).summary.friends?.drainsLeft;
      const shown = +(await page.textContent("text=/Your cat has room for/")).match(/\d/)[0];
      assert([1, 2].includes(shown), "cat line says " + shown);
      void left;
    }
    await page.click(`${plate("Version")} >> text=Pour`);
    await page.waitForSelector("text=Pour oil into Version's lamp?");
    assert.match(await page.textContent("dialog[open] p"), /^They get 2h of oil from you\. You have 24h of oil left to pour today\.$/);
    await page.click("dialog .primary");
    await page.waitForSelector("text=22h of oil left to pour today");
    assert.equal(await page.$(".slip"), null);
    const s = await api("GET", "/api/state", P.Version.key);
    assert.deepEqual(
      s.recap.lamp.map((x) => [x.kind, x.message]),
      [
        ["drained", "psst"],
        ["helped", ""],
      ],
    );
    await page.waitForSelector("text=Your cat has room for 1 more today.");
    await c.close();
  }),
  test("accessibility scan (axe)", async () => {
    const { page, c } = await open(P.Axe);
    const src = fs.readFileSync("./node_modules/axe-core/axe.min.js", "utf8");
    const scan = async () =>
      (
        await (
          await page.context().newCDPSession(page)
        ).send("Runtime.evaluate", {
          expression:
            src +
            ";axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','best-practice']}).then(r=>JSON.stringify(r.violations.map(v=>v.id+' ['+v.impact+'] '+v.nodes.slice(0,3).map(n=>n.target.join(' ')+': '+(n.any[0]?.message??'')).join('; '))))",
          awaitPromise: true,
          returnByValue: true,
        })
      ).result.value;
    const first = await scan();
    if (await page.$("dialog[open]")) await page.click("dialog .primary");
    await sleep(300);
    const second = await scan();
    await c.close();
    const all = [...new Set([...JSON.parse(first), ...JSON.parse(second)])];
    if (all.length) throw new Error(all.join("\n"));
  }),
]);
console.log(results.join("\n"));
console.log(errs.length ? errs : "no page errors");
await b.close();
process.exit(results.some((r) => r.startsWith("FAIL")) ? 1 : 0);
