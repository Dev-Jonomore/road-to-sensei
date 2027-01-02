// tools/cards/main.js: one card picture at a time, to look at: `npx vite`, then open /tools/cards/. With ?take in the address it
// draws all of them and sends them to take.js, which is how they're made. ?take=street,market are only those that start like that.
import { SCENES, take } from "./scenes.js";
import { SKINS } from "../../shared/skins.js";
import { BELTS } from "../../src/scene/pixel/belts.js";

const query = new URLSearchParams(window.location.search);
const find = (id) => document.getElementById(id);
const wanted = { scene: Object.keys(SCENES)[0], skin: Object.keys(SKINS)[0], belt: Object.keys(BELTS)[0] };

async function show() {
  const { width, height, belts } = await take(find("stage"), wanted.scene, wanted.skin);
  const shown = Object.assign(find("shown"), { width, height });
  shown.getContext("2d").putImageData(belts[Object.keys(BELTS).indexOf(wanted.belt)], 0, 0);
}

function choose(name, options) {
  const select = document.createElement("select");
  select.append(...options.map((option) => new Option(option)));
  select.addEventListener("change", () => {
    wanted[name] = select.value;
    show();
  });
  find("choice").append(select, " ");
}

const send = (path, body) => fetch(`/taken/${path}`, { method: "POST", body });

/** One after the other, each as the cells of all its belts in a row. */
async function takeAll(starts) {
  for (const scene of Object.keys(SCENES).filter((name) => starts.some((start) => name.startsWith(start)))) {
    for (const skin of Object.keys(SKINS)) {
      const { width, height, belts } = await take(find("stage"), scene, skin);
      await send(`${scene}-${skin}?width=${width}&height=${height}`, new Blob(belts.map(({ data }) => data)));
    }
  }
}

if (query.has("take")) {
  takeAll(query.get("take").split(",")).then(() => send("done"), (error) => send("failed", String(error.stack ?? error)));
} else {
  choose("scene", Object.keys(SCENES));
  choose("skin", Object.keys(SKINS));
  choose("belt", Object.keys(BELTS));
  show();
}
window.cards = { SCENES, take };
