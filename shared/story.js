// shared/story.js: what the intro tells, shot by shot. The page plays it, the bot shows it card by card.
// The pictures are in src/intro/. Every length is a whole number of beats of Midnight Oil (0.8 seconds).

/** `says` holds the parts of the line under the picture, each with the second it comes in. */
export const STORY = Object.freeze([
  { seconds: 8, says: [[0, "Every valley used to have a light at night."], [4, "Then one night, they all went out."]] },
  { seconds: 4.8, says: [[0, "The old sensei took the last train to find out why."]] },
  { seconds: 6.4, says: [[0, "He left his lamp on for whoever comes next."], [3.2, "That's you."]] },
  { seconds: 6.4, says: [[0, "Pour in some oil and you train,"], [2.4, "even when you're gone."]] },
  { seconds: 6.4, says: [[0, "Train long enough, and your belt changes color."]] },
  { seconds: 6.4, says: [[0, "Your friends can drain your oil."], [4, "The cat gets the blame."]] },
  { seconds: 9.6, says: [[0, "One day, the road is open."], [2.4, "Go after him, for as long as you like."], [5.6, "Come home, and you're the sensei."]] },
  { seconds: 3.2, says: [] }, // the sign
]);
