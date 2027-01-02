// src/scene/pixel/tea/guests.js: who comes into the tea room while somebody watches. Only for the eye:
// how many guests there really are and what they pay is worked out by shared/rules.js, watched or not.
const LOOKS = [
  { look: "grandma" }, { look: "kid" }, { look: "teal" }, { look: "beard" },
  { look: "student", jacket: "red", belt: "blue" }, { look: "student", jacket: "ochre", belt: "black" }, { look: "student", jacket: "plum", belt: "orange" },
];
const NEXT = [3, 8]; // seconds until the next one comes
const AT_ONCE = 2; // he is alone, so no more than two wait for their tea
const LINGERS = [15, 40]; // seconds they stay sitting after it, so the room fills up without anybody waiting for long
const ME = "me";

const HOST = "host";

const between = ([from, to]) => from + Math.random() * (to - from);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/**
 * @returns { set(state), hear(event) }. state: { isOpen, cups, tables, belt, skin, worksAlone, host }, where worksAlone means
 *   the student starts by himself, not only once nobody has tapped for a while. With a host it's their shop: they do the
 *   work while it's open, and you're a guest. host: { name, belt, skin, jacket }. Pass every event of the room to hear()
 */
export function createGuests(room) {
  let state = { isOpen: false, cups: 1, tables: 1, belt: "white", worksAlone: true };
  let guests = []; // { id, looks, table, side, lingers, done }, done once they've had their tea
  let number = 0;
  let time = 0;
  let nextAt = 1;

  function show() {
    const { host, belt, skin = "student", isOpen, worksAlone } = state;
    const me = { id: ME, look: skin, jacket: skin === "student" ? "night" : skin, belt };
    room.set({
      people: [
        ...(host ? [{ ...me, job: "visit", lingers: LINGERS[0] }] : [{ ...me, job: "hands", away: worksAlone, at: [196, 142] }]),
        ...(host && isOpen ? [{ id: HOST, look: host.skin ?? "student", ...host, job: "help", at: [196, 97] }] : []),
        ...guests.map(({ id, looks, table, side, lingers }) => ({ id, ...looks, table, side, lingers, job: "guest" })),
      ],
    });
  }

  function invite() {
    const waiting = guests.filter(({ done }) => !done).length;
    if (!state.isOpen || time < nextAt || waiting >= Math.min(state.cups, AT_ONCE)) return;
    const { people, cups } = room.look();
    const taken = new Set([
      ...people.filter(({ seat }) => seat).map(({ seat }) => `${seat.n} ${seat.side}`),
      ...guests.map(({ table, side }) => `${table} ${side}`),
      ...cups.filter(({ at }) => at === "table").map(({ table, side }) => `${table} ${side}`),
    ]);
    const free = [];
    for (let table = 0; table < state.tables; table += 1) for (const side of [0, 1]) if (!taken.has(`${table} ${side}`)) free.push({ table, side });
    const isMySeatOpen = state.host && !people.find(({ id }) => id === ME)?.seat;
    if (free.length === 0 || (isMySeatOpen && free.length === 1)) return; // the last one is for whoever is visiting
    const here = new Set(guests.map(({ looks }) => looks));
    number += 1;
    guests.push({ id: `guest-${number}`, looks: pick(LOOKS.filter((looks) => !here.has(looks) && (!looks.jacket || looks.jacket !== state.host?.jacket))), ...pick(free), lingers: between(LINGERS), done: false });
    nextAt = time + between(NEXT);
    show();
  }

  return {
    set(next) {
      state = next;
      show();
    },
    hear({ type, seconds, who, where, tea, wish }) {
      if (type === "tick") {
        time += seconds;
        invite();
      } else if (type === "tasted" && (who !== ME || state.host)) {
        const guest = guests.find(({ id }) => id === who);
        if (guest) guest.done = true;
        room.pop(who, tea === wish ? "heart" : "half");
        nextAt = Math.max(nextAt, time + NEXT[0]);
      } else if (type === "left" && where === "street") {
        guests = guests.filter(({ id }) => id !== who);
        show();
      }
    },
  };
}
