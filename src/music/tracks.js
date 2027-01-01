// src/music/tracks.js: the loop that plays for each activity. The MP3s come out of music/render.py --game:
// one with the drums, one with everything else, so the drums can stop when the lamp goes out.
import midnightOilDrums from "./midnight-oil-drums.mp3";
import midnightOil from "./midnight-oil.mp3";
import neonKataDrums from "./neon-kata-drums.mp3";
import neonKata from "./neon-kata.mp3";
import teaMoneyDrums from "./tea-money-drums.mp3";
import teaMoney from "./tea-money.mp3";

export const LOOP_SECONDS = 153.6; // the same for every track

export const TRACKS = {
  meditation: { name: "Midnight Oil", base: midnightOil, drums: midnightOilDrums },
  martial_arts: { name: "Neon Kata", base: neonKata, drums: neonKataDrums },
  tea_ceremony: { name: "Tea Money", base: teaMoney, drums: teaMoneyDrums },
};
