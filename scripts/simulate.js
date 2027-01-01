// scripts/simulate.js: 90-day pacing simulation. Usage: npm run simulate [-- seed]
// Run it after changing any number in shared/rules.js.
// Every game number comes from rules.js. The constants here describe PLAYER BEHAVIOUR only.
import * as rules from "../shared/rules.js";

const DAYS = 90;
const SEED = Number(process.argv[2] ?? 1);
const SPREAD_SEEDS = 200;              // runs used for the "range across seeds" table
const START = rules.nextDayAt(Date.UTC(2027, 0, 1)); // any fixed instant; aligned to a daily reset
const MILESTONE_DAYS = [1, 3, 7, 14, 21, 30, 45, 60, 75, 90];
const { HOUR, DAY } = rules;

const ACTIVITY_IDS = Object.keys(rules.ACTIVITIES);
const FASTEST_ACTIVITY = ACTIVITY_IDS.reduce((best, id) =>
  rules.ACTIVITIES[id].yieldMultiplier > rules.ACTIVITIES[best].yieldMultiplier ? id : best);

// Three play styles, not game modes. Visit times are hours after the daily reset (about 5am for
// a US East player).
const PROFILES = {
  // Opens the game about 5 days in 7, once, at no fixed time.
  Lazy: { visits: [{ from: 4, to: 17, chance: 0.7 }] },
  // Morning, after work, before bed, lighting a fresh stick and changing activity each time.
  // Misses 1 visit in 10.
  Normal: {
    visits: [
      { from: 2.5, to: 3.5, chance: 0.9 },
      { from: 11.5, to: 13, chance: 0.9 },
      { from: 17, to: 18, chance: 0.9 },
    ],
  },
  // Relights the instant a stick ends, all day and night, and blows someone out daily.
  Nolife: { perfect: true },
};
const FALLBACK_HOUR = 12;              // after this, Nolife hits anyone whose stick is exposed

// Who Nolife goes after on a given day. null = nobody.
const SCENARIOS = {
  "Nobody": () => null,
  "Alternating": (day) => (day % 2 === 0 ? "Normal" : "Lazy"),
  "Always Normal": () => "Normal",
  "Always Lazy": () => "Lazy",
};

// Small seeded generator (mulberry32). Each player gets their own stream, so visit times are
// identical across scenarios and any difference is caused by blow-outs alone.
function createRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

function simulate(pickVictim, seed) {
  const players = {};
  const queue = [];
  let order = 0;
  const schedule = (at, run) => queue.push({ at, order: order++, run });
  const dayOf = (now) => (now - START) / DAY;

  for (const [i, name] of Object.keys(PROFILES).entries()) {
    players[name] = {
      name, state: rules.createState(START), litMs: 0, sticks: 0, hits: 0, forfeitedMs: 0,
      masteredOn: [], rankOn: {}, daily: [], lastStepAt: START, lastStep: "0:1", longestGap: 0,
    };
    const rng = createRng(seed * 1000 + i);
    for (const [slot, visit] of (PROFILES[name].visits ?? []).entries()) {
      const activityId = ACTIVITY_IDS[slot % ACTIVITY_IDS.length];
      for (let day = 0; day < DAYS; day++) {
        const attends = rng() < visit.chance;
        const at = START + day * DAY + Math.round((visit.from + rng() * (visit.to - visit.from)) * HOUR);
        if (attends) schedule(at, (now) => visitGame(players[name], activityId, now));
      }
    }
  }

  // Nolife strikes at the first exposed moment, which costs the victim the most.
  function strike(victim, now) {
    const day = Math.floor(dayOf(now));
    const wanted = pickVictim(day);
    if (!wanted) return;
    if (wanted !== victim.name && dayOf(now) - day < FALLBACK_HOUR / 24) return;
    const result = rules.blowOut(players.Nolife.state, victim.state, now);
    players.Nolife.state = result.attacker;
    victim.state = result.target;
    if (!result.ok) return;
    victim.hits += 1;
    victim.forfeitedMs += result.forfeitedMs;
    victim.litMs -= result.forfeitedMs;
  }

  function visitGame(p, activityId, now) {
    p.state = rules.setActivity(p.state, activityId, now).state;
    while (rules.canPrestige(p.state)) {
      p.state = rules.prestige(p.state, now).state;
      p.masteredOn.push(dayOf(now));
    }
    const remaining = rules.burnTimeLeft(p.state, now);
    const tier = rules.unlockedTiers(p.state).at(-1).id;
    const lit = rules.lightStick(p.state, tier, now, { replace: true });
    p.state = lit.state;
    if (lit.ok) {
      p.sticks += 1;
      p.litMs += rules.burnTimeLeft(p.state, now) - remaining;
      const { stick } = p.state;
      if (PROFILES[p.name].perfect) {
        schedule(stick.burnsUntil, (t) => visitGame(p, activityId, t));
      } else {
        schedule(rules.safeUntil(stick), (t) => {
          if (p.state.stick?.litAt === stick.litAt) strike(p, t); // skip if since replaced
        });
      }
    } else if (PROFILES[p.name].perfect) {
      schedule(rules.nextDayAt(now), (t) => visitGame(p, activityId, t)); // out of sticks: wait for the reset
    }
    // Progress feel: longest wait between visits that showed a new level or style.
    const step = `${p.state.stylesMastered}:${rules.levelOf(p.state)}`;
    if (step !== p.lastStep) {
      p.longestGap = Math.max(p.longestGap, dayOf(now) - dayOf(p.lastStepAt));
      p.lastStep = step;
      p.lastStepAt = now;
    }
    p.rankOn[rules.rankOf(p.state).id] ??= dayOf(now);
  }

  schedule(START, (now) => visitGame(players.Nolife, FASTEST_ACTIVITY, now));
  for (let day = 0; day < DAYS; day++) {
    schedule(START + day * DAY + FALLBACK_HOUR * HOUR, (now) => {
      // Take whoever loses the most. The rules refuse it if today's use is already spent.
      const targets = [players.Normal, players.Lazy]
        .sort((a, b) => rules.burnTimeLeft(b.state, now) - rules.burnTimeLeft(a.state, now));
      for (const target of targets) strike(target, now);
    });
    schedule(START + (day + 1) * DAY - 1, (now) => {
      for (const p of Object.values(players)) {
        const s = rules.settle(p.state, now); // look only; a snapshot is not a visit
        p.daily.push({
          styles: s.stylesMastered, level: rules.levelOf(s),
          students: rules.studentCount(s), studentsPerHour: rules.hourlyRates(s).students,
        });
      }
    });
  }

  const end = START + DAYS * DAY;
  while (queue.length > 0) {
    let next = 0;
    for (let i = 1; i < queue.length; i++) {
      const a = queue[i], b = queue[next];
      if (a.at < b.at || (a.at === b.at && a.order < b.order)) next = i;
    }
    const [event] = queue.splice(next, 1);
    if (event.at < end) event.run(event.at);
  }
  for (const p of Object.values(players)) p.litMs -= rules.burnTimeLeft(p.state, end);
  return players;
}

// ---------- Report ----------
const fmt = (n) => (n === undefined ? "-" : n.toFixed(1));
const names = Object.keys(PROFILES);

console.log(`rules ${rules.RULES_VERSION}, seed ${SEED}, ${DAYS} days\n`);

const main = simulate(SCENARIOS.Alternating, SEED);
console.log("MILESTONES (Nolife alternates targets): style.level, students");
console.table(Object.fromEntries(MILESTONE_DAYS.map((d) => [`day ${d}`, Object.fromEntries(
  names.map((n) => {
    const s = main[n].daily[d - 1];
    return [n, `${s.styles + 1}.${String(s.level).padStart(2, "0")}  ${s.students} st (${s.studentsPerHour}/h)`];
  }))])));

console.log("DAY EACH RANK WAS REACHED (Nolife alternates targets)");
console.table(Object.fromEntries(rules.RANKS.map(({ id }) => [id, Object.fromEntries(
  names.map((n) => [n, fmt(main[n].rankOn[id])]))])));

console.log("WHO NOLIFE TARGETS (this seed)");
console.table(Object.entries(SCENARIOS).flatMap(([scenario, pick]) => {
  const result = simulate(pick, SEED);
  return names.map((n) => {
    const p = result[n];
    return {
      targets: scenario, player: n,
      "styles finished on day": p.masteredOn.map(fmt).join(", ") || "-",
      "lit h/day": fmt(p.litMs / HOUR / DAYS), "sticks/day": fmt(p.sticks / DAYS),
      hits: p.hits, "h lost": Math.round(p.forfeitedMs / HOUR),
      "longest gap (days)": fmt(p.longestGap),
    };
  });
}));

console.log(`DAY LEVEL ${rules.PROGRESSION.MAX_LEVEL} WAS REACHED ACROSS ${SPREAD_SEEDS} SEEDS: `
  + `min / median / max (runs not there by day ${DAYS})`);
console.table(Object.fromEntries(Object.entries(SCENARIOS).map(([scenario, pick]) => {
  const runs = Array.from({ length: SPREAD_SEEDS }, (_, i) => simulate(pick, i + 1));
  return [scenario, Object.fromEntries(names.map((n) => {
    const days = runs.map((r) => r[n].masteredOn[0] ?? Infinity).sort((a, b) => a - b);
    const missed = days.filter((d) => d === Infinity).length;
    const show = (d) => (d === Infinity ? `>${DAYS}` : fmt(d));
    return [n, `${show(days[0])} / ${show(days[days.length >> 1])} / ${show(days.at(-1))}`
      + (missed ? ` (${missed})` : "")];
  }))];
})));
