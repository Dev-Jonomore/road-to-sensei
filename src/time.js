// src/time.js: times as the reader's own device writes them.
import { DAY } from "../shared/rules.js";

/** 7:40 PM */
export const clockTime = (ms) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** today, tomorrow, Friday within the week, and Jan 12 after that. */
export function dayText(ms, now) {
  const days = Math.round((new Date(ms).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return new Date(ms).toLocaleDateString([], days > 1 && days < 7 ? { weekday: "long" } : { month: "short", day: "numeric" });
}

/** 7:40 PM if that's today, Mon, 7:40 PM within the week, and Jan 12, 7:40 PM after that. */
export function dayAndTime(ms, now) {
  const date = new Date(ms);
  if (date.toDateString() === new Date(now).toDateString()) return clockTime(ms);
  const day = date.toLocaleDateString([], ms - now < 6 * DAY ? { weekday: "short" } : { month: "short", day: "numeric" });
  return `${day}, ${clockTime(ms)}`;
}
