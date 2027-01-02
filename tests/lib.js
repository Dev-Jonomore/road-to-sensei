// tests/lib.js: what every suite needs: the server it talks to, a pretend Discord, and the database behind them.
// run.js starts all three and says in the environment where they are. Nothing in here ever talks to the real game or to the real Discord.
import { createPrivateKey, sign } from "node:crypto";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";

const { BASE, DIR, SHOTS, SERVER_LOG, STATE, DISCORD, SIGNING_KEY } = process.env;
if (!BASE) throw new Error("Start it with: node tests/run.js, and the name of the suite");
/** BASE: the address of the server. DIR: the code it runs, for importing its rules. SHOTS: a folder for screenshots. SERVER_LOG: what the server said. */
export { BASE, DIR, SERVER_LOG, SHOTS };
export const GUILD = "800000000000000001";
export const OWNER = "100000000000000001";
const key = createPrivateKey(fs.readFileSync(SIGNING_KEY));

/** Something Discord sends us, signed like the real one. tamper: changed on the way. */
export async function raw(payload, { tamper = false, ts = String(Math.floor(Date.now() / 1000)) } = {}) {
  const body = JSON.stringify(payload);
  const sig = sign(null, Buffer.from(ts + body), key).toString("hex");
  const r = await fetch(BASE + "/discord/interactions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Signature-Ed25519": sig, "X-Signature-Timestamp": ts },
    body: tamper ? body.replace("1", "2") : body,
  });
  const text = await r.text();
  try {
    return { status: r.status, json: JSON.parse(text) };
  } catch {
    return { status: r.status, text };
  }
}
let n = 0;
const who = (id, name, guild) =>
  guild
    ? { guild_id: GUILD, context: 0, member: { nick: null, user: { id, username: name.toLowerCase(), global_name: name } } }
    : { context: 1, user: { id, username: name.toLowerCase(), global_name: name } };
export const command = (id, name, cmd, options = {}, { guild = false, resolved } = {}) =>
  raw({
    id: String(++n),
    application_id: "900000000000000001",
    type: 2,
    token: "tok" + n,
    ...who(id, name, guild),
    data: {
      name: cmd,
      type: 1,
      resolved,
      options: Object.entries(options).map(([k, v]) =>
        typeof v === "object" ? { name: k, type: 1, options: Object.entries(v).map(([a, b]) => ({ name: a, value: b })) } : { name: k, value: v },
      ),
    },
  });
export const press = (id, name, custom_id, { values, guild = false } = {}) =>
  raw({
    id: String(++n),
    application_id: "900000000000000001",
    type: 3,
    token: "tok" + n,
    message: { id: "m" },
    ...who(id, name, guild),
    data: { custom_id, component_type: values ? 3 : 2, values },
  });
export const suggest = (id, name, typed) =>
  raw({
    id: String(++n),
    type: 4,
    token: "t",
    ...who(id, name, false),
    data: { name: "drain", options: [{ name: "player", type: 3, value: typed, focused: true }] },
  });
export const form = (id, name, custom_id, value) =>
  raw({
    id: String(++n),
    type: 5,
    token: "t",
    message: { id: "m" },
    ...who(id, name, false),
    data: { custom_id, components: [{ type: 18, id: 1, component: { type: 4, id: 2, custom_id: "message", value } }] },
  });
export const calls = async (clear = true) =>
  (await fetch(DISCORD + "/_calls", { method: clear ? "DELETE" : "GET" })).json();
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function api(method, p, key, body) {
  const r = await fetch(BASE + p, {
    method,
    headers: { ...(key && { Authorization: `Bearer ${key}` }), "Content-Type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: r.status, ...(await r.json()) };
}
/**
 * A new player: /play in the server, and then the key out of the DM the bot sent.
 * @param skin who they have already said they are; null for somebody who still stands at the door
 */
export async function join(id, name, skin = "student") {
  const mine = async () => (await calls(false)).filter((x) => x.path === `/channels/dm-${id}/messages` && /#key=/.test(x.body?.content ?? ""));
  const before = (await mine()).length;
  await command(id, name, "play", {}, { guild: true });
  for (let i = 0; i < 100; i++) {
    const c = await mine();
    if (c.length > before) {
      const key = /#key=([\w-]+)/.exec(c.at(-1).body.content)[1];
      if (skin) await api("POST", "/api/skin", key, { skin });
      return key;
    }
    await sleep(50);
  }
  throw new Error("no DM for " + name);
}
/** The database behind the server, which is using it, too. Close it again. */
export function db() {
  const folder = path.join(STATE, "v3", "d1", "miniflare-D1DatabaseObject");
  const file = fs.readdirSync(folder).find((name) => name.endsWith(".sqlite") && !name.startsWith("metadata"));
  const d = new DatabaseSync(path.join(folder, file));
  d.exec("PRAGMA busy_timeout = 5000");
  return d;
}
/** Makes so many hours pass for everybody: all the times in the database move back. */
export function warp(hours) {
  const ms = Math.round(hours * 3600000),
    d = db();
  d.exec(
    `UPDATE players SET activity_since=activity_since-${ms},started_at=started_at-${ms},settled_at=settled_at-${ms},seen_at=seen_at-${ms},created_at=created_at-${ms},oil_until=oil_until-${ms},counted_at=counted_at-${ms};UPDATE players SET more=json_set(more,'$.lastSeenAt',json_extract(more,'$.lastSeenAt')-${ms}) WHERE json_extract(more,'$.lastSeenAt') IS NOT NULL;UPDATE players SET more=json_set(more,'$.movedAt',json_extract(more,'$.movedAt')-${ms}) WHERE json_extract(more,'$.movedAt') IS NOT NULL;UPDATE players SET more=json_set(more,'$.outside.umbrella.until',json_extract(more,'$.outside.umbrella.until')-${ms}) WHERE json_extract(more,'$.outside.umbrella.until') IS NOT NULL;UPDATE lamp_fills SET lit_at=lit_at-${ms},ends_at=ends_at-${ms};UPDATE dojo_log SET at=at-${ms};UPDATE dojo_log SET detail=json_set(detail,'$.readAt',json_extract(detail,'$.readAt')-${ms}) WHERE json_extract(detail,'$.readAt') IS NOT NULL;`,
  );
  d.close();
}
/** One query, and its rows. */
export function sql(q, ...a) {
  const d = db();
  try {
    return d.prepare(q).all(...a);
  } finally {
    d.close();
  }
}
