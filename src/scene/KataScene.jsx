// src/scene/KataScene.jsx: the dojo from close up, where you train yourself. The round runs in game/kata.js, the picture is in
// pixel/kata/, and the server says what it was worth. This is what connects them, and everything with letters on it.
import { useEffect, useRef, useState } from "react";
import { duration, sweepsText } from "../../shared/format.js";
import { CUTS, KATA, MOVES, arrowsOf, ownKataOf } from "../../shared/kata.js";
import { FIRST_BOUT } from "../game/bout.js";
import { CUT_OF_KEY, FIRST_STEPS, cutOfSwipe } from "../game/kata.js";
import { readFirstBout, readFirstSteps, storeFirstBout, storeFirstSteps } from "../game/storage.js";
import { createStrings } from "../game/strings.js";
import { Friends, MyMoves, NewMoves } from "./KataLists.jsx";
import { prefersStillness } from "./canvas.js";
import { playBout, playRound } from "./kataPlay.js";

const BUTTONS = ["L", "U", "D", "R"]; // in the order the keys are in
const TEACHES = ["It shows you one cut. Do the same: an arrow key, a swipe, or a button down there.", "Two now. Wait until it's done, and then you.", "And three. Take your time, only the order counts."];
const BLOCKS = ["Now it cuts at you. Press the side it comes from when it gets there, here the right, and then above.", "That's it. Two in a row now: left, and below."];
const LOST = { answers: [], misses: KATA.MISSES };

/**
 * @param kata   from describeKata() in shared/kata.js
 * @param dojo   { startKata, startBout, finishKata, chooseMove, setOwnKata } from game/dojo.js
 * @param onCards goes over to the straw dummies, with your flashcards
 * @param others { players, sweeps, myId }: who there is to spar with, and who has the broom
 * @param beatOf where the beat of the music is, see game/music.js. hasSound: whether the music is on
 * @param weather what falls outside the window, see shared/weather.js. It stays what it was when he came in: at midnight in Japan no round begins anew
 */
export function KataScene({ kata, dojo, others, skin, belt, beatOf, hasSound, weather, onCards, onClose }) {
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const drawn = useRef(null);
  const round = useRef(null);
  const swipe = useRef(null); // where a finger came down
  const latest = useRef(null);
  const hasBroom = others.sweeps?.loser.id === others.myId; // whoever lost last today
  useEffect(() => { latest.current = { dojo, beatOf, hasSound, weather, onClose, hasBroom }; });
  const [strings] = useState(createStrings);
  const [at, setAt] = useState("door"); // "door" before a round, "lesson" and "round" during one, "over" after it, "choose", "moves" and "friends"
  const [says, setSays] = useState(null); // [what's going on, and a bit more]
  const [isMyTurn, setMyTurn] = useState(false);
  const [aloud, setAloud] = useState(""); // for whoever can't see the row
  const [isBusy, setBusy] = useState(false);
  const [hasPlayed, setPlayed] = useState(false);
  const [knows, setKnows] = useState(readFirstSteps);
  const [friend, setFriend] = useState(null); // whom the last one was against, or null
  const [isSlow, setSlow] = useState(prefersStillness); // without all the flying, if that's how somebody likes it
  const boutId = useRef(null); // while one is going on
  const isPlaying = at === "lesson" || at === "round";

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => {
      dialog.close();
      strings.stop();
      if (boutId.current) latest.current.dojo.finishKata({ id: boutId.current, ...LOST });
      boutId.current = null;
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
      scene.set({ hasBroom: latest.current.hasBroom });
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

  useEffect(() => { drawn.current?.set({ hasBroom }); }, [hasBroom]);

  // The button that was pressed is gone with every step, and the keys would go nowhere.
  useEffect(() => { if (!dialogRef.current.contains(document.activeElement)) dialogRef.current.focus(); }, [at]);

  const beatNow = () => latest.current.beatOf(KATA.ACTIVITY) ?? 0;

  /** Starts a round or a bout: play is playRound or playBout. @param onDone hears how it went */
  function begin(play, what, onDone) {
    setAloud("");
    round.current = play({
      scene: drawn.current, beatAt: beatNow, say: setSays, sayAloud: setAloud, setTurn: setMyTurn,
      sound: (name, ...rest) => { if (latest.current.hasSound) strings[name](...rest); },
      onDone(event) {
        round.current = null;
        onDone(event);
      },
    }, what);
    round.current.start(performance.now());
  }

  function teach() {
    setFriend(null);
    setAt("lesson");
    setSays(["Look", "It gets up."]);
    drawn.current?.rise();
    begin(playRound, { rows: FIRST_STEPS, misses: Infinity, teaches: TEACHES }, () => {
      learned();
      setAt("over");
      setSays(["That's all there is to it", `A round has three rows, and with the third mistake it's over. On the beat it looks better, but nobody counts that.`]);
    });
  }
  function learned() {
    storeFirstSteps();
    setKnows(true);
  }

  /** Asks the server, and gets the teacher up meanwhile. @returns the round, or null if there won't be one */
  async function ask(send) {
    setBusy(true);
    drawn.current?.rise();
    const { state, refusal } = await send();
    setBusy(false);
    if (!drawn.current) return null; // closed meanwhile
    if (refusal) {
      setAt("over");
      setSays(["Not now", refusal]);
      return null;
    }
    setAt("round");
    return state.kata.round;
  }

  /** Tells the server how it went. @returns what it was worth, and what came of the bout if it was one, or why it didn't count */
  async function finish({ id, answers, misses, onBeat, cuts }) {
    setBusy(true);
    const { round: result, refusal } = await latest.current.dojo.finishKata({ id, answers, misses });
    setBusy(false);
    const style = onBeat === cuts ? "And all of it on the beat." : onBeat > 0 ? `On the beat ${onBeat} times out of ${cuts}.` : "";
    if (refusal) return { worth: `But nobody wrote it down. ${refusal}` };
    return {
      bout: result.bout,
      worth: result.worthMs > 0 ? `That's worth ${duration(result.worthMs)} of training. ${style}`
        : `Today's ${kata.roundsPerDay} are already counted, so this one was for the beauty of it. ${style}`,
    };
  }

  async function start() {
    learned();
    setFriend(null);
    const round = await ask(() => latest.current.dojo.startKata());
    if (!round) return;
    const { id, rows } = round;
    setPlayed(true);
    setSays(["Look", "It gets up."]);
    begin(playRound, { rows, nameOf: (row) => `Row ${row + 1} of ${rows.length}` }, async ({ type, ...played }) => {
      setAt("over");
      setSays(type === "over" ? ["Three mistakes", "So that round is over. It costs nothing."] : ["Well done", ""]);
      if (type === "over") return;
      const { worth } = await finish({ id, ...played });
      setSays(["Well done", worth]);
    });
  }

  /** Against a friend's kata. Somebody who has never done this is shown how it goes first. */
  function spar(whom) {
    setFriend(whom);
    if (isSlow || readFirstBout()) {
      fight(whom);
      return;
    }
    setAt("lesson");
    drawn.current?.rise();
    begin(playBout, { rows: FIRST_BOUT, misses: Infinity, steps: [4, 3], teaches: BLOCKS }, () => fight(whom));
  }

  async function fight(whom) {
    storeFirstBout();
    round.current = null;
    drawn.current?.hit();
    const started = await ask(() => latest.current.dojo.startBout(whom.id, isSlow));
    if (!started) return;
    const { id, rows } = started;
    const whose = `${whom.name}'s kata`;
    boutId.current = id;
    setSays([whose, "It gets up."]);
    begin(isSlow ? playRound : playBout, { rows, whose, nameOf: (row) => `${whose}, move ${row + 1} of ${rows.length}` }, async ({ type, ...played }) => {
      boutId.current = null;
      setAt("over");
      const isWon = type === "done";
      const title = isWon ? `You got past ${whose}` : `${whose} held`;
      setSays([title, ""]);
      const { worth, bout } = await finish({ id, ...(isWon ? played : LOST) });
      const broom = !bout?.counts ? "" : isWon ? `${whom.name} has the broom today.` : "You have the broom today.";
      setSays([title, isWon ? `${worth} ${broom}` : `Three mistakes, so that's that. ${broom}`]);
    });
  }

  /** Whoever walks away from a bout has lost it, and their friend gets to know. */
  function giveUp() {
    round.current = null;
    drawn.current?.hit();
    setMyTurn(false);
    setAt("over");
    setSays([`${friend.name}'s kata held`, "You walked away from that one."]);
    latest.current.dojo.finishKata({ id: boutId.current, ...LOST });
    boutId.current = null;
  }

  async function saveKata(ids) {
    setBusy(true);
    const { state, refusal } = await latest.current.dojo.setOwnKata(ids);
    setBusy(false);
    return refusal ? { refusal } : { own: ownKataOf(state) };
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

  const toDoor = () => setAt("door");
  const isBetween = at === "door" || at === "over";
  const { roundsLeft, roundsPerDay, worthMs, moves, offer, nextChoiceAt } = kata;
  const counts = roundsLeft === 0
    ? `Today's ${roundsPerDay} rounds are done. More are just for fun.`
    : `${roundsLeft} ${roundsLeft < roundsPerDay ? "more " : ""}${roundsLeft === 1 ? "round counts" : "rounds count"} today, ${duration(worthMs)} of training each.`;
  const [title, text] = says ?? ["Kata", knows ? [counts, sweepsText(others.sweeps, others.myId)].filter(Boolean).join(" ") : "There's a training uniform on the mat. Nobody is in it."];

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
      {(isPlaying || isBetween) && <p role="status" data-on="true"><b>{title}</b><span>{text}</span></p>}
      <p className="aloud" role="status">{isPlaying && aloud}</p>

      {at === "choose" && <NewMoves offer={offer ?? []} isBusy={isBusy} onChoose={choose} onBack={toDoor} />}
      {at === "moves" && <MyMoves kata={kata} isBusy={isBusy} onSave={saveKata} onBack={toDoor} />}
      {at === "friends" && (
        <Friends {...others} bouts={kata.bouts} isSlow={isSlow} isBusy={isBusy} onSlow={setSlow} onSpar={spar} onBack={toDoor} />
      )}

      {isPlaying && (
        <div className="cuts" data-on={isMyTurn}>
          {BUTTONS.map((one) => <button key={one} type="button" aria-label={CUTS[one].name} onClick={() => cut(one)}>{CUTS[one].arrow}</button>)}
          {at === "lesson" ? <button type="button" className="quiet" onClick={friend ? () => fight(friend) : start}>Skip</button>
            : <button type="button" className="quiet" onClick={friend ? giveUp : onClose}>{friend ? "Give up" : "Leave"}</button>}
        </div>
      )}
      {isBetween && (
        <div>
          {!knows && <button type="button" className="primary" onClick={teach}>Step on the mat</button>}
          {!knows && <button type="button" className="quiet" disabled={isBusy} onClick={start}>I know how this goes</button>}
          {knows && offer && <button type="button" className="primary" onClick={() => setAt("choose")}>Choose a new move</button>}
          {knows && friend && <button type="button" className={offer ? "quiet" : "primary"} disabled={isBusy} onClick={() => spar(friend)}>{friend.name} again</button>}
          {knows && <button type="button" className={offer || friend ? "quiet" : "primary"} disabled={isBusy} onClick={start}>{hasPlayed && !friend ? "Once more" : "Start a round"}</button>}
          {knows && <button type="button" className="quiet" disabled={isBusy} onClick={() => setAt("friends")}>{friend ? "Somebody else" : "Spar"}</button>}
          {knows && at === "door" && moves.length > 0 && <button type="button" className="quiet" onClick={() => setAt("moves")}>Your moves</button>}
          {knows && at === "door" && <button type="button" className="quiet" onClick={teach}>How it works</button>}
          {knows && at === "door" && <button type="button" className="quiet" onClick={onCards}>Flashcards</button>}
          <button type="button" className="quiet" onClick={onClose}>Leave</button>
          {knows && <small>{says && counts} {!offer && nextChoiceAt && `The next move to choose comes at level ${nextChoiceAt}.`}</small>}
        </div>
      )}
    </dialog>
  );
}
