// tools/kata/main.js: a round of kata without an account, and every frame one by one. Run `npx vite` and open /tools/kata/.
//
// ?skin=robot&belt=black starts as somebody else.
// ?weather=snow is what falls outside the window, or clear. Without it, it rains.
// ?clock=hand stops the time: then window.kata.advance(seconds) moves it.
import { MOVES } from "../../shared/kata.js";
import { SKINS } from "../../shared/skins.js";
import { BELTS } from "../../src/scene/pixel/belts.js";
import { CUT_OF_KEY, createRound, cutOfSwipe } from "../../src/game/kata.js";
import { createKata } from "../../src/scene/pixel/kata/kata.js";
import { FRAMES } from "../../src/scene/pixel/kata/figures.js";

const query = new URLSearchParams(window.location.search);
const find = (id) => document.getElementById(id);
const byHand = query.get("clock") === "hand";
let time = 0;
const now = () => (byHand ? time : performance.now());
let scene = null;
let round = null;
let row = [];

const say = (text) => { find("says").textContent = text; };
const cell = (i, change) => { row = row.map((one, n) => (n === i ? { ...one, ...change } : one)); scene.set({ row }); };

/** Moves you know, with single cuts in between. Not fair dice, only something to try it out with. */
function roll(length) {
  const parts = [];
  let left = length;
  while (left > 0) {
    const fits = Object.keys(MOVES).filter((id) => MOVES[id].cuts.length <= left);
    const id = fits.length > 0 && Math.random() < 0.7 ? fits[Math.floor(Math.random() * fits.length)] : null;
    const cuts = id ? MOVES[id].cuts : "LURD"[Math.floor(Math.random() * 4)];
    parts.push([id, cuts]);
    left -= cuts.length;
  }
  return parts;
}

function hear(event) {
  const { type } = event;
  if (type === "look") {
    row = rows[event.row].map(([, cuts]) => cuts).join("").split("").map(() => ({ cut: null, look: "off" }));
    scene.set({ row });
    scene.rise();
    say(event.isAgain ? "Once more, slower" : "Look");
  } else if (type === "shows") {
    scene.cut("teacher", event.cut);
    cell(event.at, { cut: event.cut, look: "lit" });
  } else if (type === "turn") {
    row = row.map(() => ({ cut: null, look: "off" }));
    scene.set({ row });
    say("You");
  } else if (type === "cut") {
    scene.cut("me", event.cut, event.isOnBeat);
    cell(event.at, { cut: event.cut, look: event.isOnBeat ? "gold" : "mine" });
  } else if (type === "move") say(MOVES[event.id].name);
  else if (type === "miss") {
    scene.stumble("me");
    cell(event.at, { cut: event.wanted, look: "wrong" });
    scene.set({ lanterns: 3 - event.misses });
  } else if (type === "row") scene.set({ plates: event.row + 1 });
  else if (type === "over") say("Three mistakes, and it's over");
  else if (type === "done") {
    scene.bow("teacher");
    scene.bow("me");
    say(`Well done. On the beat ${event.onBeat} times of ${event.cuts}`);
  }
}

let rows = [];
function start() {
  const first = Number(find("level").value);
  rows = query.get("rows")?.split(",").map((cuts) => [[null, cuts]]) ?? [first, first + 1, first + 2].map(roll);
  scene.set({ lanterns: 3, plates: 0 });
  round = createRound({ rows, onEvent: hear });
  round.start(now());
}

function open() {
  scene?.stop();
  round = null;
  scene = createKata(find("canvas"), { skin: find("skin").value, belt: find("belt").value, weather: query.get("weather") ?? undefined, clock: byHand ? "hand" : undefined });
  window.kata = {
    ready: scene.ready, scene, start, cut: (cut) => round?.cut(cut, now()),
    advance(seconds) { for (let left = seconds; left > 1e-6; left -= 1 / 60) { time += 1000 / 60; tick(); scene.advance(1 / 60); } },
  };
}

let beats = -1;
function tick() {
  const beat = Math.floor(now() / 480);
  if (beat !== beats) scene.beat();
  beats = beat;
  round?.tick(now());
}
function loop() {
  tick();
  requestAnimationFrame(loop);
}

const fill = (select, names, chosen) => {
  select.replaceChildren(...names.map((name) => Object.assign(document.createElement("option"), { value: name, textContent: name, selected: name === chosen })));
  select.addEventListener("change", open);
};
fill(find("skin"), Object.keys(SKINS), query.get("skin") ?? "student");
fill(find("belt"), Object.keys(BELTS), query.get("belt") ?? "white");
find("start").addEventListener("click", start);
for (const who of ["me", "teacher"]) {
  for (const name of FRAMES) {
    const button = Object.assign(document.createElement("button"), { type: "button", textContent: `${who} ${name}` });
    button.addEventListener("click", () => {
      if (name.length === 1) scene.cut(who, name, who === "me");
      else if (name === "ready") scene.rise();
      else scene[name](who);
    });
    find("frames").append(button);
  }
}
window.addEventListener("keydown", (event) => {
  const cut = CUT_OF_KEY[event.code];
  if (!cut || event.target.closest("select")) return;
  event.preventDefault();
  round?.cut(cut, now());
});
let from = null;
find("scene").addEventListener("pointerdown", ({ clientX, clientY }) => { from = [clientX, clientY]; });
window.addEventListener("pointermove", ({ clientX, clientY }) => {
  const cut = from && cutOfSwipe(clientX - from[0], clientY - from[1]);
  if (!cut) return;
  from = null; // one swipe, one cut
  round?.cut(cut, now());
});
window.addEventListener("pointerup", () => { from = null; });
open();
if (!byHand) loop();
