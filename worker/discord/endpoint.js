// worker/discord/endpoint.js: receives everything Discord sends. Discord signs each request, and
// anything without a valid signature is refused.
import { GameError } from "../errors.js";
import { respond } from "./handlers.js";
import { errorMessage } from "./render.js";

const PING = 1, AUTOCOMPLETE = 4;              // what Discord sends
const PONG = 1, REPLY = 4, CHOICES = 8;        // what it accepts back
const EPHEMERAL = 64;

const REQUIRED = [
  "DISCORD_BOT_TOKEN", "KEY_SECRET",
  "DISCORD_APPLICATION_ID", "DISCORD_PUBLIC_KEY", "DISCORD_GUILD_ID", "OWNER_DISCORD_ID",
];

export async function handleDiscord(request, env, ctx) {
  if (request.method !== "POST") return new Response("Discord posts here.", { status: 405 });
  // Without this, a forgotten setting shows up later as a confusing failure somewhere else.
  const missing = REQUIRED.filter((name) => !env[name]);
  if (missing.length > 0) {
    console.error(`Not set up: ${missing.join(", ")}. See docs/DEPLOY.md.`);
    return new Response(`Not set up yet: ${missing.join(", ")}`, { status: 500 });
  }
  const body = await request.text();
  if (!(await isSignedByDiscord(request, body, env.DISCORD_PUBLIC_KEY))) {
    return new Response("Invalid request signature", { status: 401 });
  }
  const interaction = JSON.parse(body);
  if (interaction.type === PING) return Response.json({ type: PONG });

  try {
    return Response.json(await respond(interaction, env, ctx, new URL(request.url).origin));
  } catch (error) {
    if (!(error instanceof GameError)) console.error("Discord interaction failed", error);
    if (interaction.type === AUTOCOMPLETE) return Response.json({ type: CHOICES, data: { choices: [] } });
    // Discord needs a normal reply even when something is refused. Only the player sees it.
    return Response.json({ type: REPLY, data: { ...errorMessage(error), flags: EPHEMERAL } });
  }
}

async function isSignedByDiscord(request, body, publicKey) {
  const signature = fromHex(request.headers.get("X-Signature-Ed25519"), 64);
  const timestamp = request.headers.get("X-Signature-Timestamp");
  const rawKey = fromHex(publicKey, 32);
  if (!signature || !timestamp || !rawKey) return false;
  const key = await crypto.subtle.importKey("raw", rawKey, { name: "Ed25519" }, false, ["verify"]);
  return crypto.subtle.verify("Ed25519", key, signature, new TextEncoder().encode(timestamp + body));
}

function fromHex(text, bytes) {
  if (!text || !/^[0-9a-f]+$/i.test(text) || text.length !== bytes * 2) return null;
  return Uint8Array.from(text.match(/../g), (pair) => parseInt(pair, 16));
}
