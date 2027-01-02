import { useEffect, useState, useSyncExternalStore } from "react";
import { SHOP, songsAt } from "../../shared/rules.js";
import { songOf } from "../../shared/world.js";
import { createMusic } from "./music.js";

/**
 * Connects the music to React.
 * @param summary from rules.describe(), or nothing while there's no dojo yet
 * @param friend whose tea shop you're in right now, if you are. Then you hear your tea songs, and the drums follow their lamp
 * @param place where you are outside, if you are
 * @param isMenuOpen the menu has music of its own
 * @returns {{ view, toggle, choose, chooseOutside, score }} what's playing, the switch for it, the choices of songs, and the intro's music
 */
export function useMusic(summary, friend, place, isMenuOpen) {
  const [music] = useState(createMusic);
  useEffect(() => {
    music.start();
    return music.stop;
  }, [music]);
  const activityId = friend ? SHOP.ACTIVITY : summary?.activityId;
  const hasOil = friend ? friend.hasOil : summary?.oil.leftMs > 0;
  const songs = summary ? songsAt(activityId, summary.activities.find(({ id }) => id === activityId).level).join() : "";
  const there = place ? songOf(place).id : null;
  useEffect(() => { if (songs) music.follow(activityId, hasOil, songs.split(","), there); }, [music, activityId, hasOil, songs, there]);
  useEffect(() => { music.openMenu(isMenuOpen); }, [music, isMenuOpen]);
  const { toggle, choose, chooseOutside, score } = music;
  return { view: useSyncExternalStore(music.subscribe, music.getView), toggle, choose, chooseOutside, score };
}
