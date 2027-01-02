import { useEffect, useState, useSyncExternalStore } from "react";
import { SHOP, songsAt } from "../../shared/rules.js";
import { bandOf } from "../../shared/world.js";
import { createMusic } from "./music.js";

/**
 * Connects the music to React.
 * @param summary from rules.describe(), or nothing while there's no dojo yet
 * @param friend whose tea shop you're in right now, if you are. Then you hear your tea songs, and the drums follow their lamp
 * @param isOutside whether you're out there, where the theme plays
 * @returns {{ view, toggle, choose, chooseOutside, score }} what's playing, the switch for it, the choices of songs, and the intro's music
 */
export function useMusic(summary, friend, isOutside) {
  const [music] = useState(createMusic);
  useEffect(() => {
    music.start();
    return music.stop;
  }, [music]);
  const activityId = friend ? SHOP.ACTIVITY : summary?.activityId;
  const hasOil = friend ? friend.hasOil : summary?.oil.leftMs > 0;
  const songs = summary ? songsAt(activityId, summary.activities.find(({ id }) => id === activityId).level).join() : "";
  const band = summary && isOutside ? bandOf(summary) : null;
  useEffect(() => { if (songs) music.follow(activityId, hasOil, songs.split(","), band); }, [music, activityId, hasOil, songs, band]);
  const { toggle, choose, chooseOutside, score } = music;
  return { view: useSyncExternalStore(music.subscribe, music.getView), toggle, choose, chooseOutside, score };
}
