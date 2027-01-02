// tools/machine/main.js: the page to try the drinks machine. Run `npx vite` and open /tools/machine/.
//
// Tap a can, or press 1 to 9. K kicks. What comes out is up to chance here, after 0.3 to 2 seconds, as if a server had been asked.
// ?rich is the one in the bamboo, ?sold=0,5 takes those two out, ?sold=all everything. ?skin=robot is somebody else's hand.
// ?next=coal,nothing,golden_radish+one_sandal says what comes, one after the other. ?weather=snow or clear. ?still shows it to somebody who wants nothing to move.
// ?clock=hand stops the time: then window.machine.advance(seconds) moves it, and nobody answers but you.
import { FINDS } from "../../shared/finds.js";
import { prefersStillness } from "../../src/scene/canvas.js";
import { createMachine } from "../../src/scene/pixel/machine/machine.js";

const query = new URLSearchParams(window.location.search);
const find = (id) => document.getElementById(id);
const names = Object.keys(FINDS);
const events = [];
const planned = (query.get("next") ?? "").split(",").filter(Boolean);
const isByHand = query.get("clock") === "hand";

const sold = query.get("sold") ?? "";
const machine = createMachine(find("machine"), {
  skin: query.get("skin") ?? "student",
  rich: query.has("rich"),
  weather: query.get("weather") ?? undefined,
  sold: sold === "all" ? [...Array(12).keys()] : sold.split(",").filter(Boolean).map(Number),
  still: query.has("still") || prefersStillness(),
  clock: isByHand ? "hand" : undefined,
  onEvent(event) {
    events.push(event);
    if (event.type === "takes") say(FINDS[event.what]);
    if (event.type === "pressed" || event.type === "ready" || event.type === "flap") say(null);
    if (event.type === "pressed") answer(0.3);
    if (event.type === "kick" && machine.look().owes) answer(0.6);
  },
});

function say(words) {
  find("what").classList.toggle("on", Boolean(words));
  if (!words) return;
  find("name").textContent = words.name;
  find("says").textContent = words.says;
}

/** Here a server would think about it. */
function choose(nothing) {
  if (planned.length) return planned.shift();
  if (Math.random() < nothing) return Math.random() < 0.3 ? "coin_back" : "nothing";
  const pick = () => {
    const kind = Math.random() < 0.62 ? "trade" : Math.random() < 0.6 ? "useful" : "joke";
    const some = names.filter((name) => FINDS[name].kind === kind);
    return some[Math.floor(Math.random() * some.length)];
  };
  return Math.random() < 0.12 ? `${pick()}+${pick()}` : pick();
}
function answer(nothing) {
  if (isByHand) return;
  setTimeout(() => {
    const what = choose(nothing);
    machine.give(...(what === "nothing" ? [null] : [what.split("+")[0], { more: what.split("+")[1] }]));
  }, 300 + Math.random() * 1700);
}

find("machine").addEventListener("pointerdown", ({ clientX, clientY }) => {
  const slot = machine.slotAt(clientX, clientY);
  if (slot !== null) machine.press(slot);
});
find("kick").addEventListener("click", () => machine.kick());
window.addEventListener("keydown", ({ key }) => {
  if (key >= "1" && key <= "9") machine.press(Number(key) - 1);
  if (key === "k") machine.kick();
});

window.machine = { ...machine, events };
