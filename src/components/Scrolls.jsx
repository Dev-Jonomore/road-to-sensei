// src/components/Scrolls.jsx: one hanging scroll per activity. Reads the list from the rules, so a
// new activity appears here by itself.
import { amount, duration } from "../../shared/format.js";
import { ACTIVITIES } from "../../shared/rules.js";

/**
 * @param kata   from describeKata() in shared/kata.js
 * @param onKata opens the dojo, where you train yourself
 */
export function Scrolls({ summary, onChoose, kata, onKata }) {
  return (
    <section aria-labelledby="training-title">
      <h2 id="training-title">Training</h2>
      <div className="scrolls">
        {summary.activities.map(({ id, level, progress, into, size, maxed }) => {
          const { name, kanji, color } = ACTIVITIES[id];
          const chosen = id === summary.activityId;
          return (
            <button
              key={id} type="button" className="scroll" aria-pressed={chosen} style={{ "--accent": color }}
              onClick={() => onChoose(id)}
            >
              <span className="paper" aria-hidden="true">{kanji}</span>
              <b>{name}</b>
              <span className="scroll-level">Level {level}</span>
              <progress value={maxed ? 1 : into / size} aria-hidden="true" />
              <span className="scroll-total">{amount(progress)}</span>
            </button>
          );
        })}
      </div>
      <p className="train-yourself">
        <span>
          {kata.offer ? "There's a new move to choose in the dojo." : kata.roundsLeft > 0
            ? `Martial arts by yourself: ${kata.roundsLeft} ${kata.roundsLeft === 1 ? "round counts" : "rounds count"} today, ${duration(kata.worthMs)} of training each.`
            : "Martial arts by yourself: today's rounds are done. More are just for fun."}
        </span>
        <button type="button" className={kata.offer ? "primary" : "quiet"} onClick={onKata}>Step on the mat</button>
      </p>
    </section>
  );
}
