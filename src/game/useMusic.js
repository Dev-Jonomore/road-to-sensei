import { useEffect, useState, useSyncExternalStore } from "react";
import { songsAt } from "../../shared/rules.js";
import { createMusic } from "./music.js";

/**
 * Connects the music to React.
 * @param summary from rules.describe(), or nothing while there's no dojo yet
 * @returns {{ view, toggle, choose, score }} what's playing, the switch for it, the choice of songs, and the intro's music
 */
export function useMusic(summary) {
  const [music] = useState(createMusic);
  useEffect(() => {
    music.start();
    return music.stop;
  }, [music]);
  const activityId = summary?.activityId;
  const hasOil = summary?.oil.leftMs > 0;
  const songs = activityId ? songsAt(activityId, summary.activities.find(({ id }) => id === activityId).level).join() : "";
  useEffect(() => { if (activityId) music.follow(activityId, hasOil, songs.split(",")); }, [music, activityId, hasOil, songs]);
  return { view: useSyncExternalStore(music.subscribe, music.getView), toggle: music.toggle, choose: music.choose, score: music.score };
}
