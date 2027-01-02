// tools/exchange/main.js: thirty days at the exchange, to try out. Run `npx vite` and open /tools/exchange/.
//
// The prices, the slip and the bucket are src/exchange/rules.js, the same file the simulation runs on.
// ?seed=7 plays the same thirty days again. ?clock=hand stops the time: then window.exchange.advance(seconds) moves it.
import { EXCHANGE, GOODS, IDS, bell, newExchange, newTrader, placeSlip, settleSlip, slipCost, value } from "../../src/exchange/rules.js";
import { chase, fillSlip, hold, reader } from "../../src/exchange/habits.js";
import { createLesson } from "../../src/exchange/lesson.js";
import { THINGS, createExchange } from "../../src/scene/pixel/exchange/exchange.js";
import { planNights, tell } from "./night.js";
import { calm, leave, melt, move, slide, step } from "./motion.js";

const DAYS = 30, COINS = 5000;
const query = new URLSearchParams(window.location.search), byHand = query.get("clock") === "hand", find = (id) => document.getElementById(id);
const scene = createExchange(find("exchange"), find("water"));
const ME = { look: "student", name: "you", color: "#ffffff" };
const OTHERS = [
  { look: "grandma", name: "grandma", color: "#c9a7ff", habit: hold("rice") },
  { look: "kid", name: "the kid", color: "#ffce28", habit: chase(1) },
  { look: "robot", name: "the robot", color: "#b6e04a", habit: reader },
  { look: "cat", name: "the cat", color: "#ff5fa2", habit: hold("radishes") },
];
const number = (n) => n.toLocaleString("en-US");
const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);
const signed = (n) => `${n > 0 ? "+" : ""}${n || 0}%`, percent = (by) => signed(Math.round(by * 100));

function createRng(seed) { // mulberry32, as in scripts/simulate.js
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

let game = null, busy = false, burning = false, asking = null;

function start() {
  if (game?.over) backToWork();
  const seed = Number(query.get("seed") ?? Math.floor(Math.random() * 1e6)), nights = planNights(createRng(seed));
  const state = bell(newExchange(seed), nights[0]); // it has rung once before he comes, so there's a yesterday
  game = {
    state, nights, over: false, shown: "oil", asked: false, log: [],
    me: newTrader({ coins: COINS }),
    others: OTHERS.map(({ habit }) => fillSlip(state, newTrader({ coins: COINS }), habit({ ...state, day: 0 }, newTrader({ coins: COINS })))),
    candles: Object.fromEntries(IDS.map((id) => [id, [state.goods[id].candle]])),
    worth: [ME, ...OTHERS].map(() => [COINS]),
    told: null, news: [{ text: "what the others do at night moves the prices." }, { text: "put something on your slip, then ring the bell." }],
  };
  scene.stand(null);
  find("frame").classList.remove("on");
  scene.cat("sit");
  scene.screen({ title: [["THE EXCHANGE", "#ffb13d"], ["can you beat", "#46e2ff"], ["grandma?", "#ff5fa2"]] });
  say("");
  melt(find("word"), "ring the bell");
  if (shown) count();
  draw();
}

// ---------- The five rows, and a sixth on some days ----------
const art = make("img", { src: new URL("../../src/scene/pixel/exchange/things.png", import.meta.url).href });
const rows = Object.fromEntries(IDS.map((id) => {
  const row = make("div", { className: "good" }), { name } = GOODS[id];
  const press = (textContent, what, act, className = "") => {
    const made = make("button", { type: "button", textContent, className });
    made.setAttribute("aria-label", what);
    made.addEventListener("click", act);
    row.append(made);
    return made;
  };
  const look = press("", `show ${name}`, () => {
    showGood(id);
    lesson?.hear("look");
  }, "look");
  const picture = make("canvas", { width: 46, height: 46 }), text = make("span"), has = make("span", { className: "has", textContent: 0 });
  const price = make("span", { className: "price" }), change = make("small");
  text.append(make("span", { className: "name", textContent: name }), price, " ", change);
  look.append(picture, text, has);
  const [x, y, wide, tall] = THINGS[id], w = Math.min(46, wide), h = Math.min(46, tall);
  art.decode().then(() => picture.getContext("2d").drawImage(art, x, y, w, h, (46 - w) >> 1, (46 - h) >> 1, w, h));
  const less = [5, 1].map((n) => press(`-${n}`, `sell ${n} ${name}`, () => order(id, -n), "less"));
  const slip = make("output");
  row.append(slip);
  const more = [1, 5].map((n) => press(`+${n}`, `buy ${n} ${name}`, () => order(id, n), "more"));
  find("goods").append(row);
  return [id, { row, look, has, price, change, slip, less, more, open: true }];
}));

const say = (text) => melt(find("say"), text);
const changeOf = (id) => game.state.goods[id].candle.close / game.state.goods[id].candle.open - 1;

function showGood(id, fresh = false) {
  game.shown = id;
  for (const other of IDS) rows[other].look.setAttribute("aria-pressed", other === id);
  if (game.over) return;
  scene.screen({ name: GOODS[id].name, price: String(Math.round(shown[`price ${id}`])), change: signed(Math.round(shown[`change ${id}`])), candles: game.candles[id] }, fresh);
  frameOn(id);
}

// One frame for all of them. It glides from one good to the next, also when the rows under it are moving.
const frame = { id: null, from: 0, y: 0, t: 1 };
function frameOn(id) {
  const on = find("frame").classList.contains("on");
  if (on && frame.id === id) return;
  Object.assign(frame, { id, from: frame.y, t: on && !calm.matches ? 0 : 1 });
  find("frame").classList.add("on");
  if (on && calm.matches) move(find("frame"), [{ opacity: 0 }, { opacity: 1 }]);
  placeFrame(0);
}
function placeFrame(seconds) {
  if (!frame.id || game.over) return;
  const { look } = rows[frame.id], { style } = find("frame"), to = look.offsetTop;
  frame.t = Math.min(1, frame.t + seconds / 0.18);
  frame.y = frame.from + (to - frame.from) * (1 - (1 - frame.t) ** 3);
  style.transform = `translateY(${frame.y}px)`;
  style.width = `${look.offsetWidth}px`;
  style.height = `${look.offsetHeight}px`;
}

// ---------- The numbers: at a bell all of them count to where they're going ----------
let shown = null, counting = null;
function truth() {
  const { state, me } = game, all = { coins: me.coins, worth: value(state, me) };
  for (const id of IDS) Object.assign(all, { [`price ${id}`]: state.goods[id].price, [`change ${id}`]: Math.round(changeOf(id) * 100), [`has ${id}`]: me.holds[id] });
  return all;
}
const count = () => { counting = { from: { ...shown }, to: truth(), t: 0 }; };
function write(element, text) {
  if (element.textContent !== text) element.textContent = text;
}
function writeNumbers() {
  for (const key of ["coins", "worth"]) write(find(key), number(Math.round(shown[key])));
  for (const id of IDS) {
    const r = rows[id], by = Math.round(shown[`change ${id}`]);
    write(r.price, String(Math.round(shown[`price ${id}`])));
    write(r.change, signed(by));
    r.change.className = by > 0 ? "rose" : by < 0 ? "fell" : "";
    write(r.has, String(Math.round(shown[`has ${id}`])));
  }
  if (!game.over) scene.figures(rows[game.shown].price.textContent, rows[game.shown].change.textContent);
}

function tellNews() {
  if (game.told === game.news) return;
  game.told = game.news;
  const page = make("div");
  page.append(...game.news.map(({ id, up, text }) => {
    const line = make("p", { className: up === false ? "fell" : "" });
    if (id) line.append(make("b", { textContent: `${GOODS[id].name} ${up ? "▲" : "▼"} ` }));
    line.append(text);
    return line;
  }));
  melt(find("news"), page, [...page.children]);
  fitNews();
}
/** Three lines, always. One that's too long is written a bit smaller, so that nothing under it has to move. */
function fitNews() {
  const room = find("news").clientWidth;
  for (const line of find("news").querySelectorAll("p")) {
    line.style.cssText = "font-size: 1em; width: max-content";
    line.style.fontSize = `${Math.min(1, room / (line.offsetWidth + 1))}em`;
  }
}
window.addEventListener("resize", fitNews);

function draw() {
  const { state, me } = game, { orders, wet } = me.slip;
  if (!counting) {
    shown = truth();
    writeNumbers();
  }
  melt(find("day"), `day ${Math.min(DAYS, state.day)}/${DAYS}`);
  find("panel").classList.toggle("soaked", wet);
  tellNews();
  for (const id of IDS) {
    const r = rows[id], n = orders[id] ?? 0, can = state.listed.includes(id), open = can || me.holds[id] > 0;
    if (open !== r.open) slide(r.row, open);
    r.open = open;
    r.has.classList.toggle("on", me.holds[id] > 0);
    r.slip.classList.toggle("on", n !== 0);
    if (n) r.slip.textContent = `${n > 0 ? "+" : ""}${n}`;
    // Pale is only what can't be done. What just has to wait for the bell looks as it always does.
    for (const b of r.less) b.disabled = wet || me.holds[id] + n <= 0;
    for (const b of r.more) b.disabled = wet || (!can && n >= 0);
  }
}

/** Puts `by` on the slip, or as much of it as goes. -5 stops at nothing, so it never turns "buy 2" into "sell 3". */
function order(id, by) {
  if (game.over || game.me.slip.wet) return;
  showGood(id);
  if (busy) return;
  if (GOODS[id].rare && by > 0 && !game.asked) {
    asking = id;
    ask(true);
    say("");
    return;
  }
  const now = game.me.slip.orders[id] ?? 0, way = Math.sign(by), back = now * way < 0;
  let most = back ? Math.min(Math.abs(by), Math.abs(now)) : Math.abs(by), placed;
  do {
    placed = placeSlip(game.state, game.me, id, most * way);
    most -= 1;
  } while (most > 0 && ["too_many", "not_yours", "too_poor"].includes(placed.code));
  game.me = placed.trader;
  if (placed.code === "bucket") return soak("the cat has seen enough. no slip today.");
  const { changes } = game.me.slip;
  scene.cat(["sit", "sit", "stare", "hold"][changes]);
  const why = { too_many: `${EXCHANGE.HOLD[game.me.belt]} of each, no more.`, too_poor: "not enough coins for that.", not_yours: "you have none." }[placed.code];
  const warning = back && ["", "", "the cat looks up. make up your mind.", "the cat picks up the bucket."][changes];
  say(why || warning || costs());
  draw();
  const on = game.me.slip.orders[id] ?? 0;
  if (on) lesson?.hear(on > 0 ? "buy" : "sell");
}
function costs() {
  const cost = slipCost(game.state, game.me);
  return cost ? `${cost > 0 ? "costs" : "brings"} about ${number(Math.abs(cost))}, at the next bell's price` : "";
}

let asks = false;
function ask(open) {
  if (open === asks) return;
  asks = open;
  const box = find("ask");
  box.hidden = false;
  box.inert = !open;
  if (open) move(box, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }]);
  else leave(box, () => { box.hidden = !asks; });
}

function soak(text) {
  scene.splash();
  say(text);
  draw();
}

find("yes").addEventListener("click", () => {
  ask(false);
  game.me = { ...placeSlip(game.state, { ...game.me, ai: true }, asking, 1).trader, ai: false };
  soak("insider trading!");
});
find("no").addEventListener("click", () => {
  ask(false);
  game.asked = true;
  order(asking, 1);
});

// ---------- The bell ----------
function ring() {
  if (burning) return scene.hurry();
  if (busy || scene.wet) return;
  if (game.over) return start();
  ask(false);
  busy = burning = true;
  scene.cat("sit");
  showGood(game.shown);
  if (costs()) say(costs()); // and otherwise what's there may stay, something new comes at the bell
  melt(find("word"), "the fuse burns ...");
  find("ring").classList.add("lit");
  draw();
  scene.burn(game.state.day < 4 ? 2 : 1.3, () => {
    burning = false;
    find("ring").classList.remove("lit");
    scene.newFuse();
    if (music?.state === "running") ding();
    nextDay();
  });
}

function nextDay() {
  const before = game.state, facts = game.nights[before.day], { orders } = game.me.slip;
  const old = { coins: game.me.coins, worth: value(before, game.me) };
  game.state = bell(before, facts);
  const { trader, done } = settleSlip(game.state, game.me);
  game.me = trader;
  game.others = game.others.map((other) => settleSlip(game.state, other).trader);
  [game.me, ...game.others].forEach((one, i) => game.worth[i].push(value(game.state, one)));
  for (const id of IDS) game.candles[id].push(game.state.goods[id].candle);
  game.log.push({ day: game.state.day, facts, orders, done, before: old.coins, coins: trader.coins, holds: trader.holds, prices: Object.fromEntries(IDS.map((id) => [id, game.state.goods[id].price])) });
  game.news = tell(before, game.state, facts);
  game.asked = false;
  count();
  // The screen shows whatever moved the most, unless it's something he waits for.
  showGood(trader.holds[game.shown] ? game.shown : game.news[0].id, true);
  const worth = value(game.state, trader), gain = worth - old.worth, short = done.find(({ count, wanted }) => count < wanted);
  say(short ? `the price went up. it was enough for ${short.count} ${GOODS[short.id].name}.` : gain ? `${gain > 0 ? "+" : ""}${number(gain)} since yesterday` : "");
  draw();
  if (game.state.day > DAYS) return later(1, finish);
  game.others = game.others.map((other, i) => fillSlip(game.state, other, OTHERS[i].habit(game.state, other)));
  lesson?.hear("bell");
  later(0.55, () => {
    busy = false;
    melt(find("word"), game.state.day === DAYS ? "ring the last bell" : "ring the bell");
  });
}

function finish() {
  lesson?.close();
  game.over = true;
  busy = false;
  const all = [ME, ...OTHERS].map((who, i) => ({ ...who, values: game.worth[i], coins: game.worth[i].at(-1) }));
  const order = [...all].sort((a, b) => b.coins - a.coins), [me, grandma] = all;
  // From the last one to the first, at the counter and in the table at the same time.
  const comes = (i) => 0.35 + 0.32 * (order.length - 1 - i) + (i === 0 ? 0.2 : 0);
  scene.stand(order.map(({ look }, i) => ({ look, first: i === 0, after: comes(i) })));
  scene.screen({ name: "thirty days", lines: all.toReversed() }, true);
  const list = make("ol", { className: "ends" });
  list.append(...order.map((who) => {
    const line = make("li", { className: who === me ? "me" : "" }), dot = make("i");
    dot.style.background = who.color;
    line.append(dot, ...[who.name, number(who.coins), percent(who.coins / COINS - 1)].map((textContent) => make("span", { textContent })));
    return line;
  }));
  const verdict = make("p", { className: "verdict", textContent: order[0] === me ? "you beat everybody. even the robot." : me.coins > grandma.coins ? "you beat grandma!"
    : me.coins === grandma.coins ? "exactly as good as grandma." : "grandma bought rice once and took a nap. she wins." });
  find("frame").classList.remove("on");
  const middle = find("middle"), tall = middle.offsetHeight, open = IDS.filter((id) => rows[id].open).reverse(), moves = [];
  for (const part of [find("goods"), find("news")]) { // they keep their place until they're gone
    part.style.top = `${part.offsetTop}px`;
    part.inert = true;
  }
  for (const part of [find("goods"), find("news")]) part.classList.add("away");
  find("ends").replaceChildren(list, verdict);
  // From the bottom up every one of them stays until its place is needed, so that it's never empty.
  const until = (top, high) => Math.min(...[...list.children].map((line, i) => (line.offsetTop < top + high && line.offsetTop + line.offsetHeight > top ? comes(i) : 9))) - 0.2;
  open.forEach((id, i) => {
    const { row } = rows[id], due = until(find("goods").offsetTop + row.offsetTop, row.offsetHeight);
    moves.push(move(row, [{ opacity: 1, clipPath: "inset(0 0)" }, { opacity: 0, clipPath: "inset(50% 0)" }], { after: due > 5 ? 0 : Math.max(0.05 * i, due), stays: true }));
  });
  moves.push(move(find("news"), [{ opacity: 1 }, { opacity: 0 }], { after: until(0, find("news").offsetHeight), stays: true }));
  closed = [...moves];
  [...list.children, verdict].forEach((line, i) => moves.push(move(line, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { after: line === verdict ? comes(0) + 0.45 : comes(i), takes: 0.28 })));
  moves.push(grow(middle, tall));
  ending = { moves };
  const mine = ending;
  later(comes(0) + 0.8, () => { if (ending === mine) ending = null; });
  say("");
  melt(find("word"), "thirty more days");
}

const grow = (box, from) => move(box, [{ height: `${from}px` }, { height: `${box.offsetHeight}px` }], { after: 0.15, takes: 0.45, slides: true });

/** The table goes, the goods come back. */
function backToWork() {
  const middle = find("middle"), tall = middle.offsetHeight, gone = make("div", { className: "away" });
  gone.append(...find("ends").children);
  middle.append(gone);
  leave(gone, () => gone.remove());
  for (const one of closed) one.cancel(); // by name: getAnimations() doesn't always list one that's long finished
  for (const part of [find("goods"), find("news")]) {
    part.classList.remove("away");
    part.inert = false;
  }
  for (const id of IDS) {
    rows[id].open = !GOODS[id].rare;
    rows[id].row.hidden = !rows[id].open;
  }
  IDS.forEach((id, i) => move(rows[id].row, [{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { after: 0.1 + 0.06 * i }));
  grow(middle, tall);
}

let closed = [], ending = null; // who won comes slowly. A tap, and it's all there
document.addEventListener("click", (event) => {
  if (!ending || event.target.closest?.("#music, #how")) return;
  event.stopPropagation();
  for (const one of ending.moves) one?.finish();
  ending = null;
  scene.skip();
}, true);

// ---------- How it works ----------
const TAUGHT = "exchange.lesson"; // the first time it starts by itself
let lesson = null;
function teach() {
  if (game.over) start();
  lesson = createLesson((now) => {
    const box = find("lesson"), wasOpen = !box.hidden;
    document.body.dataset.lesson = now?.step ?? ""; // what to tap is lit up, see index.html
    if (!now) {
      lesson = null;
      localStorage.setItem(TAUGHT, "seen");
      leave(box, () => { box.hidden = !lesson; });
      return;
    }
    box.hidden = false;
    if (!wasOpen) move(box, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }]);
    melt(find("step"), now.title);
    melt(find("told"), now.text);
    find("next").hidden = !now.hasNext;
    melt(find("skip"), now.isOver ? "got it" : "skip");
    find("skip").classList.toggle("primary", now.isOver);
  });
}
find("how").addEventListener("click", teach);
find("next").addEventListener("click", () => lesson?.hear("next"));
find("skip").addEventListener("click", () => lesson?.close());

// ---------- Time ----------
let waiting = [], fuse = null;
const later = (seconds, act) => waiting.push({ left: seconds, act });

function advance(seconds) {
  if (byHand) step(seconds);
  if (counting) {
    const { from, to } = counting, t = Math.min(1, counting.t + seconds / (calm.matches ? 0.2 : 0.5));
    counting.t = t;
    for (const key of Object.keys(to)) shown[key] = from[key] + (to[key] - from[key]) * t;
    if (t === 1) counting = null;
    writeNumbers();
  }
  scene.advance(seconds);
  if (fuse !== scene.fuse) {
    fuse = scene.fuse;
    Object.assign(find("fuse").style, calm.matches ? { opacity: fuse, transform: "none" } : { opacity: 1, transform: `translateX(${(fuse - 1) * 100}%)` });
  }
  const due = waiting.filter((item) => (item.left -= seconds) <= 0);
  waiting = waiting.filter((item) => item.left > 0);
  for (const { act } of due) act();
  placeFrame(seconds);
  if (byHand) step(0);
}

find("ring").addEventListener("click", ring);
find("exchange").addEventListener("click", ({ clientX, clientY }) => {
  const what = scene.at(clientX, clientY);
  if (what === "bell") ring();
  else if (game.over || scene.wet) return;
  else if (what === "cat") say("the cat looks at you. then at the bucket.");
  else if (what === "screen") {
    const open = IDS.filter((id) => rows[id].open);
    showGood(open[(open.indexOf(game.shown) + 1) % open.length]);
  }
});

let music = null; // Web Audio, because <audio loop> leaves a gap
function ding() {
  for (const [pitch, loud] of [[1318, 0.12], [3460, 0.05]]) {
    const tone = music.createOscillator(), gain = music.createGain(), at = music.currentTime;
    tone.frequency.value = pitch;
    gain.gain.setValueAtTime(loud, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.2);
    tone.connect(gain).connect(music.destination);
    tone.start(at);
    tone.stop(at + 1.3);
  }
}
find("music").addEventListener("click", async ({ currentTarget }) => {
  if (music) {
    const on = music.state !== "running";
    currentTarget.setAttribute("aria-pressed", on);
    await (on ? music.resume() : music.suspend());
    return;
  }
  music = new AudioContext();
  currentTarget.setAttribute("aria-pressed", true);
  const file = await fetch(new URL("../../src/music/neon-kata.mp3", import.meta.url).href), source = music.createBufferSource();
  source.buffer = await music.decodeAudioData(await file.arrayBuffer());
  source.loop = true;
  source.connect(music.destination);
  source.start();
});

for (const id of IDS) if (GOODS[id].rare) rows[id].row.hidden = !(rows[id].open = false);
await Promise.all([scene.ready, art.decode(), document.fonts.load('500 16px "Zen Maru Gothic"'), document.fonts.load('700 16px "Zen Maru Gothic"')]);
start();
document.body.classList.add("ready");
if (localStorage.getItem(TAUGHT) !== "seen") teach();
if (byHand) step(60);
else {
  let last = performance.now();
  const frame = (now) => {
    advance(Math.min(0.1, (now - last) / 1000));
    last = now;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
window.exchange = { advance, get game() { return game; }, get busy() { return busy; }, get wet() { return scene.wet; } };
