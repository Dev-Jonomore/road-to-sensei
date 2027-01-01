// src/components/Notes.jsx: the paper notes that open over the page.
import { activityName, amount, duration, stickCost } from "../../shared/format.js";
import { ACTIVITIES, INCENSE } from "../../shared/rules.js";
import { Dialog } from "./Dialog.jsx";

export function Recap({ recap, onClose }) {
  const earned = Object.entries(recap.progress);
  return (
    <Dialog title="While you were away..." onClose={onClose}>
      <p className="away">{duration(recap.until - recap.since)} passed.</p>
      {earned.length > 0 ? (
        <ul className="earned">
          {earned.map(([id, n]) => <li key={id}><span>{activityName(id)}</span><b>+{amount(n)}</b></li>)}
        </ul>
      ) : <p>No incense was burning, so no training happened.</p>}
      {recap.blowOuts.map((hit) => <Hit key={hit.at} hit={hit} />)}
      {recap.blowOuts.length === 0 && earned.length > 0 && <p>Nobody touched your incense.</p>}
      <div className="choices"><button type="button" className="primary" onClick={onClose}>Back to training</button></div>
    </Dialog>
  );
}

/** Someone blew out your stick: who, what it cost, their note, and what you kept. */
export function Hit({ hit }) {
  return (
    <div className="hit">
      <p><b>{hit.by.name}</b> blew out your incense with {duration(hit.forfeitedMs)} left.</p>
      {hit.message && <q>{hit.message}</q>}
      <p>{ACTIVITIES[hit.activityId]?.blownOut}</p>
    </div>
  );
}

export function Welcome({ name, onClose }) {
  const standard = INCENSE.TIERS[0];
  return (
    <Dialog title={`Welcome to the dojo, ${name}`} onClose={onClose}>
      <ol className="steps">
        <li><b>Choose what to train.</b> You can switch whenever you like.</li>
        <li>
          <b>Light incense.</b> You train only while it burns, even with the page closed. A stick lasts{" "}
          {duration(standard.burnMs)}, and you get {INCENSE.STICKS_PER_DAY} a day.
        </li>
        <li>
          <b>Watch the paper band.</b> Once the ember passes it, someone can blow your stick out. You&apos;d lose the
          time left on it, never what you&apos;ve earned. You can do the same to them.
        </li>
      </ol>
      <div className="choices"><button type="button" className="primary" onClick={onClose}>Step inside</button></div>
    </Dialog>
  );
}

export function ConfirmReplace({ stick, sticksLeft, now, onClose, onConfirm }) {
  return (
    <Dialog title="Put this stick out?" onClose={onClose}>
      <p>
        It still has {duration(Math.max(0, stick.burnsUntil - now))} left. Lighting a new one puts it out
        and {stickCost(sticksLeft)}.
      </p>
      <div className="choices">
        <button type="button" className="primary" onClick={onConfirm}>Light a new one</button>
        <button type="button" className="quiet" onClick={onClose}>Keep it burning</button>
      </div>
    </Dialog>
  );
}
