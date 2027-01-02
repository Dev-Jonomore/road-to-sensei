// worker/discord/rest.js: calls to Discord. The only file that reads the bot token.
import { lampAlert, linkMessage } from "./render.js";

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
 * Tells a player that someone was at their lamp, if they asked for that with /alerts.
 * @param target their row from the players table
 */
export async function alertAboutLamp(env, target, actorName, deed) {
  if (!target.dm_alerts || target.kind === "bot") return; // Discord doesn't let bots DM bots
  try {
    await sendDirectMessage(env, target.id, lampAlert(actorName, deed));
  } catch (error) {
    console.warn("Couldn't send an alert", error.message); // the recap tells them anyway
  }
}

/**
 * Fills in a reply that was deferred. The interaction's own token allows it for 15 minutes.
 * @param file { name, blob } to attach to it, if there is one
 */
export async function editReply(env, interaction, message, file) {
  const path = `/webhooks/${interaction.application_id}/${interaction.token}/messages/@original`;
  await call(env, "PATCH", path, message, { asBot: false, file });
}

async function sendDirectMessage(env, userId, message) {
  const channel = await call(env, "POST", "/users/@me/channels", { recipient_id: userId });
  await call(env, "POST", `/channels/${channel.id}/messages`, message);
}

/** A message with a file goes as a form: the message in one part, the file in another. */
function withFile(message, { name, blob }) {
  const form = new FormData();
  form.set("payload_json", JSON.stringify({ ...message, attachments: [{ id: 0, filename: name }] }));
  form.set("files[0]", blob, name);
  return form;
}

async function call(env, method, path, body, { asBot = true, file } = {}) {
  const response = await fetch(env.DISCORD_API_URL + path, {
    method,
    headers: {
      ...(asBot && { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` }),
      ...(!file && { "Content-Type": "application/json" }), // a form brings its own, with the boundary in it
      "User-Agent": USER_AGENT,
    },
    body: file ? withFile(body, file) : JSON.stringify(body),
  });
  if (!response.ok) {
    // The path can hold an interaction token, so it stays out of the log.
    throw new Error(`Discord answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }
  return response.json();
}
