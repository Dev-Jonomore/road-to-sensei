// tools/dojo/main.js: the page to try the eight in the dojo. Run `npx vite` and open /tools/dojo/.
//
// ?skin=robot starts as somebody else.
// ?clock=hand stops the time: then window.dojo.advance(seconds) moves it.
import { ACTIVITIES, RANKS, seasonAt } from "../../shared/rules.js";
import { SKINS } from "../../shared/skins.js";
import { prefersStillness } from "../../src/scene/canvas.js";
import { BELTS } from "../../src/scene/pixel/belts.js";
import { FRONT } from "../../src/scene/pixel/heroes.js";
import { createStage } from "../../src/scene/pixel/stage.js";
import { SKINS as JACKETS, dye } from "../../src/scene/pixel/outside/people.js";

const DOING = {
  tea: { activityId: "tea_ceremony" },
  sword: { activityId: "martial_arts" },
  meditate: { activityId: "meditation" },
  asleep: { activityId: "meditation", asleep: true },
};
const HEAD = 36; // columns of front.png that fit on a button; everybody's first step is narrower than that

const query = new URLSearchParams(window.location.search);
const find = (id) => document.getElementById(id);
const ids = Object.keys(SKINS);

const byHand = query.get("clock") === "hand";
let handMs = 0;
const picked = { skin: Object.hasOwn(SKINS, query.get("skin") ?? "") ? query.get("skin") : "student", doing: "tea", belt: "white", oil: 1 };

const stage = createStage(find("dojo"), {
  still: prefersStillness(),
  soft: true,
  clock: byHand ? () => handMs : undefined,
  onLayout: () => find("dojo").classList.add("here"),
});

function button(act, parent, content, label) {
  const made = Object.assign(document.createElement("button"), { type: "button" });
  made.append(content);
  if (label) made.setAttribute("aria-label", label);
  made.addEventListener("click", act);
  parent.append(made);
  return made;
}

/** A row of buttons of which one is pressed. */
const choice = (key, parent, options) => options.map(([value, content, label]) =>
  [key, value, button(() => set({ [key]: value }), parent, content, label)]);

const heads = ids.map((id) => [id, Object.assign(document.createElement("canvas"), { width: HEAD, height: FRONT.height })]);
const swatch = (id) => {
  const made = document.createElement("i");
  const [light, middle] = BELTS[id];
  made.style.background = `linear-gradient(${light} 50%, ${middle} 50%)`;
  return made;
};
const buttons = [
  ...choice("skin", find("skins"), heads.map(([id, head]) => [id, head, SKINS[id].name])),
  ...choice("doing", find("doing"), Object.keys(DOING).map((id) => [id, id])),
  ...choice("belt", find("belts"), Object.keys(BELTS).map((id) => [id, swatch(id), `${id} belt`])),
];

function set(change) {
  Object.assign(picked, change);
  const { skin, doing, belt, oil } = picked;
  const { name, about, names } = SKINS[skin];
  stage.set({ ...DOING[doing], word: ACTIVITIES[DOING[doing].activityId].kanji, season: seasonAt(Date.now()), belt, skin, oil });
  for (const [key, value, made] of buttons) made.setAttribute("aria-pressed", picked[key] === value);
  find("name").textContent = name;
  find("rank").textContent = `${belt} belt, ${names[RANKS.findIndex((rank) => rank.belt === belt)]}`;
  find("about").textContent = about;
}

find("lamp").value = 100; // browsers keep the old position over a reload
find("lamp").addEventListener("input", ({ target }) => set({ oil: Number(target.value) / 100 }));
set({});

const front = new Image();
front.src = FRONT.url;
front.decode().then(() => heads.forEach(([id, head], row) => {
  const dyed = dye(front, BELTS.white, JACKETS[id]);
  const from = (row * FRONT.steps) * FRONT.width + (FRONT.width - HEAD) / 2;
  head.getContext("2d").drawImage(dyed, from, 0, HEAD, FRONT.height, 0, 0, HEAD, FRONT.height);
})).catch(() => {}); // the names are still there

window.dojo = {
  set,
  picked: () => ({ ...picked }),
  /** With `seen` false only the clock moves, and the next set() melts from the picture before. */
  advance(seconds, seen = true) {
    handMs += seconds * 1000;
    if (seen) stage.draw();
  },
};
