// src/components/Intro.jsx: the story in seven shots, over the whole page.
import { useEffect, useRef, useState } from "react";
import { STORY } from "../../shared/story.js";
import { createFilm } from "../intro/film.js";
import sign from "../intro/sign.png";
import { prefersStillness } from "../scene/canvas.js";
import { Music } from "./Music.jsx";

/**
 * @param music  from useMusic()
 * @param ask    true asks first, for someone who has just arrived. Their click also lets the browser play sound
 * @param onClose called when it's over or skipped
 */
export function Intro({ music, ask, onClose }) {
  const [playing, setPlaying] = useState(!ask);
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  // It starts with a light going out. Whatever was playing goes quiet for that.
  const { stepAside } = music;
  useEffect(() => {
    if (playing) return undefined;
    stepAside(true);
    return () => stepAside(false);
  }, [playing, stepAside]);
  return (
    <dialog ref={ref} className="intro" aria-label="The story so far" onCancel={(event) => { event.preventDefault(); onClose(); }}>
      {playing ? <Film music={music} onClose={onClose} /> : (
        <div className="intro-door">
          <img src={sign} width="216" height="205" alt="Road to Sensei" />
          <p>It starts with a light going out.</p>
          <div className="choices">
            <button type="button" className="primary" onClick={() => setPlaying(true)}>Watch the story</button>
            <button type="button" className="quiet" onClick={onClose}>Skip it</button>
          </div>
        </div>
      )}
    </dialog>
  );
}

function Film({ music, onClose }) {
  const [{ parts, shot }, say] = useState({ parts: [], shot: 0 });
  const film = useRef(null);
  const all = useRef(null);
  const frame = useRef(null);
  const room = useRef(null);
  const picture = useRef(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);

  const { score } = music;
  useEffect(() => {
    film.current = createFilm({
      frame: frame.current, room: room.current, picture: picture.current, still: prefersStillness(),
      onSay: (nextParts, nextShot) => say({ parts: nextParts, shot: nextShot }), onEnd: () => close.current(),
    });
    film.current.start();
    score(film.current.seconds);
    all.current.focus();
    return () => {
      film.current.stop();
      score(null);
    };
  }, [score]);

  function onKeyDown(event) {
    if (event.target.closest("button")) return;
    if (["ArrowRight", " ", "Enter"].includes(event.key)) film.current.next();
    else if (event.key === "ArrowLeft") film.current.back();
    else return;
    event.preventDefault();
  }

  return (
    <div
      ref={all} className="film" tabIndex={-1} onKeyDown={onKeyDown}
      onClick={(event) => { if (!event.target.closest("button")) film.current.next(); }}
    >
      <Music music={music} />
      <button type="button" className="film-skip" onClick={onClose}>Skip</button>
      <div className="film-area">
        <div ref={frame} className="film-frame" aria-hidden="true">
          <canvas ref={room} className="pixels" />
          <canvas ref={picture} className="pixels" />
        </div>
      </div>
      <div className="film-words">
        <p aria-live="polite">{parts.map((part) => <span key={part}>{part} </span>)}</p>
        <div className="film-foot">
          <ol aria-hidden="true">{STORY.map((_, i) => <li key={i} data-done={i <= shot} />)}</ol>
          <button type="button" className="quiet" onClick={() => film.current.next()}>{shot === STORY.length - 1 ? "Start" : "Next"}</button>
        </div>
      </div>
    </div>
  );
}
