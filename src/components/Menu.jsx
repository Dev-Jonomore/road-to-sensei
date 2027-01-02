// src/components/Menu.jsx: everything there is to know and do, next to the picture or over it.
import { useEffect, useRef } from "react";
import { CloseButton } from "./Card.jsx";

export function Menu({ onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    ref.current.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  return (
    <div ref={ref} className="menu" role="region" aria-label="Menu" tabIndex={-1} data-own-keys="">
      <div className="menu-head">
        <p>Menu</p>
        <CloseButton onClick={onClose} />
      </div>
      <div className="panel">{children}</div>
    </div>
  );
}
