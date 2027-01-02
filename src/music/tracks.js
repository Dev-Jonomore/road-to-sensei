// src/music/tracks.js: the recordings of every song, by its id in shared/rules.js. The MP3s come out of
// music/render.py --game: one with the drums, one with everything else, so the drums can stop when the
// lamp goes out. The theme for outside has no lamp. It has one recording for every belt instead.
import lanternRiverDrums from "./lantern-river-drums.mp3";
import lanternRiver from "./lantern-river.mp3";
import lastGuestDrums from "./last-guest-drums.mp3";
import lastGuest from "./last-guest.mp3";
import lastTrainDrums from "./last-train-drums.mp3";
import lastTrain from "./last-train.mp3";
import themeBlack from "./leave-the-light-on-black.mp3";
import themeBlue from "./leave-the-light-on-blue.mp3";
import themeBrown from "./leave-the-light-on-brown.mp3";
import themeGreen from "./leave-the-light-on-green.mp3";
import themeOrange from "./leave-the-light-on-orange.mp3";
import themePurple from "./leave-the-light-on-purple.mp3";
import themeSensei from "./leave-the-light-on-sensei.mp3";
import themeWhite from "./leave-the-light-on-white.mp3";
import themeYellow from "./leave-the-light-on-yellow.mp3";
import midnightOilDrums from "./midnight-oil-drums.mp3";
import midnightOil from "./midnight-oil.mp3";
import neonKataDrums from "./neon-kata-drums.mp3";
import neonKata from "./neon-kata.mp3";
import stillWaterDrums from "./still-water-drums.mp3";
import stillWater from "./still-water.mp3";
import strawDummiesDrums from "./straw-dummies-drums.mp3";
import strawDummies from "./straw-dummies.mp3";
import teaMoneyDrums from "./tea-money-drums.mp3";
import teaMoney from "./tea-money.mp3";
import threeCupsDrums from "./three-cups-drums.mp3";
import threeCups from "./three-cups.mp3";

export const LOOP_SECONDS = 153.6; // the same for every song

export const RECORDINGS = {
  "midnight-oil": { base: midnightOil, drums: midnightOilDrums },
  "still-water": { base: stillWater, drums: stillWaterDrums },
  "lantern-river": { base: lanternRiver, drums: lanternRiverDrums },
  "neon-kata": { base: neonKata, drums: neonKataDrums },
  "last-train": { base: lastTrain, drums: lastTrainDrums },
  "straw-dummies": { base: strawDummies, drums: strawDummiesDrums },
  "tea-money": { base: teaMoney, drums: teaMoneyDrums },
  "three-cups": { base: threeCups, drums: threeCupsDrums },
  "last-guest": { base: lastGuest, drums: lastGuestDrums },
};

/** By the belt of whoever joined the band last, see THEME in shared/world.js. */
export const THEME_RECORDINGS = {
  white: themeWhite, yellow: themeYellow, orange: themeOrange, green: themeGreen, blue: themeBlue,
  purple: themePurple, brown: themeBrown, black: themeBlack, sensei: themeSensei,
};
