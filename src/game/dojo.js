// src/game/dojo.js: the game as this device plays it, without any React.
//
// Training runs here, offline if need be, using the same shared/rules.js as the server. `base` is
// the last state the server confirmed and `switches` is what the player has changed since. What's
// on screen is always worked out from those two, so this page can't drift from the server.
// It saves to the device every minute, and syncs every 5 minutes and whenever it's hidden or shown.
import * as rules from "../../shared/rules.js";
import { Refused, Unreachable, request } from "./api.js";
import { createClock } from "./clock.js";
import { readSave, writeSave } from "./storage.js";

const TICK_MS = 1000;

export function createDojo(key) {
  const clock = createClock();
  const save = restore(key, clock);
  let base = save?.state ?? null;
  let switches = save?.switches ?? []; // [{ activityId, at }], in estimated server time
  let version = null;                  // of the deployed game, from the first answer
  let timers = [];
  let running = false;

  // What React shows. Replaced, never changed, so React can tell when something is new.
  let view = {
    player: save?.player ?? null,
    now: clock.now(),
    state: base && predict(),
    players: [],
    log: null,           // { entries, nextBefore }
    recap: null,         // open until dismissed
    notice: null,        // { text, note, retryAt }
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
    return rules.replaySwitches(base, switches.map(({ activityId, at }) => ({ activityId, agoMs: now - at })), now);
  }

  const tick = () => base && show({ now: clock.now(), state: predict() });

  function persist() {
    if (!base || !running) return;
    writeSave(key, {
      rulesVersion: rules.RULES_VERSION, player: view.player, state: base, switches,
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
    show({ player: answer.player, now: clock.now(), state: predict(), online: true, syncedAt: answer.serverTime });
    persist();
  }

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
   * Sends offline switches and what this page thinks it earned. The server checks both against its
   * own clock and answers with the real state.
   * @param seen true if the player will see the answer, which clears their recap
   */
  async function sync({ seen = false, keepalive = false } = {}) {
    const sent = switches;
    const now = clock.now();
    const answer = await attempt(async () => {
      try {
        return await request(key, "POST", "/api/sync", {
          keepalive,
          body: {
            switches: sent.map(({ activityId, at }) => ({ activityId, secondsAgo: Math.max(0, now - at) / 1000 })),
            progress: base ? predict().progress : {},
            seen,
          },
        });
      } catch (error) {
        // A switch the server won't accept now never will be, so don't keep sending it.
        if (error instanceof Refused && error.status === 400) switches = [];
        throw error;
      }
    });
    if (!answer) return null;
    switches = switches.filter((item) => !sent.includes(item));
    if (answer.corrected) console.info("The server's numbers differed from this device's, so they replaced them.");
    accept(answer);
    return answer;
  }

  /** On opening the page or coming back to it: catch up, then show what was missed. */
  async function arrive() {
    const answer = await sync();
    if (!answer) return;
    refreshDojo();
    if (view.recap) return; // still open from last time
    if (rules.isRecapDue(answer.state, answer.recap, answer.serverTime)) {
      show({ recap: { ...answer.recap, until: answer.serverTime }, notice: null });
    } else {
      sync({ seen: true });
    }
  }

  async function routineSync() {
    const answer = await sync({ seen: !view.recap });
    if (!answer) return;
    refreshDojo();
    noticeHits(answer);
    // A new version was deployed. Everything is saved by now, so pick it up quietly.
    if (answer.version !== version && !view.recap && !document.querySelector("dialog[open]")) window.location.reload();
  }

  /** Mentions a blow-out that happened while the player was here. */
  function noticeHits({ recap }, since = 0) {
    const hit = recap.blowOuts.findLast((blowOut) => blowOut.at > since);
    if (hit && !view.recap) show({ notice: { hit } });
  }

  /** Who else is here and what's been happening. */
  async function refreshDojo() {
    const [players, log] = await Promise.all([
      attempt(() => request(key, "GET", "/api/players")),
      attempt(() => request(key, "GET", "/api/log")),
    ]);
    if (players) show({ players: players.players });
    if (log) show({ log });
  }

  /** Anything that needs the server's say-so right now. */
  async function act(path, body) {
    if (switches.length > 0) await sync(); // so earlier choices count first
    const answer = await attempt(() => request(key, "POST", path, { body: { ...body, seen: !view.recap } }));
    if (answer) {
      accept(answer);
      noticeHits(answer);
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
      tick();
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
    window.addEventListener("online", arrive);
    if (document.visibilityState === "visible") startTimers();
    arrive();
  }

  function stop() {
    running = false;
    stopTimers();
    document.removeEventListener("visibilitychange", onVisibilityChange);
    window.removeEventListener("pagehide", persist);
    window.removeEventListener("online", arrive);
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
    switchActivity(activityId) {
      if (activityId === view.state.activityId) return;
      switches = [...switches, { activityId, at: clock.now() }].slice(-rules.SYNC.MAX_SWITCHES);
      tick();
      persist();
      sync({ seen: !view.recap });
    },
    /** @param refill litAt of the lamp as it is now, to refill it while it's still burning */
    lightLamp: (refill = null) => act("/api/lamp", { refill }),
    blowOut: (targetId, message) => act("/api/blow-out", { targetId, message }),
    async loadOlderLog() {
      const older = await attempt(() => request(key, "GET", `/api/log?before=${view.log.nextBefore}`));
      if (older) show({ log: { ...older, entries: [...view.log.entries, ...older.entries] } });
    },
    async dismissRecap() {
      const { until } = view.recap;
      show({ recap: null });
      const answer = await sync({ seen: true });
      if (answer) noticeHits(answer, until);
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
    const switches = save.switches.filter(({ activityId, at }) => rules.isActivity(activityId) && Number.isFinite(at));
    // Numbers saved under older rules may not fit the new ones. The server has the real ones.
    if (save.rulesVersion !== rules.RULES_VERSION) return { ...save, switches, state: null };
    rules.describe(save.state, clock.now());
    return { ...save, switches };
  } catch {
    return null; // no save yet, or one that's damaged or edited by hand
  }
}
