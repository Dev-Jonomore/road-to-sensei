# The street

The first corner of the world one walks in: out of the tea house, over the bridge, up to the dojo, right to the market,
down to the fields, and into the dark where nobody has lit a lamp yet. Try it at `/tools/street/`, with `npx vite` or any
file server, no build needed.

| File | What's in it |
|---|---|
| `street.js` | Draws it, 60 pictures a second, and hears the finger and the keys |
| `life.js` | Who is there and where they go. No drawing |
| `../door.js` | The sliding doors, the tea room has the same one. How far they are open, and how they're drawn |
| `walk.js` | The way from here to there over `walk.png` |
| `sprites.js` | Loads the PNGs and dyes the people. `SKINS` has the eight and their jackets |
| `places.js` | Where everything is, by name. One unit is one pixel of `ground.png` |
| `ground.png`, `things.png`, `night.png` | The picture, what covers people (rails, lamps, curtain, lit signs), and the dark |
| `walk.png` | Green is where the middle between two feet can stand |
| the other PNGs | One person each: nine frames of 36 x 44, feet at (18, 42). Front, back, side, each stands, step, other step |

```js
const street = createStreet(canvas, { // the canvas fills its parent, class "pixels"
  skin: "robot", // student, duelist, robot, mechanic, cook, ninja, cat, knitter
  belt: "green", // a key of belts.js
  from: "tea_house", // the door or edge he comes out of
  closed: ["neighbour_door"], // whose curtain is taken in. set({ closed: [] }) hangs it out again
  onEvent({ type, where }) {
    return type === "leaves" && where === "dojo_steps"; // true: it stays dark, because you show the next screen
  },
});
await street.ready;
street.go("market_road"); // what a button in a chat would call
street.set({ look: "ninja" }); // also in the middle of a step
```

- **Spots for `go`:** `tea_house`, `ramen_stand`, `bridge`, `dojo_steps`, `market_road`, `field_path`, `dark_lamp`,
  `neighbour_door`, `dark_path`, or a point `[x, y]`. It answers false while the picture is dark.
- **Events:** `arrived`, `leaves`, `comes` (back in), `shrugs` (at the unlit lamp), `pets` (a cat). Each has `who` and `where`.
- **The doors** open for whoever is on his way in or out, and stay shut for whoever walks past. Each time they start to move
  there's `{ type: "door", where: "tea_house", opens: true }`, for a sound. `closed` makes the paper dark, one can still go in.
  Where they are is in `doors` in `places.js`.
- **Spots with a `zone`** lead on: whoever steps in leaves, by tap or by key. Without an answer he comes back in there.
- **The others make room.** Grandmother, the kid and the friend step aside or turn around, you never wait for them.
- **The door next door** has its curtain in the code color of the jackets (`curtain_2`), so it can take the color of a friend.
  `sprites.js` dyes it teal until then.
- **Another skin:** a PNG of nine frames, its line in `PEOPLE` and its jacket in `SKINS` in `sprites.js`.
- **To light the lamp one day:** `night.png` is the dark, drawn over everything. Without it the field is simply lit.
