// src/components/Status.jsx: who you are, how far along, and your lamp.
import { amount, atStart, duration, hours, nextBeltText, oilText, outThere, rankName, rehearsalText } from "../../shared/format.js";
import { LAMP, comfortOf } from "../../shared/rules.js";
import { wordsAt } from "../../shared/weather.js";
import { titleOf } from "../../shared/skins.js";
import { clockTime, dayAndTime } from "../time.js";

/** @param known what people outside think of them, or null */
export function Standing({ name, summary: s, now, known }) {
  return (
    <section className="standing">
      <h2>{name}</h2>
      <p className="level">Level <b>{s.level}</b></p>
      <p className="rank">{atStart(rankName(titleOf(s)))}, {s.belt} belt</p>
      <p className="count">{s.isDone ? `${amount(s.into)} banked` : `${amount(s.into)} / ${amount(s.size)}`}</p>
      <progress value={s.isDone ? 1 : s.into / s.size} aria-label={`Progress to level ${s.level + 1}`} />
      {s.nextBelt && <p className="next-belt">{nextBeltText(s)}</p>}
      {known && <p className="next-belt">{known}</p>}
      {s.startsOverAt && <p className="next-belt">{rehearsalText(dayAndTime(s.startsOverAt, now))}</p>}
      {s.isDone && (
        <p className="fork">
          You&apos;ve made it to the black belt, and they call you {titleOf(s).name}. The road opens in a later update, and
          everything you earn until then still counts.
        </p>
      )}
    </section>
  );
}

/** Where it's as good as in his room, by the names from comfortOf(). */
const WHERE = {
  spring: () => "In the hot spring you meditate at full speed",
  clear: (outside) => `Under a clear sky you ${outThere(outside).does} at full speed`,
  umbrella: (outside, now) => `${outside.umbrella.by ? wordsAt(now).mine : "Warm and dry"} you ${outThere(outside).does} at full speed`,
};

export function Lamp({ summary: s, now, busy, onFill }) {
  const { oil } = s;
  const isEmpty = oil.leftMs === 0;
  const comfort = s.outside && comfortOf(s, now);
  return (
    <section className="lamp-status" aria-label="Your lamp">
      <p className={isEmpty ? "timer out" : "timer"}>{isEmpty ? "No oil left" : hours(oil.leftMs)}</p>
      <p className="detail">
        {s.outside
          ? `${isEmpty ? "" : "of oil left, for when you're back inside. "}${WHERE[comfort]?.(s.outside, now) ?? `Out here you ${outThere(s.outside).does} half as fast`}: +${amount(s.perHour)} an hour.`
          : isEmpty
            ? `You still train, but only half as fast: +${amount(s.perHour)} an hour.`
            : `of oil left, until ${clockTime(oil.until)}. With oil you train at full speed, +${amount(s.perHour)} an hour.`}
      </p>
      <div className="light">
        <button type="button" className={oil.share < 0.5 ? "primary" : "quiet"} disabled={busy || oil.refusal !== null} onClick={onFill}>
          Fill your lamp
          <small>{fillText(oil, s.nextDayAt - now)}</small>
        </button>
        <p className="flasks"><Flask share={oil.todayMs / LAMP.OIL_PER_DAY_MS} /><span>{oil.todayMs > 0 ? `${oilText(oil.todayMs)} left to pour today` : "Nothing left to pour today"}</span></p>
      </div>
    </section>
  );
}

function fillText({ refusal, fillMs, holdsMs }, untilMore) {
  if (refusal === "LAMP_FULL") return `It's full. It holds ${hours(holdsMs)}`;
  if (refusal === "NO_OIL_LEFT") return `More oil in ${duration(untilMore)}`;
  return `Pours in ${hours(fillMs)}`;
}

/** Drawn on a 9 x 14 grid, to sit with the pixel scene. */
export function Flask({ share }) {
  const rows = Math.ceil(Math.min(1, share) * 7);
  return (
    <svg viewBox="0 0 9 14" width="18" height="28" shapeRendering="crispEdges" aria-hidden="true">
      <path className="flask-glass" d="M3 1h3v3h1v1h1v8h-7v-8h1v-1h1z" />
      {rows > 0 && <path className="flask-oil" d={`M2 ${12 - rows}h5v${rows}h-5z`} />}
      <path className="flask-cork" d="M3 0h3v2h-3z" />
    </svg>
  );
}
