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
 * @param trains the activity you're doing yourself right now, if any. Then you hear the songs for it with their drums, wherever you are and whatever your lamp does
 * @param isPlayingAGame a game in the arcade has its own sounds, so ours steps aside
 * @returns {{ view, toggle, choose, chooseOutside, score, stepAside, beatOf }} what's playing, the switch for it, the choices of songs,
 *   the intro's music, a way to hush it all for a moment, and where the beat is
 */
export function useMusic(summary, friend, place, isMenuOpen, trains, isPlayingAGame) {
  const [music] = useState(createMusic);
  useEffect(() => {
    music.start();
    return music.stop;
  }, [music]);
  const activityId = trains ?? (friend ? SHOP.ACTIVITY : summary?.activityId);
  const hasOil = trains || friend ? Boolean(trains) || friend.hasOil : summary?.oil.leftMs > 0;
  const songs = summary ? songsAt(activityId, summary.activities.find(({ id }) => id === activityId).level).join() : "";
  const there = place && !trains ? songOf(place).id : null;
  useEffect(() => { if (songs) music.follow(activityId, hasOil, songs.split(","), there); }, [music, activityId, hasOil, songs, there]);
  useEffect(() => { music.openMenu(isMenuOpen); }, [music, isMenuOpen]);
  useEffect(() => { music.stepAside(isPlayingAGame); }, [music, isPlayingAGame]);
  const { toggle, choose, chooseOutside, score, stepAside, beatOf } = music;
  return { view: useSyncExternalStore(music.subscribe, music.getView), toggle, choose, chooseOutside, score, stepAside, beatOf };
}
