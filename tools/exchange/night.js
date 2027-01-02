// tools/exchange/night.js: what a handful of made-up players did last night, and how one would tell it.
// On the page this stands in for the real game, where the server counts { active, hours, drains, pours, ... } one day.
const BIG = { // nights to remember. Most are ordinary
  cats: { drains: [10, 13], pours: [0, 1] },
  kind: { pours: [8, 10], drains: [0, 1], fullLamps: [5, 5] },
  wedding: { guests: [520, 640] },
  rain: { guests: [40, 90] },
  signposts: { badQuests: [7, 9] },
  lucky: { badQuests: [0, 0] },
  asleep: { hours: [48, 60] },
};
const USUAL = { hours: [88, 108], drains: [2, 5], pours: [1, 3], fullLamps: [2, 4], guests: [190, 290], badQuests: [1, 3] };
const LATER = ["cats", "cats", "kind", "kind", "wedding", "wedding", "rain", "signposts", "signposts", "lucky", "asleep"];

/** 31 nights. The first one with all the cats comes early, and a new version two or three times. */
export function planNights(rng) {
  const between = ([low, high]) => low + Math.floor(rng() * (high - low + 1));
  const big = { [2 + Math.floor(rng() * 2)]: "cats" }, versions = new Set(), count = 2 + Math.floor(rng() * 2);
  for (const name of LATER) {
    let day = 0;
    while (day === 0 || big[day]) day = 5 + Math.floor(rng() * 25);
    big[day] = name;
  }
  while (versions.size < count) versions.add(4 + Math.floor((versions.size + rng()) * (24 / count)));
  return Array.from({ length: 31 }, (_, day) => {
    const ranges = Object.entries({ ...USUAL, ...BIG[big[day]] });
    return { active: 5, newVersion: versions.has(day), ...Object.fromEntries(ranges.map(([fact, range]) => [fact, between(range)])) };
  });
}

const some = (n, one, many) => (n === 0 ? `no ${many}` : n === 1 ? `one ${one}` : `${n} ${many}`);
const lamps = (n) => some(n, "lamp", "lamps"), radishes = (n) => some(n, "radish", "radishes");
const TELL = {
  rice: {
    up: (f) => `everybody trained late, ${f.hours} hours.`,
    down: (f) => `half the town slept in. only ${f.hours} hours trained.`,
  },
  oil: {
    up: (f) => (f.drains > 8 ? `all the cats were out. ${lamps(f.drains)} drained!` : `the kid sent its cat out. ${lamps(f.drains)} drained.`),
    down: (f) => (f.pours > 6 ? `grandma filled up ${lamps(f.pours)}.` : `a quiet night. only ${lamps(f.drains)} drained.`),
  },
  tea: {
    up: (f) => `the cook had ${f.guests} guests.`,
    down: (f) => `the cook had only ${f.guests} guests.`,
  },
  radishes: {
    up: (f) => (f.badQuests === 0 ? "every quest went well, nobody brought any." : `only ${radishes(f.badQuests)} came home.`),
    down: (f) => (f.badQuests > 5 ? `somebody turned the signposts. ${radishes(f.badQuests)} came home.` : `the robot got lost. ${radishes(f.badQuests)} came home.`),
  },
  anthropurr: { up: () => "a new version went live last night.", down: () => "a new version, but who's still surprised?" },
};

/** The three goods that moved the most, each with its reason, or with the truth: it's still from the other day. */
export function tell(before, after, facts) {
  return after.listed.map((id) => {
    const { close, open } = after.goods[id].candle, by = close / open - 1, up = by >= 0;
    const [push] = after.goods[id].pushes, pushed = push.up + push.down;
    const because = pushed > 0 === up && Math.abs(pushed) * 0.6 > Math.abs(by) * 0.3;
    const text = id === "sardines" ? (Math.abs(by) > 0.05 ? "the fishmonger won't say why." : "fish is fish.")
      : because ? TELL[id][up ? "up" : "down"](facts) : `still on its way ${up ? "up" : "down"}.`;
    return { id, up, by, text };
  }).sort((a, b) => (b.id === "anthropurr") - (a.id === "anthropurr") || Math.abs(b.by) - Math.abs(a.by)).slice(0, 3);
}
