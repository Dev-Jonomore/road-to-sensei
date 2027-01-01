// src/scene/Scene.jsx: the earlier scene, drawn as SVG. The game shows PixelScene.jsx now; this one is
// kept in the art desk, where it can be saved as a file to draw on.
import { ACTIVITIES } from "../../shared/rules.js";
import { City } from "./City.jsx";
import { Room } from "./Room.jsx";
import { Weather } from "./Weather.jsx";

/** @param oil { share } from rules.describe() */
export function Scene({ activityId, oil, season }) {
  return (
    <div className="scene" data-lit={oil.share > 0} style={{ "--accent": ACTIVITIES[activityId].color }}>
      <City />
      <Weather season={season} />
      <Room activityId={activityId} done={1 - oil.share} />
    </div>
  );
}
