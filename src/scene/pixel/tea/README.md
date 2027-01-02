# The tea room

A room you walk around in. Your student goes where you tap, makes the tea and pours it himself. Try it at `/tools/tea/`, with
`npx vite` or any file server, no build needed.

| File | What's in it |
|---|---|
| `room.js` | Draws it, 30 pictures a second, and hears the finger and the keys |
| `life.js` | Who is there and what they do. No drawing, and no money: it sends events, you decide what they are worth |
| `../door.js` | The sliding door, the same as on the street. How far it's open, and how it's drawn |
| `walk.js` | Where one can stand, and the way around the furniture |
| `sprites.js` | Loads the PNGs and dyes them: teas, jackets, belts. Draws the light edge around your own student |
| `places.js` | Where everything is, by name. One unit is one pixel of the art |
| `scene.js` | Puts it into the game: loads the room once somebody runs their shop, and gives it their real tables, cups and oil |
| `lesson.js` | The tutorial: what you've done so far, and where the arrow goes next |
| `counter.js` | The same room from close up, for a round of serving tea: see [the counter](#the-counter) |
| `guests.js` | Who comes in while somebody watches. Only for the eye: how many guests there really are is up to `shared/rules.js` |

```js
const room = createTeaRoom(canvas, { onEvent, onTap }); // the canvas fills its parent, class "pixels"
await room.ready;
room.set({
  tables: [{ tea: "green" }, { tea: "roasted" }], // up to three, the teapots come with them
  cups: 3,
  leaves: [5, 2], // portions of each table's tea, or one number for a chest they share: 1 is full, 0 is empty
  oil: 0.8, // the lamp, 1 to 0, null is out: dim, the curtain down over the door, the door's paper dark, students doze
  tub: { coins: 6 }, // what lies on its edge
  people: [
    { id: "1", look: "student", jacket: "night", belt: "yellow", job: "hands", at: [196, 142] }, // you
    { id: "2", name: "Hana", look: "student", jacket: "teal", belt: "green", job: ["make", "wash"] },
    { id: "3", look: "grandma", job: "guest", table: 0, side: 1 },
  ],
});
room.go("1", "pot-1"); // what a button in a chat would call
```

**Tea comes in two steps.** *Make:* leaves from the drawer, water from the kettle on the hearth, back onto the sideboard,
3 seconds to steep. *Serve:* the pot and up to two cups, to everybody at the table who wants this tea. A pot is good for
three cups, what is left goes back and stays ready. There is one pot per tea, so only one person has it in his hands.
One tap does whatever comes next with a pot: make it when it is empty, take it when it is ready. "pot, then table" does
both, one after the other. Once he has made a pot, a tap on the table is enough. Pots tapped while nobody waits are
made one after the other.

- **`leaves`:** as a list, one portion is one pot. The room never counts down by itself: on `brewed` take one off and
  `set` the new list. As one number it is how full the tea chest is, `leavesLeft / chestHolds` in the rules, and every
  drawer shows it: nine little heaps at 1, one as long as anything is left. Leave it out and there is always enough.
  At 0 they are open and bare, nobody can make tea, and a tap gives `nothing` with `missing: "leaves"`. What is in the
  pots still gets poured, and whoever waits for more gets up after a few seconds and goes home.
- **`set`** changes only what you give it. Whoever is new in `people` comes in from the street (unless he has `at`),
  whoever is missing walks out. A guest leaves by himself after his tea: take him off the list when you hear `left`.
- **Jobs:** `hands` is steered by you. After 20 seconds without a tap he makes, serves and washes by himself, and the
  next tap takes him back. With `away: true` he starts like that, so nobody who opens the page sees him stand around.
  `make`, `serve`, `wash`, a list like `["make", "wash"]`, and `help` (all three) always work by themselves. `make` keeps
  ready what guests want, and otherwise one pot of each. Somebody who only serves needs somebody who makes. `guest`
  drinks and leaves (`lingers: 20` keeps him sitting 20 seconds longer, `stays: true` until you take him off the list,
  with one tea after the other), `soak` goes into the tub. `visit` is a guest steered by you: he comes in, sits down, gets
  one tea after the other as long as somebody serves, and goes where you tap. Pots and the sink aren't his.
- **Looks:** the eight one can be, by their names in `shared/skins.js` (`student`, `duelist`, `robot`, `mechanic`, `cook`, `ninja`, `cat`,
  `knitter`), and the guests `grandma`, `kid`, `teal`, `beard`. Only the eight can carry, soak and doze off.
- **Spots for `go`:** `pot-1` to `pot-3`, `table-1` to `table-3`, `sink`, `tub`, `street`, and `seat-1-left` and so on
  to sit down. At a table he pours if he has a pot, otherwise he takes the used cups. Up to three can be queued.
- **Events:** `brewed` (with `tea`), `filled` (pot and cups in his hands), `poured`, `served` (with `tea` and `wish`),
  `collected`, `washed`, `tasted`, `soaking`, `left`, `nothing` (it did not work, `missing` says why), and `tick`. Each
  has `who` and `where`.
- **The door** opens for everybody who comes or goes, and its paper is dark without oil, with the curtain down in front of it. Each time it starts to move there's
  `{ type: "door", where: "street", opens: true }`, for a sound. It has no `who`.
- **`pop(who or spot, "coin", { text: "+3" })`** lets an icon rise: coin, star, heart, half, drop, moon, leaf.
- **`look()`** is all there is to see as plain data, `pots` among it: `{ tea, state, cups, leaves, who }` with state
  `empty`, `steeping` or `ready`, and `who` has it in his hands.
- Names are `<span class="tea-name">` over the canvas. Give them a style, see `tools/tea/index.html`.

**Another tea:** three shades in `TEAS` in `sprites.js`, and its name in `tables`: the pot takes the tea of its table.
**Slower or faster:** `WATER_SECONDS`, `STEEP_SECONDS` and `CUPS_PER_POT` in `life.js`.
**Another place for a table:** `places.js`, its `spots` entry, with `blocked` for where nobody can stand.

Pictures: `room.png` and `front.png` are 450 x 330 with (0, 0) at pixel (80, 50). People are frames of 44 x 60, standing
on row 58, looking right: 0-2 front, 3-5 back, 6-8 side, 9 sits, 10 drinks; the eight also 11-19 like 0-8 with full hands,
20-21 pours, 22-23 in the tub, 24 asleep. Nothing is in those hands: `HANDS` in `places.js` says for each of them where the pot goes.
The cat sits on the edge of the tub, and the ninja sleeps somewhere else, his log is where he was. Nobody sees him turn into it: `SMOKE` in
`room.js` comes first, and the frame changes inside of it. The robot drinks with an arm as long as himself: `robot_sip.png` is one
whole sip in eleven pictures, and `SIP` in `room.js` says when each is there and where the cup is. Frame 10 of his sheet is the tenth of them.
Pure magenta and pure cyan are dyed, and in `robot_sip.png` pure green is the tea. `drawer.png` is closed and open,
`pot_empty.png` is the pot without its lid, `kettle.png` is taken off the hearth while it pours.

`tools/tea/shop.js` is made up, only to try the room: prices, guests and who likes what are for the real game to decide.

## The counter

For a round of serving tea there's a close-up: 176 x 124 cells, cut out of `room.png` at (100, 52). Guests stand behind a counter, a cup in
front of each, and the three pots are on your side. `src/scene/ServeScene.jsx` puts it into the game.

```js
const counter = createCounter(canvas, { still });                                   // still: for whoever asked for less motion
counter.show({ id: "1.0", looks: ["grandma", "kid"], talking: 0, holding: null }); // another id: these leave, and new ones come in
counter.pour(0, 2, true);                                                           // the third pot for the first guest, and it was right
```

Everything in it is painted already, except the counter itself. Two things would make it nicer, and each replaces what's there by itself:

- **`counter.png`, 176 x 41.** Its top row is the far edge of the counter. The cups stand on row 10, the pots on row 31, and from row 30
  on you look at its front. Nothing that moves may be on it.
- **Frames 11 and 12 of `grandma.png`, `kid.png`, `teal.png` and `beard.png`:** standing and drinking, seen from the front, and looking
  into the cup with a polite face. Until then they turn to the side to drink, in the picture where they kneel.
