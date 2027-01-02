// src/components/Mind.jsx: what's on your mind. Texts you want to know by heart come back while you meditate yourself, and
// reminders drift by while your student does. Nobody else ever sees any of it.
import { useState } from "react";
import { heartText } from "../../shared/format.js";
import { MIND } from "../../shared/mind.js";
import { dayText } from "../time.js";

/**
 * @param mind  from describeMind() in shared/mind.js
 * @param dojo  { addThought, forgetThought } from game/dojo.js
 * @param onSit hears the id of the text to meditate on
 */
export function Mind({ mind, now, dojo, onSit }) {
  const [adds, setAdds] = useState(null); // "verse" or "reminder" while you're writing one
  const [letsGo, setLetsGo] = useState(null); // the id of the one that asks whether you mean it
  const [isBusy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const { thoughts, holds, haiku } = mind;

  async function send(action, onDone) {
    setBusy(true);
    const { refusal } = await action;
    setBusy(false);
    setProblem(refusal ?? null);
    if (!refusal) onDone();
  }
  const begin = (what) => {
    setProblem(null);
    setAdds(what);
  };

  return (
    <section className="mind-list" aria-labelledby="mind-title">
      <h2 id="mind-title">On your mind</h2>
      {thoughts.length > 0 ? (
        <ul>
          {thoughts.map(({ id, text, isVerse, until, isOver, ...progress }) => (
            <li key={id}>
              <p>{text}</p>
              <small>{isVerse ? `To know by heart, ${heartText(progress, now)}` : until === null ? "A reminder" : isOver ? `That was ${dayText(until, now)}` : `A reminder, ${dayText(until, now)}`}</small>
              {letsGo === id ? (
                <span>
                  <button type="button" className="primary" disabled={isBusy} onClick={() => send(dojo.forgetThought(id), () => setLetsGo(null))}>Let it go</button>
                  <button type="button" className="quiet" onClick={() => setLetsGo(null)}>Keep it</button>
                </span>
              ) : (
                <span>
                  {isVerse && <button type="button" className="quiet" onClick={() => onSit(id)}>Meditate on it</button>}
                  <button type="button" className="plain" onClick={() => setLetsGo(id)}>Let go<span className="aloud"> of {text.slice(0, 40)}</span></button>
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : !adds && <p className="hint">Nothing of your own yet. What you put here comes back to you: a text you want to know by heart, or something you don&apos;t want to forget.</p>}

      {adds ? (
        <Add
          key={adds} isVerse={adds === "verse"} now={now} isBusy={isBusy} onClose={() => setAdds(null)}
          onAdd={(thought) => send(dojo.addThought(thought), () => setAdds(null))}
        />
      ) : thoughts.length < holds && (
        <p className="adds">
          <button type="button" className="quiet" onClick={() => begin("verse")}>Learn something<small>by heart</small></button>
          <button type="button" className="quiet" onClick={() => begin("reminder")}>Remind me<small>of something</small></button>
        </p>
      )}
      {problem && <p className="problem" role="alert">{problem}</p>}
      <p className="hint">
        {thoughts.length} of {holds} places taken, and only you can see them. Without one of your own you meditate on old poems. You know {haiku.known} of {haiku.all} by heart.
      </p>
    </section>
  );
}

function Add({ isVerse, now, isBusy, onAdd, onClose }) {
  const [text, setText] = useState("");
  const [day, setDay] = useState("");
  // The date as this device has it, the way a date field wants it.
  const today = new Date(now - new Date(now).getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  function add(event) {
    event.preventDefault();
    onAdd({ text, isVerse, until: isVerse || !day ? null : new Date(`${day}T23:59:59`).getTime() });
  }
  return (
    <form onSubmit={add}>
      <label>
        {isVerse ? "What do you want to know by heart?" : "What should come back to you?"}
        <textarea value={text} maxLength={MIND.LONGEST} rows={isVerse ? 4 : 2} required autoFocus onChange={(event) => setText(event.target.value)} />
      </label>
      {isVerse && <small>{`${MIND.FEWEST_WORDS} to ${MIND.MOST_WORDS} words. Lines stay as you write them.`}</small>}
      {!isVerse && <label>On which day? Leave it empty if it isn&apos;t about one.<input type="date" min={today} value={day} onChange={(event) => setDay(event.target.value)} /></label>}
      <span>
        <button type="submit" className="primary" disabled={isBusy || text.trim() === ""}>Put it on your mind</button>
        <button type="button" className="quiet" onClick={onClose}>Never mind</button>
      </span>
    </form>
  );
}
