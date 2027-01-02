// src/scene/TeaScene.jsx: the picture at the top while the student runs the tea shop. He works by himself
// until you tap somewhere.
import { useEffect, useRef, useState } from "react";
import { Spots } from "../components/Spots.jsx";
import { prefersStillness } from "./canvas.js";
import { createTeaScene } from "./pixel/tea/scene.js";

const percent = (share) => Math.ceil(share * 100) / 100; // the room doesn't show more than that, and 0 only when nothing is left

/**
 * @param oil  { share } from rules.describe()
 * @param shop from rules.describe(): its tables, its cups, and the leaves that are left
 * @param spots what can be tapped beside everything he works with, see Spots.jsx: chest, shelf, lamp, door
 * @param children what lies on top of the picture
 */
export function TeaScene({ oil, shop, belt, spots = {}, children }) {
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const [boxes, setBoxes] = useState({});
  const level = percent(oil.share);
  const leaves = percent(shop.leavesLeft / shop.chestHolds);
  const { cups, tables } = shop;
  const isOpen = shop.guestsPerHour > 0;

  useEffect(() => {
    const scene = createTeaScene(canvasRef.current, { still: prefersStillness(), onLayout: setBoxes });
    sceneRef.current = scene;
    return () => scene.stop();
  }, []);

  useEffect(() => sceneRef.current.set({ oil: level, leaves, belt, cups, tables, isOpen }), [level, leaves, belt, cups, tables, isOpen]);

  return (
    <div className="scene tea" data-lit={oil.share > 0}>
      <canvas
        ref={canvasRef} className="pixels" tabIndex={0} role="application"
        aria-label="Your tea room. Your student makes the tea and serves it by himself. Tap a teapot and then a guest to do it yourself, or walk with the arrow keys and press E."
      />
      <Spots boxes={boxes} spots={spots} />
      {children}
    </div>
  );
}
