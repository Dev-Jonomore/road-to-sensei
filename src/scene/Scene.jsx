// src/scene/Scene.jsx: the earlier scene, drawn as SVG. The game shows PixelScene.jsx now; this one is
// kept in the art desk, where it can be saved as a file to draw on.
import { ACTIVITIES } from "../../shared/rules.js";
import { City } from "./City.jsx";
import { Room } from "./Room.jsx";
import { Weather } from "./Weather.jsx";

/** @param lamp from rules.describe(), or null when it's out */
export function Scene({ activityId, lamp = null, season, now = 0 }) {
  const left = lamp ? (lamp.burnsUntil - now) / (lamp.burnsUntil - lamp.litAt) : 0;
  return (
    <div className="scene" data-lit={Boolean(lamp)} style={{ "--accent": ACTIVITIES[activityId].color }}>
      <City />
      <Weather season={season} />
      <Room activityId={activityId} done={lamp ? 1 - left : 0} />
    </div>
  );
}
