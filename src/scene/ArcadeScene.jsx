// src/scene/ArcadeScene.jsx: the arcade from close up: a dark room with a cabinet for each game in shared/arcade.js, and the
// one you play in a frame over all of it. The games are pages of their own, made by scripts/arcade.js, with their own scores.
import { useEffect, useRef, useState } from "react";
import { CABINETS } from "../../shared/arcade.js";

// The pictures on the cabinets, by id. Whatever is in src/arcade/ is in here, so a new cabinet needs no line of its own.
const PICTURES = import.meta.glob("../arcade/*.png", { eager: true, import: "default", query: "?url" });

/** @param onPlaying hears true while a game is open, and false again */
export function ArcadeScene({ onPlaying, onClose }) {
  const dialogRef = useRef(null);
  const last = useRef(Object.keys(CABINETS)[0]); // the cabinet you stood at
  const [game, setGame] = useState(null); // the id of the one that's being played

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    onPlaying(game !== null);
    if (!game) dialogRef.current.querySelector(`[data-game="${last.current}"]`)?.focus();
  }, [game, onPlaying]);
  useEffect(() => () => onPlaying(false), [onPlaying]);

  const back = () => setGame(null);
  /** Escape leaves the game first, and then the arcade. */
  const escape = () => (game ? back() : onClose());
  function onKeyDown(event) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    if (!event.repeat) escape();
  }
  // Keys go to whatever has the focus, so the game gets it. Then Escape is pressed in there, where this dialog can't hear it.
  function onLoad({ currentTarget: frame }) {
    frame.focus();
    frame.contentWindow.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) back();
    }, true);
  }
  function play(id) {
    last.current = id;
    setGame(id);
  }

  return (
    // The world outside leaves the keys to whatever has data-own-keys, or he would walk off while you play.
    <dialog
      ref={dialogRef} className="close-up arcade" aria-label="The arcade" data-own-keys data-playing={game !== null} onKeyDown={onKeyDown}
      onCancel={(event) => { event.preventDefault(); escape(); }}
    >
      {game ? (
        <>
          <header>
            <button type="button" className="quiet" onClick={back}>Back</button>
            <b>{CABINETS[game].name}</b>
          </header>
          <iframe key={game} src={`/arcade/${game}/`} title={CABINETS[game].name} allow="autoplay; fullscreen; clipboard-write" onLoad={onLoad} />
        </>
      ) : (
        <>
          <h2>The arcade</h2>
          <ul>
            {Object.entries(CABINETS).map(([id, { name, says }]) => (
              <li key={id}>
                <img src={PICTURES[`../arcade/${id}.png`]} width="480" height="300" alt="" />
                <b>{name}</b>
                <span>{says}</span>
                <button type="button" className="primary" data-game={id} aria-label={`Play ${name}`} onClick={() => play(id)}>Play</button>
                <a href={`/arcade/${id}.html`} download={`${id}.html`}>Download for a computer</a>
              </li>
            ))}
          </ul>
          <button type="button" className="quiet" onClick={onClose}>Leave</button>
        </>
      )}
    </dialog>
  );
}
