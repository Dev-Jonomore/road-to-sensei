// tools/street/main.js: the page to try the world outside on: the street, the front of the dojo and the market. Serve
// the repository with any file server and open /tools/street/, or run `npx vite` and open the same address.
//
// ?skin=robot starts as somebody else, ?place=market&from=street_road somewhere else. ?still shows what somebody
// sees who wants nothing to move.
// ?sit lets him sit where somebody sits who comes from Discord, with no friends around. The pictures in
// public/art/outside/ are made like that, see src/scene/pixel/outside/README.md.
// ?weather=snow or clear is another weather than rain, ?weather=today the one it has in Japan. ?snowed=1 has sat there for a long time.
// ?dark shows the fields before somebody has lit them.
// ?clock=hand stops the time: then window.outside.advance(seconds) moves it.
import { PLACES } from "../../shared/world.js";
import { weatherAt } from "../../shared/weather.js";
import { SKINS, createOutside, placeIn } from "../../src/scene/pixel/outside/outside.js";
import { HARVEST, ON_HEADS, WANTS } from "../../src/scene/pixel/outside/people.js";

const query = new URLSearchParams(window.location.search);
const find = (id) => document.getElementById(id);
const FRIENDS = [ // so that somebody is there
  { id: "1", name: "Aki", belt: "green", place: "street" }, { id: "2", name: "Botan", belt: "blue", place: "market" },
  { id: "3", name: "Chie", belt: "yellow", place: "dojo" }, { id: "4", name: "Den", belt: "brown", place: "market" },
  { id: "5", name: "Emi", belt: "orange", place: "street", at: [212, 262] },
  { id: "6", name: "Fumi", belt: "purple", place: "market", at: [300, 420], umbrella: "3", head: ["radish", "bowl", "bowl", "bowl", "cat"] },
];

const week = query.has("week") ? Number(query.get("week")) : undefined; // which bamboo it is
const friends = query.has("sit") ? [] : FRIENDS;

const place = Object.hasOwn(PLACES, query.get("place") ?? "") ? query.get("place") : "street";
const outside = createOutside(find("street"), {
  skin: Object.hasOwn(SKINS, query.get("skin") ?? "") ? query.get("skin") : "student",
  place,
  from: query.has("sit") ? PLACES[place].rest : query.get("from") ?? "tea_house",
  week,
  gift: query.get("gift") ?? "tangerine",
  friends,
  belt: "yellow",
  lit: query.has("dark") ? [] : ["fields"],
  still: query.has("still"),
  weather: query.get("weather") === "today" ? weatherAt(Date.now()) : query.get("weather") ?? undefined,
  snowed: query.has("snowed") ? Number(query.get("snowed")) : undefined,
  clock: query.get("clock") === "hand" ? "hand" : "screen",
  onEvent({ type, where, place: here }) {
    if (type === "enters") showSpots(here);
    if (type === "arrived" && where?.startsWith("bed_")) outside.pull(where);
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
// What friends leave with you: each press one more thing, and after the last one nothing. The umbrella comes in the colors of four friends.
const SOUPS = ["soup", "soup_half", "noodle", ...HARVEST];
const THINGS = Object.keys(ON_HEADS).filter((name) => !SOUPS.includes(name));
const gifts = { umbrella: 0, head: 0 };
function give(kind, most) {
  gifts[kind] = (gifts[kind] + 1) % (most + 1);
  outside.set({ umbrella: gifts.umbrella ? String(gifts.umbrella) : null, head: THINGS.slice(0, gifts.head) });
  outside.sit();
}
button(() => give("umbrella", 4), find("places"), "an umbrella for you, a blanket in the snow");
for (const [weather, label] of [["rain", "rain"], ["snow", "snow"], ["clear", "a clear night"]]) button(() => outside.set({ weather }), find("places"), label);
button(() => {
  outside.sit();
  outside.set({ snowed: undefined });
  outside.set({ snowed: 1 });
}, find("places"), "sat there for a long time");
// What everybody out there would like from you: each press the next picture. It burns down in twelve seconds, a second press in time says thanks.
let glasses = "hair";
const wish = { now: -1, left: 1, isOpen: false };
const ASKS = Object.keys(WANTS).filter((name) => name !== "heart" && name !== "angry");
function ask(wants) {
  const one = { wants, left: wish.left };
  wish.wants = wants;
  outside.set({ locals: { ...Object.fromEntries(["kid", "shopper", "uncle"].map((id) => [id, one])), grandma: { ...one, glasses } }, friends: friends.map((friend) => ({ ...friend, ...one })) });
}
button(() => {
  if (!wish.isOpen) Object.assign(wish, { now: (wish.now + 1) % ASKS.length, left: 1 });
  wish.isOpen = !wish.isOpen;
  ask(wish.isOpen ? ASKS[wish.now] : "heart");
}, find("places"), "what they want, and thanks");
setInterval(() => {
  if (!wish.isOpen) return;
  wish.left = Math.max(0, wish.left - 1 / 120);
  ask(ASKS[wish.now]);
  if (!wish.left) wish.isOpen = false;
}, 100);
button(() => {
  glasses = glasses === "hair" ? "nose" : "hair";
  ask(wish.wants);
}, find("places"), "grandma's glasses");
ask(null);
let soup = 0;
button(() => {
  soup = (soup + 1) % (SOUPS.length - HARVEST.length + 1);
  outside.set({ carries: soup ? [SOUPS[soup - 1]] : [] });
}, find("places"), "soup on your head");
button(() => outside.kicks(), find("places"), "kick the drinks machine");
let isSold = false;
button(() => {
  isSold = !isSold;
  outside.set({ machines: { street: isSold ? "sold" : "full", grove: isSold ? "sold" : "full" } });
}, find("places"), "the drinks machines are empty, or full");
button(() => give("head", THINGS.length), find("places"), "something on your head");
for (const [to, spot] of Object.entries({ dojo: "yard", street: "ramen_stand", market: "square", grove: PLACES.grove.rest, fields: "moon_fields" })) {
  button(() => outside.goTo(to, spot), find("places"), `walk to the ${to}`);
}
// The browser's back button out of the tea room shows this page as it was: dark. So it starts again.
window.addEventListener("pageshow", ({ persisted }) => { if (persisted) window.location.reload(); });
window.outside = outside;
