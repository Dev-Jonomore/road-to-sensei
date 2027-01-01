import { useMusic } from "../game/useMusic.js";

/** The switch in the corner of the picture. While it's on, it says what's playing. */
export function Music({ activityId, lit }) {
  const { view: { on, status, name }, toggle } = useMusic(activityId, lit);
  const text = !on ? "Music" : { loading: "Loading", failed: "Didn't load, try again" }[status] ?? name;
  return (
    <button type="button" className="music" aria-pressed={on} aria-label={on ? `Music: ${text}` : text} onClick={toggle}>
      {/* A note, on a grid of 9 x 10 to sit with the pixel scene */}
      <svg viewBox="0 0 9 10" width="18" height="20" shapeRendering="crispEdges" aria-hidden="true">
        <path d="M3 0h6v8h-1v1h-3v-1h-1v-1h1v-1h2v-3h-3v5h-1v1h-2v-1h-1v-2h1v-1h2z" />
      </svg>
      {text}
    </button>
  );
}
