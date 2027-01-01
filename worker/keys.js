// worker/keys.js: the secret key behind each player's personal link.
//
// A key is HMAC(KEY_SECRET, player id + a random nonce). D1 stores the nonce and a hash of the key,
// never the key. So /play can show the same link again, yet a leaked database opens no accounts.
//
// "Log in with Discord" can be added later without a migration: once Discord confirms who someone
// is, send them to linkFor(origin, await getKey(...)), exactly as /play does.
import { GameError } from "./errors.js";

const encoder = new TextEncoder();
const KEY_PATTERN = /^Bearer ([A-Za-z0-9_-]{43})$/;

/** @returns {Promise<string>} the player ID the request's key belongs to */
export async function authenticate(request, env) {
  const key = KEY_PATTERN.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (!key) throw new GameError(401, "KEY_MISSING", "This needs your personal link. Run /play in Discord to get it.");
  const row = await env.DB.prepare("SELECT player_id, revoked_at FROM keys WHERE hash = ?1")
    .bind(await hashKey(key)).first();
  if (!row) throw new GameError(401, "KEY_INVALID", "This link isn't valid. Run /play in Discord to get yours.");
  if (row.revoked_at) {
    throw new GameError(401, "KEY_REVOKED", "This link was replaced by a newer one. Run /play in Discord to get it.");
  }
  return row.player_id;
}

/** The player's current key. Creates one if they have none. */
export async function getKey(env, playerId, issuedBy, now) {
  const readLive = () => env.DB
    .prepare("SELECT hash, nonce FROM keys WHERE player_id = ?1 AND revoked_at IS NULL").bind(playerId).first();

  let live = await readLive();
  if (!live) {
    // If two requests race here, the unique index keeps one key and both read it back.
    await (await insertKey(env, playerId, issuedBy, now)).run();
    live = await readLive();
  }
  const key = await deriveKey(env, playerId, live.nonce);
  // They only differ if KEY_SECRET was changed. The old link still works but can't be shown again.
  return (await hashKey(key)) === live.hash ? key : rotateKey(env, playerId, issuedBy, now);
}

/** Revokes the current key and returns a new one. */
export async function rotateKey(env, playerId, issuedBy, now) {
  await env.DB.batch([revokeStatement(env, playerId, now), await insertKey(env, playerId, issuedBy, now)]);
  return getKey(env, playerId, issuedBy, now);
}

/** @returns {Promise<boolean>} whether there was a key to revoke */
export async function revokeKey(env, playerId, now) {
  const { meta } = await revokeStatement(env, playerId, now).run();
  return meta.changes > 0;
}

/** The part after # never leaves the browser, so the key stays out of every server log. */
export const linkFor = (origin, key) => `${origin}/#key=${key}`;

const revokeStatement = (env, playerId, now) => env.DB
  .prepare("UPDATE keys SET revoked_at = ?2 WHERE player_id = ?1 AND revoked_at IS NULL").bind(playerId, now);

async function insertKey(env, playerId, issuedBy, now) {
  const nonce = crypto.randomUUID();
  const hash = await hashKey(await deriveKey(env, playerId, nonce));
  return env.DB.prepare(
    `INSERT INTO keys (hash, player_id, nonce, issued_by, created_at) VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT DO NOTHING`,
  ).bind(hash, playerId, nonce, issuedBy, now);
}

async function deriveKey(env, playerId, nonce) {
  const secret = await crypto.subtle.importKey(
    "raw", encoder.encode(env.KEY_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", secret, encoder.encode(`${playerId}:${nonce}`));
  return btoa(String.fromCharCode(...new Uint8Array(mac)))
    .replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

async function hashKey(key) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(key));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
