// src/components/Notes.jsx: the paper notes that open over the page.
import { GOAL, NEW_ROAD, activityName, amount, chestText, duration, leavesNews, noteText } from "../../shared/format.js";
import { ACTIVITIES, LAMP } from "../../shared/rules.js";
import { VERSIONS, shortVersion } from "../../shared/versions.js";
import { Coins } from "./Coins.jsx";
import { Dialog } from "./Dialog.jsx";

/** @param onFillChest for when the shop is waiting for that */
export function Recap({ recap, summary, onClose, onFillChest }) {
  const earned = Object.entries(recap.progress);
  return (
    <Dialog title="While you were away..." onClose={onClose}>
      <p className="away">{duration(recap.until - recap.since)} passed.</p>
      {earned.length > 0 ? (
        <ul className="earned">
          {earned.map(([id, n]) => <li key={id}><span>{activityName(id)}</span><b>+{amount(n)}</b></li>)}
        </ul>
      ) : <p>No training happened.</p>}
      {recap.shop.coins >= 1 && <p className="till">{amount(Math.round(recap.shop.guests))} guests left you <Coins amount={Math.round(recap.shop.coins)} /></p>}
      {leavesNews(summary) && <p>{leavesNews(summary)}</p>}
      {recap.lamp.map((news) => <LampNews key={`${news.at} ${news.by.id}`} news={news} />)}
      {recap.lamp.every(({ kind }) => kind === "visited") && earned.length > 0 && <p>Nobody touched your lamp.</p>}
      <div className="choices">
        {leavesNews(summary) && (
          <button type="button" className="primary" onClick={() => { onClose(); onFillChest(); }}>
            Fill the tea chest<small>{chestText(summary.shop)}</small>
          </button>
        )}
        <button type="button" className={leavesNews(summary) ? "quiet" : "primary"} onClick={onClose}>Back to training</button>
      </div>
    </Dialog>
  );
}

/** What someone did to your lamp: who, how much, their note, and why you noticed nothing. */
export function LampNews({ news }) {
  return (
    <div className="hit">
      <p><b>{news.by.name}</b> {noteText(news)}</p>
      {news.message && <q>{news.message}</q>}
      {news.kind === "drained" && <p>{ACTIVITIES[news.activityId]?.distracted}</p>}
    </div>
  );
}

/**
 * The first thing somebody reads in here.
 * @param isAgain everybody has started over, so they've been here before
 */
export function Welcome({ name, level, isAgain, onClose }) {
  return (
    <Dialog title={isAgain ? NEW_ROAD.title : `Welcome to the dojo, ${name}`} onClose={onClose}>
      {isAgain
        ? [NEW_ROAD.says, NEW_ROAD.keeps, NEW_ROAD.early(level)].filter(Boolean).map((line) => <p key={line}>{line}</p>)
        : <p>{GOAL}</p>}
      <ol className="steps">
        <li>
          <b>Choose what to do.</b> Line up more than one thing and you can be away for days. It all happens with the page
          closed, too.
        </li>
        <li>
          <b>Keep your lamp filled.</b> You train twice as fast while there&apos;s oil in it. It&apos;s full now, which
          lasts {duration(LAMP.TANKS[0].holdsMs)}.
        </li>
        <li>
          <b>Visit your friends&apos; lamps.</b> Pour some of your oil in, or send the cat to drain it. That only ever costs
          time, never what anyone has earned. They can do the same to you.
        </li>
        <li>
          <b>Tap what glints.</b> Your lamp, your cat, yourself. Everything there is to know is in the menu.
        </li>
      </ol>
      <div className="choices"><button type="button" className="primary" onClick={onClose}>Step inside</button></div>
    </Dialog>
  );
}

const BY_4 = ["CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"];
const BY_3 = ["CC BY 3.0", "https://creativecommons.org/licenses/by/3.0/"];

const FREE = ["free to use in games", "https://okubo-shamisen.com/?p=7981"];

// The recordings whose license asks for a credit, and the shamisen, whose player is glad about one. What was done to each, and everyone else's: music/CREDITS.md.
const RECORDINGS = [
  { what: "Bamboo flute", by: "tarane468", license: BY_4, files: [
    ["K1 Shaku-D4", "https://freesound.org/people/tarane468/sounds/444654/"],
    ["Shakuhachi D5.wav", "https://freesound.org/people/tarane468/sounds/473843/"],
  ] },
  { what: "Taiko", by: "klemmy", license: BY_3, files: [
    ["123-Taiko-Open.wav", "https://freesound.org/people/klemmy/sounds/203344/"],
    ["124-Taiko-Rim.wav", "https://freesound.org/people/klemmy/sounds/203343/"],
  ] },
  { what: "Tsugaru shamisen", by: "澤田勝邦 of 大久保津軽三味線教室", license: FREE, files: [["津軽三味線フリー音源", "https://okubo-shamisen.com/?p=7981"]] },
  { what: "Bamboo knock", by: "morgantj", license: BY_4, files: [["deerchaser.mp3", "https://freesound.org/people/morgantj/sounds/58569/"]] },
  { what: "City hum", by: "gezortenplotz", license: BY_3, files: [["City ambience", "https://freesound.org/people/gezortenplotz/sounds/44796/"]] },
];

const Away = ({ to, children }) => <a href={to} target="_blank" rel="noreferrer">{children}</a>;

/** The versions of the game, the newest one first. */
export function News({ onClose }) {
  return (
    <Dialog title="What's new" onClose={onClose}>
      <div className="steps">
        {VERSIONS.map(({ id, name, news }) => (
          <section key={id}>
            <h3>{shortVersion(id)}: {name}</h3>
            <ul>{news.map((line) => <li key={line}>{line}</li>)}</ul>
          </section>
        ))}
      </div>
      <div className="choices"><button type="button" className="primary" onClick={onClose}>Close</button></div>
    </Dialog>
  );
}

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
