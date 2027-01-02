// src/scene/TeaScene.jsx: the picture at the top while the student runs the tea shop. He works by himself
// until you tap somewhere.
import { useEffect, useRef } from "react";
import { prefersStillness } from "./canvas.js";
import { createTeaScene } from "./pixel/tea/scene.js";

/**
 * @param oil  { share } from rules.describe()
 * @param shop from rules.describe()
 * @param children what lies on top of the picture
 */
export function TeaScene({ oil, shop, belt, children }) {
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const level = Math.ceil(oil.share * 100) / 100; // the lamp in the room doesn't show more than that
  const { cups, tables } = shop;
  const isOpen = shop.guestsPerHour > 0;

  useEffect(() => {
    const scene = createTeaScene(canvasRef.current, { still: prefersStillness() });
    sceneRef.current = scene;
    return () => scene.stop();
  }, []);

  useEffect(() => sceneRef.current.set({ oil: level, belt, cups, tables, isOpen }), [level, belt, cups, tables, isOpen]);

  return (
    <div className="scene tea" data-lit={oil.share > 0}>
      <canvas
        ref={canvasRef} className="pixels" tabIndex={0} role="application"
        aria-label="Your tea room. Your student works by himself. Tap a teapot and then a guest to do it yourself, or walk with the arrow keys and press E."
      />
      {children}
    </div>
  );
}
