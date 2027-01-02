// src/components/Arrival.jsx: who are you? The front door on the first evening, and whoever you could be stands in it.
import { useEffect, useRef, useState } from "react";
import { atStart } from "../../shared/format.js";
import { FIRST_SKIN, SKINS, titleOf } from "../../shared/skins.js";
import { prefersStillness } from "../scene/canvas.js";

const IDS = Object.keys(SKINS);
const SWIPE = 40; // pixels, from where on a finger wants the next one

/**
 * @param summary from rules.describe(). The one in the door wears your belt
 * @param problem why it couldn't be saved
 * @param onPick  hears who it is, and answers with true once that's saved
 * @param onClose called when he's inside, or for not now
 */
export function Arrival({ summary, problem, onPick, onClose }) {
  const [at, setAt] = useState(IDS.indexOf(FIRST_SKIN));
  const [step, setStep] = useState("looks"); // "looks", "saves" while the server writes it down, "enters" while he walks in
  const [isBare, setBare] = useState(false); // the picture didn't load
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const nameRef = useRef(null);
  const doorRef = useRef(null);
  const finger = useRef(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  const id = IDS[at];
  const { belt, rank } = summary;
  const firstBelt = useRef(belt);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    let isOver = false;
    let arrival = null;
    /** The name goes on the wall between the two beams over the door. */
    function place() {
      const { door: [, top, , height] } = arrival.look();
      const name = nameRef.current;
      name.style.top = `${Math.max(name.offsetHeight / 2 + 8, top - height * 0.41)}px`;
    }
    const placeSoon = () => requestAnimationFrame(() => { if (!isOver) place(); });
    import("../scene/pixel/arrive/arrive.js").then(({ createArrival }) => {
      if (isOver) return undefined;
      arrival = createArrival(canvasRef.current, {
        who: FIRST_SKIN, belt: firstBelt.current, still: prefersStillness(), onEvent: ({ type }) => { if (type === "enters") close.current(); },
      });
      doorRef.current = arrival;
      window.addEventListener("resize", placeSoon);
      return arrival.ready.then(() => { if (!isOver) place(); });
    }).catch((error) => {
      console.warn("The door didn't load", error.message);
      if (!isOver) setBare(true);
    });
    return () => {
      isOver = true;
      window.removeEventListener("resize", placeSoon);
      arrival?.stop();
      doorRef.current = null;
    };
  }, []);

  useEffect(() => doorRef.current?.show(id), [id]);

  const isBusy = step !== "looks";
  const turn = (by) => { if (!isBusy) setAt((at + by + IDS.length) % IDS.length); };

  async function enter() {
    setStep("saves");
    if (!(await onPick(id))) setStep("looks"); // `problem` says why
    else if (isBare) onClose();
    else {
      setStep("enters");
      doorRef.current.enter();
    }
  }

  function onKeyDown({ key }) {
    if (key === "ArrowLeft") turn(-1);
    if (key === "ArrowRight") turn(1);
  }

  function onPointerUp({ clientX }) {
    if (finger.current === null) return;
    const moved = clientX - finger.current;
    finger.current = null;
    if (Math.abs(moved) > SWIPE) turn(moved < 0 ? 1 : -1);
  }

  const { name, about } = SKINS[id];
  return (
    <dialog
      ref={dialogRef} className="intro arrival" aria-labelledby="arrival-title" data-step={step} onKeyDown={onKeyDown}
      onCancel={(event) => { event.preventDefault(); if (!isBusy) onClose(); }}
    >
      <div className="arrival-door" onPointerDown={({ clientX }) => { finger.current = clientX; }} onPointerUp={onPointerUp}>
        <canvas ref={canvasRef} className="pixels" aria-hidden="true" />
      </div>
      <h1 id="arrival-title" className="unseen">Who are you?</h1>
      <p ref={nameRef} className="arrival-name" aria-live="polite"><b>{name}</b><span>{atStart(titleOf({ skin: id, rank }).name)}</span></p>
      <button type="button" className="arrival-turn" data-side="left" aria-label="The one before" disabled={isBusy} onClick={() => turn(-1)}>‹</button>
      <button type="button" className="arrival-turn" data-side="right" aria-label="The next one" disabled={isBusy} onClick={() => turn(1)}>›</button>
      <div className="arrival-foot">
        <p>{about}</p>
        {problem
          ? <p className="problem" role="alert">{problem}</p>
          : <p className="hint">It&apos;s only about how you look and what people call you. But you stay who you are until you&apos;re the sensei.</p>}
        <div className="choices">
          <button type="button" className="quiet" disabled={isBusy} onClick={onClose}>Not now</button>
          <button type="button" className="primary" disabled={isBusy} onClick={enter}>That&apos;s me</button>
        </div>
      </div>
    </dialog>
  );
}
