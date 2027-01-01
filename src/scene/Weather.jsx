// src/scene/Weather.jsx: rain, and whatever the season drops, outside the round window.
import { useEffect, useRef } from "react";
import { fitCanvas, prefersStillness } from "./canvas.js";

const WINDOW = { x: 400, y: 226, r: 174 }; // matches Room.jsx
const SEASONS = {
  winter: { rain: 0, drift: 70, color: "#eef3ff", size: [1, 2.6], fall: 22, sway: 16, round: true },
  spring: { rain: 26, drift: 26, color: "#ffc2d6", size: [2, 3.6], fall: 26, sway: 26 },
  summer: { rain: 90, drift: 0 },
  autumn: { rain: 36, drift: 18, color: "#ff9a5c", size: [2.4, 4.2], fall: 30, sway: 30 },
};

const between = (min, max) => min + Math.random() * (max - min);
const wrap = (value, size) => ((value % size) + size) % size;

export function Weather({ season }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const { rain, drift, color, size, fall, sway, round } = SEASONS[season];
    const box = WINDOW.r * 2;
    const drops = Array.from({ length: rain }, () => ({ x: between(0, box), y: between(0, box), speed: between(300, 460) }));
    const flakes = Array.from({ length: drift }, () => ({
      x: between(0, box), y: between(0, box), r: between(...size), phase: between(0, 6.3), speed: between(0.6, 1.4),
    }));

    function draw(seconds) {
      const g = fitCanvas(canvas);
      g.save();
      g.beginPath();
      g.arc(WINDOW.x, WINDOW.y, WINDOW.r, 0, Math.PI * 2);
      g.clip();
      g.translate(WINDOW.x - WINDOW.r, WINDOW.y - WINDOW.r);

      g.strokeStyle = "rgba(190, 215, 255, 0.34)";
      g.lineWidth = 1;
      g.beginPath();
      for (const { x, y, speed } of drops) {
        const dy = wrap(y + seconds * speed, box);
        const dx = wrap(x - seconds * speed * 0.16, box);
        g.moveTo(dx, dy);
        g.lineTo(dx + 2, dy - 12);
      }
      g.stroke();

      g.fillStyle = color;
      for (const { x, y, r, phase, speed } of flakes) {
        const turn = seconds * speed + phase;
        g.globalAlpha = 0.5 + 0.4 * Math.sin(phase * 3);
        g.beginPath();
        g.ellipse(
          wrap(x + Math.sin(turn) * sway, box), wrap(y + seconds * fall * speed, box),
          r, round ? r : r * (0.35 + 0.3 * Math.abs(Math.sin(turn))), turn, 0, Math.PI * 2,
        );
        g.fill();
      }
      g.restore();
    }

    if (prefersStillness()) {
      draw(1);
      return undefined;
    }
    let frame = requestAnimationFrame(function loop(ms) {
      draw(ms / 1000);
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [season]);

  return <canvas ref={canvasRef} className="layer" aria-hidden="true" />;
}
