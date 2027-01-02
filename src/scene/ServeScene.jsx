// src/scene/ServeScene.jsx: serving tea yourself. The neighbors stand at the counter and say what they'd like, one after the other. Then
// they hold out their cups, and you pour. How a round goes is in game/serve.js, and the server says what it was worth.
import { useEffect, useRef, useState } from "react";
import { duration } from "../../shared/format.js";
import { NEIGHBORS, POTS, SERVE, cupAt, sayingOf } from "../../shared/serve.js";
import { FIRST_TABLE, begin, goOn, pour } from "../game/serve.js";
import { readFirstTable, storeFirstTable } from "../game/storage.js";
import { createStrings } from "../game/strings.js";
import { prefersStillness } from "./canvas.js";
import { createCounter } from "./pixel/tea/counter.js";

const TOO_SOON_MS = 220; // the second half of a double tap isn't meant for whoever comes next
const TEACHES = {
  orders: "They say it once, one after the other. Keep it in your head.",
  pours: "Now they hold out their cups, in any order. Pour the one they asked for.",
};
const nameOf = (pot) => POTS[pot][0].toUpperCase() + POTS[pot].slice(1);

/**
 * @param serving from describeServing() in shared/serve.js
 * @param dojo    { startServing, finishServing } from game/dojo.js
 * @param hasSound whether the music is on
 */
export function ServeScene({ serving, dojo, hasSound, onClose }) {
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const counter = useRef(null);
  const lastTap = useRef(-Infinity);
  const [strings] = useState(createStrings);
  const [at, setAt] = useState("door"); // "door" before a round, "lesson" and "round" during one, "over" after it
  const [play, setPlay] = useState(null); // where you are in it, from game/serve.js
  const [result, setResult] = useState(null); // [title, text] after it
  const [isBusy, setBusy] = useState(false);
  const [knows, setKnows] = useState(readFirstTable);
  const [many, setMany] = useState(0); // rounds begun in here, so the picture knows a new table from the old one
  const isPlaying = at === "lesson" || at === "round";
  const tray = play?.round.trays[play.tray];

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    counter.current = createCounter(canvasRef.current, { still: prefersStillness() });
    return () => {
      dialog.close();
      counter.current.stop();
      strings.stop();
    };
  }, [strings]);

  // The button that was pressed is gone with every step, and the keys would go nowhere.
  useEffect(() => { if (!dialogRef.current.contains(document.activeElement)) dialogRef.current.focus(); }, [at, play]);

  useEffect(() => {
    counter.current.show({
      id: tray ? `${many}.${play.tray}` : null,
      looks: tray ? tray.orders.map(({ who }) => NEIGHBORS[who].look) : [],
      talking: isPlaying && play.phase === "orders" ? play.heard : null,
      holding: isPlaying && play.phase === "pours" ? tray.turns[play.turn] : null,
    });
  }, [many, play, tray, isPlaying]);

  const sound = (name, ...rest) => { if (hasSound) strings[name](...rest); };
  function isTooSoon({ timeStamp }) {
    const soon = timeStamp - lastTap.current < TOO_SOON_MS;
    if (!soon) lastTap.current = timeStamp;
    return soon;
  }
  function enter(where, next) {
    setMany(many + 1);
    setPlay(next);
    setAt(where);
  }
  function learned() {
    storeFirstTable();
    setKnows(true);
  }

  async function start() {
    learned();
    setBusy(true);
    const { state: after, refusal } = await dojo.startServing();
    setBusy(false);
    if (!refusal) enter("round", begin(after.serve.round));
    else {
      setAt("over");
      setPlay(null);
      setResult(["Not now", refusal]);
    }
  }

  function listen(event) {
    if (isPlaying && !isTooSoon(event)) setPlay(goOn(play));
  }

  async function choose(pot, event) {
    if (!isPlaying || play.phase !== "pours" || isTooSoon(event)) return;
    const next = pour(play, pot);
    if (next === play) return;
    const isRight = next.misses === play.misses;
    counter.current.pour(tray.turns[play.turn], pot, isRight);
    setPlay(next);
    sound(isRight ? "pour" : "miss", pot);
    if (next.phase !== "over" && next.phase !== "done") return;

    const isGood = next.phase === "done";
    if (isGood) sound("calm");
    setAt("over");
    if (at === "lesson") {
      learned();
      setResult(["That's all there is to it", "Later there are more of them, and they have stranger ways of saying it. With the third wrong cup a round is over."]);
      return;
    }
    setResult(isGood ? ["Well done", ""] : ["The kettle has gone cold", "It happens to everybody, and it costs nothing."]);
    setBusy(true);
    const { round: counted, refusal } = await dojo.finishServing({ id: next.round.id, pours: next.pours, misses: next.misses });
    setBusy(false);
    if (refusal && isGood) setResult(["Well done", `But nobody wrote it down. ${refusal}`]);
    else if (isGood) {
      setResult(["Well done", counted.worthMs > 0
        ? `That's worth ${duration(counted.worthMs)} of training.`
        : `Today's ${serving.roundsPerDay} are already counted, so this one was only for them.`]);
    }
  }

  function onKeyDown(event) {
    if (!isPlaying || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const pot = /^(?:Digit|Numpad)([1-3])$/.exec(event.code)?.[1];
    if (pot) choose(pot - 1, event);
    else if ((event.key === "Enter" || event.key === " ") && event.target === dialogRef.current) listen(event);
    else return;
    event.preventDefault();
  }

  const { roundsLeft, roundsPerDay, worthMs, isHarderAt } = serving;
  const counts = roundsLeft === 0
    ? `Today's ${roundsPerDay} rounds are done. More are only for them.`
    : `${roundsLeft} ${roundsLeft < roundsPerDay ? "more " : ""}${roundsLeft === 1 ? "round counts" : "rounds count"} today, ${duration(worthMs)} of training each.`;
  const pickier = isHarderAt && `They get pickier at level ${isHarderAt} of tea ceremony.`;
  const [title, text] = isPlaying ? wordsFor(play) : at === "over" ? result : ["Serve tea", knows ? counts : "The neighbors are at the counter, and you have three pots."];
  const isListening = isPlaying && play.phase !== "pours";

  return (
    // The world outside leaves the keys to whatever has data-own-keys, or he would get up and walk off.
    <dialog
      ref={dialogRef} className="close-up serve" aria-label="Serving tea" tabIndex={-1} data-own-keys onKeyDown={onKeyDown}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <canvas ref={canvasRef} className="pixels" aria-hidden="true" />
      <p role="status"><b>{title}</b><span>{text}</span>{at === "lesson" && TEACHES[play.phase] && <small>{TEACHES[play.phase]}</small>}</p>

      <div className="pots" data-on={isPlaying && play.phase === "pours"}>
        {isPlaying && play.phase === "pours" && POTS.map((tea, pot) => (
          <button key={tea} type="button" data-tea={tea} aria-disabled={play.wrong.includes(pot)} onClick={(event) => choose(pot, event)}>
            <kbd aria-hidden="true">{pot + 1}</kbd>{nameOf(pot)}
          </button>
        ))}
        {isListening && <button type="button" className="primary" onClick={listen}>{play.phase === "drinks" ? "Next, please" : "Coming right up"}</button>}
      </div>

      <div className="doors">
        {isPlaying && <button type="button" className="quiet" disabled={isBusy} onClick={at === "lesson" ? start : onClose}>{at === "lesson" ? "Skip" : "Leave"}</button>}
        {!isPlaying && !knows && <button type="button" className="primary" onClick={() => enter("lesson", begin(FIRST_TABLE, Infinity))}>Put the kettle on</button>}
        {!isPlaying && !knows && <button type="button" className="quiet" disabled={isBusy} onClick={start}>I know how this goes</button>}
        {!isPlaying && knows && <button type="button" className="primary" disabled={isBusy} onClick={start}>{at === "door" ? "Start a round" : "Once more"}</button>}
        {at === "door" && knows && <button type="button" className="quiet" onClick={() => enter("lesson", begin(FIRST_TABLE, Infinity))}>How it works</button>}
        {!isPlaying && <button type="button" className="quiet" onClick={onClose}>Leave</button>}
        {!isPlaying && <small>{[at === "over" && counts, knows && pickier].filter(Boolean).join(" ")}</small>}
      </div>
    </dialog>
  );
}

/** What it says under the counter. */
function wordsFor({ phase, round, tray, heard, turn, misses, wrong }) {
  const { orders, turns } = round.trays[tray];
  if (phase === "orders") return [NEIGHBORS[orders[heard].who].name, `“${sayingOf(orders[heard])}”`];
  if (phase === "drinks") return ["Everybody drinks", "Nobody says a word, and that's a good sign."];
  const { name } = NEIGHBORS[cupAt(round, tray, turn).who];
  if (wrong.length > 0) return [`${name} looks into the cup, and then at you`, `That's ${misses} of ${SERVE.MISSES}.`];
  return [`${name} holds out a cup`, `Cup ${turn + 1} of ${turns.length}`];
}
