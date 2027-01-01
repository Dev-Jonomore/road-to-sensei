// src/scene/Scene.jsx: the picture at the top. The stick at the bottom of it is the real timer.
import { ACTIVITIES } from "../../shared/rules.js";
import { City } from "./City.jsx";
import { Room } from "./Room.jsx";
import { Smoke } from "./Smoke.jsx";
import { Weather } from "./Weather.jsx";

/** @param stick from rules.describe(), or null when nothing is burning */
export function Scene({ activityId, stick = null, season, now = 0 }) {
  const length = stick && stick.burnsUntil - stick.litAt;
  const left = stick ? (stick.burnsUntil - now) / length : 0;
  return (
    <div className="scene" data-lit={Boolean(stick)} style={{ "--accent": ACTIVITIES[activityId].color }}>
      <City />
      <Weather season={season} />
      <Room activityId={activityId} done={stick ? 1 - left : 0} />
      <div className="tray">
        {stick && (
          <div className="burning">
            <Smoke share={left} />
            <span className="ash" style={{ left: `${left * 100}%` }} />
            <span className="stick" style={{ width: `${left * 100}%` }} />
            {/* While the ember is still right of this paper band, nobody can blow the stick out. */}
            <span className="band" style={{ left: `${((stick.burnsUntil - stick.safeUntil) / length) * 100}%` }} data-passed={now >= stick.safeUntil} />
            <span className="ember" style={{ left: `${left * 100}%` }} />
          </div>
        )}
        <span className="dish" />
      </div>
    </div>
  );
}
