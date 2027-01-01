import { useEffect, useState, useSyncExternalStore } from "react";
import { createMusic } from "./music.js";

/** Connects the music to React. @returns {{ view, toggle, score }} what's playing, the switch for it, and the intro's music */
export function useMusic(activityId, lit) {
  const [music] = useState(createMusic);
  useEffect(() => {
    music.start();
    return music.stop;
  }, [music]);
  useEffect(() => music.follow(activityId, lit), [music, activityId, lit]);
  return { view: useSyncExternalStore(music.subscribe, music.getView), toggle: music.toggle, score: music.score };
}
