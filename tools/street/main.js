// tools/street/main.js: the page to try the world outside on: the street, the front of the dojo and the market. Serve
// the repository with any file server and open /tools/street/, or run `npx vite` and open the same address.
//
// ?skin=robot starts as somebody else, ?place=market&from=street_road somewhere else. ?still shows what somebody
// sees who wants nothing to move.
// ?sit lets him sit where somebody sits who comes from Discord, with no friends around. The pictures in
// public/art/outside/ are made like that, see src/scene/pixel/outside/README.md.
// ?clock=hand stops the time: then window.outside.advance(seconds) moves it.
import { PLACES } from "../../shared/world.js";
import { SKINS, createOutside, placeIn } from "../../src/scene/pixel/outside/outside.js";

const query = new URLSearchParams(window.location.search);
const find = (id) => document.getElementById(id);
const FRIENDS = [ // so that somebody is there
  { id: "1", name: "Aki", belt: "green", place: "street" }, { id: "2", name: "Botan", belt: "blue", place: "market" },
  { id: "3", name: "Chie", belt: "yellow", place: "dojo" }, { id: "4", name: "Den", belt: "brown", place: "market" },
  { id: "5", name: "Emi", belt: "orange", place: "street", at: [212, 262] },
  { id: "6", name: "Fumi", belt: "purple", place: "market", at: [300, 420], head: ["radish", "bowl", "bowl", "bowl", "cat"] },
];

const week = query.has("week") ? Number(query.get("week")) : undefined; // which bamboo it is
const place = Object.hasOwn(PLACES, query.get("place") ?? "") ? query.get("place") : "street";
const outside = createOutside(find("street"), {
  skin: Object.hasOwn(SKINS, query.get("skin") ?? "") ? query.get("skin") : "student",
  place,
  from: query.has("sit") ? PLACES[place].rest : query.get("from") ?? "tea_house",
  week,
  gift: query.get("gift") ?? "tangerine",
  friends: query.has("sit") ? [] : FRIENDS,
  belt: "yellow",
  still: query.has("still"),
  clock: query.get("clock") === "hand" ? "hand" : "screen",
  onEvent({ type, where, place: here }) {
    if (type === "enters") showSpots(here);
    if (type === "near") find("near").textContent = where ?? "";
    if (type !== "leaves" || where !== "tea_house" || query.has("stay")) return false; // elsewhere he simply comes back
    window.location.href = "../tea/";
    return true;
  },
});

function button(act, parent, content, label) {
  const made = Object.assign(document.createElement("button"), { type: "button" });
  made.append(content);
  if (label) made.setAttribute("aria-label", label);
  made.addEventListener("click", () => {
    act();
    made.blur();
  });
  parent.append(made);
  return made;
}

find("street").addEventListener("pointerdown", () => { find("help").hidden = true; });
window.addEventListener("keydown", () => { find("help").hidden = true; });

function showSpots(here) {
  find("spots").replaceChildren();
  for (const spot of Object.keys(placeIn(here, week).spots)) button(() => outside.go(spot), find("spots"), spot.replaceAll("_", " "));
}

await outside.ready;
const heads = Object.keys(SKINS).map((skin) => [skin, button(() => {
  outside.set({ skin });
  show();
}, find("skins"), outside.face(skin), skin)]);
function show() {
  for (const [skin, made] of heads) made.setAttribute("aria-pressed", skin === outside.look().skin);
}
show();
button(() => outside.sit(), find("places"), "sit down");
for (const [to, spot] of Object.entries({ dojo: "yard", street: "ramen_stand", market: "square", grove: "way_out" })) {
  button(() => outside.goTo(to, spot), find("places"), `walk to the ${to}`);
}
// The browser's back button out of the tea room shows this page as it was: dark. So it starts again.
window.addEventListener("pageshow", ({ persisted }) => { if (persisted) window.location.reload(); });
window.outside = outside;
