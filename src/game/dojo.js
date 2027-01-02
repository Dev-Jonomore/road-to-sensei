// src/game/dojo.js: the game as this device plays it, without any React.
//
// Training runs here, offline if need be, using the same shared/rules.js as the server. `base` is
// the last state the server confirmed and `changes` is what the player has changed since. What's
// on screen is always worked out from those two, so this page can't drift from the server.
// It saves to the device every minute, and syncs every 5 minutes and whenever it's hidden or shown.
import * as rules from "../../shared/rules.js";
import { Refused, Unreachable, request } from "./api.js";
import { isOutside } from "../../shared/world.js";
import { createClock } from "./clock.js";
import { forgetFirstTimes, readSave, writeSave } from "./storage.js";

const TICK_MS = 1000;

export function createDojo(key) {
  const clock = createClock();
  const save = restore(key, clock);
  let base = save?.state ?? null;
  let changes = save?.changes ?? []; // what rules.replayChanges() takes, but with `at` in estimated server time
  let version = null;                // of the deployed game, from the first answer
  let timers = [];
  let running = false;

  // What React shows. Replaced, never changed, so React can tell when something is new.
  let view = {
    player: save?.player ?? null,
    now: clock.now(),
    state: base && predict(),
    players: [],
    sweeps: null,        // who has the broom today, and who won it: { loser, winner }
    notes: null,         // { entries, nextBefore }, what the others did to the lamp
    everyones: null,     // the same for the whole dojo, once the owner asks for it
    recap: null,         // open until dismissed
    moved: 0,            // goes up when he was somewhere else outside than this page thought, say because he went for a walk in Discord
    newcomer: null,      // "first" on the very first visit and "again" after the reset, until the welcome note is closed
    turning: false,      // everybody has just begun again, and the page hasn't said so yet. The door waits for the story
    notice: null,        // { text, retryAt } or { news }, something that was done to the lamp
    online: null,        // null until the first answer
    syncedAt: save?.syncedAt ?? null,
    locked: null,        // why the key was refused
  };
  const listeners = new Set();
  const show = (changes) => {
    view = { ...view, ...changes };
    listeners.forEach((listener) => listener());
  };

  function predict() {
    const now = clock.now();
    return rules.replayChanges(base, changes.map(({ at, ...change }) => ({ ...change, agoMs: now - at })), now);
  }

  /** Remembers what the player did until the server has heard about it. Without a change it's just coming by. */
  function note(change = {}) {
    const isVisit = ({ list, activityId, outside }) => !list && !activityId && !outside;
    if (isVisit(change) && changes.length > 0 && isVisit(changes.at(-1))) changes = changes.slice(0, -1); // only the last one counts
    changes = [...changes, { ...change, at: clock.now() }].slice(-rules.SYNC.MAX_CHANGES);
  }

  /** Whether the player sees what an answer says. While a note covers the page or the page is hidden, it waits. */
  const isLooking = () => !view.recap && !view.newcomer && document.visibilityState === "visible";

  let isOnTheRoad = false; // once the server was asked about it
  function tick() {
    if (!base) return;
    const state = predict();
    show({ now: clock.now(), state, ...(state.season !== base.season && road === "unknown" && { turning: true }) });
    if (state.season === base.season || isOnTheRoad) return;
    isOnTheRoad = true; // everybody has just started over, see SEASON in the rules
    sync();
  }

  function persist() {
    if (!base || !running) return;
    writeSave(key, {
      rulesVersion: rules.RULES_VERSION, player: view.player, state: base, changes,
      syncedAt: view.syncedAt, clock: clock.save(),
    });
  }

  // ---------- Talking to the server ----------

  /** Takes in any answer that carries the player's state. */
  function accept(answer) {
    if (base && answer.state.settledAt < base.settledAt) return; // overtaken by a newer answer
    clock.set(answer.serverTime);
    base = answer.state;
    version ??= answer.version;
    show({ player: answer.player, now: clock.now(), state: predict(), online: true, syncedAt: answer.serverTime, turning: answer.recap.isNewRoad && road === "unknown" });
    persist();
    if (!answer.recap.isNewRoad) road = road === "seen" ? "known" : road;
    else if (road === "unknown" && isLooking()) {
      road = "told";
      forgetFirstTimes();
      show({ newcomer: "again", notice: null, turning: false });
    }
  }
  let road = "unknown"; // "told" once everybody has begun again and the page says so, "seen" when that's over, "known" once the server knows
  const showRecap = ({ state, recap, serverTime: until }) => show({ recap: { ...recap, until, wasAway: rules.wasAway(state, recap, until) }, notice: null });

  /** Runs a request, and turns failures into something the page can show. @returns the answer or null */
  async function attempt(send) {
    try {
      return await send();
    } catch (error) {
      if (error instanceof Unreachable) show({ online: false });
      else if (error instanceof Refused && error.status === 401) {
        stop();
        show({ locked: error.message });
      } else if (error instanceof Refused) {
        show({ notice: { text: error.message, retryAt: error.details.retryAt } });
      } else throw error;
      return null;
    }
  }

  /**
   * Sends offline changes and what this page thinks it earned. The server checks both against its
   * own clock and answers with the real state.
   * @param seen true if the player will see the answer, which clears their recap
   */
  async function sync({ seen = false, keepalive = false } = {}) {
    const sent = changes;
    const now = clock.now();
    const answer = await attempt(async () => {
      try {
        return await request(key, "POST", "/api/sync", {
          keepalive,
          body: {
            changes: sent.map(({ at, ...change }) => ({ ...change, secondsAgo: Math.max(0, now - at) / 1000 })),
            progress: base ? predict().progress : {},
            seen,
            ...(road === "seen" && { sawRoad: true }),
          },
        });
      } catch (error) {
        // A change the server won't accept now never will be, so don't keep sending it.
        if (error instanceof Refused && error.status === 400) changes = [];
        throw error;
      }
    });
    if (!answer) return null;
    changes = changes.filter((item) => !sent.includes(item));
    if (answer.corrected) console.info("The server's numbers differed from this device's, so they replaced them.");
    accept(answer);
    return answer;
  }

  /** On opening the page or coming back to it: start the list over, catch up, then show what was missed. */
  function arrive() {
    note();
    tick();
    return catchUp();
  }

  async function catchUp() {
    const thought = base && predict().outside;
    const answer = await sync();
    if (!answer) return;
    const { outside } = answer.state;
    if (thought && outside && ["place", "x", "y"].some((one) => thought[one] !== outside[one])) show({ moved: view.moved + 1 });
    refreshDojo();
    if (!isLooking()) return; // a note is still open from last time
    // Someone new hasn't missed anything yet, and gets the welcome note instead.
    if (answer.player.isNew) show({ newcomer: "first" });
    else if (rules.wasAway(answer.state, answer.recap, answer.serverTime)) {
      showRecap(answer);
    } else {
      sync({ seen: true });
    }
  }

  async function routineSync() {
    const answer = await sync({ seen: isLooking() });
    if (!answer) return;
    refreshDojo();
    noticeLamp(answer);
    // A new version was deployed. Everything is saved by now, so pick it up quietly.
    if (answer.version !== version && isLooking() && !document.querySelector("dialog[open]")) window.location.reload();
  }

  /** Mentions what someone did to the lamp while the player was here. */
  function noticeLamp({ recap }, since = 0) {
    const news = recap.lamp.findLast(({ at }) => at > since);
    if (news && isLooking()) show({ notice: { news } });
  }

  /** Who else is here, and the notes by the lamp. */
  async function refreshDojo() {
    const [players, notes] = await Promise.all([
      attempt(() => request(key, "GET", "/api/players")),
      attempt(() => request(key, "GET", "/api/log")),
    ]);
    if (players) show({ players: players.players, sweeps: players.sweeps });
    if (notes) show({ notes });
  }

  /** The next page of one of the two logs, added to what's there. */
  async function readOn(which, path) {
    const before = view[which]?.nextBefore;
    const page = await attempt(() => request(key, "GET", before ? `${path}?before=${before}` : path));
    if (page) show({ [which]: { ...page, entries: [...(view[which]?.entries ?? []), ...page.entries] } });
  }

  /** Anything that needs the server's say-so right now. */
  async function act(path, body) {
    if (changes.length > 0) await sync(); // so earlier choices count first
    const answer = await attempt(() => request(key, "POST", path, { body: { ...body, seen: isLooking() } }));
    if (answer) {
      accept(answer);
      noticeLamp(answer);
    } else if (view.locked) {
      return null;
    } else if (view.online) {
      await sync(); // refused, so this page was behind: catch up
    } else {
      show({ notice: { text: "The dojo can't be reached, and it keeps the clock for this. Try again once you're connected." } });
    }
    refreshDojo();
    return answer;
  }

  /**
   * The same from up close, where something covers the page and a notice wouldn't be seen: a refusal comes back as words.
   * @returns {Promise<object | { refusal: string }>} the answer
   */
  async function actUpClose(path, body) {
    if (changes.length > 0) await sync(); // so that the server knows where he stands
    const answer = await askUpClose("POST", path, { ...body, seen: isLooking() });
    if (answer.refusal === undefined) {
      accept(answer);
      noticeLamp(answer);
    }
    return answer;
  }

  /** For what isn't part of the player's state. @returns {Promise<object | { refusal: string }>} */
  async function askUpClose(method, path, body) {
    try {
      return await request(key, method, path, { body });
    } catch (error) {
      if (error instanceof Unreachable) {
        show({ online: false });
        return { refusal: "The dojo can't be reached. Try again once you're connected." };
      }
      if (!(error instanceof Refused)) throw error;
      if (error.status === 401) {
        stop();
        show({ locked: error.message });
      } else await Promise.all([sync(), refreshDojo()]); // this page was behind, such as on which cans are gone
      return { refusal: error.message };
    }
  }

  /** Anything that also works offline: it counts here at once, and the server hears about it when it can. */
  function change(what) {
    note(what);
    tick();
    persist();
    sync({ seen: isLooking(), keepalive: true }); // leaving the page right after a choice doesn't undo it
  }

  // ---------- Coming and going ----------

  function onVisibilityChange() {
    stopTimers();
    if (document.visibilityState === "hidden") {
      persist();
      // Not "seen": nobody will read the answer. Syncs pause until the page is back in view,
      // since a hidden page has nothing new to report.
      sync({ keepalive: true });
    } else {
      startTimers();
      arrive();
    }
  }

  function startTimers() {
    stopTimers();
    timers = [
      setInterval(tick, TICK_MS),
      setInterval(persist, rules.TIMING.LOCAL_SAVE_MS),
      setInterval(routineSync, rules.TIMING.SYNC_MS),
    ];
  }
  const stopTimers = () => timers.forEach(clearInterval);

  function start() {
    running = true;
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", persist); // some browsers close without the event above
    window.addEventListener("online", catchUp); // somebody was here all along, so that's no visit
    if (document.visibilityState === "visible") startTimers();
    arrive();
  }

  function stop() {
    running = false;
    stopTimers();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("pagehide", persist);
    window.removeEventListener("online", catchUp);
  }

  return {
    start,
    stop,
    getView: () => view,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** Works offline: takes effect here at once, and the server hears about it when it can. */
    setList(list) {
      if (rules.setList(view.state, list, clock.now()).ok) change({ list });
    },
    /** Does this now, and the rest of the list after it. */
    switchActivity(activityId) {
      if (activityId !== view.state.list[0] || view.state.outside || rules.isAsleep(view.state)) change({ activityId });
    },
    /** Goes outside, or to another place out there. @param at { place, x, y } */
    goOutside(at) {
      const { outside } = view.state;
      if (["place", "x", "y"].some((part) => outside?.[part] !== at[part]) || outside.head?.length > 0) change({ outside: at });
    },
    /** Back in, to what's first on the list. */
    goHome() {
      if (view.state.outside) change({ activityId: rules.orderOf(view.state)[0] });
    },
    /** Starts the list from the top again, as coming by does. */
    wakeUp: () => change({}),
    fillLamp: () => act("/api/fill", {}),
    buyCan: (place, slot) => actUpClose("/api/can", { place, slot }),
    kickMachine: (place) => actUpClose("/api/kick", { place }),
    /** A round of kata: what to do is in state.kata.round of the answer. */
    startKata: () => actUpClose("/api/kata", {}),
    /** @param played { id, answers, misses } */
    async finishKata(played) {
      const answer = await actUpClose("/api/kata/done", played);
      if (answer.round?.bout) refreshDojo(); // who has the broom now
      return answer;
    },
    /** Favors out there, see shared/favors.js. favor in the answer: { news, says, coins } */
    takeFavor: (id) => actUpClose("/api/favor", { id }),
    /** @param play { step, where, answer } */
    goOnWithFavor: (play) => actUpClose("/api/favor/step", play),
    /** @returns {Promise<{ what, left }>} what came out of the bed, null if nothing did */
    async pullBed(bed, isBroad) {
      const { favor } = await actUpClose("/api/pull", { bed, isBroad });
      return favor ?? { what: null, left: 1 };
    },
    chooseMove: (move) => actUpClose("/api/kata/move", { move }),
    /** Sparring, a round against a friend's kata. It ends with finishKata(). @param isSlow one move after the other, from memory */
    startBout: (targetId, isSlow) => actUpClose("/api/spar", { targetId, isSlow }),
    /** The player's own, for friends to get past. @param moves none: the newest ones */
    setOwnKata: (moves) => actUpClose("/api/kata/own", { moves }),
    /** A round of meditation: what to do is in state.mind.round of the answer. @param verse what to meditate on, or nothing for what's next */
    startVerse: (verse) => actUpClose("/api/mind", { verse }),
    /** @param played { id, answers, misses } */
    finishVerse: (played) => actUpClose("/api/mind/done", played),
    /** A round of serving tea: who wants what is in state.serve.round of the answer. */
    startServing: () => actUpClose("/api/serve", {}),
    /** @param played { id, pours, misses }. The answer's round.worthMs says what it was worth */
    finishServing: (played) => actUpClose("/api/serve/done", played),
    /** A round of flashcards: what's asked is in state.cards.round of the answer. @param isTurned the answers are asked */
    startCards: (deck, isTurned) => actUpClose("/api/cards", { deck, isTurned }),
    /** @param played { id, choices } */
    finishCards: (played) => actUpClose("/api/cards/done", played),
    /** The decks themselves. All of these answer with { decks, fits } or { refusal }, and change nothing else in here. */
    getDecks: () => askUpClose("GET", "/api/decks"),
    getDeckText: (id) => askUpClose("GET", `/api/decks/text?id=${encodeURIComponent(id)}`), // { id, name, text }
    saveDeck: (deck) => askUpClose("POST", "/api/decks", deck),
    shareDeck: (id, isShared) => askUpClose("POST", "/api/decks/share", { id, isShared }),
    dropDeck: (id) => askUpClose("POST", "/api/decks/drop", { id }),
    /** @param thought { text, isVerse, until } */
    addThought: (thought) => actUpClose("/api/mind/add", thought),
    forgetThought: (id) => actUpClose("/api/mind/forget", { id }),
    /** Who else is here, right now. */
    refresh: refreshDojo,
    fillChest: () => act("/api/chest", {}),
    buy: (what, step) => act("/api/buy", { what, step }),
    pourFor: (targetId, message) => act("/api/pour", { targetId, message }),
    drain: (targetId, message) => act("/api/drain", { targetId, message }),
    /** Both for a friend who sits outside. @param what a name from ON_HEADS in shared/world.js */
    /** Who he is, once and for all. Answers with null if that didn't work. */
    arriveAs: (skin) => act("/api/skin", { skin }),
    lendUmbrella: (targetId) => act("/api/umbrella", { targetId }),
    putOnHead: (targetId, what) => act("/api/head", { targetId, what }),
    /** They find a note about it. Nobody has to wait for the answer: what's there is known already. */
    visit: (targetId) => attempt(() => request(key, "POST", "/api/visit", { body: { targetId } })),
    /** All that are here, up to the newest one this page knows. */
    async markNotesRead() {
      const notes = await attempt(() => request(key, "POST", "/api/notes/read", { body: { upTo: view.notes.entries[0].id } }));
      if (notes) show({ notes });
    },
    readOlderNotes: () => readOn("notes", "/api/log"),
    /** Only works for the owner. */
    openEveryones() {
      show({ everyones: null });
      return readOn("everyones", "/api/admin/log");
    },
    readOlderEveryones: () => readOn("everyones", "/api/admin/log"),
    async dismissRecap() {
      const { until } = view.recap;
      show({ recap: null });
      const answer = await sync({ seen: true });
      if (answer) noticeLamp(answer, until);
    },
    /** The welcome note was read. Only now does the first visit count as seen. */
    async dismissWelcome() {
      if (view.newcomer === "again") road = "seen";
      show({ newcomer: null });
      const answer = await sync({ seen: true });
      if (answer) noticeLamp(answer);
    },
    dismissNotice: () => show({ notice: null }),
    retry: arrive,
  };
}

/** Picks up where this device left off, so there's something to show before the server answers. */
function restore(key, clock) {
  try {
    const save = readSave(key);
    if (!Number.isFinite(save.clock.serverTime) || !Number.isFinite(save.clock.deviceTime)) return null;
    clock.resume(save.clock);
    // Before 2.0.0 a save held switches from one activity to another instead of whole lists.
    const changes = (save.changes ?? save.switches.map(({ activityId, at }) => ({ list: [activityId], at }))).filter(({ list, activityId, outside, at }) =>
      Number.isFinite(at) && (!list || (Array.isArray(list) && list.every(rules.isActivity))) && (!activityId || rules.isActivity(activityId)) && (!outside || isOutside(outside)));
    // Numbers saved under older rules may not fit the new ones. The server has the real ones.
    if (save.rulesVersion !== rules.RULES_VERSION) return { ...save, changes, state: null };
    rules.describe(save.state, clock.now());
    return { ...save, changes };
  } catch {
    return null; // no save yet, or one that's damaged or edited by hand
  }
}
