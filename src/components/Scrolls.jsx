// src/components/Scrolls.jsx: one hanging scroll per activity. Reads the list from the rules, so a
// new activity appears here by itself.
import { amount } from "../../shared/format.js";
import { ACTIVITIES } from "../../shared/rules.js";

export function Scrolls({ summary, onChoose }) {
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
    </section>
  );
}
