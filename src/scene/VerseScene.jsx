// src/scene/VerseScene.jsx: meditating yourself. The room goes dim, a flame stands in front of you, and a text comes with words
// missing. How a round goes is in game/verse.js, and the server says what it was worth.
import { useEffect, useRef, useState } from "react";
import { HeadThing } from "../components/HeadThing.jsx";
import { duration, heartText, nextVerseText } from "../../shared/format.js";
import { MIND, piecesOf, progressOf, verseOf } from "../../shared/mind.js";
import { SILLY } from "../../shared/verses.js";
import { readFirstBreath, storeFirstBreath } from "../game/storage.js";
import { createStrings } from "../game/strings.js";
import { BREATH, FIRST_BREATH, begin, breathed, isBreath, pick, untilBeat } from "../game/verse.js";
import { prefersStillness } from "./canvas.js";
import { createFlame } from "./pixel/mind/flame.js";

const FIRST_THOUGHT_MS = 5000, NEXT_THOUGHT_MS = [8000, 14000]; // until something silly comes by, and between two
const MOST_THOUGHTS = 3;
const TEACHES = { read: "This is all of it. Read it once. In while the flame grows, out while it sinks.", first: "Some words are missing now. Pick the one that belongs in the bright gap.", breath: "Between two times you breathe with the flame.", then: "More of it is missing. If a thought drifts by, tap it, and it's gone." };

/**
 * @param mind   from describeMind() in shared/mind.js
 * @param state  the player's, to look things up in
 * @param verse  the id of what to meditate on, or null for what comes next
 * @param dojo   { startVerse, finishVerse } from game/dojo.js
 * @param beatOf where the beat of the music is, see game/music.js. hasSound: whether the music is on
 */
export function VerseScene({ mind, state, now, verse, dojo, beatOf, hasSound, onClose }) {
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const flame = useRef(null);
  const latest = useRef(null);
  useEffect(() => { latest.current = { beatOf, hasSound }; });
  const [strings] = useState(createStrings);
  const [at, setAt] = useState("door"); // "door" before a round, "lesson" and "round" during one, "over" after it
  const [play, setPlay] = useState(null); // where you are in it, from game/verse.js
  const [inhales, setInhales] = useState(true);
  const [result, setResult] = useState(null); // [title, text] after it
  const [again, setAgain] = useState(verse); // what the next one is about
  const [thoughts, setThoughts] = useState([]); // that drift by: { key, says, icon, top, fromLeft, isGone }
  const [isBusy, setBusy] = useState(false);
  const [knows, setKnows] = useState(readFirstBreath);
  const isPlaying = at === "lesson" || at === "round";
  const breathes = isPlaying && isBreath(play) ? play.phase + play.pass : null;
  const isThinking = isPlaying && play.phase === "words" && (at === "round" || play.pass > 0);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    flame.current = createFlame(canvasRef.current, { still: prefersStillness() });
    return () => {
      dialog.close();
      flame.current.stop();
      strings.stop();
    };
  }, [strings]);

  // The button that was pressed is gone with every step, and the keys would go nowhere.
  useEffect(() => { if (!dialogRef.current.contains(document.activeElement)) dialogRef.current.focus(); }, [at, breathes]);

  // A long text doesn't fit on a small phone, so the paper moves along.
  useEffect(() => { dialogRef.current.querySelector("i[data-now='true']")?.scrollIntoView({ block: "center" }); }, [play]);

  // One breath, with the music if it's on.
  useEffect(() => {
    if (!breathes) return undefined;
    const soon = performance.now() + 250;
    const from = soon + untilBeat(latest.current.beatOf(MIND.ACTIVITY), soon);
    const [inMs, outMs] = [BREATH.IN * BREATH.BEAT_MS, BREATH.OUT * BREATH.BEAT_MS];
    const light = flame.current;
    light.breathe(from, inMs, outMs);
    const wait = from - performance.now();
    const timers = [
      setTimeout(() => setInhales(false), wait + inMs),
      setTimeout(() => { setInhales(true); setPlay(breathed); }, wait + inMs + outMs),
    ];
    return () => {
      timers.forEach(clearTimeout);
      light.rest();
    };
  }, [breathes]);

  // Nobody thinks of nothing.
  useEffect(() => {
    if (!isThinking || prefersStillness()) return undefined; // they move, that's all they do
    let timer = setTimeout(function come() {
      think(setThoughts);
      timer = setTimeout(come, NEXT_THOUGHT_MS[0] + Math.random() * (NEXT_THOUGHT_MS[1] - NEXT_THOUGHT_MS[0]));
    }, FIRST_THOUGHT_MS);
    return () => clearTimeout(timer);
  }, [isThinking]);

  const sound = (name, ...rest) => { if (latest.current.hasSound) strings[name](...rest); };
  function goOn() {
    setInhales(true);
    setPlay(breathed);
  }
  function enter(where, next) {
    setThoughts([]);
    setInhales(true);
    setPlay(next);
    setAt(where);
  }
  function learned() {
    storeFirstBreath();
    setKnows(true);
  }

  async function start() {
    learned();
    setBusy(true);
    const { state: after, refusal } = await dojo.startVerse(again ?? undefined);
    setBusy(false);
    if (!refusal) enter("round", begin(after.mind.round));
    else {
      setAt("over");
      setPlay(null);
      setResult(["Not now", refusal]);
    }
  }

  async function choose(choice) {
    if (!isPlaying) return;
    const next = pick(play, choice);
    if (next === play) return;
    setPlay(next);
    if (next.misses > play.misses) {
      sound("miss");
      if (next.phase !== "over" && !prefersStillness()) think(setThoughts);
    } else sound(next.phase === "done" ? "calm" : "word", next.answers.flat().length - 1);
    if (next.phase !== "over" && next.phase !== "done") return;

    setThoughts([]);
    setAt("over");
    if (at === "lesson") {
      learned();
      setResult(["That's all there is to it", "With every good round more words are missing, until you know it by heart. With the third mistake a round is over."]);
      return;
    }
    const { round, answers, misses } = next;
    const isGood = next.phase === "done";
    setResult(isGood ? ["Well done", ""] : ["Your mind has wandered off", "It happens to everybody, and it costs nothing."]);
    setAgain(isGood ? verse : round.verse);
    setBusy(true);
    const { round: counted, state: after, refusal } = await dojo.finishVerse({ id: round.id, answers, misses });
    setBusy(false);
    if (refusal && isGood) setResult(["Well done", `But nobody wrote it down. ${refusal}`]);
    else if (isGood) {
      const worth = counted.worthMs > 0 ? `That's worth ${duration(counted.worthMs)} of training.` : `Today's ${mind.roundsPerDay} are already counted, so this one was only for you.`;
      setResult(["Well done", `${worth} ${nextVerseText(progressOf(after, round.verse), now)}`]);
    }
  }

  function onKeyDown(event) {
    const n = /^(?:Digit|Numpad)([1-3])$/.exec(event.code)?.[1];
    if (!n || !isPlaying || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    choose(n - 1);
  }

  const { roundsLeft, roundsPerDay, worthMs } = mind;
  const counts = roundsLeft === 0
    ? `Today's ${roundsPerDay} rounds are done. More are only for yourself.`
    : `${roundsLeft} ${roundsLeft < roundsPerDay ? "more " : ""}${roundsLeft === 1 ? "round counts" : "rounds count"} today, ${duration(worthMs)} of training each.`;
  const [title, text] = isPlaying ? wordsFor(play, inhales, at === "lesson") : at === "over" ? result : ["Meditate", knows ? counts : "Sit down. The lamp is on, and there's nothing else to do."];
  const next = (again && verseOf(state, again)) ?? mind.next;
  const gaps = play?.round.passes[play.pass] ?? [];

  return (
    // The world outside leaves the keys to whatever has data-own-keys, or he would get up and walk off.
    <dialog
      ref={dialogRef} className="close-up mind" aria-label="Meditation" tabIndex={-1} data-own-keys onKeyDown={onKeyDown}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <canvas ref={canvasRef} className="pixels" aria-hidden="true" />
      <p role="status"><b>{title}</b><span>{text}</span></p>
      <blockquote>
        {play ? <Verse text={play.round.text} gaps={isPlaying && play.phase !== "read" ? gaps : []} gap={play.phase === "breath" ? -1 : play.gap} /> : <NextUp verse={next} progress={progressOf(state, next.id)} now={now} />}
        {play?.round.by && (at === "over" || play.phase === "read") && <cite>{play.round.by}</cite>}
      </blockquote>

      <div className="words" data-on={isPlaying && play.phase === "words"}>
        {isPlaying && play.phase === "words" && gaps[play.gap][1].map((word, i) => (
          <button key={i} type="button" aria-disabled={play.wrong.includes(i)} onClick={() => choose(i)}><kbd aria-hidden="true">{i + 1}</kbd>{word}</button>
        ))}
        {breathes && <button type="button" className="quiet" onClick={goOn}>{play.phase === "read" ? "I've read it" : "Go on"}</button>}
      </div>

      <div className="doors">
        {isPlaying && <button type="button" className="quiet" disabled={isBusy} onClick={at === "lesson" ? start : onClose}>{at === "lesson" ? "Skip" : "Leave"}</button>}
        {!isPlaying && !knows && <button type="button" className="primary" onClick={() => enter("lesson", begin(FIRST_BREATH, Infinity))}>Sit down</button>}
        {!isPlaying && !knows && <button type="button" className="quiet" disabled={isBusy} onClick={start}>I know how this goes</button>}
        {!isPlaying && knows && <button type="button" className="primary" disabled={isBusy} onClick={start}>{at === "door" ? "Start a round" : "Once more"}</button>}
        {at === "door" && knows && <button type="button" className="quiet" onClick={() => enter("lesson", begin(FIRST_BREATH, Infinity))}>How it works</button>}
        {!isPlaying && <button type="button" className="quiet" onClick={onClose}>Leave</button>}
        {at === "over" && <small>{counts}</small>}
      </div>

      <div className="silly" aria-hidden="true">
        {thoughts.map(({ key, says, icon, top, fromLeft, isGone }) => (
          <button
            key={key} type="button" tabIndex={-1} data-gone={isGone} data-from={fromLeft ? "left" : "right"} style={{ top: `${top}%` }}
            onPointerDown={() => setThoughts((all) => all.map((one) => (one.key === key ? { ...one, isGone: true } : one)))}
            onAnimationEnd={() => setThoughts((all) => all.filter((one) => one.key !== key))}
          >
            {icon && <HeadThing what={icon} />}{says}
          </button>
        ))}
      </div>
    </dialog>
  );
}

let count = 0;
/** One more of them comes by, but never the same twice at once. */
function think(setThoughts) {
  const roll = Math.random();
  const [top, fromLeft] = [14 + Math.random() * 52, Math.random() < 0.5];
  count += 1;
  const key = count;
  setThoughts((all) => {
    const left = SILLY.filter(({ says }) => !all.some((one) => one.says === says));
    return all.length >= MOST_THOUGHTS ? all : [...all, { key, top, fromLeft, isGone: false, ...left[Math.floor(roll * left.length)] }];
  });
}

/** What it says above the flame. */
function wordsFor({ phase, pass, gap, misses, wrong, round }, inhales, isLesson) {
  if (phase === "read" || phase === "breath") {
    const title = inhales ? "Breathe in" : "Breathe out";
    return [title, isLesson ? TEACHES[phase] : phase === "read" ? "Read it once. Then some of it is missing." : "Then more of it is missing."];
  }
  const where = `Word ${gap + 1} of ${round.passes[pass].length}`;
  if (wrong.length > 0) return ["Not that one", isLesson ? "Try another. Here nobody counts." : `That's ${misses} of ${MIND.MISSES}. ${where}`];
  return ["Which word is missing?", isLesson ? TEACHES[pass === 0 ? "first" : "then"] : where];
}

/** @param gaps the missing words, as in a pass of the round. gap: the one it's about. Those before it are back */
function Verse({ text, gaps, gap }) {
  return piecesOf(text, gaps).map(({ gap: space, open, word, close, n }, i) => (
    <span key={i}>
      {space}{open}
      {n === undefined ? word : n < gap ? <b>{word}</b> : <i data-now={n === gap}><span className="aloud">{n === gap ? "this word" : "blank"}</span></i>}
      {close}
    </span>
  ));
}

function NextUp({ verse: { by, text }, progress, now }) {
  return (
    <>
      <small>{by ? `An old poem by ${by}` : "From your own mind"}, {heartText(progress, now)}</small>
      <span>{text.split("\n")[0]}{text.includes("\n") && " ..."}</span>
    </>
  );
}
