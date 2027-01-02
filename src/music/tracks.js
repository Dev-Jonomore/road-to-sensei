// src/music/tracks.js: the recordings of every song, by its id in shared/rules.js. The MP3s come out of
// music/render.py --game: one with the drums, one with everything else, so the drums can stop when the
// lamp goes out. Outside there's no lamp,
// so those are in one piece.
import exactChange from "./exact-change.mp3";
import lanternRiverDrums from "./lantern-river-drums.mp3";
import lanternRiver from "./lantern-river.mp3";
import lastGuestDrums from "./last-guest-drums.mp3";
import lastGuest from "./last-guest.mp3";
import lastTrainDrums from "./last-train-drums.mp3";
import lastTrain from "./last-train.mp3";
import leaveTheLightOnGrows from "./leave-the-light-on-grows.mp3";
import leaveTheLightOn from "./leave-the-light-on.mp3";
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

/** What plays outside, by the ids in shared/world.js. */
export const RECORDINGS_OUTSIDE = { "leave-the-light-on": leaveTheLightOn, "exact-change": exactChange };

/** For the menu: the theme, but it starts with a single flute, and the band comes back one by one. In step with the other one. */
export const MENU_RECORDING = leaveTheLightOnGrows;
