# The drinks machine, from close up

A coin goes in, and nobody tells you what's in the cans. Try it at `/tools/machine/`, with `npx vite`.

**In the game** it opens as soon as somebody looks at a `drinks_machine` outside: `closeUp: "machine"` in `shared/world.js`, then
[`src/scene/MachineScene.jsx`](../../MachineScene.jsx). The last three things that came out lie on your head as you walk on.

**What comes out is the server's say:** [`src/game/machine.js`](../../../game/machine.js) asks it, and the rules are `buyCan` and
`kickMachine` in [`shared/rules.js`](../../../../shared/rules.js): the price, the chances, three a day, and a can that's gone for everybody.
When the server says no, the coin comes back and the words say why.

| File | What's in it |
|---|---|
| `machine.js` | Draws it and moves everything. No rules: what comes out, how often and for how much is decided elsewhere |
| `finds.js` | Where each thing is in the two pictures. The words are in [`shared/finds.js`](../../../../shared/finds.js) |
| `finds.png` | The sixteen things, 20 x 20 each, for a list, a shelf or the exchange |
| `held.png` | The same, larger, as the hand holds them up |
| `machine.png` | The machine without cans. They're painted in `machine.js` |
| `parts.png` | The arm (its cloth in code cyan, like every jacket), the leg, and the red sign for sold out |
| `back.png`, `grove.png` | What's behind it on the street, and in the bamboo |

```js
const machine = createMachine(canvas, { // the canvas fills its parent, class "pixels"
  skin: "robot", // whose sleeve and hand. jacket: other colors for the sleeve
  sold: [0, 5, 7], // the cans that are gone, 0 to 11, row by row. All twelve, and only the red signs glow
  rich: true, // the one in the bamboo: another background, fireflies, and one can is gold
  onEvent({ type, slot, what }) {
    if (type === "pressed") ask(slot).then((found) => machine.give(found)); // the server says what it was
    if (type === "kick" && machine.look().owes) askAgain().then((found) => machine.give(found));
  },
});
await machine.ready;
canvas.addEventListener("pointerdown", ({ offsetX, offsetY }) => machine.press(machine.slotAt(offsetX, offsetY)));
```

- **`press(slot)`** begins at once, and it hums until `give()` comes, half a second or five. It's false while it's busy and for a can that's
  sold out, so presses can't pile up.
- **`give(what)`** takes a name from `shared/finds.js`. `give("golden_radish", { more: "one_sandal" })` is two at once, `give(null)` nothing at
  all, and `give("coin_back")` sends the coin back out of the coin return. **Use that one when the server doesn't answer, or it hums forever.**
- **`kick()`** works always, except while the hand is in the picture. After nothing came (`look().owes`), it waits for one more `give()`.
  Any other kick is just a kick, and needs no answer.
- **`set({ sold })`** after each can, if they should run out.
- **Events:** `pressed`, `coin` (it falls in), `falls` and `lands` (each can), `flap` with `opens`, `takes` with `what` (held up now, the moment for its
  name), `coin_back`, `kick` (the foot hits), `ready`.
- **With `still`** nothing moves: one sees what comes out, for two seconds.
