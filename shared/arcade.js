// shared/arcade.js: the cabinets in the arcade, in the order they stand. The page and the bot both read this list. Each id is
// also a game in arcade/<id>.html and a picture in src/arcade/<id>.png, see arcade/README.md.

/** name: what's on the cabinet. says: what you think when you look at it. link: where the game lives outside the dojo. */
export const CABINETS = {
  copykata: {
    name: "Copykata", says: "Every move you learn, the cat learns too. Choose like he's taking notes, because he is.",
    link: "https://claude.ai/artifact/Pqxcpj8qeXchP7xa5gAGWR",
  },
  "nine-tells": {
    name: "Nine Tells", says: "A sword fight with somebody who learns your habits, and then is kind enough to list them.",
    link: "https://claude.ai/artifact/TDkniGnrAwFMSZcPQDxXQS",
  },
  shurikat: {
    name: "Shurikat", says: "One throwing star, a few walls to bounce it off, and a cat with opinions about your aim.",
    link: "https://claude.ai/artifact/DgCwyHFQ1P1sau1ZhdpdYF",
  },
};
