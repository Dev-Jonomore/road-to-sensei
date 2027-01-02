// src/scene/pixel/places/fields/hand.js: what he has pulled goes over to the farmer, from his head onto a heap at her feet.
import { CARRY, FRAME, HARVEST, ON_HEADS, besideOf } from "../../outside/people.js";

const SIDE = 6; // the frame from the side
const FLIES = 0.4; // seconds
const EVERY = 0.13; // from one to the next,
const IN_ALL = 1.7; // or faster, when there are many
const RESTS = 0.45;
const HEAP = [343, 189]; // the middle of its lowest row
const HIGH = 4;

const mix = (a, b, part) => a + (b - a) * part;

/** Where each of them comes to lie, [x, y]: one row less on every one. */
function heapOf(many) {
  const places = [];
  let wide = 1;
  while ((wide * (wide + 1)) / 2 < many) wide += 1;
  const apart = wide > 4 ? 5 : 7;
  for (let row = 0; places.length < many; row += 1) {
    for (let i = 0; i < wide - row && places.length < many; i += 1) places.push([HEAP[0] + Math.round((i - (wide - row - 1) / 2) * apart), HEAP[1] - row * HIGH]);
  }
  return places;
}

/** @param onHead (name, x, y, { quarters }) from pull.js */
export function createHanding({ life, wears, give, thanks, hear, goOn }, onHead) {
  let act = null; // { things: [{ name, from, to, leaves }], ends, what, to, since, isThanked }
  let heap = []; // [{ name, to }]

  /** All of it. True when he does it. */
  function hand(to) {
    const me = life.me();
    const all = me.carries ?? [];
    const what = all.filter((name) => HARVEST.includes(name));
    const who = life.people.find(({ id }) => id === to);
    if (to !== "farmer" || !who || act || me.busy || me.sits || !what.length) return false;
    const way = who.x < me.x ? -1 : 1;
    const [row, column] = (CARRY[wears().look] ?? CARRY.student)[SIDE];
    const x = Math.round(me.x) - FRAME.middle + (way < 0 ? FRAME.middle * 2 - column : column);
    let y = Math.round(me.y) - FRAME.foot + row + 1;
    const every = Math.min(EVERY, IN_ALL / what.length);
    const places = heapOf(what.length);
    const things = [];
    for (const [i, name] of all.entries()) {
      if (HARVEST.includes(name)) things.push({ name, from: [x + besideOf(name, i), y] });
      y -= ON_HEADS[name].rests;
    }
    things.reverse().forEach((thing, i) => Object.assign(thing, { to: places[i], leaves: 0.25 + i * every })); // the topmost first
    Object.assign(me, { busy: true, does: null, way: [], face: "side", flip: way < 0 });
    who.greets = life.time;
    act = { things, what, to, since: life.time, ends: 0.25 + (what.length - 1) * every + FLIES };
    heap = [];
    give(all.filter((name) => !HARVEST.includes(name)));
    return true;
  }

  function tick() {
    if (!act) return;
    const t = life.time - act.since;
    if (t > act.ends && !act.isThanked) {
      act.isThanked = true;
      thanks(act.to);
      life.people.find(({ id }) => id === act.to).greets = life.time;
    }
    if (t < act.ends + RESTS) return;
    const { things, what, to } = act;
    heap = things;
    act = null;
    const me = life.me();
    me.busy = false;
    hear({ type: "hands", who: "me", to, what, at: [Math.round(me.x), Math.round(me.y)] });
    goOn();
  }

  function draw({ name, from, to, leaves }) {
    const u = act ? Math.max(0, Math.min(1, (life.time - act.since - leaves) / FLIES)) : 1;
    onHead(name, mix(from[0], to[0], u), mix(from[1], to[1], u) - Math.sin(u * Math.PI) * 18, { quarters: u > 0 && u < 0.9 ? 4 - Math.floor(u * 4.4) : 0 });
  }

  const isDown = ({ leaves }) => !act || life.time - act.since > leaves + FLIES;
  return {
    hand,
    tick,
    get isBusy() { return Boolean(act); },
    things() {
      const all = act?.things ?? heap;
      return [
        ...(all.some(isDown) ? [[HEAP[1], () => all.filter(isDown).forEach(draw)]] : []),
        ...(act ? [[life.me().y + 0.06, () => all.filter((thing) => !isDown(thing)).reverse().forEach(draw)]] : []),
      ];
    },
  };
}
