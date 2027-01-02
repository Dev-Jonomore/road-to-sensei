// tools/brush/main.js: the page to try the brush on. Run `npx vite` and open /tools/brush/.
//
// ?clock=hand stops the time: then window.brush.advance(seconds) moves it.
import { WORDS, createBrush } from "../../src/brush/brush.js";

const query = new URLSearchParams(window.location.search);
const find = (id) => document.getElementById(id);
const PRAISE = { circle: "fine!", double: "good!", flower: "really good. that's a flower!" };
const nameOf = (text) => WORDS.find(([word]) => word === text).slice(1).join(", ");
const oneLine = window.matchMedia("(min-width: 601px) and (not ((orientation: landscape) and (max-height: 540px)))");
const sideways = window.matchMedia("(orientation: landscape) and (max-height: 540px)");

const brush = createBrush(find("sheet"), {
  clock: query.get("clock") === "hand" ? "hand" : "screen",
  margins: () => (sideways.matches ? { right: find("panel").offsetWidth } : { bottom: find("panel").offsetHeight }),
  onEvent({ type, mark, reads, what }) {
    if (type === "stroke" && mode === "draw") {
      say("");
      buttons[1].made.className = "primary"; // now there's something to hang up
    }
    if (type === "mark") say(PRAISE[mark] ?? (reads ? `that says ${nameOf(reads)}` : "the cat can't read that"));
    if (type === "cat" && what === "steps in") say("");
  },
});
let mode = "draw"; // or "word", "marked", "wall"
let at = -1; // the word in WORDS

/** New words come while the old ones go. The parent has the class "melts". */
function write(place, text) {
  if (place.textContent === text) return;
  const old = place.cloneNode(true);
  for (const name of ["id", "role"]) old.removeAttribute(name);
  old.ariaHidden = "true";
  place.after(old);
  old.animate([{ opacity: getComputedStyle(place).opacity }, { opacity: 0 }], { duration: 180, fill: "forwards" }).onfinish = () => old.remove();
  place.textContent = text;
  place.animate([{ opacity: 0 }, { opacity: 1 }], 180);
}
const say = (text) => write(find("line"), text);

// Four buttons that stay where they are. What they say and do changes, and some of them are gone for a while.
const buttons = Array.from({ length: 4 }, () => {
  const made = Object.assign(document.createElement("button"), { type: "button", className: "gone" });
  const words = Object.assign(document.createElement("span"), { className: "melts" });
  words.append(document.createElement("span"));
  made.append(words);
  const button = { made, text: words.firstChild, act: null };
  made.addEventListener("click", () => button.act?.());
  return button;
});
find("buttons").append(...buttons.map(({ made }) => made));
const show = (next) => {
  mode = next;
  const wanted = BUTTONS[mode];
  const first = wanted.length === 4 ? 0 : oneLine.matches ? 1 : 2; // two of them: in the middle, or the lower ones
  buttons.forEach((button, i) => {
    const [label, act, primary] = wanted[i - first] ?? [];
    button.act = act ?? null;
    if (act && button.made.className === "gone") button.text.textContent = label; // nobody sees the old words
    button.made.className = act ? (primary ? "primary" : "") : "gone";
    if (act) write(button.text, label);
  });
};
const hide = () => {
  for (const button of buttons) {
    button.act = null;
    button.made.classList.add("gone");
  }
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
  hide();
  show(await brush.hang() ? "wall" : mode);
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
