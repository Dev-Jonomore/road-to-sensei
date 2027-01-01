// worker/discord/rest.js: calls to Discord. The only file that reads the bot token.
import { linkMessage, blownOutAlert } from "./render.js";

const USER_AGENT = "DiscordBot (https://developers.cloudflare.com/workers, 1.0)";

/** DMs a player their link. @returns {Promise<boolean>} false if Discord wouldn't deliver it */
export async function sendLink(env, userId, link, intro) {
  try {
    await sendDirectMessage(env, userId, linkMessage(link, intro));
    return true;
  } catch (error) {
    console.warn("Couldn't DM a link", error.message);
    return false;
  }
}

/**
 * Tells a player their incense was blown out, if they asked for that with /alerts.
 * @param target their row from the players table
 */
export async function alertBlownOut(env, target, blowerName, hit) {
  if (!target.dm_alerts || target.kind === "bot") return; // Discord doesn't let bots DM bots
  try {
    await sendDirectMessage(env, target.id, blownOutAlert(blowerName, hit));
  } catch (error) {
    console.warn("Couldn't send an alert", error.message); // the recap tells them anyway
  }
}

/** Fills in a reply that was deferred. The interaction's own token allows it for 15 minutes. */
export async function editReply(env, interaction, message) {
  const path = `/webhooks/${interaction.application_id}/${interaction.token}/messages/@original`;
  await call(env, "PATCH", path, message, { asBot: false });
}

async function sendDirectMessage(env, userId, message) {
  const channel = await call(env, "POST", "/users/@me/channels", { recipient_id: userId });
  await call(env, "POST", `/channels/${channel.id}/messages`, message);
}

async function call(env, method, path, body, { asBot = true } = {}) {
  const response = await fetch(env.DISCORD_API_URL + path, {
    method,
    headers: {
      ...(asBot && { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` }),
      "Content-Type": "application/json",
      "User-Agent": USER_AGENT,
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    // The path can hold an interaction token, so it stays out of the log.
    throw new Error(`Discord answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }
  return response.json();
}
