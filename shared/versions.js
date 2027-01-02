// shared/versions.js: the versions of the game, the newest one first, and what each brought. The menu of the page and /news in
// Discord show them. The middle number goes up when there's something new to do or to see, the last one when something was mended.
// package.json has the same number, which is checked before every build.

/** id, date, name, and news: what a player notices, one thing a line. */
export const VERSIONS = [
  {
    id: "1.24.0", date: "2027-01-02", name: "Could you help me?",
    news: [
      "Some of the people outside want something. There's a picture over their head: go up to them and ask",
      "You have a few minutes, and it doesn't do itself. Done is worth coins and a good name, and too late is nothing but somebody who sulks",
      "Everybody gets other favors, and there are new ones every day. In Discord it's all under /outside",
    ],
  },
  {
    id: "1.23.0", date: "2027-01-02", name: "Left alone in the yard",
    news: [
      "Whoever you leave alone in front of the dojo trains martial arts there, one slow cut after the other. It's called Yard Work, and the real word is suburi",
      "On the stairs and on the quiet rock it's still meditation, as everywhere else outside",
      "It's worth as much as sitting out there always was: half as much in the rain, and as much as inside on a clear night or under an umbrella",
    ],
  },
  {
    id: "1.22.0", date: "2027-01-02", name: "Three straw dummies",
    news: [
      "Your own flashcards: three dummies hold three answers, and you cut down the right one. It counts like any other round",
      "Paste a set from Quizlet or write your own. Nobody sees it until you share it, and the dojo has a small deck for everybody",
      "What you know stays away for longer and longer. What you don't know comes back, as in life",
      "In the menu, on the mat, in front of the dojo, and in Discord with /cards",
    ],
  },
  {
    id: "1.21.1", date: "2027-01-02", name: "The door waits",
    news: [
      "On Sunday the front door waits for the story. It was open a moment too early",
      "The first note knows how much oil is left in your lamp",
    ],
  },
  {
    id: "1.21.0", date: "2027-01-02", name: "The usual",
    news: [
      "You can serve tea yourself. Everybody tells you what they'd like, and then it's up to your memory",
      "A good round counts like one of kata or meditation. It's in the menu, in your tea shop, and in Discord with /serve",
      "The better you are at tea, the stranger they order",
    ],
  },
  {
    id: "1.20.2", date: "2027-01-02", name: "The first evening",
    news: [
      "When everybody begins again on Sunday, it starts where it started: with the story, the front door, and who you are",
      "The flame you breathe with is painted now",
      "Fifteen more haiku to learn by heart, and a lot more nonsense that drifts by while you try",
    ],
  },
  {
    id: "1.20.1", date: "2027-01-02", name: "From closer up",
    news: [
      "When you train martial arts, your picture in Discord is taken in the dojo now",
      "Screen readers find the top of the page now",
    ],
  },
  {
    id: "1.20.0", date: "2027-01-02", name: "Shoes off",
    news: [
      "Somebody has been painting behind the closed doors of the dojo. Step on the mat and look around",
      "It rains or snows there when it does outside",
      "A cut from below comes at your feet now, so no button is in front of it",
    ],
  },
  {
    id: "1.19.0", date: "2027-01-02", name: "A clear night",
    news: [
      "On a clear night it's as good outside as in your room: you meditate at full speed wherever you sit down. In the rain and in the snow it's still half",
      "The first one is on January 5. Days begin at midnight in Japan",
      "The pictures in Discord show you now, whoever you are, with your own belt and today's weather",
    ],
  },
  {
    id: "1.18.0", date: "2027-01-02", name: "Who has the broom?",
    news: [
      "Spar with your friends: their kata comes at you three times, and you block it. They don't have to be there",
      "Put your own kata together from the moves you know. It's what they have to get past, and nobody sees it until it comes at them",
      "Your first bout with somebody each day leaves them a note, and whoever lost last has the broom. Winning counts as a round",
      "It's on the mat: menu, Training, Step on the mat. In Discord it's /spar, one move at a time",
    ],
  },
  {
    id: "1.17.0", date: "2027-01-02", name: "The real road",
    news: [
      "On Sunday, January 3, at noon in Chicago everybody begins again at level 1. Everything up to then is the rehearsal",
      "From there it's half a year to Sensei, with a belt every 30 levels. It never turns into a crawl: from level 71 on a level takes a day",
      "Who you are stays, and so does what's on your mind. Levels, coins, the tea shop, moves and what you found start over",
    ],
  },
  {
    id: "1.16.0", date: "2027-01-02", name: "On your mind",
    news: [
      "Meditate yourself: a text comes with words missing, and you pick the ones that belong. It's worth as much as a round of kata, and the two share the three rounds that count each day",
      "Put a text of your own on your mind, and with every round more of it is missing, until you know it by heart. Without one you get old poems",
      "Or leave yourself a reminder. It drifts by while your student meditates. Nobody else ever sees any of it",
      "It's in the menu under Training, or tap your student. In Discord it's /mind",
      "In the tea shop the robot drinks with its own arm now, and the things for a friend's head look like themselves again",
    ],
  },
  {
    id: "1.15.0", date: "2027-01-02", name: "It's snowing",
    news: [
      "There's weather now, one a day and the same for everybody. Right now it snows, until the 4th",
      "In the snow your umbrella is a blanket. Whoever sits there without one for a while, well, look for yourself",
      "Somebody has lit one of the dark ways",
    ],
  },
  {
    id: "1.14.0", date: "2027-01-02", name: "The arcade is open",
    news: [
      "The door on the market that has been beeping all this time is open. Three cabinets: Copykata, Nine Tells and Shurikat",
      "You can take each of them home as a single file and play it on a computer",
      "In Discord it's /arcade",
    ],
  },
  {
    id: "1.13.0", date: "2027-01-02", name: "All eight of them",
    news: [
      "In the tea shop everybody is themselves now: whoever you are at the door is who carries the cups, and who sits down at a friend's",
      "Friends who get tired together don't pick the same spot any more",
    ],
  },
  {
    id: "1.12.0", date: "2027-01-02", name: "On the mat",
    news: [
      "Train martial arts yourself: you're shown a row of cuts, and you do them back. Three rounds a day are worth an hour or more each",
      "At level 5, and then every ten levels, you choose a new move. There are 115, and everybody is offered others",
      "It's on the training ground in front of the dojo, or in the menu under Training. In Discord it's /kata",
    ],
  },
  {
    id: "1.11.0", date: "2027-01-02", name: "Something is humming",
    news: [
      "Something outside has started to hum. Bring a few coins",
      "The menu keeps a list of what you've found",
    ],
  },
  {
    id: "1.10.0", date: "2027-01-02", name: "The whole band",
    news: [
      "Outside the whole band plays now, and the market has a song of its own",
      "Open the menu with the music on and wait a little. It starts with a single flute",
    ],
  },
  {
    id: "1.9.0", date: "2027-01-02", name: "Leave the light on",
    news: [
      "Outside there's a song of its own now",
      "It goes on while you're inside. If you'd rather keep your own songs out there, you can",
    ],
  },
  {
    id: "1.8.0", date: "2027-01-02", name: "Who are you?",
    news: [
      "Say who you are: one of eight stands in the door, and with every belt people call them something else",
      "Your friends see it, in the dojo, outside and on their Discord cards",
      "In Discord it's /who",
    ],
  },
  {
    id: "1.7.0", date: "2027-01-02", name: "The umbrella and the bamboo",
    news: [
      "Leave your umbrella with a friend who sits outside, and they're as fast as in their room",
      "Or put a radish on their head. It stacks, and it all falls off when they get up",
      "There's a way into the bamboo now, and another maze in there every week. Something warm is in the middle",
      "The doors on the street slide open",
    ],
  },
  {
    id: "1.6.0", date: "2027-01-02", name: "A tidy floor",
    news: [
      "Mark the notes by your lamp as read, and after three days they're gone",
      "To try out: the exchange explains itself now, there's writing with a brush, and eight people to be one day",
    ],
  },
  {
    id: "1.5.0", date: "2027-01-02", name: "Outside",
    news: ["Walk around in front of the dojo, on the street and at the market. Wherever you sit down, you meditate"],
  },
  {
    id: "1.4.0", date: "2027-01-02", name: "Come over",
    news: ["Visit a friend's tea shop", "Neon Kata is played on a real shamisen"],
  },
  {
    id: "1.3.0", date: "2027-01-02", name: "Nine songs",
    news: ["Three songs for every activity. You unlock them on the way, and then you pick one or shuffle"],
  },
  {
    id: "1.2.0", date: "2027-01-02", name: "Only the picture",
    news: ["The picture fills the whole page, and everything else is in the menu", "Notes pile up by your lamp when friends were there"],
  },
  {
    id: "1.1.0", date: "2027-01-02", name: "The tea shop",
    news: ["Open a tea shop: guests, coins, and things to buy for it", "While it runs you're in the tea room, and you can make the tea yourself"],
  },
  {
    id: "1.0.0", date: "2027-01-01", name: "The list and the lamp",
    news: [
      "A list of what to do, one thing after the other, even while you're away",
      "The light always stays on. The oil is what runs out, and with oil you're twice as fast",
      "A new name with every belt",
    ],
  },
];

export const VERSION = VERSIONS[0].id;
/** "1.7", or "1.7.2" once something was mended. */
export const shortVersion = (id) => id.replace(/\.0$/, "");
