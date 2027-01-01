// scripts/register-commands.js: tells Discord which slash commands exist. Run with `npm run register`
// after changing worker/discord/commands.js or the list of activities.
import { existsSync } from "node:fs";
import { unstable_readConfig } from "wrangler";
import { GLOBAL_COMMANDS, OWNER_COMMANDS } from "../worker/discord/commands.js";

if (existsSync(".dev.vars")) process.loadEnvFile(".dev.vars");
const { DISCORD_APPLICATION_ID: app, DISCORD_GUILD_ID: guild, DISCORD_API_URL: api } =
  unstable_readConfig({ config: "wrangler.toml" }).vars;
const token = process.env.DISCORD_BOT_TOKEN;

if (!app || !guild) fail("Fill in DISCORD_APPLICATION_ID and DISCORD_GUILD_ID in wrangler.toml first.");
if (!token) fail("Put DISCORD_BOT_TOKEN in .dev.vars first. See .dev.vars.example.");

// PUT replaces the whole list, so commands removed from commands.js disappear from Discord too.
await put(`/applications/${app}/commands`, GLOBAL_COMMANDS, "for everyone, in the server and in DMs");
await put(`/applications/${app}/guilds/${guild}/commands`, OWNER_COMMANDS, "for you, in your server only");
console.log("Done. Restart Discord if a new command doesn't show up.");

async function put(path, commands, who) {
  const response = await fetch((process.env.DISCORD_API_URL ?? api) + path, {
    method: "PUT",
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
  });
  if (!response.ok) fail(`Discord answered ${response.status}: ${await response.text()}`);
  console.log(`Registered ${who}: ${commands.map((c) => `/${c.name}`).join(" ")}`);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
