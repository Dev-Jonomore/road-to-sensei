// src/components/List.jsx: what the student does, in order, and for how long if nobody comes by.
import { activityName, duration } from "../../shared/format.js";
import { ACTIVITIES } from "../../shared/rules.js";
import { dayAndTime } from "../time.js";

export function List({ summary: s, now, onChange }) {
  const ids = s.list.map((item) => item.id);
  const others = Object.keys(ACTIVITIES).filter((id) => !ids.includes(id));
  const swapWithPrevious = (i) => ids.with(i - 1, ids[i]).with(i, ids[i - 1]);
  return (
    <section aria-labelledby="list-title">
      <h2 id="list-title">While you&apos;re away</h2>
      <ol className="plan">
        {s.list.map(({ id, endsAt }, i) => (
          <li key={id} style={{ "--accent": ACTIVITIES[id].color }}>
            <span><b>{activityName(id)}</b> {i === 0 ? "now, until" : "then, until"} {dayAndTime(endsAt, now)}</span>
            {i > 0 && (
              <button type="button" aria-label={`Move ${activityName(id)} up`} onClick={() => onChange(swapWithPrevious(i))}>
                <Icon d="M3 10l5-5 5 5" />
              </button>
            )}
            {ids.length > 1 && (
              <button type="button" aria-label={`Take ${activityName(id)} off`} onClick={() => onChange(ids.toSpliced(i, 1))}>
                <Icon d="M4 4l8 8M12 4l-8 8" />
              </button>
            )}
          </li>
        ))}
        <li className="asleep">Then asleep, until you come back</li>
      </ol>
      {others.length > 0 && ids.length < s.listFits && (
        <p className="adds">
          {others.map((id) => (
            <button key={id} type="button" className="quiet" onClick={() => onChange([...ids, id])}>
              Add {activityName(id)}<small>for {duration(ACTIVITIES[id].limitMs)}</small>
            </button>
          ))}
        </p>
      )}
      <p className="hint">Your {s.belt} belt fits {s.listFits} things. Whenever you come by, it starts from the top again.</p>
    </section>
  );
}

const Icon = ({ d }) => (
  <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d={d} />
  </svg>
);
