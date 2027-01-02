// src/components/Card.jsx: a small panel right next to what was tapped in the picture.
import { useEffect, useLayoutEffect, useRef } from "react";

const GAP = 12; // between it, what was tapped, and the edge of the window
const clamp = (value, low, high) => Math.max(low, Math.min(Math.max(low, high), value));

/** Where a card of this size goes: beside the thing if there's room, then above or below, and always inside the window. */
function placeBy(box, { offsetWidth: width, offsetHeight: height }, isBelow) {
  // Those signs grow to the left when their text does, so only their right edge can be relied on.
  if (isBelow) return [clamp(box.right - width, GAP, innerWidth - width - GAP), box.bottom + GAP];
  const room = { right: innerWidth - box.right, left: box.left, top: box.top, bottom: innerHeight - box.bottom };
  const side = ["right", "left"].filter((name) => room[name] >= width + 2 * GAP).sort((a, b) => room[b] - room[a])[0];
  const middle = clamp(box.top + box.height / 2 - height / 2, GAP, innerHeight - height - GAP);
  if (side === "right") return [box.right + GAP, middle];
  if (side === "left") return [box.left - width - GAP, middle];
  const top = room.top >= height + 2 * GAP ? box.top - height - GAP : box.bottom + GAP;
  return [clamp(box.left + box.width / 2 - width / 2, GAP, innerWidth - width - GAP), clamp(top, GAP, innerHeight - height - GAP)];
}

/**
 * On a phone it sits at the bottom instead.
 * @param anchor the element it belongs to. Gets the focus back at the end
 * @param isBelow hangs it under the anchor, for the signs at the top right
 */
export function Card({ anchor, label, isBelow = false, onClose, children }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const card = ref.current;
    function place() {
      const [left, top] = placeBy(anchor.getBoundingClientRect(), card, isBelow);
      card.style.setProperty("--left", `${left}px`);
      card.style.setProperty("--top", `${top}px`);
    }
    place();
    const observer = new ResizeObserver(place);
    observer.observe(card);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [anchor, isBelow]);

  useEffect(() => {
    const card = ref.current;
    card.focus({ preventScroll: true });
    return () => { if (!document.activeElement || document.activeElement === document.body || card.contains(document.activeElement)) anchor.focus({ preventScroll: true }); };
  }, [anchor]);

  useEffect(() => {
    // A second tap on the same thing closes it too, and that's for the thing itself to do.
    const onPointerDown = ({ target }) => { if (!ref.current.contains(target) && !anchor.contains(target)) onClose(); };
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
  }, [anchor, onClose]);

  return (
    <div ref={ref} className="card" role="dialog" aria-label={label} tabIndex={-1} data-own-keys="">
      <CloseButton onClick={onClose} />
      {children}
    </div>
  );
}

export const CloseButton = ({ onClick }) => (
  <button type="button" className="close" aria-label="Close" onClick={onClick}>
    <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" /></svg>
  </button>
);
