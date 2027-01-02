// scripts/time-warp.js: makes time seem to pass, so a playtest doesn't have to wait 12 hours.
//
//   npm run warp -- 4              pretend 4 hours went by, on your own computer
//   npm run warp -- 4 --remote     the same in the live database, for EVERY player
//
// The game never stores "time left", only when things happened. So moving every saved time into the
// past is exactly the same as waiting, and the server's clock stays the real one.
import { dayIndex } from "../shared/rules.js";
import { runSql } from "./wrangler.js";

const hours = Number(process.argv[2]);
if (!Number.isFinite(hours) || hours <= 0) {
  console.error("Usage: npm run warp -- <hours> [--remote]");
  process.exit(1);
}
const ms = Math.round(hours * 3_600_000);
const shift = (table, columns) => `UPDATE ${table} SET ${columns.map((c) => `${c} = ${c} - ${ms}`).join(", ")};`;
const days = dayIndex(Date.now()) - dayIndex(Date.now() - ms);
/** The same for a time in a column full of JSON, or for the number of a day. */
const shiftInside = (table, column, key, by = ms) => `UPDATE ${table} SET ${column} = json_set(${column}, '$.${key}', `
  + `json_extract(${column}, '$.${key}') - ${by}) WHERE json_extract(${column}, '$.${key}') IS NOT NULL;`;

runSql([
  shift("players", ["activity_since", "started_at", "settled_at", "seen_at", "created_at", "oil_until", "counted_at"]),
  shiftInside("players", "more", "lastSeenAt"),
  shiftInside("players", "more", "movedAt"),
  shiftInside("players", "more", "outside.umbrella.until"),
  shiftInside("players", "more", "cans.day", days),
  shift("lamp_fills", ["lit_at", "ends_at"]),
  shift("dojo_log", ["at"]),
  shiftInside("dojo_log", "detail", "readAt"),
].join(" "), { remote: process.argv.includes("--remote") });
console.log(`${hours}h have passed. Reload the page or run /status.`);
