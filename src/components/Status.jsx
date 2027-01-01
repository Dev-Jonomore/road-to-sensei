// src/components/Status.jsx: who you are, how far along, and your lamp.
import { amount, duration, nextBeltText } from "../../shared/format.js";
import { LAMP, nextDayAt } from "../../shared/rules.js";
import { clockTime } from "../time.js";

export function Standing({ name, summary: s }) {
  return (
    <section className="standing">
      <h1>{name}</h1>
      <p className="level">Level <b>{s.level}</b></p>
      <p className="rank">{s.rank.name}, {s.belt} belt</p>
      <p className="count">{s.atFork ? `${amount(s.into)} banked` : `${amount(s.into)} / ${amount(s.size)}`}</p>
      <progress value={s.atFork ? 1 : s.into / s.size} aria-label={`Progress to level ${s.level + 1}`} />
      {s.nextBelt && <p className="next-belt">{nextBeltText(s)}</p>}
      {s.atFork && (
        <p className="fork">
          You&apos;ve reached the fork in the path: Sensei or Ronin. That choice comes in a later update, and
          everything you earn until then still counts.
        </p>
      )}
    </section>
  );
}

export function Lamp({ summary: s, now, busy, onLight }) {
  const { lamp, nextFlask, flasksLeft } = s;
  return (
    <section className="lamp-status" aria-label="Your lamp">
      {lamp ? (
        <>
          <p className="timer">{duration(lamp.burnsUntil - now)}</p>
          <p className="detail">
            of oil left, until {clockTime(lamp.burnsUntil)}. Training at +{amount(s.perHour)} an hour
            {lamp.doubled && ` (×${lamp.multiplier}, first flask of the day)`}.
          </p>
          <p className="detail">
            {now < lamp.safeUntil
              ? `It burns too strong to blow out until ${clockTime(lamp.safeUntil)}.`
              : "It's burning low, so someone can blow it out."}
          </p>
        </>
      ) : (
        <>
          <p className="timer out">Your lamp is out</p>
          <p className="detail">In the dark you train at half speed, +{amount(s.perHour)} an hour.</p>
        </>
      )}
      <div className="light">
        <button type="button" className={lamp ? "quiet" : "primary"} disabled={busy || flasksLeft === 0} onClick={onLight}>
          {lamp ? "Refill your lamp" : "Light your lamp"}
          <small>
            {flasksLeft === 0
              ? `More oil in ${duration(nextDayAt(now) - now)}`
              : `${nextFlask.name}, ${duration(nextFlask.burnMs)}${nextFlask.doubled ? `, trains ×${LAMP.FIRST_FLASK_MULTIPLIER}` : ""}`}
          </small>
        </button>
        <p className="flasks" aria-label={`${flasksLeft} of ${LAMP.FLASKS_PER_DAY} flasks of oil left today`}>
          {Array.from({ length: LAMP.FLASKS_PER_DAY }, (_, i) => <Flask key={i} full={i < flasksLeft} />)}
          <span>{flasksLeft} left today</span>
        </p>
      </div>
    </section>
  );
}

/** Drawn on a 9 x 14 grid, to sit with the pixel scene. */
function Flask({ full }) {
  return (
    <svg viewBox="0 0 9 14" width="18" height="28" shapeRendering="crispEdges" aria-hidden="true">
      <path className="flask-glass" d="M3 1h3v3h1v1h1v8h-7v-8h1v-1h1z" />
      {full && <path className="flask-oil" d="M2 6h5v6h-5z" />}
      <path className="flask-cork" d="M3 0h3v2h-3z" />
    </svg>
  );
}
