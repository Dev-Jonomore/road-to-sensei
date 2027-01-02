// src/scene/pixel/tea/counter.js: the tea house from close up, for a round of serving tea. Guests stand behind the counter, a cup in
// front of each, and the three pots are on your side of it.
//
// Room, guests, cups and pots are the painted ones of the tea room. The counter is made of numbers until counter.png lies in this folder,
// see README.md.
import { POTS } from "../../../../shared/serve.js";
import { load } from "../outside/people.js";
import { FRAME, TEAS, loadSprites } from "./sprites.js";

const PAINTED = import.meta.glob("./counter.png", { query: "?url", import: "default", eager: true })["./counter.png"];
const WIDE = 176, TALL = 124; // cells
const ROOM = { x: 100, y: 52 };  // what you see of room.png
const FOOT = 98;                 // where they stand, behind the counter
const BACK = 84, FRONT = 113;    // the counter, from its far edge to the near one
const CUP = 93, POT = 114;       // what the cups and the pots stand on
const DOOR = WIDE + 30, OUT = -30; // they come in on the right and leave on the left
const SPEED = 95;                // cells a second
const SPOUT = [19, 15];          // where it comes out of a tilted pot
const POURS = { there: 0.26, flows: 0.66, back: 0.9, drinks: 0.75, until: 2 }; // seconds since you took the pot
const WOOD = { light: "#c8754c", top: "#9a5238", grain: "#874531", edge: "#2b1522", front: "#5f2f2c", gap: "#44202a" };
const PAPER = "#f4ead6", INK = "#1a0f22";
const DRINKS = 11, LOOKS = 12;  // pictures a guest may have at the end of their sheet: from the front, drinking, and looking into the cup
const ICON = { heart: 2, cup: 4, dots: 6 };

const clamp = (share) => Math.min(1, Math.max(0, share));
const ease = (share) => 0.5 - Math.cos(Math.PI * clamp(share)) / 2;
const potAt = (pot) => Math.round((WIDE * (pot * 2 + 1)) / 6);
const seatOf = (n, many) => Math.round((WIDE * (n * 2 + 1)) / (many * 2));

/** @param still nobody walks and nothing flies, for whoever asked their device for less motion */
export function createCounter(canvas, { still }) {
  canvas.width = WIDE;
  canvas.height = TALL;
  const c = canvas.getContext("2d");
  let art = null, painted = null;
  let guests = []; // { look, n, x, to, pour }: who stands where. pour: { at, pot, isRight } once you took a pot for them
  let table = null; // what they belong to
  let talks = null, holds = null; // who is speaking, and whose cup it is
  let frame = 0, before = 0;
  const now = () => performance.now() / 1000;

  function step(time) {
    const passed = Math.min(0.1, time - before);
    before = time;
    for (const guest of guests) {
      const far = guest.to - guest.x;
      guest.x = still || Math.abs(far) <= SPEED * passed ? guest.to : guest.x + Math.sign(far) * SPEED * passed;
      guest.walks = guest.x !== guest.to;
    }
    guests = guests.filter(({ x, to }) => to !== OUT || x !== to);
  }

  function drawGuest({ look, x, walks, pour }, time) {
    const sheet = art.person({ look });
    const since = pour ? time - pour.at : Infinity;
    const drinks = pour?.isRight && since > POURS.drinks && since < POURS.until;
    const shakes = pour && !pour.isRight && !still && since > POURS.drinks && since < 1.4;
    const has = (picture) => sheet.frames > picture;
    const at = walks ? 7 + (Math.floor(time * 7) % 2) : drinks ? (has(DRINKS) ? DRINKS : 10) : shakes && has(LOOKS) ? LOOKS : 0;
    const low = at === 10 ? sheet.top(10) - sheet.top(0) : 0; // that picture is of somebody who kneels
    const side = shakes ? (Math.floor(time * 12) % 2) * 2 - 1 : 0;
    c.drawImage(walks ? sheet.left : sheet.right, at * FRAME.width, 0, FRAME.width, FRAME.height, Math.round(x) - FRAME.middle + side, FOOT - FRAME.foot - low, FRAME.width, FRAME.height);
  }

  function drawCounter() {
    if (painted) {
      c.drawImage(painted, 0, BACK - 1);
      return;
    }
    const plank = (color, y, tall) => { c.fillStyle = color; c.fillRect(0, y, WIDE, tall); };
    plank(WOOD.edge, BACK - 1, 1);
    plank(WOOD.top, BACK, FRONT - BACK);
    plank(WOOD.light, BACK, 1);
    [7, 15, 22].forEach((y) => plank(WOOD.grain, BACK + y, 1));
    plank(WOOD.light, FRONT, 2);
    plank(WOOD.edge, FRONT + 2, 1);
    plank(WOOD.front, FRONT + 3, TALL);
    c.fillStyle = WOOD.gap;
    for (let x = 11; x < WIDE; x += 22) c.fillRect(x, FRONT + 3, 1, TALL);
  }

  /** What stands in front of somebody: an empty cup, one with tea, or what's left of it. */
  function drawCup({ x, to, walks, pour }, time) {
    if (walks || to === OUT) return;
    const since = pour ? time - pour.at : Infinity;
    let at = 0;
    if (pour && since > POURS.flows) {
      if (pour.isRight && since > POURS.drinks && since < POURS.until) return; // it's in their hand
      at = pour.isRight && since >= POURS.until ? 2 : since < 1.4 ? 1 : 0;
    }
    c.drawImage(art.withTea("cup", POTS[pour?.pot ?? 0]), at * 8, 0, 8, 8, Math.round(x) - 4, CUP - 8, 8, 8);
  }

  /** The pot goes over to the cup, and back to where it stands. */
  function drawPour({ x, pour: { at, pot } }, time) {
    const since = time - at;
    const tilted = since > POURS.there && since < POURS.flows;
    const share = since < POURS.there ? ease(since / POURS.there) : 1 - ease((since - POURS.flows) / (POURS.back - POURS.flows));
    const [fromX, fromY] = [potAt(pot) - 11, POT - 17];
    const [toX, toY] = [Math.round(x) - SPOUT[0], CUP - 13 - SPOUT[1]];
    c.drawImage(art.withTea("potHand", POTS[pot]), tilted ? 20 : 0, 0, 20, 17, Math.round(fromX + (toX - fromX) * share), Math.round(fromY + (toY - fromY) * share), 20, 17);
    if (!tilted) return;
    [c.fillStyle] = TEAS[POTS[pot]];
    c.fillRect(Math.round(x), CUP - 13, 1, 8);
  }

  function drawBubble({ look, x }, icon, tea) {
    const [left, top] = [Math.round(x) - 9, FOOT - FRAME.foot + art.person({ look }).top(0) - 20];
    c.fillStyle = INK;
    c.fillRect(left + 1, top, 16, 18);
    c.fillRect(left, top + 1, 18, 16);
    c.fillStyle = PAPER;
    c.fillRect(left + 1, top + 1, 16, 16);
    c.fillRect(left + 8, top + 17, 2, 2);
    c.drawImage(art.withTea("icons", POTS[tea ?? 0], tea === undefined), icon * 12, 0, 12, 12, left + 3, top + 3, 12, 12);
  }

  function draw() {
    frame = requestAnimationFrame(draw);
    const time = now();
    step(time);
    c.drawImage(art.room, ROOM.x, ROOM.y, WIDE, TALL, 0, 0, WIDE, TALL);
    guests.forEach((guest) => drawGuest(guest, time));
    drawCounter();
    guests.forEach((guest) => drawCup(guest, time));
    const flies = still ? [] : guests.filter(({ pour }) => pour && time - pour.at < POURS.back);
    POTS.forEach((tea, pot) => {
      if (!flies.some(({ pour }) => pour.pot === pot)) c.drawImage(art.withTea("pot", tea), potAt(pot) - 11, POT - 20);
    });
    for (const guest of guests) {
      const { n, to, walks, pour } = guest;
      const since = pour ? time - pour.at : Infinity;
      if (walks || to === OUT) continue;
      if (pour?.isRight && since > POURS.drinks && since < POURS.until) drawBubble(guest, ICON.heart);
      else if (n === talks) drawBubble(guest, ICON.dots);
      else if (n === holds) drawBubble(guest, ICON.cup);
    }
    flies.forEach((guest) => drawPour(guest, time));
  }

  let isOver = false;
  Promise.all([loadSprites(), PAINTED ? load(PAINTED) : null]).then(([loaded, counter]) => {
    if (isOver) return;
    [art, painted] = [loaded, counter];
    before = now();
    draw();
  }).catch((error) => console.warn("The counter didn't load", error.message)); // what they say is on the page, so it works without

  return {
    stop() {
      isOver = true;
      cancelAnimationFrame(frame);
    },
    /**
     * @param id      another one: those who are there leave, and these come in
     * @param looks   pictures of whoever stands there, from the left, as in NEIGHBORS
     * @param talking who is speaking, or null. holding: whose cup it is, or null
     */
    show({ id, looks, talking, holding }) {
      if (id !== table) {
        table = id;
        guests = [
          ...guests.map((guest) => ({ ...guest, to: OUT })),
          ...looks.map((look, n) => ({ look, n, x: DOOR + n * 20, to: seatOf(n, looks.length), walks: true })),
        ];
      }
      [talks, holds] = [talking, holding];
    },
    /** You take a pot and fill somebody's cup. */
    pour(n, pot, isRight) {
      const guest = guests.find((one) => one.n === n && one.to !== OUT);
      if (guest) guest.pour = { at: now(), pot, isRight };
    },
  };
}
