// src/components/Music.jsx: the switch for the music, and which song plays.
import { useId } from "react";
import { ACTIVITIES, songsAt } from "../../shared/rules.js";
import { SHUFFLE } from "../game/music.js";

const textOf = ({ on, status, name }) => (!on ? "Music" : { loading: "Loading", failed: "Didn't load, try again" }[status] ?? (name || "Music"));

/** A note, on a grid of 9 x 10 to sit with the pixel scene. */
const Note = () => (
  <svg viewBox="0 0 9 10" width="18" height="20" shapeRendering="crispEdges" aria-hidden="true">
    <path d="M3 0h6v8h-1v1h-3v-1h-1v-1h1v-1h2v-3h-3v5h-1v1h-2v-1h-1v-2h1v-1h2z" />
  </svg>
);

/** The switch in the corner of the intro. While it's on, it says what's playing. */
export function Music({ music: { view, toggle } }) {
  const text = textOf(view);
  return (
    <button type="button" className="music" aria-pressed={view.on} aria-label={view.on ? `Music: ${text}` : text} onClick={toggle}>
      <Note /><span>{text}</span>
    </button>
  );
}

/** The sign on the picture that opens the songs. It has a dot while there's one that hasn't played here yet. */
export function MusicSign({ music: { view }, activityId, summary, isOpen, onOpen }) {
  const text = textOf(view);
  const hasNew = unlockedOf(activityId, summary).some((song) => !view.heard.includes(song)) && view.heard.length > 0;
  return (
    <button
      type="button" className="music" data-on={view.on} data-new={hasNew} aria-expanded={isOpen}
      aria-label={`${view.on ? `Music: ${text}` : "Music, off"}${hasNew ? ". There's a new song" : ""}`} onClick={onOpen}
    >
      <Note /><span>{text}</span>
    </button>
  );
}

const levelIn = ({ activities }, activityId) => activities.find(({ id }) => id === activityId).level;
const unlockedOf = (activityId, summary) => songsAt(activityId, levelIn(summary, activityId));

/** The songs for what's going on now: shuffled, or always the same one. @param activityId whose songs these are */
export function Songs({ music: { view, toggle, choose }, activityId, summary }) {
  const activity = ACTIVITIES[activityId];
  const unlocked = unlockedOf(activityId, summary);
  const group = useId(); // the panel and the menu can both be open
  const row = (id, name, hint, isLocked = false) => (
    <li key={id}>
      <label>
        <input type="radio" name={group} checked={view.pick === id} disabled={isLocked} onChange={() => choose(id)} />
        <b>{name}</b> {hint && <span>{hint}</span>}
      </label>
    </li>
  );
  return (
    <section className="songs" aria-labelledby="songs-title">
      <h2 id="songs-title">Music for {activity.name.toLowerCase()}</h2>
      <button type="button" className={view.on ? "quiet" : "primary"} aria-pressed={view.on} onClick={toggle}>
        {view.on && view.status === "failed" ? "Didn't load, try again" : view.on ? "Turn it off" : "Turn it on"}
      </button>
      <ul style={{ "--accent": activity.color }}>
        {row(SHUFFLE, "Shuffle", unlocked.length > 1 ? "one after the other, in any order" : "as soon as there's more than one")}
        {activity.songs.map(({ id, name, level }) => {
          if (!unlocked.includes(id)) return row(id, name, `at level ${level} in ${activity.name.toLowerCase()}`, true);
          return row(id, name, view.song === id ? "playing" : !view.heard.includes(id) && "new");
        })}
      </ul>
    </section>
  );
}
