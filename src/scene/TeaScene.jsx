// src/scene/TeaScene.jsx: the picture while the student runs the tea shop, where he works by himself until you
// tap somewhere. Also the picture when you visit a friend's.
import { useEffect, useRef, useState } from "react";
import { Spots } from "../components/Spots.jsx";
import { prefersStillness } from "./canvas.js";
import { createTeaScene } from "./pixel/tea/scene.js";

const percent = (share) => Math.ceil(share * 100) / 100; // the room doesn't show more than that, and 0 only when nothing is left

/**
 * @param oil  { share } from rules.describe()
 * @param shop from rules.describe(): its tables, its cups, and the leaves that are left
 * @param spots what can be tapped beside everything he works with, see Spots.jsx: chest, shelf, lamp, door
 * @param host  whose shop it is if it isn't yours: { id, name, belt }. Then oil and shop are theirs, and belt stays yours
 * @param weather "rain", "snow" or "clear" behind the door, from weatherAt()
 * @param onLesson turns on the tutorial, and hears how many steps of it are done
 * @param children what lies on top of the picture
 */
export function TeaScene({ oil, shop, belt, skin, host, spots = {}, weather, onLesson, children }) {
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const [boxes, setBoxes] = useState({});
  const level = percent(oil.share);
  const leaves = percent(shop.leavesLeft / shop.chestHolds);
  const { cups, tables } = shop;
  const isOpen = shop.guestsPerHour > 0 && oil.share > 0;
  const isLesson = Boolean(onLesson);
  const lessonRef = useRef(onLesson);
  useEffect(() => { lessonRef.current = onLesson; }, [onLesson]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const scene = createTeaScene(canvas, {
      still: prefersStillness(), onLayout: setBoxes, onLesson: (done) => lessonRef.current?.(done),
      onThing: (name) => canvas.parentElement.querySelector(`[data-spot="${name}"]`)?.click(), // the same as a tap on it
    });
    sceneRef.current = scene;
    return () => scene.stop();
  }, []);

  const { id: hostId, name: hostName, belt: hostBelt, skin: hostSkin } = host ?? {};
  useEffect(() => sceneRef.current.set({
    oil: level, leaves, belt, skin, cups, tables, isOpen, host: hostId && { id: hostId, name: hostName, belt: hostBelt, skin: hostSkin }, isLesson, weather,
  }), [level, leaves, belt, skin, cups, tables, isOpen, hostId, hostName, hostBelt, hostSkin, isLesson, weather]);

  return (
    <div className="scene tea" data-lit={oil.share > 0}>
      <canvas
        ref={canvasRef} className="pixels" tabIndex={0} role="application"
        aria-label={host
          ? `${host.name}'s tea room. You're a guest here. Tap where you want to sit, or walk with the arrow keys and press E.`
          : "Your tea room. Your student makes the tea and serves it by himself. Tap a teapot and then a guest to do it yourself, or walk with the arrow keys and press E."}
      />
      <Spots boxes={boxes} spots={spots} />
      {children}
    </div>
  );
}
