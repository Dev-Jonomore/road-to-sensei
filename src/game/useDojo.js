import { useEffect, useState, useSyncExternalStore } from "react";
import { createDojo } from "./dojo.js";

/** Connects the game engine to React. @returns {{ view, dojo }} what to show, and what can be done */
export function useDojo(key) {
  const [dojo] = useState(() => createDojo(key));
  useEffect(() => {
    dojo.start();
    return dojo.stop;
  }, [dojo]);
  return { view: useSyncExternalStore(dojo.subscribe, dojo.getView), dojo };
}
