// src/components/Found.jsx: what has come out of the drinks machines and is kept.
import { FINDS, FINDS_URL } from "../scene/pixel/machine/finds.js";

const ZOOM = 2, SHEET = [160, 40]; // the size of finds.png

/** @param things { [find id]: how many } */
export function Found({ things }) {
  return (
    <section className="found" aria-labelledby="found-title">
      <h2 id="found-title">What you&apos;ve found</h2>
      <ul>
        {Object.entries(FINDS).filter(([id]) => things[id] > 0).map(([id, { name, cut: [x, y] }]) => (
          <li key={id}>
            <i aria-hidden="true" style={{ backgroundImage: `url("${FINDS_URL}")`, backgroundPosition: `${-x * ZOOM}px ${-y * ZOOM}px`, backgroundSize: SHEET.map((n) => `${n * ZOOM}px`).join(" ") }} />
            <span>{name}{things[id] > 1 ? ` × ${things[id]}` : ""}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
