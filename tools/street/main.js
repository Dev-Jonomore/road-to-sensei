// tools/street/main.js: the page to try the street on. Serve the repository with any file server and open
// /tools/street/, or run `npx vite` and open the same address.
//
// ?skin=robot starts as somebody else, ?from=dojo_steps somewhere else.
// ?clock=hand stops the time: then window.street.advance(seconds) moves it.
import { PLACES, SKINS, createStreet } from "../../src/scene/pixel/street/street.js";

const query = new URLSearchParams(window.location.search);
const find = (id) => document.getElementById(id);

const street = createStreet(find("street"), {
  skin: Object.hasOwn(SKINS, query.get("skin") ?? "") ? query.get("skin") : "student",
  from: query.get("from") ?? "tea_house",
  clock: query.get("clock") === "hand" ? "hand" : "screen",
  onEvent({ type, where }) {
    if (type !== "leaves" || where !== "tea_house") return false; // elsewhere he simply comes back
    if (query.get("stay") === null) window.location.href = "../tea/";
    return query.get("stay") === null;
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

await street.ready;
const heads = Object.keys(SKINS).map((skin) => [skin, button(() => {
  street.set({ look: skin });
  show();
}, find("skins"), street.face(skin), skin)]);
function show() {
  for (const [skin, made] of heads) made.setAttribute("aria-pressed", skin === street.look().skin);
}
show();
for (const spot of Object.keys(PLACES.spots)) button(() => street.go(spot), find("spots"), spot.replace("_", " "));
// The browser's back button out of the tea room shows this page as it was: dark. So it starts again.
window.addEventListener("pageshow", ({ persisted }) => { if (persisted) window.location.reload(); });
window.street = street;
