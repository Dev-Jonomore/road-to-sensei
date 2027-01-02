// src/components/HeadThing.jsx: one of the things that can lie on a head, as a picture on its own.
import { useEffect, useState } from "react";
import { HEADS, ON_HEADS } from "../scene/pixel/outside/people.js";

let sheet = null; // how big the picture is. New things are added at its right end, so nobody has to write that down
const sizeOfSheet = () => (sheet ??= new Promise((resolve) => {
  const image = new Image();
  image.onload = () => resolve([image.naturalWidth, image.naturalHeight]);
  image.onerror = () => resolve(null);
  image.src = HEADS;
}));

/** @param zoom how many pixels a cell is wide */
export function HeadThing({ what, zoom = 3 }) {
  const [size, setSize] = useState(null);
  useEffect(() => { sizeOfSheet().then(setSize); }, []);
  const [x, y, wide, tall] = ON_HEADS[what].cut;
  const px = (cells) => `${cells * zoom}px`;
  return (
    <i
      aria-hidden="true"
      style={{
        width: px(wide), height: px(tall), imageRendering: "pixelated",
        ...(size && { backgroundImage: `url("${HEADS}")`, backgroundPosition: `${px(-x)} ${px(-y)}`, backgroundSize: size.map(px).join(" ") }),
      }}
    />
  );
}
