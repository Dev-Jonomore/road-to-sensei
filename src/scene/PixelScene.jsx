// src/scene/PixelScene.jsx: the picture at the top, in pixels. The lamp in it is the real timer: each
// of its six panes is a sixth of the oil it holds, and they go dark from the top.
import { useEffect, useRef } from "react";
import { ACTIVITIES, MINUTE } from "../../shared/rules.js";
import { prefersStillness } from "./canvas.js";
import { createStage } from "./pixel/stage.js";

/**
 * @param oil { share, until } from rules.describe(). Without it there's only the small flame that never goes out
 * @param asleep true once everything on the list is done
 * @param belt an id from BELTS in shared/rules.js
 * @param children what lies on top of the picture
 */
export function PixelScene({ activityId, oil = { share: 0, until: 0 }, asleep = false, season, belt = "white", children }) {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const untilRef = useRef(0);
  const { share, until } = oil;

  useEffect(() => {
    const stage = createStage(canvasRef.current, { still: prefersStillness() });
    stageRef.current = stage;
    return () => stage.stop();
  }, []);

  useEffect(() => {
    const drained = untilRef.current - until > MINUTE; // only somebody's cat makes it run out sooner
    untilRef.current = until;
    stageRef.current.set({ activityId, word: ACTIVITIES[activityId].kanji, season, belt, oil: share, asleep, drained });
  }, [activityId, season, belt, share, until, asleep]);

  return (
    <div className="scene" data-lit={share > 0}>
      <canvas ref={canvasRef} className="pixels" aria-hidden="true" />
      {children}
    </div>
  );
}
