// src/scene/pixel/places/grove/light.js: the dark in the bamboo and what shines in it: his lamp, the drinks machine, the fireflies.
import { layer } from "../../outside/people.js";
import { inSteps } from "./grow.js";

const SEES = 50; // cells, as far as the lamp goes
const LEVELS = 8; // of a light that gets brighter and darker

const made = new Map();
/** A round light in steps, in this colour. full: the part of it that's equally bright. */
function round(reach, full, strength, [red, green, blue]) {
  const key = [reach, full, strength, red, green].join(" ");
  if (!made.has(key)) {
    const image = layer(reach * 2 + 1, reach * 2 + 1);
    const c = image.getContext("2d");
    const pixels = c.createImageData(image.width, image.height);
    for (let y = 0; y < image.height; y += 1) {
      for (let x = 0; x < image.width; x += 1) {
        const far = Math.hypot(x - reach, (y - reach) * 1.08) / reach;
        pixels.data.set([red, green, blue, 255 * strength * inSteps((1 - far) / (1 - full), x, y, 6)], (y * image.width + x) * 4);
      }
    }
    c.putImageData(pixels, 0, 0);
    made.set(key, image);
  }
  return made.get(key);
}
const inLevels = (value) => Math.round(value * LEVELS) / LEVELS;

export function createLight({ g, view, art }) {
  const shade = layer(1, 1);
  const c = shade.getContext("2d");
  const at = (pen, image, x, y, left = 0, top = 0) => pen.drawImage(image, Math.round(x) - (image.width >> 1) - left, Math.round(y) - (image.height >> 1) - top);

  /**
   * @param lamps [{ x, y }] whoever carries one. time in seconds
   * @param flies [{ x, y, light }]
   * @param warm 0 to 1, how near he is to the spring
   * @param machine [x, y] the middle of its window. glows: 0 to 1, less when it is empty
   */
  return function drawLight({ lamps, flies, machine, glows, warm, time }) {
    if (shade.width !== view.width || shade.height !== view.height) Object.assign(shade, { width: view.width, height: view.height });
    c.globalCompositeOperation = "copy";
    c.drawImage(art.night, view.left, view.top, view.width, view.height, 0, 0, view.width, view.height);
    c.globalCompositeOperation = "destination-out";
    c.globalAlpha = warm;
    c.drawImage(art.glow, view.left, view.top, view.width, view.height, 0, 0, view.width, view.height);
    c.globalAlpha = 1;
    lamps.forEach(({ x, y }, i) => at(c, round(SEES + Math.round(Math.sin(time * 1.1 + i * 2) * 1.4), 0.56, 1, [0, 0, 0]), x, y, view.left, view.top));
    c.globalAlpha = glows;
    at(c, round(40, 0.3, 0.9, [0, 0, 0]), ...machine, view.left, view.top);
    at(c, round(88, 0.05, 0.34, [0, 0, 0]), ...machine, view.left, view.top);
    c.globalAlpha = 1;
    for (const { x, y, light } of flies) {
      const level = inLevels(light);
      if (level) at(c, round(19, 0.25, level * 0.72, [0, 0, 0]), x, y + 7, view.left, view.top);
    }
    g.drawImage(shade, view.left, view.top);

    g.globalCompositeOperation = "lighter";
    lamps.forEach(({ x, y }) => at(g, round(46, 0.1, 0.13, [255, 168, 84]), x, y));
    g.globalAlpha = glows;
    at(g, round(34, 0.1, 0.2, [90, 190, 255]), ...machine);
    g.globalAlpha = 1;
    for (const { x, y, light } of flies) {
      const level = inLevels(light);
      if (!level) continue;
      at(g, round(15, 0, level * 0.34, [150, 200, 50]), x, y + 5);
      at(g, round(4, 0.1, level * 0.75, [170, 235, 70]), x, y);
    }
    g.globalCompositeOperation = "source-over";
    for (const { x, y, light } of flies) {
      if (light < 0.06) continue;
      g.globalAlpha = Math.max(0.25, inLevels(light));
      g.fillStyle = "#e9ff8a";
      g.fillRect(Math.round(x), Math.round(y), 2, 2);
      if (light > 0.7) {
        g.fillStyle = "#fffde0";
        g.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    }
    g.globalAlpha = 1;
  };
}
