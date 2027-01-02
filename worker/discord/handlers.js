// worker/discord/handlers.js: what each command, button, menu and form does. The game itself is in
// ../game.js, shared with the web API.
import { CABINETS } from "../../shared/arcade.js";
import { cutDown, openCards } from "../../shared/cards.js";
import { FAVORS, describeFavors } from "../../shared/favors.js";
import { oilText } from "../../shared/format.js";
import { MOVES, describeKata, openRound } from "../../shared/kata.js";
import { describeMind, openVerse } from "../../shared/mind.js";
import { ACTIVITIES, DAY, OUTSIDE, hasFireflies, isInSpring } from "../../shared/rules.js";
import { openServing } from "../../shared/serve.js";
import { isSkin } from "../../shared/skins.js";
import { STORY } from "../../shared/story.js";
import { saysAt } from "../../shared/weather.js";
import { FIRST_PLACE, PLACES, restIn, saysPulled } from "../../shared/world.js";
import { GameError, badRequest, refusal } from "../errors.js";
import * as game from "../game.js";
import { getKey, linkFor, revokeKey, rotateKey } from "../keys.js";
import { findPlayer, isStillToHear, savePlayer, setAlerts } from "../store.js";
import { parseDeck, parseHeadThing, parseMachinePlace, parseMessage, parseNoteId, parsePlayerId, parseSkin, parseSlot, parseThought } from "../validate.js";
import * as render from "./render.js";
import { editReply, sendLink } from "./rest.js";

const COMMAND = 2, COMPONENT = 3, AUTOCOMPLETE = 4, FORM = 5;        // what Discord sends
const REPLY = 4, DEFERRED_REPLY = 5, UPDATE = 7, CHOICES = 8, OPEN_FORM = 9; // what it accepts back
const EPHEMERAL = 64;                                                 // only the caller sees it

const COMMANDS = {
  play, newkey, status, who: (c) => showWho(c), notes: showNotes, log: showNotes, botkey, alerts,
  kata: (c) => showKata(c), mind: (c) => showMind(c), serve: (c) => showServe(c), cards: (c) => showDecks(c), arcade: (c) => showArcade(c), list: (c) => showList(c), shop: (c) => showShop(c), fill: (c) => fill(c),
  train: (c, { activity }) => train(c, activity),
  spar: (c, { player }) => (player === undefined ? showSpar(c) : sparByName(c, player)),
  pour: (c, options) => touchByName(c, "pour", options),
  drain: (c, options) => touchByName(c, "drain", options),
  visit: visitByName, news: (c) => show(c, render.newsCard()),
  outside: (c, { place }) => outside(c, place),
  umbrella: (c, options) => touchByName(c, "umbrella", options),
  head: (c, options) => touchByName(c, game.putOnHead(parseHeadThing(options.thing)), options),
};
const COMPONENTS = {
  status, train, fill, log: showNotes, read: readNotes, everyone: showEveryones, lamps: showLamps, shop: showShop, chest: fillChest, buy, intro, visit,
  who: showWho, "that-is-me": arrive,
  pour: (c, targetId) => openNoteForm(c, "pour", targetId), drain: (c, targetId) => openNoteForm(c, "drain", targetId),
  outside, ask: askOutside, help, there: goOnWith, say: sayOutside, pull,
  fireflies: followFireflies, inside, look, meet, umbrella: lendUmbrella, head: putOnHead,
  kata: showKata, "kata-start": startRound, "kata-ready": takeTurn, "kata-cut": cut,
  "kata-choose": showOffer, "kata-learn": learn, "kata-moves": showMoves,
  mind: showMind, "mind-start": meditate, "mind-pick": pickWord, "mind-add": openThoughtForm, "mind-forget": letGo,
  serve: showServe, "serve-start": serveTea, "serve-pour": holdOutCup, "serve-cup": pourCup,
  cards: showDecks, deck: showDeck, "deck-add": () => ({ type: OPEN_FORM, data: render.deckModal() }), "deck-share": shareDeck, "deck-drop": dropDeck,
  "cards-start": startCards, "cards-cut": cutDummy,
  spar: showSpar, "spar-with": spar, "kata-own": showOwnKata, "kata-own-add": addToKata, "kata-own-clear": clearKata,
  arcade: showArcade, "arcade-file": sendGame,
  can: pressCan, kick: kickIt, found: showFound,
  list: showList, "list-now": startNow, "list-add": addToList, "list-drop": takeOffList,
  light: fill, targets: showLamps, // on messages from before the light stayed on
};
/** What the things outside open, by the names in shared/world.js. */
const CARDS = { friends: showLamps, training: showList, shop: showShop, lamp: status, kata: showKata, cards: showDecks, arcade: showArcade };
/** What one player can do to another. */
const DEEDS = { pour: game.pourFor, drain: game.drain, umbrella: game.lendUmbrella };
const WORKS_WITHOUT_ACCOUNT = ["play", "botkey"];
/** Once everybody has begun again, whoever comes by hears about it first. These don't wait for that: what has to do with keys, and the
 *  way through the story itself. */
const DOES_NOT_WAIT = [...WORKS_WITHOUT_ACCOUNT, "newkey", "alerts", "news", "intro", "who", "that-is-me"];

/** @returns {Promise<object>} the interaction response to send back */
export async function respond(interaction, env, ctx, origin) {
  const user = interaction.member?.user ?? interaction.user;
  const c = {
    interaction, env, ctx, origin,
    userId: user.id,
    name: nameOf(user, interaction.member),
    inServer: Boolean(interaction.guild_id),
    isHome: interaction.guild_id === env.DISCORD_GUILD_ID,
  };
  const { data, type } = interaction;
  if (!WORKS_WITHOUT_ACCOUNT.includes(data.name) && !(await findPlayer(env.DB, c.userId))) {
    throw new GameError(404, "NOT_JOINED", "You haven't joined the dojo yet. Run /play in the server to start.");
  }

  const [action, argument] = (data.custom_id ?? "").split(":");
  const wants = type === COMMAND ? data.name : type === COMPONENT ? action : null;
  if (wants && !DOES_NOT_WAIT.includes(wants) && await isStillToHear(env.DB, c.userId, Date.now())) return beginAgain(c);

  if (type === COMMAND && COMMANDS[data.name]) return COMMANDS[data.name](c, readOptions(data.options));
  if (type === AUTOCOMPLETE) return suggestPlayers(c, data.options);
  if (type === COMPONENT && COMPONENTS[action]) return COMPONENTS[action](c, data.values?.[0] ?? argument);
  if (type === FORM && action === "mind-add") return submitThought(c, argument, data.components);
  if (type === FORM && action === "deck-add") return submitDeck(c, data.components);
  if (type === FORM && DEEDS[action]) return submitNoteForm(c, action, argument, data.components);
  throw badRequest("I don't know that one. Try /status.");
}

// ---------- Links and keys ----------

async function play(c) {
  return replyLater(c, async () => {
    const now = Date.now();
    let isNew = false;
    if (c.isHome) isNew = await savePlayer(c.env.DB, { id: c.userId, kind: "human", name: c.name }, now);
    else if (!(await findPlayer(c.env.DB, c.userId))) {
      throw new GameError(403, "JOIN_IN_SERVER", "Run /play in the dojo's server first. After that, everything works here too.");
    }
    const intro = isNew ? render.welcomeText(c.name) : "**Your way into the dojo:**";
    return deliverLink(c, await getKey(c.env, c.userId, c.userId, now), intro);
  });
}

async function newkey(c) {
  return replyLater(c, async () => {
    const key = await rotateKey(c.env, c.userId, c.userId, Date.now());
    return deliverLink(c, key, "**Your new link.** The old one has stopped working.");
  });
}

async function deliverLink(c, key, intro) {
  const link = linkFor(c.origin, key);
  if (!c.inServer) return render.linkMessage(link, intro); // the reply is already a DM
  if (await sendLink(c.env, c.userId, link, intro)) return render.textMessage("I've sent your link. Check your DMs.");
  return render.linkMessage(link, `I couldn't DM you, so here it is. Only you can see this.\n${intro}`);
}

/** The story, card by card. The first one is a message of its own, so the link it was opened from stays. */
async function intro(c, shot) {
  const number = Math.min(STORY.length - 1, Math.max(0, Math.trunc(Number(shot)) || 0));
  const isNobody = number === STORY.length - 1 && !(await game.getState(c.env, c.userId)).summary.skin;
  const card = render.introCard(number, c.origin, isNobody);
  if (number > 0) return show(c, card);
  return c.inServer ? privately(card) : { type: REPLY, data: card };
}

/** Day one. Whatever they wanted can wait for that, it's from before. */
const beginAgain = async (c) => show(c, render.dayOneCard(await game.sync(c.env, c.userId, { seen: true, told: "discord" }), c.origin));

/** Who stands in the door. Once he has said who he is, that's who he is. @param skin whoever he's looking at, from the menu */
async function showWho(c, skin) {
  return show(c, render.whoCard(await game.getState(c.env, c.userId), c.origin, isSkin(skin) ? skin : undefined));
}

async function arrive(c, skin) {
  const snapshot = await game.arriveAs(c.env, c.userId, parseSkin(skin), { seen: true });
  return card(c, snapshot, `The door slides shut behind you. Your shoes are on the shelf, and the lamp is on. **${render.whoText(skin)}**`);
}

/** Owner only. Issues or revokes the key a bot player uses on the web API. */
async function botkey(c, { issue, revoke }) {
  if (!game.isOwner(c.env, c.userId)) throw game.ownerOnly();
  const botId = (issue ?? revoke).bot;
  const bot = c.interaction.data.resolved.users[botId];
  if (!bot.bot) throw badRequest("That's a person. They can run /play themselves.");
  const name = nameOf(bot, c.interaction.data.resolved.members?.[botId]);
  const now = Date.now();

  if (revoke) {
    const revoked = await revokeKey(c.env, botId, now);
    return privately(render.textMessage(`${render.plain(name)} ${revoked ? "can't get in any more." : "has no key to revoke."}`));
  }
  await savePlayer(c.env.DB, { id: botId, kind: "bot", name }, now);
  const key = await rotateKey(c.env, botId, c.userId, now);
  return privately(render.botKeyMessage(name, key, linkFor(c.origin, key), c.origin));
}

// ---------- Playing ----------

async function status(c) {
  return card(c, await game.sync(c.env, c.userId, { seen: true }));
}

async function train(c, activityId) {
  const snapshot = await game.switchActivity(c.env, c.userId, activityId, { seen: true });
  return card(c, snapshot, `Now ${ACTIVITIES[activityId].doing}.`);
}

// ---------- Outside ----------

/** Goes there, unless he's there already: then he stays where he sat down. */
async function goTo(c, place) {
  const snapshot = await game.sync(c.env, c.userId);
  const at = snapshot.state.outside?.place;
  const to = Object.hasOwn(PLACES, place ?? "") ? place : at ?? FIRST_PLACE;
  return at === to ? snapshot : game.goOutside(c.env, c.userId, restIn(to));
}

/** @param says what he thinks when he looks at something. asked: who he's talking to, by the favor */
async function outside(c, place, says, asked) {
  return showOutside(c, await goTo(c, place), says, asked);
}
const showOutside = async (c, snapshot, says, asked) => show(c, render.outsideCard(snapshot, await game.listPlayers(c.env, c.userId), c.origin, says, asked));

/** Goes up to somebody who would like something. */
function askOutside(c, id) {
  return outside(c, FAVORS[id]?.at, undefined, id);
}

/** What came of it, as the card shows it: who says it, and what. @param name whoever asked, or the place where it happened */
const heard = ({ news, says, coins }, name) => says && { name: news === "late" ? "Too late" : name, says: `${says}${coins ? ` **+${coins} coins.**` : ""}` };

async function help(c, id) {
  const snapshot = await game.takeFavor(c.env, c.userId, id);
  return showOutside(c, snapshot, snapshot.favor.news === "done" && heard(snapshot.favor, FAVORS[id].name));
}

/** @param value "0.street.ramen_stand", or "1.market" for back to whoever asked. The number keeps an old button from doing the next thing. */
async function goOnWith(c, value, answer) {
  const [step, place, spot] = String(value).split(".");
  const before = await game.sync(c.env, c.userId);
  const asked = FAVORS[before.state.favors.open?.id];
  const snapshot = await game.goOnWithFavor(c.env, c.userId, { step: Number(step), where: [place, spot].filter(Boolean).join("."), answer });
  const at = PLACES[place]?.spots?.[spot];
  if (snapshot.favor.news === "wrong" && at) return showOutside(c, snapshot, { name: at.name, says: `${saysAt(at, Date.now())} It isn't here, and that took a minute.` });
  return showOutside(c, snapshot, heard(snapshot.favor, at?.name ?? asked?.name));
}

/** @param value "0.On your head" */
async function sayOutside(c, value) {
  const [step, answer] = [value.slice(0, value.indexOf(".")), value.slice(value.indexOf(".") + 1)];
  const { state } = await game.sync(c.env, c.userId);
  return goOnWith(c, `${step}.${FAVORS[state.favors.open?.id]?.at}`, answer);
}

/** Pulls something out of the first bed that still has something. */
async function pull(c) {
  const { state } = await goTo(c, "fields");
  const beds = Object.entries(describeFavors(state, Date.now()).beds);
  const [bed] = beds.find(([, left]) => left > 0) ?? beds.at(-1);
  const snapshot = await game.pullBed(c.env, c.userId, bed, false);
  const { what, left } = snapshot.favor;
  return showOutside(c, snapshot, { name: PLACES.fields.spots[bed].name, says: saysPulled(what, left) });
}

/** Through the bamboo, behind the fireflies. They only come to somebody who has been sitting there for a while. */
async function followFireflies(c) {
  const { state } = await game.sync(c.env, c.userId);
  const { place, x, y } = OUTSIDE.SPRING;
  if (hasFireflies(state, Date.now())) await game.goOutside(c.env, c.userId, { place, x, y });
  else if (!isInSpring(state.outside)) return outside(c, place, { name: "It's dark", says: "All you see is what your lamp shows you. Sit still for a few minutes, then the fireflies come." });
  return outside(c, place);
}

/** Looks at one of the things out there. @param value "market.signpost" */
async function look(c, value) {
  const [place, spot] = String(value).split(".");
  const thing = PLACES[place]?.spots?.[spot];
  if (!thing) throw badRequest("That isn't there any more. Try /outside.");
  if (thing.closeUp === "machine") return showMachine(c, place, await goTo(c, place));
  if (thing.asks) return lookAtFarmer(c, place, thing);
  const opens = CARDS[thing.card ?? thing.closeUp];
  return opens ? opens(c) : outside(c, place, thing);
}

/** She never moves, so she's one of the things to look at, and she always wants the same. */
async function lookAtFarmer(c, place, thing) {
  const snapshot = await goTo(c, place);
  const { asking, done } = describeFavors(snapshot.state, Date.now());
  const wants = asking.find(({ who, at }) => who === "farmer" && at === place);
  return showOutside(c, snapshot, wants ? undefined : { name: thing.name, says: done.includes("carrots") ? thing.done : thing.says }, wants?.id);
}

// ---------- The drinks machines ----------

async function showMachine(c, place, snapshot, can, isKick) {
  return show(c, render.machineCard(snapshot, await game.listPlayers(c.env, c.userId), place, can, isKick));
}

/** @param value "street.3": which machine, and which can, from the button */
async function pressCan(c, value) {
  const [place, slot] = String(value).split(".");
  const snapshot = await game.buyCan(c.env, c.userId, parseMachinePlace(place), parseSlot(Number(slot)));
  return showMachine(c, place, snapshot, snapshot.can);
}

async function kickIt(c, place) {
  const snapshot = await game.kickMachine(c.env, c.userId, parseMachinePlace(place));
  return showMachine(c, place, snapshot, snapshot.can, true);
}

async function showFound(c, place) {
  return show(c, render.foundCard(await game.getState(c.env, c.userId), parseMachinePlace(place)));
}

/** Goes over to somebody who sits out there. */
async function meet(c, friendId, snapshot, headline) {
  const [mine, { players, serverTime }] = await Promise.all([snapshot ?? game.getState(c.env, c.userId), game.listPlayers(c.env, c.userId)]);
  const friend = players.find(({ id }) => id === parsePlayerId(friendId));
  if (!friend) throw badRequest("They aren't in the dojo any more.");
  return show(c, render.friendCard(mine, friend, serverTime, headline));
}

async function lendUmbrella(c, friendId) {
  const snapshot = await game.lendUmbrella(c.env, c.ctx, c.userId, parsePlayerId(friendId));
  return meet(c, friendId, snapshot, render.deedText(snapshot));
}

/** @param value "<their id>.radish", from the menu on their card */
async function putOnHead(c, value) {
  const [friendId, what] = String(value).split(".");
  const snapshot = await game.putOnHead(parseHeadThing(what))(c.env, c.ctx, c.userId, parsePlayerId(friendId));
  return meet(c, friendId, snapshot, render.deedText(snapshot));
}

async function inside(c, door) {
  const snapshot = await game.goInside(c.env, c.userId, door, { seen: true });
  return card(c, snapshot, `You're back inside, and now ${ACTIVITIES[snapshot.summary.activityId].doing}.`);
}

// ---------- Kata: playing martial arts yourself ----------

/** Coming by saves, so that the card counts from now. */
async function showKata(c, _, snapshot, headline) {
  const [mine, others] = await Promise.all([snapshot ?? game.sync(c.env, c.userId), game.listPlayers(c.env, c.userId)]);
  return show(c, render.kataCard(mine, others, c.origin, headline));
}

async function showOffer(c) {
  const snapshot = await game.sync(c.env, c.userId);
  const card = render.chooseCard(snapshot);
  return card ? show(c, card) : showKata(c, null, snapshot); // an old button, and it's chosen already
}

async function learn(c, moveId) {
  const snapshot = await game.chooseMove(c.env, c.userId, String(moveId));
  return showKata(c, null, snapshot, `You know **${MOVES[moveId].name}** now.`);
}

async function showMoves(c) {
  return show(c, render.movesCard(await game.getState(c.env, c.userId)));
}

async function startRound(c) {
  return show(c, render.lookCard(await game.startKata(c.env, c.userId)));
}

/** "I've got it": nothing changes, the row is only covered up. */
async function takeTurn(c, roundId) {
  const snapshot = await game.getState(c.env, c.userId);
  if (openRound(snapshot.state, snapshot.serverTime)?.id !== roundId) throw refusal("ROUND_IS_OVER", snapshot.serverTime);
  return show(c, render.turnCard(snapshot));
}

/** @param value "<round>.<row>.<cuts>.<misses>.L", where the player was when the button was made */
async function cut(c, value) {
  const [roundId, row, cuts, misses, direction] = String(value).split(".");
  const from = { step: `${row}.${cuts}`, misses: Number(misses), cut: direction };
  const snapshot = await game.cutKata(c.env, c.ctx, c.userId, roundId, from);
  const { news, worthMs } = snapshot.round;
  if (news === "over" || news === "done") return show(c, render.roundOverCard(news, worthMs, snapshot.round.bout));

  // Told by what changed since the button was made, so the second of two presses says the same as the first.
  const round = snapshot.state.kata.round;
  if (round.cuts > 0) return show(c, render.turnCard(snapshot));
  const headline = round.misses > from.misses ? render.missText(round.misses) : round.row > Number(row) ? "Right. Next one." : "";
  return show(c, render.lookCard(snapshot, headline));
}

// ---------- Flashcards ----------

/** @param saved what game.saveDeck() and the others answer with, if there is one already */
async function showDecks(c, _, saved, headline) {
  const [snapshot, decks] = await Promise.all([game.sync(c.env, c.userId), saved ?? game.getDecks(c.env, c.userId)]);
  return show(c, render.decksCard(snapshot, decks, headline));
}

async function deckOf(c, id) {
  const { decks, serverTime } = await game.getDecks(c.env, c.userId);
  const deck = decks.find((one) => one.id === id);
  if (!deck) throw refusal("NO_DECK", serverTime);
  return deck;
}

async function showDeck(c, id) {
  return show(c, render.deckCard(await deckOf(c, id)));
}

async function submitDeck(c, components) {
  const fields = Object.fromEntries(components.map(({ component }) => [component.custom_id, component.value]));
  const answer = await game.saveDeck(c.env, c.userId, parseDeck(fields));
  const { id, cards, skipped } = answer.saved;
  const headline = `${cards} cards are on your shelf.${skipped > 0 ? ` ${skipped} ${skipped === 1 ? "line" : "lines"} didn't become one.` : ""}`;
  return show(c, render.deckCard(answer.decks.find((deck) => deck.id === id), { headline }));
}

/** @param value "<deck>.yes" or "<deck>.no" */
async function shareDeck(c, value) {
  const [id, isShared] = String(value).split(".");
  const { decks } = await game.shareDeck(c.env, c.userId, id, isShared === "yes");
  return show(c, render.deckCard(decks.find((deck) => deck.id === id), {
    headline: isShared === "yes" ? "Everybody here can train with it now. What they know of it is their own." : "It's only yours again.",
  }));
}

/** @param value "<deck>", and "<deck>.yes" once they're sure */
async function dropDeck(c, value) {
  const [id, isSure] = String(value).split(".");
  if (!isSure) return show(c, render.deckCard(await deckOf(c, id), { isSure: true }));
  return showDecks(c, null, await game.dropDeck(c.env, c.userId, id), "It's gone.");
}

/** @param value "<deck>", or "<deck>.turned" for the answers to be asked */
async function startCards(c, value) {
  const [id, turned] = String(value).split(".");
  return show(c, render.askCard(await game.startCards(c.env, c.userId, id, { isTurned: turned === "turned" })));
}

/** @param value "<round>.<how many were down>.<choice>", when the button was made */
async function cutDummy(c, value) {
  const [roundId, step, choice] = String(value).split(".");
  const before = await game.getState(c.env, c.userId);
  const open = openCards(before.state, before.serverTime);
  const snapshot = await game.cutOne(c.env, c.userId, roundId, Number(step), Number(choice));
  const { news, worthMs } = snapshot.round;
  const round = snapshot.state.cards.round ?? cutDown(open, Number(choice)).round;
  // Told by what was cut since the button was made, so the second of two presses says the same as the first.
  const cut = round.cuts[Number(step)];
  const ask = cut && round.asks[cut[0]];
  const headline = ask ? render.cutText(ask, ask.right === cut[1]) : "";
  if (news === "over" || news === "done") return show(c, render.cardsOverCard(news, worthMs, round.deck, news === "over" ? headline : ""));
  return show(c, render.askCard(snapshot, headline));
}

// ---------- Serving tea ----------

async function showServe(c) {
  return show(c, render.serveCard(await game.sync(c.env, c.userId)));
}

async function serveTea(c) {
  return show(c, render.ordersCard(await game.startServing(c.env, c.userId, { isShort: true })));
}

/** They've said what they want, and now it's gone. @param roundId the round this button is from */
async function holdOutCup(c, roundId) {
  const snapshot = await game.getState(c.env, c.userId);
  const round = openServing(snapshot.state, snapshot.serverTime);
  if (!round || round.id !== roundId) throw refusal("ROUND_IS_OVER", snapshot.serverTime);
  return show(c, render.cupCard(snapshot));
}

/** @param value "<round>.<tray>.<turn>.<misses>.<pot>", where the player was when the button was made */
async function pourCup(c, value) {
  const [roundId, tray, turn, misses, pot] = String(value).split(".");
  const snapshot = await game.pourOne(c.env, c.userId, roundId, `${tray}.${turn}.${misses}`, Number(pot));
  const { news, worthMs } = snapshot.round;
  if (news === "over" || news === "done") return show(c, render.serveOverCard(news, worthMs));
  // Told by what changed since the button was made, so the second of two presses says the same as the first.
  const { round } = snapshot.state.serve;
  if (round.tray > Number(tray)) return show(c, render.ordersCard(snapshot, render.NEXT_TABLE));
  return show(c, render.cupCard(snapshot, round.misses > Number(misses) ? render.wrongCupText({ round }) : round.turn > Number(turn) ? render.rightCupText(pot) : ""));
}

// ---------- Meditation, and what's on your mind ----------

async function showMind(c, _, snapshot, headline) {
  return show(c, render.mindCard(snapshot ?? await game.sync(c.env, c.userId), headline));
}

/** @param verse from the menu or "Once more". Without it, what comes next */
async function meditate(c, verse) {
  return show(c, render.verseCard(await game.startVerse(c.env, c.userId, verse ?? null, { isShort: true })));
}

/** @param value "<round>.<pass>.<gap>.<misses>.<choice>", where the player was when the button was made */
async function pickWord(c, value) {
  const [roundId, pass, gap, misses, choice] = String(value).split(".");
  // The round is gone once it has ended, and the last card shows its text.
  const before = await game.getState(c.env, c.userId);
  const played = openVerse(before.state, before.serverTime);
  const snapshot = await game.pickWord(c.env, c.userId, roundId, `${pass}.${gap}.${misses}`, Number(choice));
  const { news, worthMs } = snapshot.round;
  if (news === "over" || news === "done") return show(c, render.verseOverCard(news, worthMs, snapshot, played));

  // As with kata: told by what changed since the button was made, so the second of two presses says the same as the first.
  const round = snapshot.state.mind.round;
  const isMissed = round.pass === Number(pass) && round.gap === Number(gap) && round.misses > Number(misses);
  return show(c, render.verseCard(snapshot, isMissed ? render.mindMissText(round.misses) : ""));
}

/** Says no before anything is typed, if there's no room. */
async function openThoughtForm(c, kind) {
  const { state, serverTime } = await game.getState(c.env, c.userId);
  if (state.mind.thoughts.length >= describeMind(state, serverTime).holds) throw refusal("MIND_FULL", serverTime);
  return { type: OPEN_FORM, data: render.thoughtModal(kind) };
}

async function submitThought(c, kind, components) {
  const fields = Object.fromEntries(components.map(({ component }) => [component.custom_id, component.value]));
  const isVerse = kind === "verse";
  const until = isVerse ? null : endOfDayIn(fields.days);
  const snapshot = await game.addThought(c.env, c.userId, parseThought({ text: fields.text, isVerse, until }));
  return showMind(c, null, snapshot, isVerse
    ? "It's on your mind now. Meditate on it whenever you like."
    : "It's on your mind now. It drifts by while you meditate.");
}

/** "3" to the end of that day in UTC, and nothing to no day at all. */
function endOfDayIn(typed = "") {
  const days = typed.trim();
  if (days === "") return null;
  if (!/^\d{1,4}$/.test(days) || Number(days) > 3650) throw badRequest("For the days I need a whole number from 0 to 3650, or nothing.");
  return (Math.floor(Date.now() / DAY) + Number(days) + 1) * DAY;
}

async function letGo(c, id) {
  return showMind(c, null, await game.forgetThought(c.env, c.userId, String(id)), "You've let it go.");
}

// ---------- Sparring, and the player's own kata ----------

async function showSpar(c) {
  const [mine, others] = await Promise.all([game.getState(c.env, c.userId), game.listPlayers(c.env, c.userId)]);
  return show(c, render.sparCard(mine, others));
}

/** In DMs it's one move after the other, like any other round. */
async function spar(c, friendId) {
  return show(c, render.lookCard(await game.startBout(c.env, c.userId, parsePlayerId(friendId), { isSlow: true })));
}

async function sparByName(c, player) {
  return spar(c, (await resolvePlayer(c, player)).id);
}

async function showOwnKata(c) {
  return show(c, render.ownKataCard(await game.getState(c.env, c.userId)));
}

async function addToKata(c, moveId) {
  const { state, serverTime } = await game.getState(c.env, c.userId);
  const { own, isOwnChosen } = describeKata(state, serverTime);
  const chosen = isOwnChosen ? own : []; // the first one starts a list of one's own
  if (chosen.includes(moveId)) return showOwnKata(c); // pressed twice
  return show(c, render.ownKataCard(await game.setOwnKata(c.env, c.userId, [...chosen, String(moveId)])));
}

async function clearKata(c) {
  return show(c, render.ownKataCard(await game.setOwnKata(c.env, c.userId, [])));
}

// ---------- The arcade ----------

async function showArcade(c) {
  return show(c, render.arcadeCard());
}

/** A game as one file, as it is in arcade/. Reading and uploading it can take longer than Discord waits. */
async function sendGame(c, id) {
  if (!Object.hasOwn(CABINETS, id ?? "")) throw badRequest("There's no such cabinet. Try /arcade.");
  return replyLater(c, async () => {
    const response = await c.env.ASSETS.fetch(new URL(`/arcade/${id}.html`, c.origin));
    const blob = response.ok ? await response.blob() : null;
    // A file that isn't there is answered with the game's own page, and that says 200 too.
    if (!blob || (await blob.text()).includes('<div id="root">')) {
      console.error(`No file for the cabinet ${id}: ${response.status}`);
      throw new GameError(500, "NO_GAME_FILE", `I couldn't get ${CABINETS[id].name} out of its cabinet. Try again later.`);
    }
    return { message: render.gameFileText(id), file: { name: `${id}.html`, blob } };
  });
}

// ---------- The list, the lamp and the shop ----------

async function showList(c) {
  return show(c, render.listCard(await game.sync(c.env, c.userId)));
}

async function startNow(c, activityId) {
  return show(c, render.listCard(await game.switchActivity(c.env, c.userId, activityId)));
}

async function addToList(c, activityId) {
  return show(c, render.listCard(await game.changeList(c.env, c.userId, (list) => [...list, activityId])));
}

async function takeOffList(c, activityId) {
  const without = (list) => list.filter((id) => id !== activityId);
  return show(c, render.listCard(await game.changeList(c.env, c.userId, without)));
}

async function fill(c) {
  const snapshot = await game.fillLamp(c.env, c.userId, { seen: true });
  return card(c, snapshot, `🏮 You pour in ${oilText(snapshot.poured.ms)}.`);
}

async function showNotes(c, before) {
  const notes = await game.getNotes(c.env, c.userId, { before: Number(before) || undefined, limit: 10 });
  return show(c, render.notesCard(notes, { isOwner: game.isOwner(c.env, c.userId) }));
}

/** @param upTo the newest note on the card, so that one that came after it stays unread */
async function readNotes(c, upTo) {
  const notes = await game.readNotes(c.env, c.userId, parseNoteId(Number(upTo)), { limit: 10 });
  return show(c, render.notesCard(notes, { isOwner: game.isOwner(c.env, c.userId) }));
}

async function showEveryones(c, before) {
  if (!game.isOwner(c.env, c.userId)) throw game.ownerOnly();
  return show(c, render.everyonesCard(await game.getEveryonesLog(c.env, { before: Number(before) || undefined, limit: 10 })));
}

async function showShop(c) {
  return show(c, render.shopCard(await game.sync(c.env, c.userId)));
}

async function fillChest(c) {
  return show(c, render.shopCard(await game.fillChest(c.env, c.userId)));
}

/** @param thing "cup-2": what, and which step of it, from the button */
async function buy(c, thing) {
  const [what, step] = String(thing).split("-");
  return show(c, render.shopCard(await game.buy(c.env, c.userId, what, Number(step))));
}

async function visit(c, hostId) {
  return show(c, render.visitCard(await game.visit(c.env, c.userId, parsePlayerId(hostId))));
}

async function visitByName(c, { player }) {
  const host = await resolvePlayer(c, player);
  const answer = await game.visit(c.env, c.userId, host.id);
  // As with the lamps: in a channel everyone sees it.
  if (c.inServer) return { type: REPLY, data: render.visitText(c.name, answer) };
  return show(c, render.visitCard(answer));
}

async function showLamps(c) {
  const [mine, others] = await Promise.all([game.getState(c.env, c.userId), game.listPlayers(c.env, c.userId)]);
  return show(c, render.lampsCard(mine, others));
}

async function openNoteForm(c, deed, targetId) {
  return { type: OPEN_FORM, data: render.noteModal(deed, await findPlayer(c.env.DB, parsePlayerId(targetId))) };
}

async function submitNoteForm(c, deed, targetId, components) {
  const message = parseMessage(components[0]?.component?.value);
  const snapshot = await DEEDS[deed](c.env, c.ctx, c.userId, parsePlayerId(targetId), { message, seen: true });
  return card(c, snapshot, render.deedText(snapshot));
}

/** @param deed one of DEEDS by its name, or what does it */
async function touchByName(c, deed, { player, message }) {
  const note = parseMessage(message);
  const target = await resolvePlayer(c, player);
  const snapshot = await (DEEDS[deed] ?? deed)(c.env, c.ctx, c.userId, target.id, { message: note, seen: true });
  // In a channel it's public: half the fun is everyone seeing it.
  if (c.inServer) return { type: REPLY, data: render.textMessage(render.deedText(snapshot)) };
  return card(c, snapshot, render.deedText(snapshot));
}

/** Autocomplete sends an ID, but people can also just type a name. */
async function resolvePlayer(c, value) {
  const { players } = await game.listPlayers(c.env, c.userId);
  const matches = players.filter((p) => p.id === value || p.name.toLowerCase() === value.trim().toLowerCase());
  if (value === c.userId) throw badRequest("That's you. Pick one of your friends.");
  if (matches.length === 0) throw badRequest("Nobody by that name is in the dojo. Pick someone from the list.");
  if (matches.length > 1) throw badRequest("More than one person has that name. Pick one from the list.");
  return matches[0];
}

async function suggestPlayers(c, options) {
  const typed = options.find((option) => option.focused)?.value ?? "";
  return { type: CHOICES, data: { choices: render.playerChoices(await game.listPlayers(c.env, c.userId), typed) } };
}

async function alerts(c, { on }) {
  await setAlerts(c.env.DB, c.userId, on);
  return show(c, render.textMessage(on
    ? "I'll DM you when someone was at your lamp."
    : "No more DMs about your lamp. You'll still see it when you come back."));
}

// ---------- Replies ----------

const privately = (data) => ({ type: REPLY, data: { ...data, flags: EPHEMERAL } });

/** Updates the message a button belongs to, or answers a command. Private in the server. */
function show(c, message) {
  if (c.interaction.message) return { type: UPDATE, data: message };
  return c.inServer ? privately(message) : { type: REPLY, data: message };
}

const card = (c, snapshot, headline) => show(c, render.statusCard(snapshot, c.origin, headline));

/**
 * For work that may take longer than the 3 seconds Discord allows, such as sending a DM.
 * @param work returns the message, or { message, file } for one with a file, see editReply()
 */
function replyLater(c, work) {
  const finish = async () => {
    let message, file;
    try {
      const done = await work();
      ({ message = done, file } = done);
    } catch (error) {
      if (!(error instanceof GameError)) console.error("Deferred reply failed", error);
      message = render.errorMessage(error);
    }
    await editReply(c.env, c.interaction, message, file);
  };
  c.ctx.waitUntil(finish().catch((error) => console.error("Couldn't edit the reply", error.message)));
  return { type: DEFERRED_REPLY, data: c.inServer ? { flags: EPHEMERAL } : {} };
}

// ---------- Reading what Discord sends ----------

const nameOf = (user, member) => member?.nick ?? user.global_name ?? user.username;

/** [{ name, value }] to { name: value }, including options nested in subcommands. */
function readOptions(options = []) {
  return Object.fromEntries(options.map(({ name, value, options: nested }) => [name, value ?? readOptions(nested)]));
}
