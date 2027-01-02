// src/scene/MachineScene.jsx: the drinks machine from close up, over the world outside. You stay where you are out there.
import { useEffect, useRef, useState } from "react";
import { FINDS } from "../../shared/finds.js";
import { amount } from "../../shared/format.js";
import { WORDS } from "../../shared/weather.js";
import { prefersStillness } from "./canvas.js";

const CANS = 12;

/**
 * @param machine { sold(), take(slot), owes(), ask(isKick) }, see game/machine.js
 * @param price   of a can, in coins. coins: what I have. left: how many more I may have from this one today
 * @param isRich  true for the one in the bamboo
 * @param weather what falls in front of it, see shared/weather.js
 * @param onFound hears every thing that came out, by its name in shared/finds.js
 */
export function MachineScene({ machine, price, coins, left, isRich, weather, onFound, onClose }) {
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const drawnRef = useRef(null);
  const isBusy = useRef(false); // from a press, or a kick that asks, until it's ready again
  const latest = useRef(null);
  useEffect(() => { latest.current = { machine, weather, onFound, onClose }; });
  const [found, setFound] = useState(null); // what's held up right now
  const [refusal, setRefusal] = useState(null); // why nothing came of it, in words
  const sold = machine.sold();
  const isEmpty = sold.length === CANS;
  const gone = sold.join();

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  // The others' cans arrive when they arrive. Not while one of mine is on its way down.
  useEffect(() => {
    if (!isBusy.current) drawnRef.current?.set({ sold: gone ? gone.split(",").map(Number) : [] });
  }, [gone]);

  useEffect(() => {
    let isOver = false;
    let drawn = null;

    /** When nobody answers the coin comes back. Without an answer it would hum forever. */
    async function answer(isKick) {
      const { what, more, refusal: why } = await latest.current.machine.ask(isKick).catch(() => ({ what: "coin_back" }));
      if (isOver) return;
      if (why) setRefusal(why);
      give(what, more);
    }
    /** After a kick, the picture only listens from its next step on, and an answer can be quicker than that. */
    function give(what, more, tries = 20) {
      if (isOver || drawn.give(what, { more })) return;
      if (tries > 0) window.setTimeout(give, 50, what, more, tries - 1);
      else drawn.give("coin_back"); // something only a newer version knows
    }
    /** Only the server knows whether it owes anything. Without that, a kick that the picture waits on brings nothing. */
    function kicked() {
      const owes = latest.current.machine.owes();
      if (isBusy.current || !(owes || drawn.look().owes)) return;
      isBusy.current = true;
      setRefusal(null);
      if (owes) answer(true);
      else window.setTimeout(give, 0, null);
    }
    function hear({ type, slot, what }) {
      if (type === "pressed" || type === "flap" || type === "ready") setFound(null);
      if (type === "pressed") {
        isBusy.current = true;
        setRefusal(null);
        latest.current.machine.take(slot);
        answer(false);
      } else if (type === "kick") kicked();
      else if (type === "takes") {
        setFound(what);
        latest.current.onFound(what);
      } else if (type === "ready") {
        isBusy.current = false;
        drawn.set({ sold: latest.current.machine.sold() });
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
      <p role="status" data-on={found !== null || refusal !== null}>
        {found ? <><b>{FINDS[found].name}</b><span>{FINDS[found].says}</span></> : refusal}
      </p>
      <div>
        <small>{price} coins a can. You have {amount(coins)}{left > 0 ? `, and ${left} more to go here today.` : ". That's all from this one today."}</small>
        <button type="button" className="primary" onClick={kick}>{isEmpty ? "Kick it anyway" : "Kick it"}</button>
        <button type="button" className="quiet" onClick={onClose}>Walk on</button>
      </div>
    </dialog>
  );
}
