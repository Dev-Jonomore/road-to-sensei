// tools/exchange/main.js: thirty days at the exchange, to try out. Run `npx vite` and open /tools/exchange/.
//
// The prices, the slip and the bucket are src/exchange/rules.js, the same file the simulation runs on.
// ?seed=7 plays the same thirty days again. ?clock=hand stops the time: then window.exchange.advance(seconds) moves it.
import { EXCHANGE, GOODS, IDS, bell, newExchange, newTrader, placeSlip, settleSlip, slipCost, value } from "../../src/exchange/rules.js";
import { chase, fillSlip, hold, reader } from "../../src/exchange/habits.js";
import { THINGS, createExchange } from "../../src/scene/pixel/exchange/exchange.js";
import { planNights, tell } from "./night.js";

const DAYS = 30, COINS = 5000;
const query = new URLSearchParams(window.location.search), find = (id) => document.getElementById(id);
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
function percent(by) {
  const n = Math.round(by * 100);
  return `${n > 0 ? "+" : ""}${n || 0}%`;
}

function createRng(seed) { // mulberry32, as in scripts/simulate.js
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

let game, busy = false, burning = false, asking = null;

function start() {
  const seed = Number(query.get("seed") ?? Math.floor(Math.random() * 1e6)), nights = planNights(createRng(seed));
  const state = bell(newExchange(seed), nights[0]); // it has rung once before he comes, so there's a yesterday
  game = {
    state, nights, over: false, shown: "oil", asked: false, log: [],
    me: newTrader({ coins: COINS }),
    others: OTHERS.map(({ habit }) => fillSlip(state, newTrader({ coins: COINS }), habit({ ...state, day: 0 }, newTrader({ coins: COINS })))),
    candles: Object.fromEntries(IDS.map((id) => [id, [state.goods[id].candle]])),
    worth: [ME, ...OTHERS].map(() => [COINS]),
    news: [{ text: "what the others do at night moves the prices." }, { text: "put something on your slip, then ring the bell." }],
  };
  scene.stand(null);
  scene.newFuse();
  scene.cat("sit");
  scene.screen({ title: [["THE EXCHANGE", "#ffb13d"], ["can you beat", "#46e2ff"], ["grandma?", "#ff5fa2"]] });
  say("");
  find("ring").textContent = "ring the bell";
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
  const look = press("", `show ${name}`, () => showGood(id), "look");
  const picture = make("canvas", { width: 46, height: 46 }), text = make("span"), has = make("span", { className: "has" });
  const price = make("span", { className: "price" }), change = make("small");
  text.append(make("span", { className: "name", textContent: name }), price, " ", change);
  look.append(picture, text, has);
  const [x, y, wide, tall] = THINGS[id], w = Math.min(46, wide), h = Math.min(46, tall);
  art.decode().then(() => picture.getContext("2d").drawImage(art, x, y, w, h, (46 - w) >> 1, (46 - h) >> 1, w, h));
  const less = [5, 1].map((n) => press(`-${n}`, `sell ${n} ${name}`, () => order(id, -n)));
  const slip = make("output");
  row.append(slip);
  const more = [1, 5].map((n) => press(`+${n}`, `buy ${n} ${name}`, () => order(id, n)));
  find("goods").append(row);
  return [id, { row, look, has, price, change, slip, less, more }];
}));

const say = (text) => { find("say").textContent = text; };
const changeOf = (id) => game.state.goods[id].candle.close / game.state.goods[id].candle.open - 1;

function showGood(id, fresh = false) {
  game.shown = id;
  for (const other of IDS) rows[other].look.setAttribute("aria-pressed", other === id);
  if (!game.over) scene.screen({ name: GOODS[id].name, price: String(game.state.goods[id].price), change: percent(changeOf(id)), candles: game.candles[id] }, fresh);
}

function draw() {
  const { state, me } = game, { orders, wet } = me.slip;
  find("coins").textContent = number(me.coins);
  find("worth").textContent = number(value(state, me));
  find("day").textContent = `day ${Math.min(DAYS, state.day)}/${DAYS}`;
  find("panel").classList.toggle("soaked", wet);
  find("news").replaceChildren(...game.news.map(({ id, up, text }) => {
    const line = make("p", { className: up === false ? "fell" : "" });
    if (id) line.append(make("b", { textContent: `${GOODS[id].name} ${up ? "▲" : "▼"} ` }));
    line.append(text);
    return line;
  }));
  for (const id of IDS) {
    const r = rows[id], n = orders[id] ?? 0, can = state.listed.includes(id), by = Math.round(changeOf(id) * 100);
    r.row.hidden = game.over || (!can && !me.holds[id]);
    r.price.textContent = state.goods[id].price;
    r.change.textContent = percent(changeOf(id));
    r.change.className = by > 0 ? "rose" : by < 0 ? "fell" : "";
    r.has.hidden = !me.holds[id];
    r.has.textContent = me.holds[id];
    r.slip.textContent = n ? `${n > 0 ? "+" : ""}${n}` : "";
    for (const b of r.less) b.disabled = busy || wet || me.holds[id] + n <= 0;
    for (const b of r.more) b.disabled = busy || wet || (!can && n >= 0);
  }
  find("ring").disabled = busy && !burning;
}

/** Puts `by` on the slip, or as much of it as goes. -5 stops at nothing, so it never turns "buy 2" into "sell 3". */
function order(id, by) {
  if (busy || game.over || game.me.slip.wet) return;
  showGood(id);
  if (GOODS[id].rare && by > 0 && !game.asked) {
    asking = id;
    find("ask").hidden = false;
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
  const { changes } = game.me.slip, cost = slipCost(game.state, game.me);
  scene.cat(["sit", "sit", "stare", "hold"][changes]);
  const why = { too_many: `${EXCHANGE.HOLD[game.me.belt]} of each, no more.`, too_poor: "not enough coins for that.", not_yours: "you have none." }[placed.code];
  const warning = back && ["", "", "the cat looks up. make up your mind.", "the cat picks up the bucket."][changes];
  say(why || warning || (cost ? `${cost > 0 ? "costs" : "brings"} about ${number(Math.abs(cost))}, at the next bell's price` : ""));
  draw();
}

function soak(text) {
  scene.splash();
  say(text);
  draw();
}

find("yes").addEventListener("click", () => {
  find("ask").hidden = true;
  game.me = { ...placeSlip(game.state, { ...game.me, ai: true }, asking, 1).trader, ai: false };
  soak("insider trading!");
});
find("no").addEventListener("click", () => {
  find("ask").hidden = true;
  game.asked = true;
  order(asking, 1);
});

// ---------- The bell ----------
function ring() {
  if (burning) return scene.hurry();
  if (busy || scene.wet) return;
  if (game.over) return start();
  find("ask").hidden = true;
  busy = burning = true;
  scene.cat("sit");
  showGood(game.shown);
  say("");
  find("ring").textContent = "the fuse burns ...";
  draw();
  scene.burn(game.state.day < 4 ? 2 : 1.3, () => {
    burning = false;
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
  // The screen shows whatever moved the most, unless it's something he waits for.
  showGood(trader.holds[game.shown] ? game.shown : game.news[0].id, true);
  const worth = value(game.state, trader), gain = worth - old.worth, short = done.find(({ count, wanted }) => count < wanted);
  say(short ? `the price went up. it was enough for ${short.count} ${GOODS[short.id].name}.` : gain ? `${gain > 0 ? "+" : ""}${number(gain)} since yesterday` : "");
  draw();
  counting = { from: old, to: { coins: trader.coins, worth }, t: 0 };
  if (game.state.day > DAYS) return later(1, finish);
  game.others = game.others.map((other, i) => fillSlip(game.state, other, OTHERS[i].habit(game.state, other)));
  later(0.55, () => {
    busy = false;
    scene.newFuse();
    find("ring").textContent = game.state.day === DAYS ? "ring the last bell" : "ring the bell";
    draw();
  });
}

function finish() {
  game.over = true;
  busy = false;
  const all = [ME, ...OTHERS].map((who, i) => ({ ...who, values: game.worth[i], coins: game.worth[i].at(-1) }));
  const order = [...all].sort((a, b) => b.coins - a.coins), [me, grandma] = all;
  scene.stand(order.map(({ look }, i) => ({ look, first: i === 0 })));
  scene.screen({ name: "thirty days", lines: all.toReversed() }, true);
  draw();
  const list = make("ol", { className: "ends" });
  list.append(...order.map((who) => {
    const line = make("li", { className: who === me ? "me" : "" }), dot = make("i");
    dot.style.background = who.color;
    line.append(dot, ...[who.name, number(who.coins), percent(who.coins / COINS - 1)].map((textContent) => make("span", { textContent })));
    return line;
  }));
  const verdict = order[0] === me ? "you beat everybody. even the robot." : me.coins > grandma.coins ? "you beat grandma!"
    : me.coins === grandma.coins ? "exactly as good as grandma." : "grandma bought rice once and took a nap. she wins.";
  find("news").replaceChildren(list, make("p", { className: "verdict", textContent: verdict }));
  say("");
  find("ring").textContent = "thirty more days";
}

// ---------- Time ----------
let waiting = [], counting = null;
const later = (seconds, act) => waiting.push({ left: seconds, act });

function advance(seconds) {
  scene.advance(seconds);
  if (counting) {
    const { from, to } = counting, t = Math.min(1, counting.t + seconds / 0.5);
    counting.t = t;
    for (const key of ["coins", "worth"]) find(key).textContent = number(Math.round(from[key] + (to[key] - from[key]) * t));
    if (t === 1) counting = null;
  }
  const due = waiting.filter((item) => (item.left -= seconds) <= 0);
  waiting = waiting.filter((item) => item.left > 0);
  for (const { act } of due) act();
}

find("ring").addEventListener("click", ring);
find("exchange").addEventListener("click", ({ clientX, clientY }) => {
  const what = scene.at(clientX, clientY);
  if (what === "bell") ring();
  else if (game.over || scene.wet) return;
  else if (what === "cat") say("the cat looks at you. then at the bucket.");
  else if (what === "screen") {
    const open = IDS.filter((id) => !rows[id].row.hidden);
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

await scene.ready;
start();
if (query.get("clock") !== "hand") {
  let last = performance.now();
  const frame = (now) => {
    advance(Math.min(0.1, (now - last) / 1000));
    last = now;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
window.exchange = { advance, get game() { return game; }, get busy() { return busy; }, get wet() { return scene.wet; } };
