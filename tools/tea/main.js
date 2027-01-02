// tools/tea/main.js: the page to try the tea room on. Serve the repository with any file server and open
// /tools/tea/, or run `npx vite` and open the same address.
//
// ?skin=robot starts as somebody else, ?everybody puts all eight into the room.
// ?speed=4 lets the time run faster. ?clock=hand stops it: then window.tea.room.advance(seconds) moves it.
import { createTeaRoom } from "../../src/scene/pixel/tea/room.js";
import { FRAME, TEAS, layer, loadSprites } from "../../src/scene/pixel/tea/sprites.js";
import { SKINS, isSkin } from "../../shared/skins.js";
import { ME, createShop } from "./shop.js";

const query = new URLSearchParams(window.location.search);
const find = (id) => document.getElementById(id);
const speed = Number(query.get("speed") ?? 1);
const byHand = query.get("clock") === "hand" || speed !== 1;

let shop = null;
const room = createTeaRoom(find("room"), {
  clock: byHand ? "hand" : "screen",
  onEvent: (event) => shop?.hear(event),
  onTap(spot) {
    if (spot !== "tub" || shop.soaking) {
      find("tub").hidden = true;
      return shop.soaking && spot === "tub";
    }
    showTub();
    return true;
  },
});
shop = createShop(room, show, { skin: isSkin(query.get("skin")) ? query.get("skin") : "student", everybody: query.has("everybody") });

function button(label, act, parent, className = "") {
  const made = Object.assign(document.createElement("button"), { type: "button", className });
  made.append(label);
  made.addEventListener("click", act);
  parent.append(made);
  return made;
}

const buttons = find("buttons");
const cup = button("+ cup", () => shop.buyCup(), buttons, "primary");
const table = button("+ table", () => shop.buyTable(), buttons, "primary");
const leaves = button("+ leaves", () => shop.buyLeaves(), buttons, "primary");
const makes = button("friend makes", () => shop.toggle("friendMakes"), buttons, "quiet");
const washes = button("friend washes", () => shop.toggle("friendWashes"), buttons, "quiet");
const serves = button("friend serves", () => shop.toggle("friendServes"), buttons, "quiet");
const lamp = button("light the lamp", () => shop.fillLamp(), buttons, "primary");

const everybody = button("everybody", () => shop.toggle("everybody"), buttons, "quiet");

const spots = ["pot-1", "pot-2", "pot-3", "table-1", "table-2", "table-3", "sink", "tub", "street"].map((spot) => button(spot, () => {
  if (spot === "tub") showTub();
  else room.go(ME, spot);
}, find("spots")));

const baths = [0, 3, 6, 9].map((coins) => button(coins ? `lay down ${coins} coins` : "just a dip", () => {
  find("tub").hidden = true;
  shop.bathe(coins);
}, find("tub"), coins ? "primary" : "quiet"));

function showTub() {
  find("tub").hidden = shop.soaking;
  show();
}

function price(made, label, coins, can) {
  made.textContent = coins === undefined ? label : `${label} · ${coins}`;
  made.disabled = !can;
}

function show() {
  find("coins").textContent = shop.coins;
  find("stars").textContent = shop.stars;
  find("peace").textContent = shop.peace;
  find("cups").textContent = `${shop.clean ?? shop.cups}/${shop.cups}`;
  // One number for every tea, in its colour.
  find("leaves").replaceChildren(...shop.leaves.map((portions, n) => {
    const made = Object.assign(document.createElement("b"), { textContent: portions, title: shop.numbers.teas[n] });
    made.style.color = TEAS[shop.numbers.teas[n]][0];
    return made;
  }));
  const full = shop.cups >= shop.tables * shop.numbers.cupsPerTable;
  price(cup, full ? "cups: full" : "+ cup", full ? undefined : shop.price.cup(), shop.canBuy.cup());
  price(table, shop.price.table() ? "+ table" : "tables: all", shop.price.table(), shop.canBuy.table());
  price(leaves, "+ leaves", shop.price.leaves(), shop.canBuy.leaves());
  makes.setAttribute("aria-pressed", shop.friendMakes);
  washes.setAttribute("aria-pressed", shop.friendWashes);
  serves.setAttribute("aria-pressed", shop.friendServes);
  everybody.setAttribute("aria-pressed", shop.everybody);
  for (const [skin, made] of heads) made.setAttribute("aria-pressed", skin === shop.skin);
  lamp.hidden = shop.oil !== null;
  const isOut = !shop.leaves.some(Boolean) && !room.look().pots.some(({ cups }) => cups);
  find("help").textContent = isOut ? "no tea leaves left, so nobody comes in" : "tap a teapot, then the guest who wants that color";
  find("help").hidden = shop.served > 0 && !isOut;
  spots.forEach((made, i) => { made.disabled = i < 6 && i % 3 >= shop.tables; });
  baths.forEach((made, i) => { made.disabled = i * 3 > shop.coins; });
}

let music = null; // Web Audio, because <audio loop> leaves a gap
find("music").addEventListener("click", async ({ currentTarget }) => {
  if (music) {
    const on = music.state !== "running";
    currentTarget.setAttribute("aria-pressed", on);
    await (on ? music.resume() : music.suspend());
    return;
  }
  music = new AudioContext();
  currentTarget.setAttribute("aria-pressed", true);
  const file = await fetch(new URL("../../src/music/tea-money.mp3", import.meta.url).href);
  const source = music.createBufferSource();
  source.buffer = await music.decodeAudioData(await file.arrayBuffer());
  source.loop = true;
  source.connect(music.destination);
  source.start();
});

for (const image of document.querySelectorAll("[data-icon]")) {
  image.style.backgroundImage = `url("${new URL("../../src/scene/pixel/tea/icons.png", import.meta.url).href}")`;
  image.style.backgroundPositionX = `${-24 * image.dataset.icon}px`;
}

find("cup-icon").style.backgroundImage = `url("${new URL("../../src/scene/pixel/tea/cup.png", import.meta.url).href}")`;
find("leaf-icon").style.backgroundImage = `url("${new URL("../../src/scene/pixel/tea/leaf.png", import.meta.url).href}")`;

/** A small picture of a head, for a button. */
function face(art, look) {
  const head = layer(22, 22);
  const sheet = art.person({ look, jacket: look, belt: "yellow" });
  const top = Math.min(18, Math.max(0, sheet.top(0) - 1));
  head.getContext("2d").drawImage(sheet.right, FRAME.middle - 11, top, 22, 22, 0, 0, 22, 22);
  return head;
}

const art = await loadSprites();
const heads = Object.keys(SKINS).map((skin) => {
  const made = button(face(art, skin), () => shop.be(skin), find("skins"));
  made.setAttribute("aria-label", SKINS[skin].name);
  return [skin, made];
});

await room.ready;
shop.start();
show();
window.tea = { room, shop };
if (speed !== 1 && query.get("clock") !== "hand") {
  let last = performance.now();
  const run = (now) => {
    room.advance(Math.min(0.1, (now - last) / 1000) * speed);
    last = now;
    requestAnimationFrame(run);
  };
  requestAnimationFrame(run);
}
