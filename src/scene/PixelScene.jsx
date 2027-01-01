// src/scene/PixelScene.jsx: the picture at the top, in pixels. The lamp in it is the real timer: each
// of its six panes is a sixth of the time, and they go dark from the top. Takes what Scene takes.
import { useEffect, useRef } from "react";
import { prefersStillness } from "./canvas.js";
import { createStage } from "./pixel/stage.js";

/**
 * @param stick from rules.describe(), or null when nothing is burning
 * @param belt  a name from pixel/belts.js
 */
export function PixelScene({ activityId, stick = null, season, now = 0, belt = "white" }) {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const endsRef = useRef(0);
  const ends = stick?.burnsUntil ?? 0;
  const left = stick ? (ends - now) / (ends - stick.litAt) : 0;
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
    stageRef.current.set({ activityId, season, belt, oil, blownOut });
  }, [activityId, season, belt, oil, ends, now]);

  return (
    <div className="scene" data-lit={oil !== null}>
      <canvas ref={canvasRef} className="pixels" aria-hidden="true" />
    </div>
  );
}
