// worker/api.js: the web API, used by the page and by bot players alike. Reference: docs/API.md.
import * as rules from "../shared/rules.js";
import { VERSION } from "../shared/versions.js";
import { LONGEST_BODY } from "./decks.js";
import { GameError, badRequest } from "./errors.js";
import * as game from "./game.js";
import { authenticate } from "./keys.js";
import {
  parseBoolean, parseChanges, parseChoices, parseDeck, parseHeadThing, parseList, parseMachinePlace, parseMessage, parseMoves, parseNoteId,
  parseOutside, parsePlayerId,
  parsePours, parseReportedProgress, parseRound, parseSkin, parseSlot, parseThought, parseVerse,
} from "./validate.js";

const MAX_BODY_LENGTH = 16_384, LONG_ONES = { "/api/decks": LONGEST_BODY };

const fill = ({ env, playerId, body }) => game.fillLamp(env, playerId, { seen: parseBoolean(body.seen, "seen") });
const touch = (deed) => ({ env, ctx, playerId, body }) => deed(env, ctx, playerId, parsePlayerId(body.targetId), {
  message: parseMessage(body.message),
  seen: parseBoolean(body.seen, "seen"),
});

// Each handler gets { env, ctx, playerId, body, query } and returns the JSON to send.
const ROUTES = {
  "GET /api/state": ({ env, playerId }) => game.getState(env, playerId),
  "POST /api/sync": ({ env, playerId, body }) => game.sync(env, playerId, {
    changes: parseChanges(body.changes),
    reported: parseReportedProgress(body.progress),
    seen: parseBoolean(body.seen, "seen"),
    told: parseBoolean(body.sawRoad, "sawRoad") ? "page" : null,
  }),
  "POST /api/activity": ({ env, playerId, body }) => game.switchActivity(env, playerId, body.activityId, {
    seen: parseBoolean(body.seen, "seen"),
  }),
  "POST /api/skin": ({ env, playerId, body }) => game.arriveAs(env, playerId, parseSkin(body.skin), { seen: parseBoolean(body.seen, "seen") }),
  "POST /api/outside": ({ env, playerId, body }) => game.goOutside(env, playerId, parseOutside(body.outside), { seen: parseBoolean(body.seen, "seen") }),
  "POST /api/list": ({ env, playerId, body }) => {
    const list = parseList(body.list);
    return game.changeList(env, playerId, () => list, { seen: parseBoolean(body.seen, "seen") });
  },
  "POST /api/fill": fill,
  "POST /api/chest": ({ env, playerId, body }) => game.fillChest(env, playerId, { seen: parseBoolean(body.seen, "seen") }),
  "POST /api/buy": ({ env, playerId, body }) => game.buy(env, playerId, body.what, body.step, { seen: parseBoolean(body.seen, "seen") }),
  "POST /api/can": ({ env, playerId, body }) => game.buyCan(env, playerId, parseMachinePlace(body.place), parseSlot(body.slot), {
    seen: parseBoolean(body.seen, "seen"),
  }),
  "POST /api/kick": ({ env, playerId, body }) => game.kickMachine(env, playerId, parseMachinePlace(body.place), { seen: parseBoolean(body.seen, "seen") }),
  // Somebody out there would like something, see shared/favors.js.
  "POST /api/favor": ({ env, playerId, body }) => game.takeFavor(env, playerId, String(body.id), { seen: parseBoolean(body.seen, "seen") }),
  "POST /api/favor/step": ({ env, playerId, body }) => game.goOnWithFavor(env, playerId, {
    step: body.step, where: String(body.where), answer: body.answer === undefined ? undefined : String(body.answer),
  }, { seen: parseBoolean(body.seen, "seen") }),
  "POST /api/pull": ({ env, playerId, body }) => game.pullBed(env, playerId, String(body.bed), parseBoolean(body.isBroad, "isBroad"), { seen: parseBoolean(body.seen, "seen") }),
  "POST /api/pour": touch(game.pourFor),
  "POST /api/drain": touch(game.drain),
  // Playing martial arts yourself, see shared/kata.js.
  "POST /api/kata": ({ env, playerId, body }) => game.startKata(env, playerId, { seen: parseBoolean(body.seen, "seen") }),
  "POST /api/kata/done": ({ env, ctx, playerId, body }) => game.finishKata(env, ctx, playerId, String(body.id), parseRound(body), { seen: parseBoolean(body.seen, "seen") }),
  "POST /api/kata/move": ({ env, playerId, body }) => game.chooseMove(env, playerId, String(body.move), { seen: parseBoolean(body.seen, "seen") }),
  // Meditating yourself, and what's on your mind, see shared/mind.js.
  "POST /api/mind": ({ env, playerId, body }) => game.startVerse(env, playerId, body.verse === undefined ? null : String(body.verse), {
    isShort: parseBoolean(body.isShort, "isShort"), seen: parseBoolean(body.seen, "seen"),
  }),
  "POST /api/mind/done": ({ env, playerId, body }) => game.finishVerse(env, playerId, String(body.id), parseVerse(body), { seen: parseBoolean(body.seen, "seen") }),
  // Your own flashcards, see shared/cards.js.
  "GET /api/decks": ({ env, playerId }) => game.getDecks(env, playerId),
  "GET /api/decks/text": ({ env, playerId, query }) => game.getDeckText(env, playerId, String(query.get("id"))),
  "POST /api/decks": ({ env, playerId, body }) => game.saveDeck(env, playerId, parseDeck(body)),
  "POST /api/decks/share": ({ env, playerId, body }) => game.shareDeck(env, playerId, String(body.id), parseBoolean(body.isShared, "isShared")),
  "POST /api/decks/drop": ({ env, playerId, body }) => game.dropDeck(env, playerId, String(body.id)),
  "POST /api/cards": ({ env, playerId, body }) => game.startCards(env, playerId, String(body.deck), { isTurned: parseBoolean(body.isTurned, "isTurned"), seen: parseBoolean(body.seen, "seen") }),
  "POST /api/cards/done": ({ env, playerId, body }) => game.finishCards(env, playerId, String(body.id), parseChoices(body.choices), { seen: parseBoolean(body.seen, "seen") }),
  // Serving tea yourself, see shared/serve.js.
  "POST /api/serve": ({ env, playerId, body }) => game.startServing(env, playerId, { isShort: parseBoolean(body.isShort, "isShort"), seen: parseBoolean(body.seen, "seen") }),
  "POST /api/serve/done": ({ env, playerId, body }) => game.finishServing(env, playerId, String(body.id), parsePours(body), { seen: parseBoolean(body.seen, "seen") }),
  "POST /api/mind/add": ({ env, playerId, body }) => game.addThought(env, playerId, parseThought(body), { seen: parseBoolean(body.seen, "seen") }),
  "POST /api/mind/forget": ({ env, playerId, body }) => game.forgetThought(env, playerId, String(body.id), { seen: parseBoolean(body.seen, "seen") }),
  "POST /api/kata/own": ({ env, playerId, body }) => game.setOwnKata(env, playerId, parseMoves(body.moves), { seen: parseBoolean(body.seen, "seen") }),
  "POST /api/spar": ({ env, playerId, body }) => game.startBout(env, playerId, parsePlayerId(body.targetId), {
    isSlow: parseBoolean(body.isSlow, "isSlow"), seen: parseBoolean(body.seen, "seen"),
  }),
  "POST /api/umbrella": touch(game.lendUmbrella),
  "POST /api/head": ({ body, ...request }) => touch(game.putOnHead(parseHeadThing(body.what)))({ body, ...request }),
  "POST /api/visit": ({ env, playerId, body }) => game.visit(env, playerId, parsePlayerId(body.targetId)),
  // What these were called before rules 3.0.0, for bot players that haven't caught up.
  "POST /api/lamp": fill,
  "POST /api/blow-out": touch(game.drain),
  "GET /api/players": ({ env, playerId }) => game.listPlayers(env, playerId),
  "GET /api/log": ({ env, playerId, query }) => game.getNotes(env, playerId, { before: parseCursor(query.get("before")) }),
  "POST /api/notes/read": ({ env, playerId, body }) => game.readNotes(env, playerId, parseNoteId(body.upTo)),
  // Everything under /api/admin/ is for the owner only, see below.
  "GET /api/admin/log": ({ env, query }) => game.getEveryonesLog(env, { before: parseCursor(query.get("before")) }),
};

export async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  try {
    // Public, so bot players can read the rules before they have a key.
    if (request.method === "GET" && url.pathname === "/api/rules") return json(200, describeRules());
    // Public too: before a release goes out, this tells whether the database is ready for it.
    if (request.method === "GET" && url.pathname === "/api/health") return json(200, await checkHealth(env));

    const handler = ROUTES[`${request.method} ${url.pathname}`];
    if (!handler) throw new GameError(404, "NOT_FOUND", "There's no such endpoint.");
    const playerId = await authenticate(request, env);
    if (url.pathname.startsWith("/api/admin/") && !game.isOwner(env, playerId)) throw game.ownerOnly();
    const body = request.method === "POST" ? await readBody(request, LONG_ONES[url.pathname]) : {};
    return json(200, await handler({ env, ctx, playerId, body, query: url.searchParams }));
  } catch (error) {
    if (error instanceof GameError) {
      return json(error.status, { error: { code: error.code, message: error.message, ...error.details } });
    }
    console.error(`${request.method} ${url.pathname} failed`, error);
    return json(500, { error: { code: "INTERNAL", message: "Something went wrong in the dojo. Try again in a moment." } });
  }
}

/** Which files of migrations/ the database has. */
async function checkHealth(env) {
  const { results } = await env.DB.prepare("SELECT name FROM d1_migrations ORDER BY id").all();
  return { ok: true, version: VERSION, serverTime: Date.now(), migrations: results.map(({ name }) => name) };
}

function describeRules() {
  const { RULES_VERSION, TIMING, SYNC, LAMP, LIST, OUTSIDE, FRIENDS, NOTES, SHOP, MACHINE, PROGRESSION, RANKS, ACTIVITIES, SEASON } = rules;
  const { top, belts } = rules.roadOf({ season: rules.seasonOf(Date.now()) });
  return {
    version: VERSION, rulesVersion: RULES_VERSION, serverTime: Date.now(), activities: ACTIVITIES, ranks: RANKS, belts,
    lamp: LAMP, list: LIST, outside: OUTSIDE, friends: FRIENDS, notes: NOTES, shop: SHOP, machine: MACHINE, progression: { ...PROGRESSION, MAX_LEVEL: top }, season: SEASON, timing: TIMING, sync: SYNC,
  };
}

async function readBody(request, longest = MAX_BODY_LENGTH) {
  const text = await request.text();
  if (text.length > longest) throw new GameError(413, "TOO_LARGE", "That request is too large.");
  if (text === "") return {};
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw badRequest("The body must be valid JSON.");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw badRequest("The body must be a JSON object.");
  return body;
}

function parseCursor(value) {
  if (value === null) return undefined;
  return parseNoteId(Number(value));
}

function json(status, body) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
