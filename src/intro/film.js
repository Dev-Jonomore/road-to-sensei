// src/intro/film.js: plays the intro. No React in here. What it says and how long each shot takes is in
// shared/story.js, what moves in README.md next to this file.
//
// There are two canvases on top of each other. Shots 1, 2, 7 and the sign are pictures. In shots 3 to 6
// the game's own scene plays underneath, and the one on top is empty or adds to it.
import { ACTIVITIES, roadOf } from "../../shared/rules.js";
import { STORY } from "../../shared/story.js";
import { createStage, viewOf } from "../scene/pixel/stage.js";
import lights0 from "./1-0.png";
import lights1 from "./1-1.png";
import lights2 from "./1-2.png";
import lights3 from "./1-3.png";
import lights4 from "./1-4.png";
import lights5 from "./1-5.png";
import lights6 from "./1-6.png";
import train from "./2-dry.png";
import trainInRain from "./2.png";
import guest from "./3-guest.png";
import arrival from "./3.png";
import training from "./4.png";
import belts from "./5.png";
import drinking from "./6.png";
import fork from "./7.png";
import sign from "./sign.png";

const { belts: BELTS } = roadOf({});

const SIZE = { width: 216, height: 205, left: 11, top: 3 }; // the pictures, and where the room starts in them
const ROOM = 194; // the square of it that always shows
const BEAT = 0.8;
const FRAME_MS = 50;

const scene = (activityId, more) => ({ activityId, word: ACTIVITIES[activityId].kanji, season: "winter", belt: "white", oil: 1, ...more });

// Per shot: `pictures` are the stills with the second each comes in, `room` is what the game's scene shows at a
// second, and `calm` are the pictures for people who don't want things to move.
const SHOTS = [
  { pictures: [[0, lights0], [4, lights1], [4.4, lights2], [4.8, lights3], [5.2, lights4], [5.6, lights5], [6, lights6]], calm: [[0, lights0], [4, lights6]] },
  { pictures: [[0, train]], calm: [[0, trainInRain]], over: rain },
  // The scene's clock starts where the cat is about to look up, 3.2 seconds in.
  { pictures: [[0, guest]], calm: [[0, arrival]], clock: 16.3, room: () => scene("meditation", { season: "summer", away: true }) },
  { calm: [[0, training]], room: (t) => scene(t < 1.6 ? "meditation" : t < 4 ? "martial_arts" : "tea_ceremony") },
  { calm: [[0, belts]], room: (t) => scene("martial_arts", { belt: BELTS[Math.min(BELTS.length - 1, Math.floor(t / BEAT))].id }) },
  // The cat drinks for two seconds and then looks at you, just before it says who gets the blame.
  { calm: [[0, drinking]], room: (t) => scene("meditation", { belt: "black", ...(t < 1.6 ? {} : { oil: 4 / 6, drained: true }) }) },
  { pictures: [[0, fork]], calm: [[0, fork]], over: kidsAndLight },
  { pictures: [[0, sign]], calm: [[0, sign]], over: flicker },
];

const DROPS = Array.from({ length: 46 }, (_, i) => ({ x: (i * 83) % 216, y: (i * 149) % 205, speed: 0.8 + ((i * 37) % 10) / 20 }));

function rain(g, t) {
  g.fillStyle = "rgba(170, 208, 255, 0.43)";
  for (const { x, y, speed } of DROPS) {
    g.fillRect(Math.floor((((x - t * 12 * speed) % SIZE.width) + SIZE.width) % SIZE.width), Math.floor((y + t * 130 * speed) % SIZE.height), 1, 5);
  }
}

const HOP = [0, 1, 2, 2, 1, 0, 0, 0]; // over one beat
const KIDS = { at: [41, 55, 69], top: 78, width: 12, height: 19, gap: 53 }; // gap: a column of bare steps between two of them
const LIGHT = { x: 197, y: 71 };

/** The light out on the water pulses once the road is open, and the kids jump when he comes home. */
function kidsAndLight(g, t, picture) {
  const [, [leaves], [returns]] = STORY[6].says;
  if (t >= returns) {
    KIDS.at.forEach((x, i) => {
      const up = HOP[Math.floor(((t - returns + i * 0.1) % BEAT) / BEAT * HOP.length)];
      if (!up) return;
      const { top, width, height, gap } = KIDS;
      g.drawImage(picture, x, top, width, height, x, top - up, width, height);
      g.drawImage(picture, gap, top + height - up, 1, up, x, top + height - up, width, up);
    });
  }
  if (t >= leaves) {
    const pulse = 0.5 - 0.5 * Math.cos(((t - leaves) / (BEAT * 2)) * 2 * Math.PI);
    for (const [reach, strength] of [[13, 0.1], [9, 0.16], [5, 0.3], [2, 0.8]]) {
      g.fillStyle = `rgba(255, 196, 104, ${(strength * Math.round(pulse * 4) / 4).toFixed(3)})`;
      for (let y = -reach; y <= reach; y += 1) {
        const half = Math.floor(Math.sqrt(reach * reach - y * y));
        g.fillRect(LIGHT.x - half, LIGHT.y + y, half * 2 + 1, 1);
      }
    }
  }
}

/** A neon sign that needs a moment. */
function flicker(g, t) {
  const on = t > 1.1 || [1, 0, 0, 1, 1, 0, 1, 0, 0, 0, 1][Math.floor(t * 10)];
  if (on) return;
  g.fillStyle = "rgba(12, 8, 20, 0.72)";
  g.fillRect(0, 0, SIZE.width, SIZE.height);
}

const isWanted = (url, still) => SHOTS.some(({ pictures = [], calm }) => (still ? calm : pictures).some(([, picture]) => picture === url));

/**
 * @param frame   the element that holds both canvases; it's sized to whole pixels of the art, inside its parent
 * @param room    the lower canvas
 * @param picture the upper one
 * @param still   true shows single pictures
 * @param onSay   called with the parts of the line that are on screen, and the number of the shot
 * @param onEnd   called once after the last shot
 * @returns {{ start(), next(), back(), seconds(), stop() }}
 */
export function createFilm({ frame, room, picture, still, onSay, onEnd }) {
  const g = picture.getContext("2d");
  const art = new Map(); // url → image
  let shot = 0;
  let t = 0;           // seconds into the shot
  let played = 0;      // seconds since the start, for the music
  let last = 0;
  let running = 0;
  let drawnAt = 0;
  let shown = "";      // what the scene was last told
  let said = "";
  let view = viewOf(SIZE.width, SIZE.height);
  let over = false;

  const stage = still ? null : createStage(room, { clock: () => (t + (SHOTS[shot].clock ?? 0)) * 1000 });

  function fit() {
    const ratio = window.devicePixelRatio || 1;
    const area = frame.parentElement;
    const zoom = Math.max(1, Math.floor((Math.min(area.clientWidth, area.clientHeight) * ratio) / ROOM));
    frame.style.width = `${Math.min(SIZE.width, Math.floor((area.clientWidth * ratio) / zoom)) * zoom / ratio}px`;
    frame.style.height = `${Math.min(SIZE.height, Math.floor((area.clientHeight * ratio) / zoom)) * zoom / ratio}px`;
    const columns = Math.ceil((frame.clientWidth * ratio) / zoom);
    const rows = Math.ceil((frame.clientHeight * ratio) / zoom);
    view = viewOf(columns, rows);
    Object.assign(picture, { width: columns, height: rows });
    Object.assign(picture.style, { width: `${(columns * zoom) / ratio}px`, height: `${(rows * zoom) / ratio}px` });
    draw();
  }

  function draw() {
    const { pictures = [], calm, room: play, over: extra } = SHOTS[shot];
    const url = (still ? calm : pictures).findLast(([from]) => t >= from)?.[1];
    const image = art.get(url);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, picture.width, picture.height);
    g.translate(-view.left - SIZE.left, -view.top - SIZE.top);
    if (image) g.drawImage(image, 0, 0);
    if (image && !still) extra?.(g, t, image);
    room.hidden = still || !play;
    if (!still && play) {
      const state = play(t);
      const key = shot + JSON.stringify(state);
      if (key !== shown) stage.set(state);
      shown = key;
    }
    const parts = STORY[shot].says.filter(([from]) => t >= from).map(([, text]) => text);
    if (shot + parts.join() !== said) {
      said = shot + parts.join();
      onSay(parts, shot);
    }
  }

  function goTo(number) {
    if (number >= SHOTS.length) {
      if (!over) onEnd();
      over = true;
      return;
    }
    shot = Math.max(0, number);
    t = 0;
    draw();
  }

  function loop(now) {
    running = requestAnimationFrame(loop);
    const passed = Math.min(0.25, (now - last) / 1000); // it waits while the page is in the background
    last = now;
    t += passed;
    played += passed;
    if (t >= STORY[shot].seconds) goTo(shot + 1);
    else if (now - drawnAt >= FRAME_MS) {
      drawnAt = now;
      draw();
    }
  }

  const observer = new ResizeObserver(fit);
  const ready = Promise.all([...new Set(SHOTS.flatMap(({ pictures = [], calm }) => [...pictures, ...calm]).map(([, url]) => url))]
    .filter((url) => isWanted(url, still)).map(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      art.set(url, image);
    }));

  return {
    /** Starts once the pictures are here. */
    async start() {
      await ready.catch(() => {}); // a picture that's missing is better than no story
      if (over) return;
      observer.observe(frame.parentElement);
      fit();
      last = performance.now();
      running = requestAnimationFrame(loop);
    },
    next: () => goTo(shot + 1),
    back: () => goTo(t > 1.5 ? shot : shot - 1),
    seconds: () => played,
    stop() {
      over = true;
      cancelAnimationFrame(running);
      observer.disconnect();
      stage?.stop();
    },
  };
}
