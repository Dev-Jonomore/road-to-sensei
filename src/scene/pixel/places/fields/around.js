// src/scene/pixel/places/fields/around.js: who lives here: the scarecrow and its crows, the farmer, her dog, and the frogs.
import { BELTS } from "../../belts.js";
import { clothOf } from "../../outside/blanket.js";
import { SKINS, dye, layer } from "../../outside/people.js";

const wrap = (value, size) => ((value % size) + size) % size;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const HUT_LAMP = [255, 168, 84];

// The scarecrow
const PAST = 13; // cells beside it, and it's past
const LATER = 20; // cells he walks on until the head turns after him. One waits for it, and then it does it after all
// The farmer
const NODS = [["farmer_wakes", 2.6], ["farmer_sleeps", 1.5], ["farmer_nods", 0.5], ["farmer_deep", 3.4], ["farmer_nods", 0.16]];
const GUEST = 30; // so near somebody wakes her
const DOG = 46;
const HERS = [5, 7, 8, 9, 10, 10, 11, 11, 11, 12, 12, 12, 11]; // her blanket, half the width of each row
// The frogs
const SHY = 32;
const AWAY = 120;
const LEAP = 0.52;
const STAYS = 5; // seconds under water, at least

/** @param water from paddies.js */
export function createAround({ g, place, art, life, dot, now, wears, weather, asks, still }, piece, water) {
  const sizeOf = (name) => place.things[name].cut.slice(2);
  const standing = (name, [x, y], more) => {
    const [wide, tall] = sizeOf(name);
    piece(name, x - (wide >> 1), y - tall + 1, more);
  };
  const shadow = (x, y, half) => dot(x - half, y - 1, half * 2 + 1, 3, "rgba(16, 8, 40, 0.45)");

  // ---- the scarecrow ------------------------------------------------------------------

  let coat = null; // { key, image }
  /** It has the jacket of whoever walks here. Nobody mentions it. */
  function coatOf() {
    const { look, jacket } = wears();
    const colors = jacket ?? SKINS[look] ?? SKINS.student;
    const key = `${colors} ${weather.steps}`; // its snow comes and goes
    if (coat?.key !== key) {
      const { cut: [x, y, wide, tall] } = place.things.scarecrow;
      const plain = layer(wide, tall);
      plain.getContext("2d").drawImage(art.things, x, y, wide, tall, 0, 0, wide, tall);
      coat = { key, image: dye(plain, BELTS.white, colors) };
    }
    return coat.image;
  }

  const head = { looks: null, wants: "front", from: 0 };
  function turnHead() {
    const me = life.me();
    const off = me.x - place.scarecrow[0];
    const wants = off < -PAST ? "left" : off > PAST ? "right" : "front";
    head.looks ??= wants;
    if (wants !== head.wants) Object.assign(head, { wants, from: me.walked });
    if (head.looks !== head.wants && me.walked - head.from > LATER) head.looks = head.wants;
  }

  function drawScarecrow() {
    const [x, y] = place.scarecrow;
    const image = coatOf();
    const left = x - (image.width >> 1);
    const top = y - image.height + 1;
    shadow(x, y, 6);
    // The wind has the lower half of the jacket.
    const blows = Math.round(Math.sin(now() * 0.9) * 0.7 + Math.sin(now() * 2.3) * 0.5);
    g.drawImage(image, 0, 0, image.width, 20, left, top, image.width, 20);
    g.drawImage(image, 0, 20, image.width, 12, left + (blows > 0 ? 1 : 0), top + 20, image.width, 12);
    g.drawImage(image, 0, 32, image.width, image.height - 32, left, top + 32, image.width, image.height - 32);
    const [wide, tall] = sizeOf("head_front");
    piece(`head_${head.looks ?? "front"}`, x - (wide >> 1) + 1, top - tall + 6);
    // Two crows on its arms. They don't care.
    const first = wrap(now(), 11);
    const second = wrap(now() + 4, 17);
    standing(first < 7.5 ? "crow_sleeps" : first < 9.4 ? "crow_left" : "crow_right", [left + 5, top + 3]);
    const hops = second > 15.2 && second < 15.9 ? Math.round(Math.sin(((second - 15.2) / 0.7) * Math.PI) * 5) : 0;
    standing(hops > 1 ? "crow_lands" : second < 9 ? "crow_right" : "crow_left", [left + image.width - 6, top + 3 - hops]);
  }

  // ---- at the hut -------------------------------------------------------------------

  const farmer = () => life.people.find(({ id }) => id === "farmer");
  const isNear = ([x, y], far) => Math.hypot(life.me().x - x, (life.me().y - y) * 1.3) < far;
  let wakes = -9;

  function drawFarmer() {
    const p = farmer();
    if (!p && !still) return;
    const isAwake = life.time - wakes < 1.6 || life.time - (p?.greets ?? -9) < 4;
    let t = wrap(now(), NODS.reduce((sum, [, long]) => sum + long, 0));
    const [name] = isAwake ? NODS[0] : NODS.find(([, long]) => { t -= long; return t < 0; });
    standing(name, place.farmer);
    // Her own blanket, when it snows. It's pulled up from the knees.
    const rows = Math.round(HERS.length * weather.white);
    if (!rows) return;
    const [x, y] = [place.farmer[0] - 16, place.farmer[1] - HERS.length + 2];
    g.drawImage(clothOf("red", HERS), 0, HERS.length - rows, 33, rows, x, y + HERS.length - rows, 33, rows);
  }

  function drawDog() {
    const isAwake = isNear(place.dog, DOG);
    shadow(place.dog[0], place.dog[1], 12);
    if (isAwake) standing(Math.floor(now() * 6) % 2 ? "dog_wags" : "dog_wakes", place.dog);
    else {
      const [wide, tall] = sizeOf("dog_sleeps");
      const [left, top] = [place.dog[0] - (wide >> 1), place.dog[1] - tall + 1];
      const sinks = wrap(now(), 3.8) > 2.1 ? 1 : 0;
      const half = tall >> 1;
      piece("dog_sleeps", left, top, { from: half });
      piece("dog_sleeps", left, top + sinks, { rows: half });
    }
  }

  /** The fire flickers. */
  function drawStove() {
    if (Math.sin(now() * 7) + Math.sin(now() * 11.3) > 0.4) piece("stove_2", ...place.things.stove_1.at);
  }

  // ---- the frogs ---------------------------------------------------------------------

  const frogs = place.frogs.map(({ from, to }, i) => ({ from, to, i, is: "sits", since: -9 }));
  function tickFrogs() {
    for (const frog of frogs) {
      const t = life.time - frog.since;
      if (frog.is === "sits" && isNear(frog.from, SHY)) Object.assign(frog, { is: "leaps", since: life.time });
      else if (frog.is === "leaps" && t > LEAP) {
        water.splash(...frog.to);
        Object.assign(frog, { is: "gone", since: life.time });
      } else if (frog.is === "gone" && t > STAYS && !isNear(frog.from, AWAY)) {
        water.splash(...frog.to, 0.5);
        Object.assign(frog, { is: "returns", since: life.time });
      } else if (frog.is === "returns" && t > LEAP) Object.assign(frog, { is: "sits", since: life.time });
    }
  }

  function drawFrog({ from, to, i, is, since }) {
    const t = clamp((life.time - since) / LEAP, 0, 1);
    if (is === "sits") {
      shadow(from[0], from[1], 4);
      standing("frog", from, { flip: to[0] < from[0] });
      if (wrap(now() + i * 1.3, 3.1) < 0.4) dot(from[0] - 3, from[1] - 3, 7, 2, "#d9e6a0"); // it takes a breath
    } else if (is !== "gone") {
      const u = is === "leaps" ? t : 1 - t;
      const [x, y] = [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u];
      const high = Math.round(Math.sin(u * Math.PI) * 15);
      const [, tall] = sizeOf("frog_leaps");
      const rows = u > 0.86 ? Math.round(tall * (1 - (u - 0.86) / 0.14)) : tall; // the water takes it
      const isLeft = (to[0] < from[0]) === (is === "leaps");
      if (rows > 0) piece("frog_leaps", x - 9, y - rows + 1 - high, { rows, flip: isLeft });
    }
  }

  return {
    light: HUT_LAMP,
    hides: (p) => p.id === "farmer",
    tick() {
      const p = farmer();
      if (p) p.lift = place.farmer[2]; // so that what she wants is right over her head
      if (asks("farmer") === "carrot" && isNear(place.farmer, GUEST)) wakes = life.time;
      turnHead();
      tickFrogs();
    },
    things: () => [
      [place.scarecrow[1], drawScarecrow],
      [place.farmer[1] + 2, drawFarmer],
      [place.dog[1], drawDog],
      [place.things.stove_1.foot + 0.05, drawStove],
      ...frogs.map((frog) => [(frog.is === "sits" ? frog.from[1] : Math.max(frog.from[1], frog.to[1])) + 0.1, () => drawFrog(frog)]),
    ],
    looksAt: () => head.looks,
  };
}
