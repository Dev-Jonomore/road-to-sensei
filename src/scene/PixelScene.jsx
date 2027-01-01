// src/scene/PixelScene.jsx: the picture at the top, in pixels. The lamp in it is the real timer: each
// of its six panes is a sixth of the time, and they go dark from the top. Takes what Scene takes.
import { useEffect, useRef } from "react";
import { ACTIVITIES } from "../../shared/rules.js";
import { prefersStillness } from "./canvas.js";
import { createStage } from "./pixel/stage.js";

/**
 * @param lamp from rules.describe(), or null when it's out
 * @param asleep true once everything on the list is done
 * @param belt an id from BELTS in shared/rules.js
 * @param children what lies on top of the picture
 */
export function PixelScene({ activityId, lamp = null, asleep = false, season, now = 0, belt = "white", children }) {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const endsRef = useRef(0);
  const ends = lamp?.burnsUntil ?? 0;
  const left = lamp ? (ends - now) / (ends - lamp.litAt) : 0;
  const oil = left > 0 ? Math.min(1, left) : null;

  useEffect(() => {
    const stage = createStage(canvasRef.current, { still: prefersStillness() });
    stageRef.current = stage;
    return () => stage.stop();
  }, []);

  useEffect(() => {
    // Gone before its time: somebody blew it out.
    const blownOut = oil === null && endsRef.current > now;
    endsRef.current = ends;
    stageRef.current.set({ activityId, word: ACTIVITIES[activityId].kanji, season, belt, oil, asleep, blownOut });
  }, [activityId, season, belt, oil, asleep, ends, now]);

  return (
    <div className="scene" data-lit={oil !== null}>
      <canvas ref={canvasRef} className="pixels" aria-hidden="true" />
      {children}
    </div>
  );
}
