// shared/weather.js: what to call the weather outside. Which one it is, and what it does to the speed, is in rules.js: weatherAt().
import { weatherAt } from "./rules.js";

/**
 * What changes in the words with it. In the snow a friend's umbrella is a blanket, and in a clear night it only lies there.
 */
export const WORDS = {
  rain: {
    emoji: "🌧️", night: "at night in the rain", there: "in the rain",
    gift: "umbrella", giftEmoji: "☂️", under: "under an umbrella", safe: "dry under an umbrella", friends: "under a friend's umbrella", mine: "Under the umbrella",
    helps: (long) => `a friend's umbrella keeps you dry for another ${long}`, helpsItself: (long) => `your soup or your small umbrella keeps you dry for another ${long}`, alone: "Stays dry without any help", deed: (whose) => `left an umbrella over ${whose} head.`,
    news: "You're dry all of a sudden", taken: "Something keeps them dry already.",
  },
  snow: {
    emoji: "🌨️", night: "at night in the snow", there: "in the snow",
    gift: "blanket", giftEmoji: "🧶", under: "under a blanket", safe: "warm under a blanket", friends: "under a friend's blanket", mine: "Under the blanket",
    helps: (long) => `a friend's blanket keeps you warm for another ${long}`, helpsItself: (long) => `something of your own keeps you warm for another ${long}`, alone: "Stays warm without any help", deed: (whose) => `put a blanket around ${whose} shoulders.`,
    news: "You're warm all of a sudden", taken: "Something keeps them warm already.",
  },
  clear: {
    emoji: "🌙", night: "on a clear night", there: "under the stars",
    gift: "umbrella", giftEmoji: "🌂", under: "with an umbrella, just in case", safe: "with an umbrella, just in case", friends: "beside a friend's umbrella", mine: "With the umbrella beside you",
    helps: (long) => `a friend's umbrella lies beside you for another ${long}`, helpsItself: (long) => `something of your own helps for another ${long}`, alone: "Needs no help", deed: (whose) => `left an umbrella at ${whose} side, just in case.`,
    news: "There's an umbrella beside you", taken: "They have one already.",
  },
};
export const wordsAt = (now) => WORDS[weatherAt(now)];

/** What you think when you look at something. @param thing from world.js. Its `says` is one sentence, or one for each weather */
export const saysAt = ({ says }, now) => says?.[weatherAt(now)] ?? says;
