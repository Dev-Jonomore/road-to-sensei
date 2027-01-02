// tools/exchange/motion.js: how things on the page come, go and change. Nothing jumps, everything starts from what one sees.
//
// Somebody who asked his device for less motion gets the same changes, but nothing slides: it all melts.
export const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const SOFT = "cubic-bezier(0.3, 0, 0.2, 1)", MELT = 0.18;

/** Plays `frames`. In seconds: `after` how long it starts, how long it `takes`. `stays`: as in the last frame. `slides`: only ever moves. */
export function move(element, frames, { after = 0, takes = 0.2, stays = false, slides = false } = {}) {
  if (calm.matches) {
    if (slides) return null;
    frames = frames.map(({ opacity }) => ({ opacity }));
    takes = 0.2;
  }
  return element.animate(frames, { duration: takes * 1000, delay: after * 1000, easing: SOFT, fill: stays ? "both" : "backwards" });
}

/** Melts away from however much of it there is, then `gone`. */
export function leave(element, gone, takes = MELT) {
  const { opacity } = getComputedStyle(element);
  element.getAnimations().forEach((one) => one.cancel());
  move(element, [{ opacity }, { opacity: 0 }], { takes, stays: true }).onfinish = ({ target }) => {
    gone();
    target.cancel();
  };
}

const bare = (text) => text.replace(/[\d,]+/g, "#");
/** What's in the box melts into `next`, a text or an element. With `lines`, those come one after the other from a little below. */
export function melt(box, next, lines = null) {
  const now = [...box.children].find((one) => !one.ariaHidden);
  if (typeof next === "string") {
    if (now ? now.textContent === next : !next) return;
    if (now && bare(now.textContent) === bare(next)) { // the same words with another number in them
      now.textContent = next;
      return;
    }
    next = Object.assign(document.createElement("span"), { textContent: next });
  }
  if (now) {
    now.ariaHidden = "true";
    if (lines) { // every old line goes just before the new one in its place comes
      const old = [...now.children], looks = old.map((line) => getComputedStyle(line).opacity);
      old.forEach((line, i) => {
        line.getAnimations().forEach((one) => one.cancel());
        const one = move(line, [{ opacity: looks[i] }, { opacity: 0 }], { after: 0.08 * i, takes: 0.1, stays: true });
        if (i === old.length - 1) one.onfinish = () => now.remove();
      });
    } else leave(now, () => now.remove(), 0.1);
  }
  box.append(next);
  if (lines) lines.forEach((line, i) => move(line, [{ opacity: 0, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], { after: 0.06 + 0.08 * i, takes: 0.14 }));
  else move(next, [{ opacity: 0 }, { opacity: 1 }], { after: 0.06, takes: 0.14 });
}

/** A row opens or closes, and whatever is under it moves along. */
const sliding = new Map();
export function slide(row, open) {
  const was = sliding.get(row), look = ({ height, marginTop, marginBottom, opacity }) => ({ height, marginTop, marginBottom, opacity });
  const from = was && look(getComputedStyle(row));
  was?.cancel();
  row.hidden = false;
  const shut = { height: "0px", marginTop: `-${getComputedStyle(row.parentElement).rowGap}`, marginBottom: "0px", opacity: 0 }, full = look(getComputedStyle(row));
  row.classList.add("slides");
  const one = move(row, [from ?? (open ? shut : full), open ? full : shut], { takes: 0.25, stays: true });
  sliding.set(row, one);
  one.onfinish = () => {
    sliding.delete(row);
    row.classList.remove("slides");
    row.hidden = !open;
    one.cancel();
  };
}

/** For a page whose time is moved by hand: moves everything above by so many seconds, too. */
const at = new WeakMap();
export function step(seconds) {
  for (const one of document.getAnimations()) {
    if (one.playState === "finished") continue;
    const now = (at.get(one) ?? 0) + seconds * 1000;
    at.set(one, now);
    one.pause();
    if (now >= one.effect.getComputedTiming().endTime) one.finish();
    else one.currentTime = now;
  }
}
