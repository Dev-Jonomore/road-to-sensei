// shared/weather.js: what it does outside, one weather a day and the same for everybody.
//
// Only the day in Japan decides, like the season in rules.js. Nothing is stored and nothing is sent: whoever asks for the
// same day gets the same answer, here and on the server. Change a share and all the days after it are new ones.
import { seasonAt } from "./rules.js";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** How many days out of a hundred. One day there's a "sun" in the summer, until then it stays night. */
const SHARES = {
  winter: { snow: 64, clear: 26, rain: 10 },
  spring: { rain: 55, clear: 45 },
  june: { rain: 80, clear: 20 }, // the rainy season
  summer: { rain: 35, clear: 65 },
  autumn: { rain: 50, clear: 50 },
};
const IN_A_ROW = 4; // nobody gets the same for longer than that
const LATEST_RAIN = 24; // a month that was dry until this day gets some now, or the umbrellas are for nothing

/** The first days are written down: it rained when the street opened, and then came the snow. */
const FIRST = Date.UTC(2027, 0, 1) / DAY;
const days = ["rain", "snow", "snow", "snow"]; // from FIRST on, as far as somebody has asked

/** The same number between 0 and 1 for the same day. */
function dice(day) {
  let n = Math.imul(day ^ 0x5bd1e995, 0x9e3779b1);
  n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
}

function decide(day) {
  const date = new Date(day * DAY); // a whole day, so this is the date in Japan
  const month = date.getUTCMonth();
  if (date.getUTCDate() === LATEST_RAIN && !days.slice(1 - LATEST_RAIN).includes("rain")) return "rain";
  const shares = { ...SHARES[month === 5 ? "june" : seasonAt(day * DAY)] };
  const last = days.slice(-IN_A_ROW);
  if (last.every((kind) => kind === last[0])) delete shares[last[0]];
  let left = dice(day) * Object.values(shares).reduce((sum, share) => sum + share, 0);
  for (const [kind, share] of Object.entries(shares)) {
    left -= share;
    if (left < 0) return kind;
  }
  return "rain";
}

/** "rain", "snow" or "clear", for as long as it's that day in Japan. */
export function weatherAt(now) {
  const day = Math.floor((now + 9 * HOUR) / DAY);
  if (day < FIRST) return "rain";
  while (days.length <= day - FIRST) days.push(decide(FIRST + days.length));
  return days[day - FIRST];
}
