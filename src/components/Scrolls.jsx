// src/components/Scrolls.jsx: one hanging scroll per activity. Reads the list from the rules, so a
// new activity appears here by itself.
import { amount, duration } from "../../shared/format.js";
import { ACTIVITIES } from "../../shared/rules.js";

/**
 * @param kata   from describeKata() in shared/kata.js
 * @param onKata opens the dojo, where you train yourself
 * @param onMind sits you down to meditate yourself
 * @param onCards puts you in front of the straw dummies, with your own flashcards
 * @param onServe puts you behind the counter, where you serve tea yourself
 */
export function Scrolls({ summary, onChoose, kata, onKata, onMind, onServe, onCards }) {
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
          {kata.offer && "There's a new move to choose in the dojo. "}
          {kata.roundsLeft > 0
            ? `Training yourself: ${kata.roundsLeft} ${kata.roundsLeft === 1 ? "round counts" : "rounds count"} today, whatever you play, ${duration(kata.worthMs)} of training each.`
            : "Training yourself: today's rounds are done. More are just for fun."}
        </span>
        <button type="button" className="quiet" onClick={onMind}>Meditate</button>
        <button type="button" className="quiet" onClick={onServe}>Serve tea</button>
        <button type="button" className="quiet" onClick={onCards}>Flashcards</button>
        <button type="button" className={kata.offer ? "primary" : "quiet"} onClick={onKata}>Step on the mat</button>
      </p>
    </section>
  );
}
