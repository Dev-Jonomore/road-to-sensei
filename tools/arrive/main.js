// tools/arrive/main.js: the page to try the doorway where you pick who you are. Run `npx vite` and open /tools/arrive/.
//
// Tap the left or the right half, or use the arrow keys.
// ?skin=robot starts with somebody else, ?belt=black shows them at another belt.
// ?clock=hand stops the time: then window.arrive.advance(seconds) moves it. ?still is the picture that doesn't move.
import { RANKS } from "../../shared/rules.js";
import { SKINS } from "../../shared/skins.js";
import { prefersStillness } from "../../src/scene/canvas.js";
import { createArrival } from "../../src/scene/pixel/arrive/arrive.js";

const query = new URLSearchParams(window.location.search);
const find = (id) => document.getElementById(id);
const ids = Object.keys(SKINS);
const rank = Math.max(0, RANKS.findIndex(({ belt }) => belt === (query.get("belt") ?? "white")));
const { belt } = RANKS[rank];
let at = Math.max(0, ids.indexOf(query.get("skin")));
const events = [];

const arrival = createArrival(find("arrive"), {
  who: ids[at],
  belt,
  still: query.has("still") || prefersStillness(),
  clock: query.get("clock") === "hand" ? "hand" : undefined,
  onEvent: (event) => events.push(event),
});

function pick(next) {
  at = (next + ids.length) % ids.length;
  arrival.show(ids[at]);
  const { name, names } = SKINS[ids[at]];
  find("name").textContent = name;
  find("rank").textContent = names[rank];
}

find("scene").addEventListener("click", ({ clientX }) => pick(at + (clientX < window.innerWidth / 2 ? -1 : 1)));
/** The name goes on the wall between the two beams above the door. On a wide screen that's too close to the edge, so never above it. */
function place() {
  const [, top, , height] = arrival.look().door;
  find("who").style.top = `${Math.max(find("who").offsetHeight / 2 + 8, top - height * 0.41)}px`;
}
arrival.ready.then(place);
window.addEventListener("resize", () => requestAnimationFrame(place));
window.addEventListener("keydown", ({ key }) => {
  if (key === "ArrowLeft") pick(at - 1);
  if (key === "ArrowRight") pick(at + 1);
});
find("me").addEventListener("click", () => arrival.enter());
pick(at);

window.arrive = { ...arrival, events, pick: (id) => pick(ids.indexOf(id)) };
