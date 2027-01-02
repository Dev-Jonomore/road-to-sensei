// worker/decks.js: the decks of flashcards in the database, and how far everybody is with them. They're too big to come along with every
// answer, so they have tables of their own.
import { CARDS, FIRST_WORDS, progressOf } from "../shared/cards.js";

// Not in migrations/: a new version of the game is online before anybody has run one, so the first one who needs these tables makes them.
// To change one later, write a migration that begins with this, or the next one who asks finds the old one.
const TABLES = [
  `CREATE TABLE IF NOT EXISTS decks (
     id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES players (id), name TEXT NOT NULL,
     cards TEXT NOT NULL CHECK (json_valid(cards)), is_shared INTEGER NOT NULL DEFAULT 0, changed_at INTEGER NOT NULL
   )`,
  "CREATE INDEX IF NOT EXISTS decks_by_owner ON decks (owner_id)",
  `CREATE TABLE IF NOT EXISTS deck_progress (
     player_id TEXT NOT NULL, deck_id TEXT NOT NULL, learned TEXT NOT NULL CHECK (json_valid(learned)), PRIMARY KEY (player_id, deck_id)
   ) WITHOUT ROWID`,
];

async function withTables(db, run) {
  try {
    return await run();
  } catch (error) {
    if (!/no such table: (main\.)?deck/.test(String(error?.message))) throw error;
    await db.batch(TABLES.map((table) => db.prepare(table)));
    return run();
  }
}

const COLUMNS = `d.id, d.owner_id, d.name, d.cards, d.is_shared, p.name AS owner_name, l.learned
  FROM decks d JOIN players p ON p.id = d.owner_id LEFT JOIN deck_progress l ON l.deck_id = d.id AND l.player_id = ?1`;
const toDeck = (row, playerId) => ({
  id: row.id, name: row.name, cards: JSON.parse(row.cards), learned: JSON.parse(row.learned ?? "{}"),
  isMine: row.owner_id === playerId, isShared: row.is_shared === 1, owner: { id: row.owner_id, name: row.owner_name },
});

/** The dojo's own one. It's in the code and not in here, only what somebody knows of it is. */
const firstWords = (row) => ({ ...FIRST_WORDS, learned: JSON.parse(row?.learned ?? "{}"), isMine: false, isShared: true, owner: null });
const learnedOfFirstWords = (db, playerId) => db.prepare("SELECT learned FROM deck_progress WHERE player_id = ?1 AND deck_id = ?2").bind(playerId, FIRST_WORDS.id);

/** Everything somebody can train with: their own, what the others share, and the dojo's. Without the cards themselves. */
export async function listDecks(db, playerId, now) {
  const [{ results }, { results: [words] }] = await withTables(db, () => db.batch([
    db.prepare(`SELECT ${COLUMNS} WHERE d.owner_id = ?1 OR d.is_shared = 1 ORDER BY d.owner_id <> ?1, d.changed_at DESC LIMIT 100`).bind(playerId),
    learnedOfFirstWords(db, playerId),
  ]));
  return [...results.map((row) => toDeck(row, playerId)), firstWords(words)].map(({ cards, learned, ...deck }) => ({ ...deck, ...progressOf(cards, learned, now) }));
}

/** One of them with its cards, or null if it isn't there or isn't for them. */
export async function findDeck(db, playerId, id) {
  if (id === FIRST_WORDS.id) return firstWords(await withTables(db, () => learnedOfFirstWords(db, playerId).first()));
  const row = await withTables(db, () => db.prepare(
    `SELECT ${COLUMNS} WHERE d.id = ?2 AND (d.owner_id = ?1 OR d.is_shared = 1)`,
  ).bind(playerId, id).first());
  return row && toDeck(row, playerId);
}

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => (n % 36).toString(36)).join("");

/** @param fits how many of their own there's room for. @returns the id, or null if there isn't */
export async function addDeck(db, playerId, { name, cards }, fits, now) {
  const id = newId();
  const { meta } = await withTables(db, () => db.prepare(
    `INSERT INTO decks (id, owner_id, name, cards, changed_at)
     SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT count(*) FROM decks WHERE owner_id = ?2) < ?6`,
  ).bind(id, playerId, name, JSON.stringify(cards), now, fits).run());
  return meta.changes > 0 ? id : null;
}

/** Changes one of their own. What they know of it stays, as long as the questions do. @returns whether it's there */
export async function changeDeck(db, playerId, id, { name, cards }, now) {
  const { meta } = await withTables(db, () => db.prepare(
    "UPDATE decks SET name = ?3, cards = ?4, changed_at = ?5 WHERE id = ?1 AND owner_id = ?2",
  ).bind(id, playerId, name, JSON.stringify(cards), now).run());
  return meta.changes > 0;
}

export async function shareDeck(db, playerId, id, isShared) {
  const { meta } = await withTables(db, () => db.prepare("UPDATE decks SET is_shared = ?3 WHERE id = ?1 AND owner_id = ?2").bind(id, playerId, isShared ? 1 : 0).run());
  return meta.changes > 0;
}

/** Throws one of their own away, and what everybody knows of it. */
export async function dropDeck(db, playerId, id) {
  const [, dropped] = await withTables(db, () => db.batch([
    db.prepare("DELETE FROM deck_progress WHERE deck_id = ?1 AND EXISTS (SELECT 1 FROM decks WHERE id = ?1 AND owner_id = ?2)").bind(id, playerId),
    db.prepare("DELETE FROM decks WHERE id = ?1 AND owner_id = ?2").bind(id, playerId),
  ]));
  return dropped.meta.changes > 0;
}

/** What somebody knows of a deck from now on. For the batch that ends the round. */
export const learnedStatement = (db, playerId, deckId, learned) => db.prepare(
  `INSERT INTO deck_progress (player_id, deck_id, learned) SELECT ?1, ?2, ?3 WHERE ?2 = ?4 OR EXISTS (SELECT 1 FROM decks WHERE id = ?2)
   ON CONFLICT (player_id, deck_id) DO UPDATE SET learned = excluded.learned`,
).bind(playerId, deckId, JSON.stringify(learned), FIRST_WORDS.id);

/** How long the text of a deck may be that comes over the API, in characters of JSON. */
export const LONGEST_BODY = CARDS.TEXT * 1.3;
