// src/components/Status.jsx: who you are, how far along, and the incense.
import { amount, duration } from "../../shared/format.js";
import { INCENSE, nextDayAt } from "../../shared/rules.js";
import { clockTime } from "../time.js";

export function Standing({ name, summary: s }) {
  return (
    <section className="standing">
      <h1>{name}</h1>
      <p className="level">Level <b>{s.level}</b></p>
      <p className="rank">{s.rank.name}</p>
      <p className="count">{s.atFork ? `${amount(s.into)} banked` : `${amount(s.into)} / ${amount(s.size)}`}</p>
      <progress value={s.atFork ? 1 : s.into / s.size} aria-label={`Progress to level ${s.level + 1}`} />
      {s.atFork && (
        <p className="fork">
          You&apos;ve reached the fork in the path: Sensei or Ronin. That choice comes in a later update, and
          everything you earn until then still counts.
        </p>
      )}
    </section>
  );
}

export function Incense({ summary: s, now, busy, onLight }) {
  const { stick, nextStick, sticksLeft } = s;
  return (
    <section className="incense" aria-label="Incense">
      {stick ? (
        <>
          <p className="timer">{duration(stick.burnsUntil - now)}</p>
          <p className="detail">
            left on your incense, until {clockTime(stick.burnsUntil)}. Training at +{amount(s.perHour)} an hour
            {stick.doubled && ` (×${stick.multiplier}, first stick of the day)`}.
          </p>
          <p className="detail">
            {now < stick.safeUntil
              ? `Nobody can blow it out before ${clockTime(stick.safeUntil)}.`
              : "It has burned past the paper band, so it can be blown out."}
          </p>
        </>
      ) : (
        <>
          <p className="timer out">No incense is burning</p>
          <p className="detail">You only train while a stick is burning.</p>
        </>
      )}
      <div className="light">
        <button type="button" className={stick ? "quiet" : "primary"} disabled={busy || sticksLeft === 0} onClick={onLight}>
          {stick ? "Light a fresh stick" : "Light incense"}
          <small>
            {sticksLeft === 0
              ? `New sticks in ${duration(nextDayAt(now) - now)}`
              : `${nextStick.name}, ${duration(nextStick.burnMs)}${nextStick.doubled ? `, trains ×${INCENSE.FIRST_STICK_MULTIPLIER}` : ""}`}
          </small>
        </button>
        <p className="sticks" aria-label={`${sticksLeft} of ${INCENSE.STICKS_PER_DAY} sticks left today`}>
          {Array.from({ length: INCENSE.STICKS_PER_DAY }, (_, i) => <i key={i} data-used={i >= sticksLeft} />)}
          <span>{sticksLeft} left today</span>
        </p>
      </div>
    </section>
  );
}
