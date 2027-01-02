// src/components/List.jsx: what the student does, in order, and for how long if nobody comes by.
import { activityName, duration } from "../../shared/format.js";
import { ACTIVITIES, SHOP } from "../../shared/rules.js";
import { dayAndTime } from "../time.js";

/** @param onWake starts the list over, for when all of it is done while the page was open */
export function List({ summary: s, now, onChange, onWake }) {
  const ids = s.list.map((item) => item.id);
  const others = Object.keys(ACTIVITIES).filter((id) => !ids.includes(id));
  const swapWithPrevious = (i) => ids.with(i - 1, ids[i]).with(i, ids[i - 1]);
  return (
    <section aria-labelledby="list-title">
      <h2 id="list-title">While you&apos;re away</h2>
      <ol className="plan">
        {s.list.map((item, i) => (
          <li key={item.id} className={item.finished ? "done" : undefined} style={{ "--accent": ACTIVITIES[item.id].color }}>
            <span><b>{activityName(item.id)}</b> {s.outside ? `${i > 0 ? "then" : "first"}, for up to ${duration(ACTIVITIES[item.id].limitMs)}` : whenText(item, s, now)}</span>
            {i > 0 && (
              <button type="button" aria-label={`Move ${activityName(item.id)} up`} onClick={() => onChange(swapWithPrevious(i))}>
                <Icon d="M3 10l5-5 5 5" />
              </button>
            )}
            {ids.length > 1 && (
              <button type="button" aria-label={`Take ${activityName(item.id)} off`} onClick={() => onChange(ids.toSpliced(i, 1))}>
                <Icon d="M4 4l8 8M12 4l-8 8" />
              </button>
            )}
          </li>
        ))}
        <li className="asleep">
          <span>{s.asleep ? "Asleep now. Everything is done" : "Then asleep, until you come back"}</span>
          {s.asleep && <button type="button" className="quiet wake" onClick={onWake}>Wake up</button>}
        </li>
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
      {s.outside && <p className="hint">You&apos;re outside, so all of this waits until you&apos;re back in.</p>}
      <p className="hint">Your {s.belt} belt fits {s.listFits} things. Whenever you come by, it starts from the top again.</p>
    </section>
  );
}

function whenText({ id, startsAt, endsAt, runsOut, finished }, { activityId, shop }, now) {
  if (finished) return id === SHOP.ACTIVITY && shop.leavesLeft === 0 ? "is out of tea leaves" : "is done for now";
  const isNow = id === activityId && startsAt <= now;
  return `${isNow ? "now" : "then"}, until ${dayAndTime(endsAt, now)}${runsOut ? ", when the leaves are gone" : ""}`;
}

const Icon = ({ d }) => (
  <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d={d} />
  </svg>
);
