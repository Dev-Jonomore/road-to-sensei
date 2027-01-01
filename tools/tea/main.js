// tools/tea/main.js: the page to try the tea room on. Serve the repository with any file server and open
// /tools/tea/, or run `npx vite` and open the same address.
//
// ?speed=4 lets the time run faster. ?clock=hand stops it: then window.tea.room.advance(seconds) moves it.
import { createTeaRoom } from "../../src/scene/pixel/tea/room.js";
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
shop = createShop(room, show);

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
const washes = button("friend washes", () => shop.toggle("friendWashes"), buttons, "quiet");
const serves = button("friend serves", () => shop.toggle("friendServes"), buttons, "quiet");
const lamp = button("light the lamp", () => shop.fillLamp(), buttons, "primary");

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
  const full = shop.cups >= shop.tables * shop.numbers.cupsPerTable;
  price(cup, full ? "cups: full" : "+ cup", full ? undefined : shop.price.cup(), shop.canBuy.cup());
  price(table, shop.price.table() ? "+ table" : "tables: all", shop.price.table(), shop.canBuy.table());
  washes.setAttribute("aria-pressed", shop.friendWashes);
  serves.setAttribute("aria-pressed", shop.friendServes);
  lamp.hidden = shop.oil !== null;
  find("help").hidden = shop.served > 0;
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
