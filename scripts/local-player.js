// scripts/local-player.js: adds a player to the database on this computer and prints their link, so
// you can try the page without setting up Discord. Usage: npm run local-player -- Kaito
// It can't touch the live database.
import { createHash, randomBytes, randomInt } from "node:crypto";
import { createState } from "../shared/rules.js";
import { runSql } from "./wrangler.js";

const name = process.argv[2] ?? "Kaito";
const now = Date.now();
const { list, oilUntil } = createState(now);
const id = `1${String(now)}${String(randomInt(10_000)).padStart(4, "0")}`; // shaped like a Discord ID
const key = randomBytes(32).toString("base64url");
const hash = createHash("sha256").update(key).digest("hex");
const text = (value) => `'${value.replaceAll("'", "''")}'`;

runSql(`
  INSERT INTO players (id, kind, name, activity_id, list, activity_since, started_at, settled_at, seen_at, created_at, oil_until)
  VALUES ('${id}', 'human', ${text(name)}, '${list[0]}', '${JSON.stringify(list)}', ${now}, ${now}, ${now}, ${now}, ${now}, ${oilUntil});
  INSERT INTO keys (hash, player_id, nonce, issued_by, created_at) VALUES ('${hash}', '${id}', 'local', '${id}', ${now});
  INSERT INTO dojo_log (at, kind, actor_id) VALUES (${now}, 'joined', '${id}');
`);
console.log(`${name} joined. With \`npm run dev\` running, open:\n\n  http://localhost:8787/#key=${key}\n`);
