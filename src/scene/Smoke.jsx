// src/scene/Smoke.jsx: the thread of smoke above the ember. Straight at first, then it curls.
import { useEffect, useRef } from "react";
import { prefersStillness } from "./canvas.js";

const RIBBONS = [{ phase: 0, spread: 34, alpha: 0.5 }, { phase: 2.1, spread: 46, alpha: 0.3 }, { phase: 4.4, spread: 24, alpha: 0.26 }];
const STEPS = 60;

/** @param share where the ember is, from 0 (left) to 1 (right) */
export function Smoke({ share }) {
  const canvasRef = useRef(null);
  const shareRef = useRef(share);
  useEffect(() => { shareRef.current = share; }, [share]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const g = canvas.getContext("2d");

    function draw(seconds) {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const { clientWidth: width, clientHeight: height } = canvas;
      if (canvas.width !== Math.round(width * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, width, height);
      const ember = shareRef.current * width;
      for (const { phase, spread, alpha } of RIBBONS) {
        const fade = g.createLinearGradient(0, height, 0, 0);
        fade.addColorStop(0, `rgba(226, 220, 238, ${alpha})`);
        fade.addColorStop(0.45, `rgba(226, 220, 238, ${alpha * 0.42})`);
        fade.addColorStop(1, "rgba(226, 220, 238, 0)");
        g.fillStyle = fade;
        g.beginPath();
        // Up one edge of the ribbon and back down the other. It widens as it rises.
        for (let i = -STEPS; i <= STEPS; i++) {
          const rise = 1 - Math.abs(i) / STEPS;
          const middle = ember + rise * rise * spread
            * (Math.sin(rise * 6 - seconds * 0.8 + phase) + 0.4 * Math.sin(rise * 14 - seconds * 1.5 + phase * 2));
          g.lineTo(middle + Math.sign(i) * (0.6 + rise * 5), height * (1 - rise));
        }
        g.fill();
      }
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
  }, []);

  return <canvas ref={canvasRef} className="smoke" aria-hidden="true" />;
}
