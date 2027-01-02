import { useEffect, useRef } from "react";

/**
 * Keys that work anywhere on the page, except while somebody types or a note is open.
 * @param keys { KeyM: () => ..., Escape: ... }, by KeyboardEvent.code, so they stay in place on other keyboards
 */
export function useHotkeys(keys) {
  const latest = useRef(keys);
  useEffect(() => { latest.current = keys; });
  useEffect(() => {
    function onKeyDown(event) {
      const act = latest.current[event.code];
      if (!act || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (event.target.closest?.("input:not([type=radio]), textarea, select, dialog") || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      act();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
