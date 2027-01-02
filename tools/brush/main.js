// tools/brush/main.js: the page to try the brush on. Run `npx vite` and open /tools/brush/.
//
// ?clock=hand stops the time: then window.brush.advance(seconds) moves it.
import { WORDS, createBrush } from "../../src/brush/brush.js";

const query = new URLSearchParams(window.location.search);
const find = (id) => document.getElementById(id);
const PRAISE = { circle: "fine!", double: "good!", flower: "really good. that's a flower!" };
const nameOf = (text) => WORDS.find(([word]) => word === text).slice(1).join(", ");
const sideways = window.matchMedia("(orientation: landscape) and (max-height: 540px)");

const brush = createBrush(find("sheet"), {
  clock: query.get("clock") === "hand" ? "hand" : "screen",
  margins: () => (sideways.matches ? { right: find("panel").offsetWidth } : { bottom: find("panel").offsetHeight }),
  onEvent({ type, mark, reads, what }) {
    if (type === "stroke" && mode === "draw") {
      say("");
      find("buttons").children[1].className = "primary"; // now there's something to hang up
    }
    if (type === "mark") say(PRAISE[mark] ?? (reads ? `that says ${nameOf(reads)}` : "the cat can't read that"));
    if (type === "cat" && what === "steps in") say("");
  },
});
let mode = "draw"; // or "word", "marked", "wall"
let busy = false;
let at = -1; // the word in WORDS

const say = (text) => { find("line").textContent = text; };
const show = (next) => {
  mode = next;
  find("buttons").replaceChildren(...BUTTONS[mode].map(([label, act, primary]) => {
    const made = Object.assign(document.createElement("button"), { type: "button", textContent: label, className: primary ? "primary" : "" });
    made.addEventListener("click", async () => {
      if (busy) return;
      busy = true;
      try { await act(); } finally { busy = false; }
    });
    return made;
  }));
};

const walk = () => { if (brush.cat()) say("wet ink sticks to paws"); };
async function draw() {
  show("draw");
  say("write or draw something");
  await brush.clear();
}
async function practice() {
  at = (at + 1) % WORDS.length;
  const [text, reading, meaning] = WORDS[at];
  show("word");
  say(`${reading}, ${meaning}`);
  await brush.word(text);
}
function done() {
  const result = brush.mark();
  if (result?.mark) show("marked");
}
async function hang() {
  say("");
  find("buttons").replaceChildren();
  await brush.hang();
  show("wall");
}
async function save() {
  const url = URL.createObjectURL(await brush.picture());
  const link = Object.assign(document.createElement("a"), { href: url, download: "my-scroll.png" });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
const BUTTONS = {
  draw: [["let the cat walk", walk], ["hang it up", hang], ["practice a word", practice], ["new sheet", draw]],
  word: [["let the cat walk", walk], ["done", done, true], ["draw freely", draw], ["next word", practice]],
  marked: [["let the cat walk", walk], ["hang it up", hang, true], ["draw freely", draw], ["next word", practice]],
  wall: [["save as a picture", save], ["new sheet", draw, true]],
};
show("draw");
// Safari zooms with two fingers even where the page says no.
for (const name of ["gesturestart", "gesturechange"]) document.addEventListener(name, (event) => event.preventDefault(), { passive: false });
await brush.ready;
window.brush = brush;
