# The world outside

What moves in front of the door: the dojo's yard, the street and the market. The pictures are in
[`../places/`](../places/README.md), one folder per place, and everything in here works the same for all of them. Try it at
`/tools/street/`, with `npx vite` or any file server, no build needed.

| File | What's in it |
|---|---|
| `outside.js` | Draws it, 60 pictures a second, goes from place to place, and hears the finger and the keys |
| `life.js` | Who is there and where they go. No drawing |
| `walk.js` | The way from here to there over a place's `walk.png` |
| `people.js` | Loads the people and dyes them. `SKINS` has the eight and their jackets |
| `people/` | One PNG per person: nine frames of 36 x 44, feet at (18, 42). Front, back, side, each stands, step, other step |
| `crowd.js` | Who is always around in which place, and where they like to stand |
| `map.js` | Collects the places, and knows the way from any of them to any other |
| [`shared/world.js`](../../../../shared/world.js) | The same world in words: names, what you think when you look at something, and where each way leads. The Discord cards read it, too |

```js
const outside = createOutside(canvas, { // the canvas fills its parent, class "pixels"
  place: "street", from: "tea_house", // the door or edge he comes out of, or a point [x, y] where he sits
  skin: "robot", // student, duelist, robot, mechanic, cook, ninja, cat, knitter
  belt: "green", // a key of belts.js
  friends: [{ id: "1", name: "Aki", belt: "blue", place: "market", at: [300, 400] }], // sits there. Without `at` he walks around
  onEvent({ type, where, place }) {
    return type === "leaves" && where === "tea_house"; // true: it stays dark, because you show the next screen
  },
});
await outside.ready;
outside.go("market_road"); // what a button would call
outside.goTo("market", "dumplings"); // the whole way, through as many places as it takes
outside.sit(); // right where he is. Anything he's asked to do gets him up again
outside.set({ skin: "ninja" }); // also in the middle of a step
```

- **Spots for `go`** are the names in a place's `places.js`, or a point `[x, y]`. Asked while he comes out of a door, he does it
  right after.
- **Events:** `enters` (a place), `near` (what he's next to, `where` or `whom`), `starts`, `arrived`, `meets` (a friend), `leaves`,
  `comes` (back in), `shrugs` (a way that's closed), `pets` (a cat), `sits`, `stands`. Each has `who`, `where`, `place` and `at`.
- **Spots with a `zone`** lead on: whoever steps in leaves, by tap or by key. Where to is in `shared/world.js`. Without a `to`, an
  `inside` or a `card` it's still closed: he looks into the dark, shrugs and turns around.
- **Nobody steps aside.** You walk around the others, and they walk around you. In a narrow spot people squeeze past each other
  after a moment, so nobody is ever stuck.
- **Sitting cross-legged is a stand-in.** `seat()` in `people.js` makes it out of the one who stands. A real picture, one frame of
  36 x 44 from the front, goes in there.
- **Another skin:** a PNG of nine frames, its line in `PEOPLE` and its jacket in `SKINS` in `people.js`.
- **To light a dark place one day:** `night.png` is the dark, drawn over everything. Without it the place is simply lit.

**The pictures on the Discord cards** (`public/art/outside/`) are this, twice the size, with him sitting there. After changing a
place, take them again: open `/tools/street/?sit&place=market` in a window where the whole place fits, 480 x 520 cells, and save
it as a JPG of 960 x 1040.
