// worker/discord/commands.js: slash command definitions. After changing this file, or the list of
// activities, run `npm run register`.
import { ACTIVITIES, FRIENDS } from "../../shared/rules.js";
import { ON_HEADS, PLACES } from "../../shared/world.js";

const SUBCOMMAND = 1, STRING = 3, BOOLEAN = 5, USER = 6; // Discord option types
const SERVER_AND_DMS = { integration_types: [0], contexts: [0, 1] };

const forSomeone = (whose) => [
  { type: STRING, name: "player", description: whose, required: true, autocomplete: true },
  { type: STRING, name: "message", description: "Leave them a note", max_length: FRIENDS.MESSAGE_MAX_LENGTH },
];

const PLAYER_COMMANDS = [
  { name: "play", description: "Get your personal link to the dojo by DM" },
  { name: "newkey", description: "Replace your link. The old one stops working right away" },
  { name: "status", description: "See your training, your lamp and what happened while you were away" },
  {
    name: "train",
    description: "Do this now. The rest of your list comes after it",
    options: [{
      type: STRING, name: "activity", description: "What to train", required: true,
      choices: Object.entries(ACTIVITIES).map(([value, { name }]) => ({ name, value })),
    }],
  },
  { name: "kata", description: "Train martial arts yourself. A good round is worth an hour or more" },
  { name: "mind", description: "What's on your mind, and a round of meditation for whoever has a minute" },
  { name: "serve", description: "Pour the neighbors their tea, each the one they asked for. A good round is worth an hour or more" },
  { name: "cards", description: "Your own flashcards, out of Quizlet or off the keyboard. Cut down the right answer" },
  {
    name: "spar",
    description: "Get past a friend's kata. They don't have to be there",
    options: [{ ...forSomeone("Whose kata. Leave it out to see who there is")[0], required: false }],
  },
  { name: "arcade", description: "Three cabinets, and nobody wants a coin" },
  { name: "list", description: "Line up what to do, so you can be away for days" },
  { name: "shop", description: "See your tea shop and your coins, and buy things for it" },
  {
    name: "outside",
    description: "Go for a walk, and meditate wherever you sit down. Your list waits until you're back",
    options: [{
      type: STRING, name: "place", description: "Where to. Without it you stay where you are",
      choices: Object.entries(PLACES).map(([value, { name }]) => ({ name, value })),
    }],
  },
  { name: "visit", description: "Go to a friend's tea shop and see how it's doing", options: forSomeone("Whose tea shop").slice(0, 1) },
  { name: "fill", description: "Fill your lamp. You train twice as fast while there's oil in it" },
  { name: "pour", description: "Pour some of your oil into a friend's lamp", options: forSomeone("Whose lamp to fill up") },
  { name: "drain", description: "Send the cat to someone's lamp. They lose time, never progress", options: forSomeone("Whose oil") },
  { name: "umbrella", description: "Leave your umbrella with a friend who sits outside. It makes them as fast as in their room", options: forSomeone("Who sits outside") },
  {
    name: "head",
    description: "Put something on the head of a friend who sits outside. One thing from each of you, and it stacks",
    options: [
      forSomeone("Whose head")[0],
      { type: STRING, name: "thing", description: "What to put up there", required: true, choices: Object.entries(ON_HEADS).map(([value, name]) => ({ name, value })) },
      forSomeone("Whose head")[1],
    ],
  },
  { name: "notes", description: "Read the notes by your lamp: who was there, and what they had to say" },
  { name: "who", description: "Say who you are, or see who you said you are" },
  { name: "news", description: "See what's new in the game" },
  {
    name: "alerts",
    description: "Choose whether you get a DM when someone was at your lamp, or at you",
    options: [{ type: BOOLEAN, name: "on", description: "True for DMs, False for none", required: true }],
  },
];

/** Usable in the server and in DMs with the bot. */
export const GLOBAL_COMMANDS = PLAYER_COMMANDS.map((command) => ({ ...command, ...SERVER_AND_DMS }));

const botOption = { type: USER, name: "bot", description: "The bot player, such as Void", required: true };

/**
 * Registered only in your own server, and hidden from everyone but admins. Hiding is a courtesy:
 * the real check is in handlers.js, which compares the caller with OWNER_DISCORD_ID.
 */
export const OWNER_COMMANDS = [{
  name: "botkey",
  description: "Manage keys for bot players",
  default_member_permissions: "0",
  options: [
    { type: SUBCOMMAND, name: "issue", description: "Make a key for a bot. Replaces any it has", options: [botOption] },
    { type: SUBCOMMAND, name: "revoke", description: "Stop a bot's key from working", options: [botOption] },
  ],
}];
