import { useEffect, useState, useSyncExternalStore } from "react";
import { createMusic } from "./music.js";

/** Connects the music to React. @returns {{ view, toggle }} what's playing, and the switch for it */
export function useMusic(activityId, lit) {
  const [music] = useState(createMusic);
  useEffect(() => {
    music.start();
    return music.stop;
  }, [music]);
  useEffect(() => music.follow(activityId, lit), [music, activityId, lit]);
  return { view: useSyncExternalStore(music.subscribe, music.getView), toggle: music.toggle };
}
