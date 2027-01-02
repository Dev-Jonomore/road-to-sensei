// src/scene/PixelScene.jsx: the dojo, in pixels. The lamp in it is the real timer: each of its six panes is
// a sixth of the oil it holds, and they go dark from the top.
import { useEffect, useRef, useState } from "react";
import { ACTIVITIES, MINUTE } from "../../shared/rules.js";
import { Spots } from "../components/Spots.jsx";
import { prefersStillness } from "./canvas.js";
import { createStage } from "./pixel/stage.js";

/**
 * @param oil { share, until } from rules.describe(). Without it there's only the small flame that never goes out
 * @param asleep true once everything on the list is done
 * @param belt an id from BELTS in shared/rules.js
 * @param skin an id from SKINS in shared/skins.js, the student without it
 * @param jacket three colors, light, middle, dark; without it the skin's own
 * @param notes how many notes lie in front of the lamp
 * @param spots what can be tapped, see Spots.jsx: window, scroll, you, cat, lamp, tux, notes
 * @param children what lies on top of the picture
 */
export function PixelScene({ activityId, oil = { share: 0, until: 0 }, asleep = false, season, belt = "white", skin, jacket, notes = 0, spots = {}, children }) {
  const canvasRef = useRef(null);
  const stageRef = useRef(null);
  const untilRef = useRef(0);
  const [boxes, setBoxes] = useState({});
  const { share, until } = oil;

  useEffect(() => {
    const stage = createStage(canvasRef.current, { still: prefersStillness(), onLayout: setBoxes });
    stageRef.current = stage;
    return () => stage.stop();
  }, []);

  useEffect(() => {
    const drained = untilRef.current - until > MINUTE; // only somebody's cat makes it run out sooner
    untilRef.current = until;
    stageRef.current.set({ activityId, word: ACTIVITIES[activityId].kanji, season, belt, skin, jacket, oil: share, asleep, notes, drained });
  }, [activityId, season, belt, skin, jacket, share, until, asleep, notes]);

  const tux = spots.lamp && { label: "Tux. He's judging you", onTap: () => stageRef.current.pet() }; // only where anything can be tapped
  return (
    <div className="scene" data-lit={share > 0}>
      <canvas ref={canvasRef} className="pixels" aria-hidden="true" />
      <Spots boxes={boxes} spots={{ ...spots, tux }} />
      {children}
    </div>
  );
}
