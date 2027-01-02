// src/components/Drift.jsx: something you've put on your mind goes by while your student meditates, every few minutes.
import { MINUTE } from "../../shared/rules.js";
import { dayText } from "../time.js";

const EVERY_MS = 3 * MINUTE, STAYS_MS = 40_000; // as long as its animation in styles.css

/** @param thought from thoughtAt() in shared/mind.js, or null */
export function Drift({ thought, now }) {
  if (!thought || now % EVERY_MS > STAYS_MS) return null;
  return (
    <p key={Math.floor(now / EVERY_MS)} className="drift">
      {thought.text}
      {thought.until !== null && <small>{dayText(thought.until, now)}</small>}
    </p>
  );
}
