// src/components/Spots.jsx: real buttons over the things in the picture, so a tap, the keyboard and a screen
// reader all find them.

/**
 * @param boxes { name: [x, y, width, height] } from the picture, in CSS pixels
 * @param spots { name: { label, onTap(event) } }. What isn't in here can't be tapped
 */
export function Spots({ boxes, spots }) {
  return Object.entries(spots).filter(([name, spot]) => spot && boxes[name]).map(([name, { label, onTap }]) => {
    const [left, top, width, height] = boxes[name];
    return (
      <button key={name} type="button" className="spot" data-spot={name} style={{ left, top, width, height }} onClick={onTap}>
        <span>{label}</span>
      </button>
    );
  });
}
