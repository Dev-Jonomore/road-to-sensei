# The world outside

What moves in front of the door: the dojo's yard, the street and the market. The pictures are in
[`../places/`](../places/README.md), one folder per place, and everything in here works the same for all of them. Try it at
`/tools/street/`, with `npx vite` or any file server, no build needed.

| File | What's in it |
|---|---|
| `outside.js` | Draws it, 60 pictures a second, goes from place to place, and hears the finger and the keys |
| `life.js` | Who is there and where they go. No drawing |
| [`../door.js`](../door.js) | The sliding doors, the tea room has the same one. How far they are open, and how they're drawn |
| `walk.js` | The way from here to there over a place's `walk.png` |
| `people.js` | Loads the people and dyes them. `SKINS` has the eight and their jackets |
| `people/` | One PNG per person: nine frames of 36 x 44, feet at (18, 42). Front, back, side, each stands, step, other step. The eight have two more: 9 sits with eyes shut, 10 looks up (`SIT` in `people.js`) |
| `people/heads.png` | What a friend can put on a sitter's head, they stack (`ON_HEADS` in `people.js`) |
| `people/umbrella.png` | The umbrella a friend leaves: shut, three pictures of it opening, and open (`UMBRELLA` in `people.js`) |
| `umbrella.js` | Everything that draws it: the pole, the opening, the drops that run off |
| `weather.js` | Rain, snow or a clear night: what falls, what lies there, and the moon in the water |
| `training.js` | Whoever is left alone in front of the dojo trains. The pictures are `../kata/me_*.png` |
| `snowed.js` | What the snow does with people: how white they are, footprints, breath, and how it flies off |
| `blanket.js` | What the umbrella is when it snows, and the cat under it |
| `people/glasses.png` | Grandma's glasses, in her hair and on her nose (`GLASSES` in `people.js`) |
| `people/cat_walks.png` | The cat who was on somebody's head: how she looks at him, and three pictures of a step (`CAT_WALKS`) |
| `falls.js` | How something lands on a head, and how everything falls off when he gets up |
| `carry.js` | What lies on a head that walks, and the glasses |
| `people/wants.png` | What somebody can want from you, ten small pictures (`WANTS` in `people.js`) |
| `wants.js` | The bubble they are in, with the time that's left along its edge |
| `machine.js` | The small drinks machine: its light, and how it shakes. From close up it's in [`../machine/`](../machine/README.md) |
| `crowd.js` | Who is always around in which place, and where they like to stand |
| `map.js` | Collects the places, and knows the way from any of them to any other |
| [`shared/weather.js`](../../../../shared/weather.js) | What it's called. Which weather it is, one a day, the same for everybody, says `weatherAt()` in `shared/rules.js` |
| [`shared/world.js`](../../../../shared/world.js) | The same world in words: names, what you think when you look at something, and where each way leads. The Discord cards read it, too |

```js
const outside = createOutside(canvas, { // the canvas fills its parent, class "pixels"
  place: "street", from: "tea_house", // the door or edge he comes out of, or a point [x, y] where he sits
  skin: "robot", // student, duelist, robot, mechanic, cook, ninja, cat, knitter
  belt: "green", // a key of belts.js
  weather: "snow", // or "rain", "clear". Without it, it rains
  week: 3, gift: "tangerine", // only for the grove: which maze it is, and what lies on its flat rock. Both can be left out
  friends: [{ id: "1", name: "Aki", belt: "blue", place: "market", at: [300, 400] }], // sits there. Without `at` he walks around
  closed: ["neighbour_door"], // this shop's curtain is down over the whole door and its paper is dark. set({ closed: [] }) opens it again
  onEvent({ type, where, place }) {
    return type === "leaves" && where === "tea_house"; // true: it stays dark, because you show the next screen
  },
});
await outside.ready;
outside.go("market_road"); // what a button would call
outside.goTo("market", "dumplings"); // the whole way, through as many places as it takes
outside.sit(); // right where he is. Anything he's asked to do gets him up again
outside.set({ skin: "ninja" }); // also in the middle of a step
outside.pull("bed_2"); // only in the fields: a carrot, a radish or a mole. False when there's nothing left to pull
outside.hand("farmer"); // what he has pulled flies over to her, and she says thanks
```

- **Spots for `go`** are the names in a place's `places.js`, or a point `[x, y]`. Asked while he comes out of a door, he does it
  right after.
- **Events:** `enters` (a place), `near` (what he's next to, `where` or `whom`), `starts`, `arrived`, `meets` (a friend), `leaves`,
  `comes` (back in), `shrugs` (a way that's closed), `pets` (a cat), `sits`, `stands`, `bathes` (he's in the hot spring), `pulls` (out of a bed in the fields, with `what` and `left`, `what` is null when nothing came), `hands` (something over, `to` whom and `what`). Each has `who`, `where`, `place` and `at`.
- **Spots with a `zone`** lead on: whoever steps in leaves, by tap or by key. Where to is in `shared/world.js`. Without a `to`, an
  `inside` or a `card` it's still closed: he looks into the dark, shrugs and turns around.
- **Doors** open for whoever is on his way in or out, and stay shut for whoever walks past. Nobody steps into one that isn't open
  yet. At a closed shop the curtain rolls up first, and comes down again once the door has shut. Each time one starts to move there's `{ type: "door", where: "tea_house", opens: true }`, for a sound. It has no `who`.
- **Nobody steps aside.** You walk around the others, and they walk around you. In a narrow spot people squeeze past each other
  after a moment, so nobody is ever stuck.
- **Whoever sits** has the eyes shut, and looks up when somebody comes to see them. With `head: ["radish", "bowl", "cat"]` all of
  that lies on their head. Something new flies in, from whoever stands next to them. When they get up it all falls down, lies there for
  four seconds and melts away: that is only a picture, so clear `head` yourself. The same list does not come back before it has changed.
- **In front of the dojo nobody sits, they train:** `isInYard()` in `shared/rules.js` says where. One cut every two seconds, a bow now and then, and they turn
  around when somebody comes to see them. With something on their head, or under an umbrella or a blanket, they sit and hold still, as everywhere else.
- **The umbrella:** `umbrella: "<id of the friend who left it>"` next to `head`, and it has the color of that friend's jacket. `umbrella: true`
  works, too: then it's a red one, whoever left it. It opens
  when you set it, goes up when something more lies on the head, and shuts with `umbrella: null`. Whoever gets up takes it along, a
  smaller one in the hand, and folds it at a door. For yourself:
  `outside.set({ umbrella: "1", head: ["radish"] })`, or both at the start in `createOutside`. Whoever had one before you came in has it
  open already.
- **The weather:** `weather: weatherAt(Date.now())`, at the start or later in `set`, then it changes within four seconds. In the winter
  it's mostly snow, and no month is without rain. It changes at midnight in Japan. Nothing in here asks for the day by itself.
- **In the snow** the same `umbrella` is a blanket in that friend's color, with a cat under it. Whoever gets up wears it, and carries it
  over the arm through a door. In a clear night the umbrella lies folded beside whoever sits.
- **Whoever sits in the snow gets white,** and after four minutes he's a snowman, with everything still on his head. `since` on a friend is
  when he sat down, in milliseconds. `snowed`, from 0 to 1, says it directly, for yourself as well. Without either, a friend gets his own
  amount. Under a blanket nobody gets white, and getting up shakes it all off.
- **In a clear night** two or three more people sit there (`STARGAZERS` in `crowd.js`), and one of them looks up. They aren't friends, so there's
  nothing to give them.
- **On a head that walks:** `carries: ["soup"]` for a friend or in `set` (`CARRY` has the place on each head). It stays on when they sit
  down. `soup`, `soup_half` and `noodle` are three states of one bowl. Grandma's glasses: `locals: { grandma: { glasses: "hair" } }`, or
  `"nose"` once you told her.
- **The harvest:** `carrot` and `big_radish` are in `carries`, too, but they grow there by themselves (`HARVEST` in `people.js`). They move to `head`
  when he sits down and are gone once he gets up. More than ten look silly, and that's the idea.
- **Dark places:** `lit: ["fields"]` lights one. `beds: { bed_1: 4 }` says how many are left in the beds there. Both also in `set`.
- **Who says what comes out of a bed:** `onPull(bed, isBroad)` answers `{ what }`, or promises it. Until then he heaves, after eight seconds he lets go. Without `onPull`
  it's chance. Once he has hold of it he hears nobody until it is out.
- **What somebody wants:** `wants: "soup", left: 0.8` on a friend, and for the ones who live there
  `outside.set({ locals: { grandma: { wants: "soup", left: 0.8 } } })`, always all of them at once. `left` goes from 1 to 0, set it as often
  as you like, the line has 56 cells. `wants: "heart"` is the thanks, at 0 the scribble comes by itself, and both go after a second.
  `null` takes it away without either.
- **The drinks machines:** `arrived` at `drinks_machine` is the moment to show [the one from close up](../machine/README.md). `outside.set({ machines: { street: "sold",
  grove: "full" } })`, or the same at the start: an empty one glows low. `outside.kicks()` while he stands in front of it: he kicks, and it shakes. Most
  of what comes out fits on a head, by the same names: `carries: ["rubber_duck"]`.
- **Another skin:** a PNG of eleven frames, its line in `PEOPLE`, its jacket in `SKINS` and its lines in `SIT`, `CHIN` and `EYES` in `people.js`.
- **A place can bring something along** that no other place has: `brings` in its `places.js` is asked for more things to draw, its own
  dark, and where a tap leads. The list is at the top of [`../places/grove/alive.js`](../places/grove/alive.js).
- **To light a dark place one day:** `night.png` is the dark, drawn over everything. Without it the place is simply lit.

**The pictures on the Discord cards** are pieces of this, with him sitting there, everybody in every belt and every weather. After
changing a place, a figure or a belt, take them again: `node tools/cards/take.js`, see [its README](../../../../tools/cards/README.md).
For them there is `shows: [left, top]` in `createOutside`: always that piece of the place, as big as the box, without the arrows and
without the stargazers, because those look like one of the eight.
