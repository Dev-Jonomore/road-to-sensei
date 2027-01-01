// src/time.js: times as the reader's own device writes them.
import { DAY } from "../shared/rules.js";

/** 7:40 PM */
export const clockTime = (ms) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** 7:40 PM if that's today, Mon, 7:40 PM within the week, and Jan 12, 7:40 PM after that. */
export function dayAndTime(ms, now) {
  const date = new Date(ms);
  if (date.toDateString() === new Date(now).toDateString()) return clockTime(ms);
  const day = date.toLocaleDateString([], ms - now < 6 * DAY ? { weekday: "short" } : { month: "short", day: "numeric" });
  return `${day}, ${clockTime(ms)}`;
}
