import { useEffect, useState, useSyncExternalStore } from "react";
import { SHOP, songsAt } from "../../shared/rules.js";
import { createMusic } from "./music.js";

/**
 * Connects the music to React.
 * @param summary from rules.describe(), or nothing while there's no dojo yet
 * @param friend whose tea shop you're in right now, if you are. Then you hear your tea songs, and the drums follow their lamp
 * @returns {{ view, toggle, choose, score }} what's playing, the switch for it, the choice of songs, and the intro's music
 */
export function useMusic(summary, friend) {
  const [music] = useState(createMusic);
  useEffect(() => {
    music.start();
    return music.stop;
  }, [music]);
  const activityId = friend ? SHOP.ACTIVITY : summary?.activityId;
  const hasOil = friend ? friend.hasOil : summary?.oil.leftMs > 0;
  const songs = summary ? songsAt(activityId, summary.activities.find(({ id }) => id === activityId).level).join() : "";
  useEffect(() => { if (songs) music.follow(activityId, hasOil, songs.split(",")); }, [music, activityId, hasOil, songs]);
  return { view: useSyncExternalStore(music.subscribe, music.getView), toggle: music.toggle, choose: music.choose, score: music.score };
}
