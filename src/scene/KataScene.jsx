// src/scene/KataScene.jsx: the dojo from close up, where you train yourself. The round runs in game/kata.js, the picture is in
// pixel/kata/, and the server says what it was worth. This is what connects them, and everything with letters on it.
import { useEffect, useRef, useState } from "react";
import { duration } from "../../shared/format.js";
import { CUTS, FAMILIES, KATA, MOVES, arrowsOf } from "../../shared/kata.js";
import { CUT_OF_KEY, FIRST_STEPS, createRound, cutOfSwipe } from "../game/kata.js";
import { readFirstSteps, storeFirstSteps } from "../game/storage.js";
import { createStrings } from "../game/strings.js";
import { prefersStillness } from "./canvas.js";

const BUTTONS = ["L", "U", "D", "R"]; // in the order the keys are in
const TEACHES = ["It shows you one cut. Do the same: an arrow key, a swipe, or a button down there.", "Two now. Wait until it's done, and then you.", "And three. Take your time, only the order counts."];

/**
 * @param kata   from describeKata() in shared/kata.js
 * @param dojo   { startKata, finishKata, chooseMove } from game/dojo.js
 * @param beatOf where the beat of the music is, see game/music.js. hasSound: whether the music is on
 * @param weather what falls outside the window, see shared/weather.js. It stays what it was when he came in: at midnight in Japan no round begins anew
 */
export function KataScene({ kata, dojo, skin, belt, beatOf, hasSound, weather, onClose }) {
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const drawn = useRef(null);
  const round = useRef(null);
  const swipe = useRef(null); // where a finger came down
  const latest = useRef(null);
  useEffect(() => { latest.current = { dojo, beatOf, hasSound, weather, onClose }; });
  const [strings] = useState(createStrings);
  const [at, setAt] = useState("door"); // "door" before a round, "lesson" and "round" during one, "over" after it, "choose" and "moves"
  const [says, setSays] = useState(null); // [what's going on, and a bit more]
  const [isMyTurn, setMyTurn] = useState(false);
  const [aloud, setAloud] = useState(""); // for whoever can't see the row
  const [isBusy, setBusy] = useState(false);
  const [hasPlayed, setPlayed] = useState(false);
  const [knows, setKnows] = useState(readFirstSteps);
  const isPlaying = at === "lesson" || at === "round";

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => {
      dialog.close();
      strings.stop();
    };
  }, [strings]);

  useEffect(() => {
    let isOver = false;
    let scene = null;
    let frame = 0;
    let beats = null;
    import("./pixel/kata/kata.js").then(({ createKata }) => {
      if (isOver) return undefined;
      scene = createKata(canvasRef.current, { skin, belt, weather: latest.current.weather, still: prefersStillness() });
      drawn.current = scene;
      const loop = () => {
        const now = performance.now();
        const beat = Math.floor((now - beatNow()) / KATA.BEAT_MS);
        if (beat !== beats) scene.beat();
        beats = beat;
        round.current?.tick(now);
        frame = requestAnimationFrame(loop);
      };
      loop();
      return scene.ready;
    }).catch((error) => {
      console.warn("The dojo didn't load", error.message);
      if (!isOver) latest.current.onClose();
    });
    const onVisible = () => { if (document.visibilityState === "visible") round.current?.resume(performance.now()); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      isOver = true;
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisible);
      scene?.stop();
      drawn.current = null;
      round.current = null;
    };
  }, [skin, belt]);

  // The button that was pressed is gone with every step, and the keys would go nowhere.
  useEffect(() => { if (!dialogRef.current.contains(document.activeElement)) dialogRef.current.focus(); }, [at]);

  const beatNow = () => latest.current.beatOf(KATA.ACTIVITY) ?? 0;

  /** Plays rows, and draws and says what happens. @param onDone hears how it went */
  function play(rows, misses, onDone) {
    const scene = drawn.current;
    const isLesson = misses === Infinity;
    const cuts = rows.map((row) => row.map(([, some]) => some).join(""));
    const sound = (name, ...rest) => { if (latest.current.hasSound) strings[name](...rest); };
    let board = [];
    const light = (i, change) => {
      board = board.map((one, n) => (n === i ? { ...one, ...change } : one));
      scene.set({ row: board });
    };
    const cover = (row) => {
      board = [...cuts[row]].map(() => ({ cut: null }));
      scene.set({ row: board });
    };
    scene.set({ lanterns: KATA.MISSES, plates: 0 });
    setAloud("");
    round.current = createRound({
      rows, misses, beatAt: beatNow,
      onEvent({ type, row, at: n, cut, ...more }) {
        if (type === "look") {
          cover(row);
          if (!more.isAgain) setSays(isLesson ? ["Look", TEACHES[row]] : ["Look", `Row ${row + 1} of ${rows.length}`]);
          setAloud(`${more.isAgain ? "Once more" : `Row ${row + 1}`}: ${[...cuts[row]].map((one) => CUTS[one].name).join(", ")}.`);
        } else if (type === "shows") {
          scene.cut("teacher", cut);
          light(n, { cut, look: "lit" });
          sound("cut", cut, false);
        } else if (type === "turn") {
          cover(row);
          setMyTurn(true);
          setSays(["You", isLesson ? TEACHES[row] : ""]);
        } else if (type === "cut") {
          scene.cut("me", cut, more.isOnBeat);
          light(n, { cut, look: more.isOnBeat ? "gold" : "mine" });
          sound("cut", cut, true);
        } else if (type === "move") setSays([MOVES[more.id].name, round.current?.isMine() ? MOVES[more.id].says : ""]);
        else if (type === "miss") {
          scene.stumble("me");
          light(n, { cut: more.wanted, look: "wrong" });
          if (!isLesson) scene.set({ lanterns: KATA.MISSES - more.misses });
          sound("miss");
          setMyTurn(false);
          setSays(["Not quite", `It went ${CUTS[more.wanted].name} there. Look again, it's slower this time.`]);
        } else if (type === "row") {
          scene.set({ plates: row + 1 });
          setMyTurn(false);
        }
        else {
          round.current = null;
          setMyTurn(false);
          if (type === "done") {
            scene.bow("teacher");
            scene.bow("me");
            sound("done");
          }
          onDone({ type, ...more });
        }
      },
    });
    round.current.start(performance.now());
  }

  function teach() {
    setAt("lesson");
    setSays(["Look", "It gets up."]);
    drawn.current?.rise();
    play(FIRST_STEPS, Infinity, () => {
      learned();
      setAt("over");
      setSays(["That's all there is to it", `A round has three rows, and with the third mistake it's over. On the beat it looks better, but nobody counts that.`]);
    });
  }
  function learned() {
    storeFirstSteps();
    setKnows(true);
  }

  async function start() {
    learned();
    setBusy(true);
    drawn.current?.rise();
    const { state, refusal } = await latest.current.dojo.startKata();
    setBusy(false);
    if (!drawn.current) return; // closed meanwhile
    if (refusal) {
      setSays(["Not now", refusal]);
      return;
    }
    const { id, rows } = state.kata.round;
    setAt("round");
    setPlayed(true);
    setSays(["Look", "It gets up."]);
    play(rows, KATA.MISSES, async ({ type, answers, misses, onBeat, cuts }) => {
      setAt("over");
      if (type === "over") {
        setSays(["Three mistakes", "So that round is over. It costs nothing."]);
        return;
      }
      setSays(["Well done", ""]);
      setBusy(true);
      const { round: result, refusal: why } = await latest.current.dojo.finishKata({ id, answers, misses });
      setBusy(false);
      const style = onBeat === cuts ? "And all of it on the beat." : onBeat > 0 ? `On the beat ${onBeat} times out of ${cuts}.` : "";
      if (why) setSays(["Well done", `But nobody wrote it down. ${why}`]);
      else if (result.worthMs > 0) setSays(["Well done", `That's worth ${duration(result.worthMs)} of training. ${style}`]);
      else setSays(["Well done", `Today's ${kata.roundsPerDay} are already counted, so this one was for the beauty of it. ${style}`]);
    });
  }

  async function choose(id) {
    setBusy(true);
    const { refusal } = await latest.current.dojo.chooseMove(id);
    setBusy(false);
    setAt("over");
    setSays(refusal ? ["Not now", refusal] : [MOVES[id].name, `${arrowsOf(MOVES[id].cuts)}. You know this one now, and it's in the next round.`]);
  }

  const cut = (one) => round.current?.cut(one, performance.now());
  function onKeyDown(event) {
    const { code, repeat, ctrlKey, metaKey, altKey } = event;
    if (!isPlaying || repeat || ctrlKey || metaKey || altKey || !CUT_OF_KEY[code]) return;
    event.preventDefault();
    cut(CUT_OF_KEY[code]);
  }
  function onPointerMove({ clientX, clientY }) {
    const one = swipe.current && cutOfSwipe(clientX - swipe.current[0], clientY - swipe.current[1]);
    if (!one) return;
    swipe.current = null; // one swipe, one cut
    cut(one);
  }

  const { roundsLeft, roundsPerDay, worthMs, moves, offer, nextChoiceAt } = kata;
  const counts = roundsLeft === 0
    ? `Today's ${roundsPerDay} rounds are done. More are just for fun.`
    : `${roundsLeft} ${roundsLeft < roundsPerDay ? "more " : ""}${roundsLeft === 1 ? "round counts" : "rounds count"} today, ${duration(worthMs)} of training each.`;
  const [title, text] = says ?? ["Kata", knows ? counts : "There's a training uniform on the mat. Nobody is in it."];

  return (
    // The world outside leaves the keys to whatever has data-own-keys, or he would walk off the mat.
    <dialog
      ref={dialogRef} className="close-up kata" aria-label="Kata" tabIndex={-1} data-own-keys onKeyDown={onKeyDown}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <canvas
        ref={canvasRef} className="pixels" role="img" aria-label="A dojo at night. An empty training uniform with a wooden sword shows cuts, and you do them back."
        onPointerDown={({ clientX, clientY }) => { swipe.current = [clientX, clientY]; }} onPointerMove={onPointerMove}
        onPointerUp={() => { swipe.current = null; }} onPointerCancel={() => { swipe.current = null; }}
      />
      {at !== "choose" && at !== "moves" && <p role="status" data-on="true"><b>{title}</b><span>{text}</span></p>}
      <p className="aloud" role="status">{isPlaying && aloud}</p>

      {(at === "choose" || at === "moves") && (
        <section aria-label={at === "choose" ? "Choose a new move" : "Your moves"}>
          <h2>{at === "choose" ? "Choose a new move" : `Your moves, ${moves.length} so far`}</h2>
          <ul>
            {(at === "choose" ? offer ?? [] : [...moves].reverse()).map((id) => (
              <li key={id}>
                <Move {...MOVES[id]} onChoose={at === "choose" ? () => choose(id) : null} isBusy={isBusy} />
              </li>
            ))}
          </ul>
          <button type="button" className="quiet" onClick={() => setAt("door")}>Back</button>
        </section>
      )}

      {isPlaying && (
        <div className="cuts" data-on={isMyTurn}>
          {BUTTONS.map((one) => <button key={one} type="button" aria-label={CUTS[one].name} onClick={() => cut(one)}>{CUTS[one].arrow}</button>)}
          <button type="button" className="quiet" onClick={at === "lesson" ? start : onClose}>{at === "lesson" ? "Skip" : "Leave"}</button>
        </div>
      )}
      {(at === "door" || at === "over") && (
        <div>
          {!knows && <button type="button" className="primary" onClick={teach}>Step on the mat</button>}
          {!knows && <button type="button" className="quiet" disabled={isBusy} onClick={start}>I know how this goes</button>}
          {knows && offer && <button type="button" className="primary" onClick={() => setAt("choose")}>Choose a new move</button>}
          {knows && <button type="button" className={offer ? "quiet" : "primary"} disabled={isBusy} onClick={start}>{hasPlayed ? "Once more" : "Start a round"}</button>}
          {knows && at === "door" && moves.length > 0 && <button type="button" className="quiet" onClick={() => setAt("moves")}>Your moves</button>}
          {knows && at === "door" && <button type="button" className="quiet" onClick={teach}>How it works</button>}
          <button type="button" className="quiet" onClick={onClose}>Leave</button>
          {knows && <small>{says && counts} {!offer && nextChoiceAt && `The next move to choose comes at level ${nextChoiceAt}.`}</small>}
        </div>
      )}
    </dialog>
  );
}

function Move({ name, cuts, family, says, onChoose, isBusy }) {
  const inside = <><b>{name}</b><kbd aria-label={[...cuts].map((one) => CUTS[one].name).join(", ")}>{arrowsOf(cuts)}</kbd><span>{says}</span><i>{FAMILIES[family].name}</i></>;
  return onChoose ? <button type="button" disabled={isBusy} onClick={onChoose}>{inside}</button> : inside;
}
