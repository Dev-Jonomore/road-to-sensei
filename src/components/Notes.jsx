// src/components/Notes.jsx: the paper notes that open over the page.
import { GOAL, activityName, amount, duration, flaskCost } from "../../shared/format.js";
import { ACTIVITIES, LAMP } from "../../shared/rules.js";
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
      ) : <p>No training happened.</p>}
      {recap.blowOuts.map((hit) => <Hit key={hit.at} hit={hit} />)}
      {recap.blowOuts.length === 0 && earned.length > 0 && <p>Nobody touched your lamp.</p>}
      <div className="choices"><button type="button" className="primary" onClick={onClose}>Back to training</button></div>
    </Dialog>
  );
}

/** Someone blew out your lamp: who, what it cost, their note, and what you kept. */
export function Hit({ hit }) {
  return (
    <div className="hit">
      <p><b>{hit.by.name}</b> blew out your lamp with {duration(hit.forfeitedMs)} of oil left.</p>
      {hit.message && <q>{hit.message}</q>}
      <p>{ACTIVITIES[hit.activityId]?.blownOut}</p>
    </div>
  );
}

export function Welcome({ name, onClose }) {
  const oil = LAMP.OILS[0];
  return (
    <Dialog title={`Welcome to the dojo, ${name}`} onClose={onClose}>
      <p>{GOAL}</p>
      <ol className="steps">
        <li>
          <b>Choose what to do.</b> Line up more than one thing and you can be away for days. It all happens with the page
          closed, too.
        </li>
        <li>
          <b>Light your lamp.</b> You train twice as fast while it burns. A flask of midnight oil lasts{" "}
          {duration(oil.burnMs)}, and you get {LAMP.FLASKS_PER_DAY} a day.
        </li>
        <li>
          <b>Watch its panes.</b> A full lamp burns too strong to blow out. Once half the panes are dark, someone can.
          You&apos;d lose the oil that&apos;s left, never what you&apos;ve earned. You can do the same to them.
        </li>
      </ol>
      <div className="choices"><button type="button" className="primary" onClick={onClose}>Step inside</button></div>
    </Dialog>
  );
}

export function ConfirmRefill({ lamp, flasksLeft, now, onClose, onConfirm }) {
  return (
    <Dialog title="Refill it now?" onClose={onClose}>
      <p>
        Your lamp still has {duration(Math.max(0, lamp.burnsUntil - now))} of oil, and it only holds one flask.
        Refilling now wastes what&apos;s left and {flaskCost(flasksLeft)}.
      </p>
      <div className="choices">
        <button type="button" className="primary" onClick={onConfirm}>Refill it</button>
        <button type="button" className="quiet" onClick={onClose}>Keep it burning</button>
      </div>
    </Dialog>
  );
}

const BY_4 = ["CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"];
const BY_3 = ["CC BY 3.0", "https://creativecommons.org/licenses/by/3.0/"];

// The recordings whose license asks for a credit. What was done to each, and everyone else's: music/CREDITS.md.
const RECORDINGS = [
  { what: "Bamboo flute", by: "tarane468", license: BY_4, files: [
    ["K1 Shaku-D4", "https://freesound.org/people/tarane468/sounds/444654/"],
    ["Shakuhachi D5.wav", "https://freesound.org/people/tarane468/sounds/473843/"],
  ] },
  { what: "Taiko", by: "klemmy", license: BY_3, files: [
    ["123-Taiko-Open.wav", "https://freesound.org/people/klemmy/sounds/203344/"],
    ["124-Taiko-Rim.wav", "https://freesound.org/people/klemmy/sounds/203343/"],
  ] },
  { what: "Bamboo knock", by: "morgantj", license: BY_4, files: [["deerchaser.mp3", "https://freesound.org/people/morgantj/sounds/58569/"]] },
  { what: "City hum", by: "gezortenplotz", license: BY_3, files: [["City ambience", "https://freesound.org/people/gezortenplotz/sounds/44796/"]] },
];

const Away = ({ to, children }) => <a href={to} target="_blank" rel="noreferrer">{children}</a>;

export function Credits({ onClose }) {
  return (
    <Dialog title="Who you hear" onClose={onClose}>
      <p>The music was written for this game and is played on recordings of real instruments. Thank you to:</p>
      <ul className="steps">
        {RECORDINGS.map(({ what, by, license: [name, url], files }) => (
          <li key={what}>
            <b>{what}:</b> {files.map(([file, source], i) => <span key={source}>{i > 0 && " and "}<Away to={source}>{file}</Away></span>)}{" "}
            by {by}, <Away to={url}>{name}</Away>, cut and mixed for this game.
          </li>
        ))}
      </ul>
      <p>
        The other recordings are in the public domain. Everyone who made them is in{" "}
        <Away to="https://github.com/Dev-Jonomore/road-to-sensei/blob/main/music/CREDITS.md">the full list</Away>.
      </p>
      <div className="choices"><button type="button" className="primary" onClick={onClose}>Close</button></div>
    </Dialog>
  );
}
