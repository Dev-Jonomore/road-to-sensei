// src/scene/canvas.js: the scene's coordinates, and helpers for its two animated layers.

/** The part of the drawing that can show. Nothing important is outside x 90 to 710, because a phone
 *  sees only the middle. The rest is spare wall and floor for wide screens. */
export const VIEW = { x: -200, y: 0, width: 1200, height: 640 };
export const viewBox = `${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`;

export const prefersStillness = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Clears a canvas and sets it up to draw in the same units as the SVG layers, cropped the same way
 * (xMidYMax slice).
 */
export function fitCanvas(canvas) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round(canvas.clientHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  const g = canvas.getContext("2d");
  const scale = Math.max(width / VIEW.width, height / VIEW.height);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, width, height);
  g.setTransform(scale, 0, 0, scale, (width - VIEW.width * scale) / 2 - VIEW.x * scale, height - VIEW.height * scale);
  return g;
}
