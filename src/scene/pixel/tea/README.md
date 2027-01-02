# The tea room

A room you walk around in. Your student goes where you tap and pours the tea himself. Try it at `/tools/tea/`, with
`npx vite` or any file server, no build needed.

| File | What's in it |
|---|---|
| `room.js` | Draws it, 30 pictures a second, and hears the finger and the keys |
| `life.js` | Who is there and what they do. No drawing, and no money: it sends events, you decide what they are worth |
| `walk.js` | Where one can stand, and the way around the furniture |
| `sprites.js` | Loads the PNGs and dyes them: teas, jackets, belts. Draws the light edge around your own student |
| `curtain.png` | The curtain by itself, so it can be taken in when the lamp is out |
| `places.js` | Where everything is, by name. One unit is one pixel of the art |
| `scene.js` | Puts it into the game: loads the room once somebody runs their shop, and gives it their real tables, cups and oil |
| `guests.js` | Who comes in while somebody watches. Only for the eye: how many guests there really are is up to `shared/rules.js` |

```js
const room = createTeaRoom(canvas, { onEvent, onTap }); // the canvas fills its parent, class "pixels"
await room.ready;
room.set({
  tables: [{ tea: "green" }, { tea: "roasted" }], // up to three, the teapots come with them
  cups: 3,
  oil: 0.8, // the lamp, 1 to 0, null is out: dim, curtain taken in, students doze
  tub: { coins: 6 }, // what lies on its edge
  people: [
    { id: "1", look: "student", jacket: "night", belt: "yellow", job: "hands", at: [196, 142] }, // you
    { id: "2", name: "Hana", look: "student", jacket: "teal", belt: "green", job: "wash" },
    { id: "3", look: "grandma", job: "guest", table: 0, side: 1 },
  ],
});
room.go("1", "pot-1"); // what a button in a chat would call
```

- **`set`** changes only what you give it. Whoever is new in `people` comes in from the street (unless he has `at`),
  whoever is missing walks out. A guest leaves by himself after his tea: take him off the list when you hear `left`.
- **Jobs:** `hands` is steered by you. After 20 seconds without a tap he serves and washes by himself, and the next tap
  takes him back. `serve`, `wash` and `help` (both) always work by themselves, `guest` drinks and leaves
  (`stays: true` keeps him), `soak` goes into the tub.
- **Looks:** `student`, `grandma`, `kid`, `teal`, `beard`. Only students can carry, soak and doze off.
- **Spots for `go`:** `pot-1` to `pot-3`, `table-1` to `table-3`, `sink`, `tub`, `street`, and `seat-1-left` and so on
  to sit down. At a table he pours if he has a pot, otherwise he takes the used cups. Up to three can be queued.
- **Events:** `filled`, `poured`, `served` (with `tea` and `wish`), `collected`, `washed`, `tasted`, `soaking`, `left`,
  `nothing` (it did not work, `missing` says why), and `tick`. Each has `who` and `where`.
- **`pop(who or spot, "coin", { text: "+3" })`** lets an icon rise: coin, star, heart, half, drop, moon.
- Names are `<span class="tea-name">` over the canvas. Give them a style, see `tools/tea/index.html`.

**Another tea:** three shades in `TEAS` in `sprites.js`, and its name in `POTS` in `life.js`, in the order of the pots.
**Another place for a table:** `places.js`, its `spots` entry and its rectangle in `blocked`.

Pictures: `room.png` and `front.png` are 450 x 330 with (0, 0) at pixel (80, 50). People are frames of 44 x 60, standing
on row 58, looking right: 0-2 front, 3-5 back, 6-8 side, 9 sits, 10 drinks; students also 11-19 the same with full hands,
20-21 pours, 22-23 in the tub, 24 asleep. Pure magenta and pure cyan are dyed.

`tools/tea/shop.js` is made up, only to try the room: prices, guests and who likes what are for the real game to decide.
