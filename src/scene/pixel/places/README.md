# More places

Pictures for the world: the street's four files for each place, and a `places.js` with the street's keys. There is no code in here.
`street.js` can draw them as soon as it takes its place from outside.

**Every place is 480 x 520, the street too.** So people are the same size everywhere. A wide monitor shows 480 x 270 of it, four times
enlarged, and a phone 234 x 507, five times enlarged.

| Folder | What | Where it leads on |
|---|---|---|
| `dojo/` | In front of the dojo, at the top of the street's steps | `dojo_door`, `steps_down`, `grove_path` |

## In front of the dojo

Fourteen spots. One can stand in front of each of the three straw dummies, so each can hold one answer of a flashcard.

- **`dummy_cut`:** draw it in place of a dummy that was hit. `offset` counts from that dummy's feet.
- **`track`:** the last train. `things.train` rolls from `enter` to `leave` right after the ground is drawn, and only inside `clip`, or it
  would roll over the steps.
- **`water`** is the pond. There is no bridge, so there is no `gap`.
- **`yard`** stays empty for people who train.
- **The maple hides people** who walk behind its crown, right of the well. They come out again.
- **Narrow on purpose:** the door, the steps, and the way up the quiet rock. Everywhere else two people fit past each other.
