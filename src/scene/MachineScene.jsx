// src/scene/MachineScene.jsx: the drinks machine from close up, over the world outside. You stay where you are out there.
import { useEffect, useRef, useState } from "react";
import { FINDS } from "../../shared/finds.js";
import { WORDS } from "../../shared/weather.js";
import { prefersStillness } from "./canvas.js";

const CANS = 12;

/**
 * @param machine { sold(), take(slot), ask(isKick) }, see game/machine.js
 * @param isRich  true for the one in the bamboo
 * @param weather what falls in front of it, see shared/weather.js
 * @param onFound hears every thing that came out, by its name in shared/finds.js
 */
export function MachineScene({ machine, isRich, weather, onFound, onClose }) {
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const drawnRef = useRef(null);
  const latest = useRef(null);
  useEffect(() => { latest.current = { machine, weather, onFound, onClose }; });
  const [found, setFound] = useState(null); // what's held up right now
  const [isEmpty, setEmpty] = useState(() => machine.sold().length === CANS);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    let isOver = false;
    let drawn = null;

    /** When nobody answers the coin comes back. Without an answer it would hum forever. */
    async function answer(isKick) {
      const { what, more } = await latest.current.machine.ask(isKick).catch(() => ({ what: "coin_back" }));
      if (!isOver) drawn.give(what, { more });
    }
    function hear({ type, slot, what }) {
      if (type === "pressed" || type === "flap" || type === "ready") setFound(null);
      if (type === "pressed") {
        latest.current.machine.take(slot);
        answer(false);
      } else if (type === "kick" && drawn.look().owes) answer(true);
      else if (type === "takes") {
        setFound(what);
        latest.current.onFound(what);
      } else if (type === "ready") {
        const sold = latest.current.machine.sold();
        drawn.set({ sold });
        setEmpty(sold.length === CANS);
      }
    }

    import("./pixel/machine/machine.js").then(({ createMachine }) => {
      if (isOver) return undefined;
      drawn = createMachine(canvasRef.current, { rich: isRich, weather: latest.current.weather, sold: latest.current.machine.sold(), still: prefersStillness(), onEvent: hear });
      drawnRef.current = drawn;
      return drawn.ready;
    }).catch((error) => {
      console.warn("The drinks machine didn't load", error.message);
      if (!isOver) latest.current.onClose();
    });
    return () => {
      isOver = true;
      drawn?.stop();
      drawnRef.current = null;
    };
  }, [isRich]);

  const kick = () => drawnRef.current?.kick();
  function onKeyDown({ code, repeat, ctrlKey, metaKey, altKey }) {
    if (repeat || ctrlKey || metaKey || altKey) return;
    const number = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
    if (number) drawnRef.current?.press(Number(number) - 1);
    if (code === "KeyK") kick();
  }
  function onPointerDown({ nativeEvent: { offsetX, offsetY } }) {
    const slot = drawnRef.current?.slotAt(offsetX, offsetY) ?? null;
    if (slot !== null) drawnRef.current.press(slot);
  }

  return (
    // The world outside leaves the keys to whatever has data-own-keys, or he would walk away from the machine.
    <dialog
      ref={dialogRef} className="close-up" aria-label="The drinks machine" data-own-keys onKeyDown={onKeyDown}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
    >
      <canvas
        ref={canvasRef} className="pixels" role="img" onPointerDown={onPointerDown}
        aria-label={`A drinks machine glows ${WORDS[weather].there}. Every can has only a question mark on it. A black cat looks at the flap. Press 1 to 9 for a can, and K to kick it.`}
      />
      <p role="status" data-on={found !== null}>{found && <><b>{FINDS[found].name}</b><span>{FINDS[found].says}</span></>}</p>
      <div>
        <button type="button" className="primary" onClick={kick}>{isEmpty ? "Kick it anyway" : "Kick it"}</button>
        <button type="button" className="quiet" onClick={onClose}>Walk on</button>
      </div>
    </dialog>
  );
}
