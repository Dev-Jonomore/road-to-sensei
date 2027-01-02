// src/scene/pixel/stage.js: draws the dojo in pixels. No React in here.
//
// Everything is drawn on a small canvas where one unit is one pixel of the art, and the browser
// enlarges that canvas by a whole number. So nothing in here may be drawn at half a pixel.
// World coordinates: x 0 to 193 is the room itself (the lamp ends at 188), y 0 is the top of the
// wall, the mat starts at 145. Left, right and below there is spare wall and mat for other shapes
// of screen.
import catUrl from "./cat.png";
import drinksUrl from "./cat_drinks.png";
import glassUrl from "./glass.png";
import lampUrl from "./lamp.png";
import roomUrl from "./room.png";
import tuxUrl from "./tux.png";
import { BELTS } from "./belts.js";
import { HEROES } from "./heroes.js";
import { PAPER, brush } from "./scroll.js";
import { SKINS, dye } from "./street/sprites.js";

const FRAME_MS = 100; // ten pictures a second are plenty for pixel art, and kind to a page left open all night
const MELT_MS = 250; // how long the old picture melts into the new one when somebody else sits down
const ROOM = { x: -85, width: 364, height: 274, ceiling: "#1d0f22" };
const WINDOW = { x: 44, y: 14, size: 105 };
const BEACON = { x: 125, y: 40, width: 2, height: 3, off: "#15143f" };
const HERO = { width: 132, height: 136, middle: 46, floor: 178 };
const CAT = { width: 36, height: 44, floor: 173 };
const TUX = { width: 47, height: 25, x: 162, floor: 196 }; // in front of the lamp, and low enough to leave its panes free
const DRINKS = { width: 46, height: 44 }; // the cat with a straw in the lamp: three frames, wider, so that the straw gets there
const LAMP = { width: 22, height: 38, floor: 166 };
const PILE = { width: 17, height: 9, floor: 190 }; // notes on the mat, between the cushion and Tux
const PANES = [[3, 3, 7, 9], [12, 3, 7, 9], [3, 14, 7, 8], [12, 14, 7, 8], [3, 24, 7, 9], [12, 24, 7, 9]]; // in the order they go dark

// Frames of hero.png and of everybody else's sheet.
const [TEA, SIP, CALM, ASLEEP, RAISED, CUT, LOW] = [0, 1, 2, 3, 4, 5, 6];
// Frames of cat.png. The third one blows, from when the lamp could go out.
const [WATCHES_LAMP, WATCHES_YOU, , CURLED_UP] = [0, 1, 2, 3];
// Frames of tux.png.
const [JUDGES, SIDE_EYE, SLEEPS, SHOCKED] = [0, 1, 2, 3];
const SIP_MS = 2000; // how long the cat drinks; the oil goes down while it does
const INNOCENT_MS = 4000; // and how long it looks at you afterwards, as if nothing had happened
const GRUDGE_MS = 60000; // how long Tux judges everybody after that, longer than it takes to read the note about it

const SEASONS = {
  winter: { rain: 0, drift: 42, color: "#eef3ff", fall: 6, sway: 3 },
  spring: { rain: 9, drift: 14, color: "#ffc2d6", fall: 7, sway: 5 },
  summer: { rain: 34, drift: 0 },
  autumn: { rain: 14, drift: 11, color: "#ff9a5c", fall: 8, sway: 6 },
};

const wrap = (value, size) => ((value % size) + size) % size;
const layer = (width, height) => Object.assign(document.createElement("canvas"), { width, height });

function load(url) {
  const image = new Image();
  image.src = url;
  return image.decode().then(() => image);
}

/** Which part of the world a picture of this size shows. */
export function viewOf(columns, rows) {
  const left = Math.round(97 - columns / 2);
  return {
    left: left + Math.min(16, Math.max(0, 192 - left - columns)),
    top: rows > 194 ? -Math.min(14, Math.round((rows - 194) * 0.3)) : 186 - rows,
    width: columns,
    height: rows,
  };
}

// Where things stand in a picture that shows this part of the world. On a narrow screen they move closer together.
const lampX = ({ left, width }) => Math.min(166, left + width - LAMP.width - 4);
const catX = (view) => lampX(view) - CAT.width + 3;
const tuxX = ({ left, width }) => Math.min(TUX.x, left + width - TUX.width);
const tuxFloor = ({ top, height }) => Math.min(TUX.floor, top + height - 1);
const pileX = (view) => tuxX(view) - PILE.width - 3;
const pileFloor = ({ top, height }) => Math.min(PILE.floor, top + height - 6);

/** What can be tapped in the picture: { name: [x, y, width, height] } in world coordinates. */
const thingsIn = (view) => ({
  window: [WINDOW.x + 4, WINDOW.y, WINDOW.size - 8, 48],
  scroll: [PAPER.x - 2, PAPER.y - 4, PAPER.width + 4, PAPER.height + 8],
  you: [64, 62, 60, 118],
  cat: [catX(view) + 6, CAT.floor - 38, 26, 38],
  lamp: [lampX(view) - 2, LAMP.floor - LAMP.height - 2, LAMP.width + 4, LAMP.height + 4],
  tux: [tuxX(view), tuxFloor(view) - TUX.height, TUX.width, TUX.height],
  notes: [pileX(view) - 3, pileFloor(view) - PILE.height - 4, PILE.width + 6, PILE.height + 7],
});

/**
 * @param canvas the visible canvas; its parent decides the size
 * @param still  true draws single pictures instead of moving ones
 * @param clock  () => milliseconds, for the intro, which decides for itself what time it is
 * @param soft   true lets another activity, belt or word on the scroll melt in too, not only another skin
 * @param onLayout hears { name: [x, y, width, height] } in CSS pixels of the canvas, for everything in the picture that
 *   can be tapped, whenever its size changes
 * @returns { set(state), pet(), draw(), stop() }. draw() is for whoever moves the clock by hand.
 *   state: { activityId, word, season, belt, skin, jacket, oil, notes, drained, asleep, away }, where word is what the scroll says and oil is the share left in the lamp from 1 to 0. At 0 the light is small, but it is on.
 *   drained goes with a new, lower oil: somebody took some, and the cat is seen doing it. asleep is for when everything
 *   on the list is done. notes is how many lie in front of the lamp. away leaves out the student and Tux.
 *   skin is who sits there, a name from HEROES, the student if it's missing. jacket is three colors, light, middle and
 *   dark, and the skin's own if it's missing. The student always keeps his
 */
export function createStage(canvas, { still = false, clock = () => performance.now(), soft = false, onLayout } = {}) {
  const g = canvas.getContext("2d");
  const weather = layer(WINDOW.size, WINDOW.size);
  let art = null;
  let state = { activityId: "", season: "winter", belt: "white", oil: 0 };
  let view = { left: 0, top: 0, width: 1, height: 1 };
  let sip = null; // { from, oil } since the cat drank from the lamp, oil is what was in it before
  let grudgeUntil = 0;
  const sheets = new Map(); // skin → its sheet on the way; only of those who sat here
  let worn = null; // { skin, sheet } of who sits there. Somebody new only takes over once their sheet is here
  let hero = null; // { look, lit, dark }: that sheet in the colors of `look`
  let melt = null; // { from, picture } while an old picture melts into the new one
  let scroll = { word: "", ink: null }; // the old word stays up until the new one is brushed
  let stopped = false;
  let frame = 0;
  let drawnAt = 0;

  // ---- size ----------------------------------------------------------------

  function fit() {
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.parentElement.clientWidth * ratio;
    const height = canvas.parentElement.clientHeight * ratio;
    if (!width || !height) return;
    melt = null;
    // The whole number that shows closest to the full height of the room, without losing the
    // student or the lamp on a narrow screen.
    let zoom = Math.max(1, Math.floor(Math.min(height / 145, width / 126)));
    while (zoom > 1 && Math.abs(height / (zoom - 1) - 197) < Math.abs(height / zoom - 197)) zoom -= 1;
    const columns = Math.ceil(width / zoom);
    const rows = Math.ceil(height / zoom);
    Object.assign(canvas, { width: columns, height: rows });
    Object.assign(canvas.style, { width: `${(columns * zoom) / ratio}px`, height: `${(rows * zoom) / ratio}px` });
    view = viewOf(columns, rows);
    draw(clock());
    const scale = zoom / ratio;
    onLayout?.(Object.fromEntries(Object.entries(thingsIn(view)).map(([name, [x, y, wide, tall]]) =>
      [name, [(x - view.left) * scale, (y - view.top) * scale, wide * scale, tall * scale]])));
  }

  // ---- colours -------------------------------------------------------------

  /** The same sprites away from the lamp: cooler, darker, and without its warm edge. Cats' eyes stay, and so do
   *  `lights`, colors that shine by themselves. */
  function unlit(image, eyes = false, lights = []) {
    const copy = layer(image.width, image.height);
    const c = copy.getContext("2d", { willReadFrequently: true });
    c.drawImage(image, 0, 0);
    const pixels = c.getImageData(0, 0, copy.width, copy.height);
    const d = pixels.data;
    const solid = Array.from({ length: d.length / 4 }, (_, k) => d[k * 4 + 3] > 0);
    const row = copy.width;
    const shining = new Set(lights.map((hex) => parseInt(hex.slice(1), 16)));
    for (let i = 0; i < d.length; i += 4) {
      const k = i / 4;
      if (shining.has((d[i] << 16) | (d[i + 1] << 8) | d[i + 2])) continue;
      const warm = d[i] > 195 && d[i + 1] > d[i] * 0.6 && d[i + 2] < 92;
      const atEdge = [1, -1, 2, row, -row].some((step) => !solid[k + step]);
      if (warm && eyes && !atEdge) continue;
      const [red, green, blue] = warm && atEdge ? [34, 28, 52] : [d[i] * 0.56 + 4, d[i + 1] * 0.6 + 6, d[i + 2] * 0.76 + 14];
      d[i] = red;
      d[i + 1] = green;
      d[i + 2] = blue;
    }
    c.putImageData(pixels, 0, 0);
    return copy;
  }

  /** The sheets have the belt in three shades of pure magenta and the jacket in pure cyan. Here they become the real ones. */
  function dress() {
    if (hero && worn.skin !== wanted()) return; // the new belt and jacket are for whoever is on their way
    const { skin, sheet } = worn;
    const { dyed = true, lights, blink } = HEROES[skin];
    const jacket = dyed ? state.jacket ?? SKINS[skin] : null;
    const look = [skin, state.belt, jacket].join();
    if (hero?.look === look) return;
    const lit = dye(sheet, BELTS[state.belt] ?? BELTS.white, jacket);
    if (blink) {
      const c = lit.getContext("2d");
      c.fillStyle = blink.off; // drawHero() puts the light back
      for (const [x, y] of blink.cells) c.fillRect(blink.at * HERO.width + x, y, 1, 1);
    }
    hero = { look, lit, dark: unlit(lit, false, lights) };
  }

  const wanted = () => (Object.hasOwn(HEROES, state.skin ?? "") ? state.skin : "student");

  /** Gets somebody's sheet and lets them sit down, unless it's somebody else's turn by then. */
  async function seat(skin, anyway = false) {
    if (worn?.skin === skin) return;
    if (!sheets.has(skin)) sheets.set(skin, load(HEROES[skin].url));
    try {
      const sheet = await sheets.get(skin);
      if (stopped || (skin !== wanted() && !anyway) || worn?.skin === skin) return;
      meltFromHere();
      worn = { skin, sheet };
      if (still) draw(clock());
    } catch {
      sheets.delete(skin); // whoever sits there stays, and the next set() tries again
    }
  }

  /** What is on the canvas now melts into whatever is drawn next. */
  function meltFromHere() {
    if (still || !worn || !art) return;
    const picture = layer(canvas.width, canvas.height);
    picture.getContext("2d").drawImage(canvas, 0, 0);
    melt = { from: clock(), picture };
  }

  const glows = new Map();
  /** The lamp's light on wall and mat, in steps, as it is drawn in pixel art. */
  function glow(strength) {
    const key = Math.round(strength * 12);
    if (!glows.has(key)) {
      const reach = 30 + (key / 12) * 21;
      const power = 0.5 + (key / 12) * 0.5;
      const image = layer(107, 107);
      const c = image.getContext("2d");
      const pixels = c.createImageData(107, 107);
      for (let y = 0; y < 107; y += 1) {
        for (let x = 0; x < 107; x += 1) {
          const far = Math.hypot(x - 53, y - 53) / reach;
          const step = [[0.42, 1], [0.58, 0.8], [0.73, 0.54], [0.86, 0.3], [1, 0.15]].find(([edge]) => far < edge)?.[1] ?? 0;
          const [red, green] = y < 49 ? [142, 78] : [112, 54]; // wall above, mat below
          pixels.data.set([red * step * power, green * step * power, y < 49 ? 2 : 0, step ? 255 : 0], (y * 107 + x) * 4);
        }
      }
      c.putImageData(pixels, 0, 0);
      glows.set(key, image);
    }
    return glows.get(key);
  }

  // ---- parts of the picture --------------------------------------------------

  const grains = Array.from({ length: 48 }, () => ({
    x: Math.random() * WINDOW.size, y: Math.random() * WINDOW.size, phase: Math.random() * 6.3, speed: 0.7 + Math.random() * 0.7,
  }));

  function drawWeather(seconds) {
    const { rain, drift, color, fall, sway } = SEASONS[state.season] ?? SEASONS.winter;
    const c = weather.getContext("2d");
    c.globalCompositeOperation = "source-over";
    c.clearRect(0, 0, WINDOW.size, WINDOW.size);
    c.fillStyle = "rgba(170, 200, 255, 0.55)";
    for (const { x, y, speed } of grains.slice(0, rain)) {
      c.fillRect(Math.floor(wrap(x - seconds * 9 * speed, WINDOW.size)), Math.floor(wrap(y + seconds * 75 * speed, WINDOW.size)), 1, 4);
    }
    c.fillStyle = color;
    grains.slice(0, drift).forEach(({ x, y, phase, speed }, i) => {
      const size = i % 5 === 0 ? 2 : 1;
      c.fillRect(
        Math.floor(wrap(x + Math.sin(seconds * speed * 0.8 + phase) * sway, WINDOW.size)),
        Math.floor(wrap(y + seconds * fall * speed, WINDOW.size)), size, size,
      );
    });
    c.globalCompositeOperation = "destination-in";
    c.drawImage(art.glass, ROOM.x - WINDOW.x, -WINDOW.y);
    g.drawImage(weather, WINDOW.x, WINDOW.y);
  }

  function drawLamp(x, oil, warmth, seconds) {
    const y = LAMP.floor - LAMP.height;
    g.drawImage(art.lamp, LAMP.width, 0, LAMP.width, LAMP.height, x, y, LAMP.width, LAMP.height);
    g.globalAlpha = warmth;
    g.drawImage(art.lamp, 0, 0, LAMP.width, LAMP.height, x, y, LAMP.width, LAMP.height);
    PANES.forEach(([px, py, width, height], i) => {
      // Each pane is a sixth of the oil. The upper ones go dark first.
      const full = Math.min(1, Math.max(0, oil * PANES.length - (PANES.length - 1 - i)));
      g.globalAlpha = 1 - Math.ceil(full * 4) / 4;
      g.drawImage(art.lamp, LAMP.width + px, py, width, height, x + px, y + py, width, height);
    });
    g.globalAlpha = 1;
    if (oil > 0) return;
    // Nothing left but the wick: a small flame behind the bar between the lowest two panes.
    const tall = wrap(seconds, 1.3) > 1 ? 3 : 4;
    for (const [dx, width, color, more] of [[7, 3, "#a8561f", 1], [12, 3, "#a8561f", 1], [8, 2, "#ffd877", 0], [12, 2, "#ffd877", 0]]) {
      g.fillStyle = color;
      g.fillRect(x + dx, y + 33 - tall - more, width, tall + more);
    }
  }

  /** Draws a sprite from its two sheets, as warm as the lamp is. `waist` splits it for breathing. */
  function drawSprite(sheets, at, size, x, y, warmth, waist = 0, sink = 0) {
    for (const [sheet, alpha] of [[sheets.dark, 1], [sheets.lit, warmth]]) {
      g.globalAlpha = alpha;
      const from = at * size.width;
      g.drawImage(sheet, from, waist, size.width, size.height - waist, x, y + waist, size.width, size.height - waist);
      if (waist) g.drawImage(sheet, from, 0, size.width, waist, x, y + sink, size.width, waist);
    }
    g.globalAlpha = 1;
  }

  const breath = (seconds, every) => (wrap(seconds, every) > every * 0.55 ? 1 : 0);

  function heroPose(seconds) {
    if (state.asleep) return { at: ASLEEP, sink: breath(seconds, 6), x: 92 };
    if (state.activityId === "martial_arts") {
      const t = wrap(seconds, 6.2);
      if (t < 2.4) return { at: RAISED, sink: breath(t, 2.4), x: 80 };
      if (t < 3.1) return { at: CUT, x: 80, swoosh: t < 2.6 };
      if (t < 5.4) return { at: LOW, sink: breath(t - 3.1, 2.3), x: 80 };
      return { at: RAISED, x: 80 };
    }
    if (state.activityId === "tea_ceremony") {
      const sipping = wrap(seconds, 13) > 10.4;
      return { at: sipping ? SIP : TEA, sink: breath(seconds, 4), x: 92, steam: !sipping };
    }
    return { at: CALM, sink: breath(seconds, 5.4), x: 92 };
  }

  function drawHero(seconds, warmth) {
    const pose = heroPose(seconds);
    const { waist, steam, snore, swoosh, blink } = HEROES[worn.skin];
    const x = pose.x - HERO.middle;
    const y = HERO.floor - HERO.height;
    drawSprite(hero, pose.at, HERO, x, y, warmth, waist[pose.at] ?? 0, pose.sink);
    if (blink?.at === pose.at) {
      // Comes and goes slowly, in steps.
      g.globalAlpha = Math.round(4 * (0.5 - 0.5 * Math.cos((seconds / 4.5) * 2 * Math.PI))) / 4;
      for (const [cx, cy] of blink.cells) g.drawImage(worn.sheet, pose.at * HERO.width + cx, cy, 1, 1, x + cx, y + cy + pose.sink, 1, 1);
      g.globalAlpha = 1;
    }
    if (pose.swoosh) {
      // The way the weapon just came: from behind his head, over it, down to the front.
      for (let dy = -74; dy < -12; dy += 1) {
        for (let dx = -40; dx < 74; dx += 1) {
          const far = Math.hypot(dx, dy);
          const share = (Math.atan2(dy, dx) + 2) / (swoosh + 2);
          if (share < 0 || share > 1 || far > 72 || far < 71 - share * 8) continue;
          g.fillStyle = `rgba(235, 248, 255, ${[0.16, 0.32, 0.5, 0.68][Math.min(3, Math.floor(share * 4))]})`;
          g.fillRect(x + 52 + dx, y + 76 + dy, 1, 1);
        }
      }
    }
    if (pose.steam) {
      for (let i = 0; i < 4; i += 1) {
        const t = wrap(seconds / 3.2 + i / 4, 1);
        g.fillStyle = `rgba(236, 240, 244, ${(0.85 * (1 - t)).toFixed(2)})`;
        g.fillRect(x + steam[0] + Math.round(Math.sin(t * 7 + i * 2) * 1.6 + t * 5), y + steam[1] - Math.round(t * 18), 2 - Math.round(t), 2);
      }
    }
    if (pose.at === ASLEEP) {
      for (let i = 0; i < 2; i += 1) {
        const t = wrap(seconds / 4.5 + i / 2, 1);
        const size = 3 + Math.round(t * 2);
        const zx = x + snore[0] + Math.round(t * 10 + Math.sin(t * 9) * 1.5);
        const zy = y + snore[1] - Math.round(t * 20);
        g.fillStyle = `rgba(190, 205, 245, ${(t < 0.1 ? t * 8 : 0.9 * (1 - t)).toFixed(2)})`;
        g.fillRect(zx, zy, size, 1);
        g.fillRect(zx, zy + size - 1, size, 1);
        for (let k = 1; k < size - 1; k += 1) g.fillRect(zx + size - 1 - k, zy + k, 1, 1);
      }
    }
  }

  const isSipping = (ms) => sip !== null && ms - sip.from < SIP_MS;

  /** What the lamp shows: while the cat drinks, the oil goes down from what was there to what is left. */
  function oilAt(ms) {
    if (!isSipping(ms)) return state.oil;
    const gone = Math.min(1, Math.max(0, (ms - sip.from - 400) / (SIP_MS - 800)));
    return sip.oil + (state.oil - sip.oil) * gone;
  }

  function drawCat(x, seconds, ms, warmth) {
    const y = CAT.floor - CAT.height;
    if (isSipping(ms)) drawSprite(art.drinks, Math.floor(ms / 130) % 3, DRINKS, x, y, warmth);
    else drawSprite(art.cats, catFrame(seconds), CAT, x, y, warmth, 24, breath(seconds + 1, 4.4));
  }

  function catFrame(seconds) {
    if (sip || state.oil === 0) return WATCHES_YOU; // it has no idea what happened to your oil
    if (wrap(seconds + 50, 150) > 110) return CURLED_UP;
    return wrap(seconds, 23) > 19.5 ? WATCHES_YOU : WATCHES_LAMP;
  }

  function tuxFrame(seconds, ms) {
    if (isSipping(ms)) return SHOCKED;
    if (still || ms < grudgeUntil) return JUDGES;
    const t = wrap(seconds, 41);
    if (t < 29) return SLEEPS;
    return t > 34 && t < 37.5 ? SIDE_EYE : JUDGES;
  }

  function drawTux(seconds, ms, warmth) {
    // On a narrow screen he moves over with the lamp, on a low one he moves up.
    drawSprite(art.tux, tuxFrame(seconds, ms), TUX, tuxX(view), tuxFloor(view) - TUX.height, warmth, 17, breath(seconds + 2, 5));
  }

  /** Up to three slips of paper, each a bit crooked on the one before. */
  function drawPile(warmth) {
    const light = (bright, dim) => (warmth > 0.6 ? bright : dim);
    for (let i = 0; i < Math.min(3, state.notes ?? 0); i += 1) {
      const [x, y] = [pileX(view) + [0, 3, 1][i], pileFloor(view) - 5 - i * 2];
      g.fillStyle = "#1c1124";
      g.fillRect(x - 1, y, 16, 6);
      g.fillRect(x, y - 1, 14, 8);
      g.fillStyle = light("#d8c6a5", "#8f8290");
      g.fillRect(x, y, 14, 6);
      g.fillStyle = light("#f1e6d0", "#aca0ab");
      g.fillRect(x, y, 14, 5);
      g.fillStyle = light("#9b8a78", "#6f6478");
      g.fillRect(x + 2, y + 1, 9, 1);
      g.fillRect(x + 2, y + 3, i === 1 ? 5 : 7, 1);
    }
  }

  // ---- one picture -----------------------------------------------------------

  function draw(ms) {
    if (!art || !worn) return;
    dress();
    if (sip && ms - sip.from > SIP_MS + INNOCENT_MS) sip = null;
    const seconds = still ? 1 : ms / 1000;
    const oil = oilAt(ms);
    const flicker = still ? 0 : [0, 0.03, 0, 0.05, 0.02][Math.floor(seconds * 5) % 5];
    const warmth = Math.min(1, 0.45 + oil * 0.7) - flicker;
    const x = lampX(view);

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = ROOM.ceiling;
    g.fillRect(0, 0, view.width, view.height);
    g.translate(-view.left, -view.top);
    // On very wide or very tall screens the last column or row of the room simply goes on.
    const right = ROOM.x + ROOM.width;
    if (view.left < ROOM.x) g.drawImage(art.room, 0, 0, 1, ROOM.height, view.left, 0, ROOM.x - view.left, ROOM.height);
    if (view.left + view.width > right) g.drawImage(art.room, ROOM.width - 1, 0, 1, ROOM.height, right, 0, view.left + view.width - right, ROOM.height);
    if (view.top + view.height > ROOM.height) g.drawImage(art.room, 0, ROOM.height - 20, ROOM.width, 20, ROOM.x, ROOM.height, ROOM.width, view.top + view.height - ROOM.height);
    g.drawImage(art.room, ROOM.x, 0);
    if (scroll.ink) g.drawImage(scroll.ink, PAPER.x, PAPER.y);
    if (wrap(seconds, 3) > 1.5) {
      g.fillStyle = BEACON.off;
      g.fillRect(BEACON.x, BEACON.y, BEACON.width, BEACON.height);
    }
    drawWeather(seconds);
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 1 - flicker * 2;
    g.drawImage(glow(Math.min(1, 0.15 + oil)), x + LAMP.width / 2 - 53, LAMP.floor - 17 - 53);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    drawLamp(x, oil, warmth, seconds);
    drawCat(catX(view), seconds, ms, warmth);
    if (!state.away) {
      drawHero(seconds, warmth);
      drawPile(warmth);
      drawTux(seconds, ms, warmth);
    }
    if (!melt) return;
    const left = 1 - (ms - melt.from) / MELT_MS;
    if (left <= 0) {
      melt = null;
      return;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = Math.min(1, left);
    g.drawImage(melt.picture, 0, 0);
    g.globalAlpha = 1;
  }

  function write(word) {
    scroll = { ...scroll, word };
    brush(word).then((ink) => {
      if (stopped || scroll.word !== word) return;
      if (soft && scroll.ink) meltFromHere();
      scroll = { word, ink };
      if (still) draw(clock());
    });
  }

  function loop(ms) {
    if (stopped) return;
    if (melt || ms - drawnAt >= FRAME_MS) {
      drawnAt = ms;
      draw(clock());
    }
    frame = requestAnimationFrame(loop);
  }

  const observer = new ResizeObserver(fit);
  /** Whoever made this stage says right after that who sits there, so this waits a moment. If their sheet never comes, the student does. */
  async function seatFirst() {
    await null;
    await seat(wanted());
    if (!worn) await seat(wanted()); // somebody else was picked meanwhile
    if (!worn) await seat("student", true);
  }

  Promise.all([...[roomUrl, glassUrl, lampUrl, catUrl, drinksUrl, tuxUrl].map(load), seatFirst()]).then(([room, glass, lamp, cat, drinks, tux]) => {
    if (stopped) return;
    const both = (image) => ({ lit: image, dark: unlit(image, true) });
    art = { room, glass, lamp, cats: both(cat), drinks: both(drinks), tux: both(tux) };
    observer.observe(canvas.parentElement);
    fit();
    if (!still) frame = requestAnimationFrame(loop);
  });

  return {
    set(next) {
      // Somebody took oil while the page was open. In the picture there is only one suspect.
      if (!still && art && next.drained) {
        sip = { from: clock(), oil: state.oil };
        grudgeUntil = sip.from + GRUDGE_MS;
      }
      if (soft && ["activityId", "belt", "asleep", "away"].some((key) => next[key] !== state[key])) meltFromHere();
      if (String(next.jacket) !== String(state.jacket)) meltFromHere();
      state = next;
      seat(wanted());
      if (next.word && next.word !== scroll.word) write(next.word);
      if (still) draw(clock());
    },
    /** Tux wakes up and has a look at whoever did that. */
    pet() { grudgeUntil = Math.max(grudgeUntil, clock() + 3500); },
    draw() { draw(clock()); },
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
    },
  };
}
