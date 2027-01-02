// src/scene/pixel/places/fields/pull.js: the carrot beds, and how somebody pulls: one, two, three, plop.
//
// Every bed has ten, and one of the ten is a radish. Its leaves are a bit broader, and nobody says so. Now and then a mole
// holds on at the other end. What he gets flies onto his head.
import { GROWS } from "../../../../../shared/world.js";
import { CARRY, FRAME, ON_HEADS, SIT, SKINS, besideOf, pileOf } from "../../outside/people.js";

export const PER_BED = 10;
const MOLES = 0.11; // of the carrots have one at the other end
const BESIDE = 14; // cells between him and what he pulls
const BENDS = 0.34; // seconds until he has it,
const HEAVES = 0.48; // for each of one, two, three
const FALLS = 0.24;
const LOOKS = { carrot: 0.5, radish: 1.3, mole: 1.25 };
const FLIES = 0.56;
const RESTS = 0.42; // and then he gets up
const TUGS = 0.24; // the mole has had enough,
const DIVES = 0.38; // and is gone
const WONDERS = 0.9;
const BENT = 10; // cells his head is in front of his feet then,
const BENDS_BACK = 11; // and behind them when he pulls
const BACK = 9; // cells he falls back
const SPROUTS = 2.6; // parts a second
const PULL = 230;
const SIDE = 6; // the frame from the side
const AWAKE = 10; // and the ones sitting
const SHUT = 9;
const HIP = 32; // the row
const HEAVE_COUNT = { carrot: 3, radish: 6, mole: 3 };
const PATIENCE = 8; // seconds he heaves without an answer. Then he lets go
const EARTH = ["#8a5f78", "#6a4562", "#4a3050"];
const SKIN = "#ffc98f";
const SKINS_OF = { robot: "#6f76a8", cat: "#3a3248" };
const INK = "#14081c";

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const mix = (a, b, part) => a + (b - a) * part;
const ease = (t) => t * t * (3 - 2 * t);

/**
 * @param tools  what outside.js gives, see ../grove/alive.js
 * @param piece  (name, left, top, { flip, rows, from, skew }) draws something out of things.png
 */
export function createPulling({ g, place, life, people, sheetOf, dot, hear, goOn, onPull, soil, beds, wears, give }, piece) {
  const sizeOf = (name) => place.things[name].cut.slice(2);
  const all = {}; // by bed: [{ bed, x, y, slot, isRadish, part, bends }]
  let asked = null;
  let wants = null; // { plant, ask, tries, does } he's on his way there
  let act = null; // what he does right now
  let specks = [];

  // ---- what grows ---------------------------------------------------------------------

  const isIn = (plant) => soil.get(plant.bed).has[plant.slot];

  function plantAll() {
    for (const [bed, { from: [x, y], step }] of Object.entries(place.beds)) {
      if (!soil.has(bed)) soil.set(bed, { has: Array(PER_BED).fill(true), radish: Math.floor(Math.random() * PER_BED) });
      all[bed] = Array.from({ length: PER_BED }, (_, slot) => ({ bed, slot, x: x + slot * step, y: y + [0, 1, 0, -1, 1][slot % 5], part: soil.get(bed).has[slot] ? 1 : 0, bends: 0 }));
    }
  }

  /** As many as the game says. It only says so when something has changed. */
  function count() {
    if (act || asked === beds()) return; // what he holds right now counts once it is out
    asked = beds();
    for (const [bed, left] of Object.entries(asked ?? {})) {
      const here = soil.get(bed);
      if (!here || !Number.isFinite(left)) continue;
      const many = () => here.has.filter(Boolean).length;
      if (!many() && left > 0) here.radish = Math.floor(Math.random() * PER_BED);
      while (many() > clamp(left, 0, PER_BED)) here.has[here.has.lastIndexOf(true)] = false;
      while (many() < clamp(left, 0, PER_BED)) here.has[here.has.indexOf(false)] = true;
    }
  }

  function drawPlant(plant) {
    const isRadish = soil.get(plant.bed).radish === plant.slot;
    const name = isRadish ? "leaves_radish" : plant.slot % 2 ? "leaves_1" : "leaves_2";
    const [wide, tall] = sizeOf(name);
    if (plant.part < 1) dot(plant.x - 4, plant.y - 1, 9, 2, "#1d1228"); // where one was
    if (plant.part <= 0 && act?.plant !== plant) return;
    const isHeld = act?.plant === plant && act.isIn;
    const rows = Math.round(tall * (isHeld ? 1 : plant.part));
    const sway = isHeld ? 0 : Math.sin(life.time * 1.1 + plant.x * 0.13) * 0.8;
    const skew = isHeld ? act.skew : plant.bends + sway;
    if (rows > 0) {
      if (isHeld && act.out > 0) drawRoot(plant, act.out, act.what);
      piece(name, plant.x - (wide >> 1), plant.y - rows + 1 - (isHeld ? Math.round(act.out) : 0), { rows, skew });
    }
  }

  /** What one sees of it before it is out. */
  function drawRoot({ x, y }, out, what) {
    const half = what === "radish" ? 4 : 2;
    const high = Math.round(out);
    dot(x - half, y - high, half * 2 + 1, 1, INK); // its round shoulders
    dot(x - half - 1, y - high + 1, half * 2 + 3, high, INK);
    dot(x - half, y - high + 1, half * 2 + 1, high, what === "radish" ? "#f3eee6" : "#f0842c");
    dot(x - half, y - high + 1, 1, high, what === "radish" ? "#ffffff" : "#ffb04e");
    dot(x + half, y - high + 1, 1, high, what === "radish" ? "#b9b2cc" : "#b9502c");
  }

  // ---- he -------------------------------------------------------------------------------

  /** Where he stands for it: beside it, where there is more room and he's nearer. */
  function standFor(plant, other = false) {
    const me = life.me();
    const places = [-1, 1].map((side) => [plant.x + side * BESIDE, place.beds[plant.bed].stand, side])
      .filter(([x, y, side]) => life.ground.isFree(x, y) && life.ground.isFree(x + side * BACK, y))
      .sort((a, b) => Math.hypot(a[0] - me.x, a[1] - me.y) - Math.hypot(b[0] - me.x, b[1] - me.y));
    return places[other ? 1 : 0] ?? places[0];
  }

  /** Without anybody to ask: the broad leaves are the radish, and now and then there's a mole. */
  const byChance = (_, isBroad) => ({ what: isBroad ? "radish" : Math.random() < MOLES ? "mole" : "carrot" });

  /** The nearest one. what: "carrot", "radish" or "mole" when somebody wants it so, otherwise onPull says it once he has hold. x: near there. */
  function pull(bed, what, x = life.me().x) {
    const me = life.me();
    if (!all[bed] || me.busy || act) return false;
    count();
    const { radish } = soil.get(bed);
    const isKind = ({ slot }) => !what || (slot === radish) === (what === "radish");
    const [plant] = all[bed].filter(isIn).sort((a, b) => Number(isKind(b)) - Number(isKind(a)) || Math.abs(a.x - x) - Math.abs(b.x - x));
    if (!plant) return false;
    wants = { plant, ask: what ? () => ({ what }) : onPull ?? byChance, tries: 0 };
    walkThere();
    return true;
  }

  function walkThere() {
    const spot = standFor(wants.plant, wants.tries % 2 === 1);
    if (!spot) {
      wants = null;
      return;
    }
    const mine = wants;
    life.go(spot.slice(0, 2));
    if (wants === mine) wants.does = life.me().does;
  }

  function begin() {
    const me = life.me();
    const { plant, ask } = wants;
    const far = Math.abs(plant.x - me.x);
    if (!isIn(plant)) wants = null;
    else if (far < BESIDE - 4 || far > BESIDE + 6 || Math.abs(me.y - place.beds[plant.bed].stand) > 4) {
      wants.tries += 1;
      if (wants.tries > 3) wants = null; // somebody stands there, and doesn't think of leaving
      else walkThere();
    } else {
      const way = Math.sign(plant.x - me.x);
      Object.assign(me, { busy: true, way: [], does: null, face: "side", flip: way < 0 });
      act = { plant, what: null, answer: null, since: life.time, way, t: 0, step: "bends", count: 0, isIn: true, out: 0, skew: 0, lean: 0, sinks: 0, from: me.x, isMade: false };
      wants = null;
      hears(act, ask);
    }
  }

  /** What it is somebody else says, and that can take a moment. */
  function hears(mine, ask) {
    const say = (answer) => { mine.answer = Object.hasOwn(HEAVE_COUNT, answer?.what ?? "") ? answer : { what: null }; };
    const answer = ask(mine.plant.bed, soil.get(mine.plant.bed).radish === mine.plant.slot);
    if (answer?.then) answer.then(say, () => say(null));
    else say(answer);
  }

  function throwEarth(x, y, many, high = 1) {
    for (let i = 0; i < many; i += 1) {
      specks.push({ x: x + Math.random() * 6 - 3, y, vx: Math.random() * 56 - 28, vy: (26 + Math.random() * 44) * high, since: life.time, color: EARTH[i % EARTH.length], wide: i % 3 ? 1 : 2 });
    }
  }

  const next = (step) => Object.assign(act, { step, t: 0 });
  const handOf = () => [life.me().x + act.way * 11, life.me().y - 11];

  function tells() {
    const { what, plant: { bed } } = act;
    const me = life.me();
    hear({ type: "pulls", who: "me", what, where: bed, left: soil.get(bed).has.filter(Boolean).length, at: [Math.round(me.x), Math.round(me.y)] });
  }

  function lands() {
    give([...(life.me().carries ?? []), GROWS[act.what]]);
    act.landed = life.time;
    tells();
  }

  const STEPS = {
    bends() {
      const u = ease(clamp(act.t / BENDS, 0, 1));
      Object.assign(act, { lean: BENT * u, sinks: 6 * u });
      if (act.t >= BENDS) next("heaves");
    },
    heaves() {
      const all_ = HEAVE_COUNT[act.what] ?? 3;
      const u = clamp(act.t / HEAVES, 0, 1);
      // Slowly back, a tremble at the end of it, and back down for the next one.
      const back = u < 0.62 ? ease(u / 0.62) : 1 - ease((u - 0.62) / 0.38);
      const strong = 0.55 + (0.45 * (act.count + 1)) / all_;
      const isLast = act.count === all_ - 1;
      const shakes = u > 0.3 && u < 0.66 ? Math.sin(act.t * 70) * 0.9 : 0;
      Object.assign(act, { lean: BENT - (BENT + BENDS_BACK) * back * strong, sinks: 6 - 3 * back, skew: -act.way * back * strong * 6 + shakes });
      if (act.what) act.out = Math.max(act.out, back * (act.count + 1) * (act.what === "radish" ? 1.1 : 1.3));
      if (!act.isMade && u > 0.4) {
        act.isMade = true;
        throwEarth(act.plant.x, act.plant.y, act.what === "radish" ? 6 : 4, 0.6 + 0.3 * act.count / all_);
      }
      if (isLast && u > 0.56) {
        act.isIn = false;
        act.plant.part = 0;
        soil.get(act.plant.bed).has[act.plant.slot] = false;
        throwEarth(act.plant.x, act.plant.y, act.what === "radish" ? 20 : 12, 1.3);
        next("falls");
      } else if (u >= 1) {
        if (!act.answer && life.time - act.since > PATIENCE) act.answer = { what: null };
        if (act.answer && !act.answer.what) next("lets_go");
        else {
          act.what ??= act.answer?.what ?? null;
          Object.assign(act, { t: 0, count: act.what ? act.count + 1 : 1, isMade: false }); // one, two, and two again until he knows
        }
      }
    },
    lets_go() {
      const u = 1 - ease(clamp(act.t / BENDS, 0, 1));
      Object.assign(act, { lean: BENT * u, sinks: 6 * u });
      if (act.t < BENDS) return;
      act.isIn = false;
      tells();
      ends();
    },
    falls() {
      const u = clamp(act.t / FALLS, 0, 1);
      const x = act.from - act.way * BACK * u;
      if (life.ground.isFree(x, life.me().y)) life.me().x = x;
      if (act.t >= FALLS) {
        act.sat = life.time;
        next("looks");
      }
    },
    looks() {
      if (act.t >= LOOKS[act.what]) next(act.what === "mole" ? "tugs" : "flies");
    },
    flies() {
      if (act.t < FLIES) return;
      lands();
      next("rests");
    },
    tugs() {
      if (act.t >= TUGS) {
        throwEarth(act.plant.x, act.plant.y, 7, 0.9);
        next("dives");
      }
    },
    dives() {
      if (act.t < DIVES) return;
      soil.get(act.plant.bed).has[act.plant.slot] = true; // it is where it was, and so are its leaves
      tells();
      next("wonders");
    },
    wonders() { if (act.t >= WONDERS) ends(); },
    rests() { if (act.t >= RESTS) ends(); },
  };

  function ends() {
    life.me().busy = false;
    act = null;
    goOn();
  }

  function tick(step) {
    count();
    for (const plants of Object.values(all)) {
      for (const plant of plants) {
        if (act?.plant !== plant || act.step === "wonders") plant.part = clamp(plant.part + (isIn(plant) ? step : -step) * SPROUTS, 0, 1);
        plant.bends *= Math.max(0, 1 - step * 12);
      }
    }
    specks = specks.filter(({ since }) => life.time - since < 0.9);
    if (wants) {
      const { does } = life.me();
      if (!does) begin();
      else if (wants.does && does !== wants.does) wants = null; // he has changed his mind
    }
    if (!act) return;
    act.t += step;
    STEPS[act.step]();
  }

  /** Somebody taps elsewhere while he's on his way. Once he has hold of it he sees it through. */
  function forget() { wants = null; }

  // ---- drawing --------------------------------------------------------------------------

  const onHead = (name, x, y, { quarters = 0, flat = false } = {}) => {
    const { cut: [x0, y0, wide, tall] } = ON_HEADS[name];
    g.save();
    g.translate(Math.round(x), Math.round(y));
    if (quarters) {
      g.translate(0.5, -tall / 2);
      g.rotate((quarters * Math.PI) / 2);
      g.translate(-0.5, tall / 2);
    }
    if (flat) {
      const half = tall >> 1;
      g.drawImage(people.heads, x0, y0 + half, wide, tall - half, -(wide >> 1), half - tall, wide, tall - half);
      g.drawImage(people.heads, x0, y0, wide, half, -(wide >> 1), 1 - tall, wide, half);
    } else g.drawImage(people.heads, x0, y0, wide, tall, -(wide >> 1), -tall, wide, tall);
    g.restore();
  };

  /** What he has on his head already. y: the first row below the lowest thing. The further up, the later it follows. */
  function drawPile(x, y, isNew) {
    let up = 0;
    const names = pileOf(life.me());
    names.forEach((name, i) => {
      const since = life.time - (act.landed ?? act.sat ?? -9) - i * 0.04;
      const sway = since > 0 && since < 0.7 ? Math.sin((since / 0.7) * Math.PI * 2) * (1 - since / 0.7) * Math.min(3, 0.8 + i * 0.4) * act.way : 0;
      onHead(name, x + sway + besideOf(name, i), y - up, { flat: isNew && i === names.length - 1 && life.time - act.landed < 0.1 });
      up += ON_HEADS[name].rests;
    });
    return up;
  }

  const shadow = (x, y, half) => {
    dot(x - half, y - 1, half * 2 + 1, 3, "rgba(16, 8, 40, 0.45)");
    dot(x - half + 2, y + 2, half * 2 - 3, 1, "rgba(16, 8, 40, 0.45)");
  };

  function drawStanding(me, sheet) {
    const { way, lean, sinks } = act;
    const image = way < 0 ? sheet.left : sheet.right;
    const [x, y] = [Math.round(me.x), Math.round(me.y)];
    const [left, top] = [x - FRAME.middle, y - FRAME.foot];
    const shiftOf = (row) => Math.round(way * lean * Math.max(0, (HIP + 4 - row) / 24) ** 1.15);
    shadow(x, y, 7);
    const draw = (row, down) => g.drawImage(image, SIDE * FRAME.width, row, FRAME.width, 1, left + shiftOf(row), top + row + down, FRAME.width, 1);
    for (let row = FRAME.height - 1; row >= HIP; row -= 1) draw(row, 0);
    for (let row = HIP; row >= 0; row -= 1) draw(row, Math.round(sinks));
    // Both arms, from the shoulder to the green.
    const { look, jacket } = wears();
    const [, sleeve] = jacket ?? SKINS[look] ?? SKINS.student;
    const shoulder = [x + shiftOf(25) + way * 2, y - FRAME.foot + 26 + Math.round(sinks)];
    const reach = ease(clamp(act.step === "bends" ? (act.t / BENDS) * 1.4 : act.step === "lets_go" ? 1 - (act.t / BENDS) * 1.4 : 1, 0, 1));
    const held = [act.plant.x + act.skew * 0.7 - way * 2, act.plant.y - 7 - act.out];
    const hand = [mix(shoulder[0] + way * 3, held[0], reach), mix(shoulder[1] + 8, held[1], reach)];
    const long = Math.ceil(Math.max(Math.abs(hand[0] - shoulder[0]), Math.abs(hand[1] - shoulder[1])));
    for (const [grow, color] of [[1, INK], [0, sleeve]]) {
      for (let i = 0; i <= long; i += 1) dot(mix(shoulder[0], hand[0], i / long) - grow, mix(shoulder[1], hand[1], i / long) - grow, 2 + grow * 2, 2 + grow * 2, color);
    }
    dot(hand[0] - 1, hand[1] - 1, 4, 4, INK);
    dot(hand[0], hand[1], 2, 2, SKINS_OF[look] ?? SKIN);
    const [row, column] = CARRY[look]?.[SIDE] ?? CARRY.student[SIDE];
    const middle = way < 0 ? FRAME.middle * 2 - column : column;
    drawPile(left + middle + shiftOf(row), top + row + 1 + Math.round(sinks), false);
  }

  function drawSitting(me, sheet) {
    const { look } = wears();
    const { top: crown, middle } = SIT[look] ?? SIT.student;
    const hop = act.step === "falls" ? Math.round(Math.sin(clamp(act.t / FALLS, 0, 1) * Math.PI) * 5) : 0;
    const [x, y] = [Math.round(me.x), Math.round(me.y)];
    const [left, top] = [x - FRAME.middle, y - FRAME.foot - hop];
    shadow(x, y, 11);
    const blinks = act.step === "wonders" && (act.t % 0.42) < 0.12;
    g.drawImage(sheet.right, (blinks ? SHUT : AWAKE) * FRAME.width, 0, FRAME.width, FRAME.height, left, top, FRAME.width, FRAME.height);
    // A bit of dust where he landed.
    const since = life.time - (act.sat ?? 99);
    if (since > 0 && since < 0.35) for (const side of [-1, 1]) dot(x + side * (15 + since * 22) - 1, y - 1 - since * 8, since < 0.18 ? 3 : 2, since < 0.18 ? 2 : 1, "rgba(214, 190, 220, 0.6)");
    const high = drawPile(left + middle, top + crown + 1, true);
    return [left + middle, top + crown + 1 - high];
  }

  /** In his hand, in the air. From there on it's on his head. */
  function drawCatch(headAt) {
    const { what, way, step, t } = act;
    if (what === "mole") {
      drawMole();
      return;
    }
    const name = GROWS[what];
    const [x, y] = handOf();
    if (step === "falls" || step === "looks") {
      const u = step === "falls" ? clamp(t / FALLS, 0, 1) : 1;
      const [fromX, fromY] = [act.plant.x, act.plant.y - 4];
      const wiggles = step === "looks" && what === "radish" && t < 0.35 ? Math.round(Math.sin(t * 50)) : 0;
      const picture = what === "radish" ? "radish_up" : "carrot_up";
      const [wide, tall] = sizeOf(picture);
      const low = what === "radish" ? 11 : 7; // so heavy that it stands on the ground
      piece(picture, mix(fromX, x + way * (what === "radish" ? 5 : -1), u) - (wide >> 1) + wiggles, mix(fromY, y + low, u) - tall + Math.round(-Math.sin(u * Math.PI) * 8));
    } else if (step === "flies") {
      const u = clamp(t / FLIES, 0, 1);
      const [toX, toY] = headAt;
      const high = Math.sin(u * Math.PI) * 20 + u * 2;
      onHead(name, mix(x + way * (what === "radish" ? 5 : -1), toX, u), mix(y + 3, toY, u) - high, { quarters: u > 0.88 ? 0 : 3 - Math.floor(u * 7) });
    }
  }

  /** It looks at him, he looks at it. */
  function drawMole() {
    const { plant: { x, y }, way, step, t } = act;
    const [wide, tall] = sizeOf("mole_side");
    const [handX] = handOf();
    const hold = y - 7;
    if (step === "falls" || step === "looks") {
      const u = step === "falls" ? clamp(t / FALLS, 0, 1) : 1;
      const rises = Math.round(ease(u) * tall);
      const breath = step === "looks" && t % 0.7 > 0.35 ? 1 : 0;
      onHead("carrot", mix(x, (handX + x - way * 4) / 2 + way, u), hold + 3, {});
      piece("mole_side", x - (wide >> 1), y - rises + 1 + breath, { rows: rises - breath, flip: way > 0 });
    } else if (step === "tugs") {
      const u = ease(clamp(t / TUGS, 0, 1));
      const pulls = way * u * 7;
      onHead("carrot", (handX + x - way * 4) / 2 + way + pulls, hold + 3 - Math.sin(u * Math.PI) * 3, {});
      piece("mole_side", x - (wide >> 1) + Math.round(pulls * 0.3), y - tall + 1 - Math.round(Math.sin(u * Math.PI) * 4), { flip: way > 0 });
    } else if (step === "dives") {
      const u = clamp(t / DIVES, 0, 1);
      const rows = Math.round(tall * (1 - u * u));
      const carrot = Math.round(13 * (1 - u * u));
      if (carrot > 1) piece("carrot_up", x - 3, y - rows - 5 - carrot + 6, { rows: carrot });
      if (rows > 0) piece("mole_back", x - (wide >> 1), y - rows + 1, { rows });
    }
  }

  function drawMe() {
    const me = life.me();
    const sheet = sheetOf(me);
    if (["bends", "heaves", "lets_go"].includes(act.step)) drawStanding(me, sheet);
    else drawCatch(drawSitting(me, sheet));
  }

  function drawSpeck({ x, y, vx, vy, since, color, wide }) {
    const t = life.time - since;
    const high = vy * t - (PULL / 2) * t * t;
    const lies = high < 0;
    if (lies && t > 0.75) return;
    const end = (2 * vy) / PULL;
    dot(x + vx * Math.min(t, end), y - Math.max(0, high), wide, 1, color);
  }

  plantAll();
  count();
  for (const plant of Object.values(all).flat()) plant.part = isIn(plant) ? 1 : 0;

  return {
    pull,
    tick,
    forget,
    onHead,
    has: (bed) => Boolean(all[bed]?.some(isIn)),
    hides: (p) => Boolean(act) && Boolean(p.mine),
    get isBusy() { return Boolean(act); },
    left: () => Object.fromEntries([...soil].map(([bed, { has }]) => [bed, has.filter(Boolean).length])),
    things: () => [
      ...Object.values(all).flat().map((plant) => [plant.y, () => drawPlant(plant)]),
      ...(act ? [[life.me().y + 0.05, drawMe]] : []),
      ...(specks.length ? [[Math.max(...specks.map(({ y }) => y)) + 12, () => specks.forEach(drawSpeck)]] : []),
    ],
  };
}
