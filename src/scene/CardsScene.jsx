// src/scene/CardsScene.jsx: your own flashcards. Something is asked, three answers hang on the straw dummies, and you cut down the right
// one. How a round goes is in game/cards.js, your decks are in components/Decks.jsx, and the server says what it was worth.
import { useEffect, useRef, useState } from "react";
import { CARDS } from "../../shared/cards.js";
import { duration } from "../../shared/format.js";
import { Decks } from "../components/Decks.jsx";
import { FIRST_ROUND, begin, choicesOf, cut, goOn } from "../game/cards.js";
import { readFirstCards, storeFirstCards } from "../game/storage.js";
import { createStrings } from "../game/strings.js";
import { prefersStillness } from "./canvas.js";
import { createYard } from "./pixel/kata/yard.js";

const LOOKS_MS = 900;  // at one that's down, before the next card comes
const LONG = 34;       // characters. Longer answers need the whole width, and the picture makes room for them
const TEACHES = { asks: "The answers hang on the dummies. Cut down the right one.", wrong: "It tells you the right one, and the card comes again at the end." };

/**
 * @param cards    from describeCards() in shared/cards.js
 * @param dojo     { startCards, finishCards, getDecks, getDeckText, saveDeck, shareDeck, dropDeck } from game/dojo.js
 * @param hasSound whether the music is on
 */
export function CardsScene({ cards, dojo, skin, belt, weather, hasSound, onKata, onClose }) {
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const yard = useRef(null);
  const first = useRef({ skin, belt, weather });
  const [strings] = useState(createStrings);
  const [at, setAt] = useState("door"); // "door" with the decks, "lesson" and "round" during one, "over" after it
  const [play, setPlay] = useState(null); // where you are in it, from game/cards.js
  const [chosen, setChosen] = useState(null); // { id, isTurned } the deck it's about
  const [result, setResult] = useState(null); // [title, text] after it
  const [isBusy, setBusy] = useState(false);
  const [knows, setKnows] = useState(readFirstCards);
  const isPlaying = at === "lesson" || at === "round";
  const phase = isPlaying ? play.phase : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    yard.current = createYard(canvasRef.current, { still: prefersStillness(), ...first.current });
    return () => {
      dialog.close();
      yard.current.stop();
      strings.stop();
    };
  }, [strings]);

  // The button that was pressed is gone with every step, and the keys would go nowhere.
  useEffect(() => { if (!dialogRef.current.contains(document.activeElement)) dialogRef.current.focus(); }, [at, play]);
  useEffect(() => { yard.current.put(isPlaying); }, [isPlaying, play?.ask]);

  const sound = (name) => { if (hasSound) strings[name](); };
  function enter(where, round) {
    setPlay(begin(round));
    setAt(where);
  }
  function learned() {
    storeFirstCards();
    setKnows(true);
  }

  async function start(deck) {
    setBusy(true);
    const { state: after, refusal } = await dojo.startCards(deck.id, deck.isTurned);
    setBusy(false);
    setChosen(deck);
    if (!refusal) enter("round", after.cards.round);
    else {
      setAt("over");
      setResult(["Not now", refusal]);
    }
  }
  /** Somebody who has never done this is shown how it goes first. */
  function take(deck) {
    setChosen(deck);
    if (knows) start(deck);
    else enter("lesson", FIRST_ROUND);
  }
  function skip() {
    learned();
    if (chosen) start(chosen);
    else setAt("door");
  }

  async function next(from) {
    const then = goOn(from);
    setPlay(then);
    if (then.phase === "asks") return;
    const isGood = then.phase === "done";
    if (isGood) {
      yard.current.bow();
      sound("done");
    }
    setAt("over");
    if (at === "lesson") {
      learned();
      setResult(["That's all there is to it", "What you know stays away for a day, then for three, then for a week and longer. What you don't know comes again."]);
      return;
    }
    const title = isGood ? "All of them are down" : `That's ${CARDS.MISSES} wrong`;
    const text = isGood ? "" : "So take a break, the dummies need new straw. What you've learned on the way stays.";
    setResult([title, text]);
    setBusy(true);
    const { round, refusal } = await dojo.finishCards({ id: then.round.id, choices: choicesOf(then) });
    setBusy(false);
    if (refusal) setResult([title, `But nobody wrote it down. ${refusal}`]);
    else if (isGood) {
      setResult([title, round.worthMs > 0
        ? `That's worth ${duration(round.worthMs)} of training.`
        : `Today's ${cards.roundsPerDay} are already counted, so this one was only for your head.`]);
    }
  }
  const latest = useRef(next);
  useEffect(() => { latest.current = next; });
  // One that's down needs no answer. After a wrong one you take as long as you like.
  useEffect(() => {
    if (phase !== "right") return undefined;
    const timer = setTimeout(() => latest.current(play), LOOKS_MS);
    return () => clearTimeout(timer);
  }, [phase, play]);

  function choose(choice) {
    if (phase !== "asks") return;
    const then = cut(play, choice);
    yard.current.cut(choice, play.ask.right);
    sound(then.phase === "right" ? "calm" : "miss");
    setPlay(then);
  }
  function onKeyDown(event) {
    if (!isPlaying || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const choice = /^(?:Digit|Numpad)([1-3])$/.exec(event.code)?.[1];
    if (choice) choose(choice - 1);
    else if ((event.key === "Enter" || event.key === " ") && event.target === dialogRef.current && phase === "wrong") next(play);
    else return;
    event.preventDefault();
  }

  const isLong = isPlaying && play.round.asks.some(({ question, choices }) => [question, ...choices].some((one) => one.length > LONG)); // the whole round, so nothing jumps
  const { roundsLeft, roundsPerDay, worthMs } = cards;
  const counts = roundsLeft === 0
    ? `Today's ${roundsPerDay} rounds are done. More are only for your head.`
    : `${roundsLeft} ${roundsLeft < roundsPerDay ? "more " : ""}${roundsLeft === 1 ? "round counts" : "rounds count"} today, whatever you play, ${duration(worthMs)} of training each.`;
  const [title, text] = isPlaying ? wordsFor(play) : at === "over" ? result : ["Flashcards", counts];

  return (
    // The world outside leaves the keys to whatever has data-own-keys, or he would get up and walk off.
    <dialog
      ref={dialogRef} className="close-up flashcards" aria-label="Flashcards" tabIndex={-1} data-own-keys data-at={at} data-long={isLong} onKeyDown={onKeyDown}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <canvas ref={canvasRef} className="pixels" aria-hidden="true" />
      <p role="status"><b>{title}</b><span>{text}</span>{at === "lesson" && TEACHES[phase] && <small>{TEACHES[phase]}</small>}</p>

      {isPlaying && (
        <div className="answers">
          {play.ask.choices.map((one, i) => (
            <button
              key={`${play.ask.key} ${one}`} type="button" aria-disabled={phase !== "asks"} onClick={() => choose(i)}
              data-is={phase === "asks" ? undefined : i === play.ask.right ? "right" : i === play.choice ? "wrong" : "other"}
            >
              <kbd aria-hidden="true">{i + 1}</kbd><span>{one}</span>
            </button>
          ))}
        </div>
      )}
      {at === "door" && <Decks dojo={dojo} isBusy={isBusy} onTake={take} />}

      <div className="doors">
        {phase === "wrong" && <button type="button" className="primary" onClick={() => next(play)}>Go on</button>}
        {at === "lesson" && <button type="button" className="quiet" disabled={isBusy} onClick={skip}>Skip</button>}
        {at === "over" && chosen && <button type="button" className="primary" disabled={isBusy} onClick={() => start(chosen)}>{result[0].startsWith("That's all") ? "Start a round" : "Once more"}</button>}
        {at === "over" && <button type="button" className="quiet" onClick={() => setAt("door")}>Your decks</button>}
        {at === "door" && knows && <button type="button" className="quiet" onClick={() => { setChosen(null); enter("lesson", FIRST_ROUND); }}>How it works</button>}
        {at === "door" && <button type="button" className="quiet" onClick={onKata}>To the mat</button>}
        {at !== "lesson" && <button type="button" className="quiet" onClick={onClose}>Leave</button>}
      </div>
    </dialog>
  );
}

/** What it says above the answers. */
function wordsFor({ phase, round, ask, choice }) {
  if (phase === "wrong") return [ask.question, `It's “${ask.choices[ask.right]}”, not “${ask.choices[choice]}”.`];
  const left = `${round.queue.length} to go`;
  const wrong = round.misses > 0 && `${round.misses} of ${CARDS.MISSES} wrong`;
  return [ask.question, [phase === "right" ? "Right" : left, phase === "asks" && ask.isNew && "a new one", wrong].filter(Boolean).join(" · ")];
}
