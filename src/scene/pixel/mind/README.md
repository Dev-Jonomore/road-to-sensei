# The flame you breathe with

`flame.png` is painted, and `flame.js` plays it. Is the picture missing, it draws something out of numbers in its place.

| File | What | Size |
|---|---|---|
| `flame.png` | A flame on a wick in a dish of oil, from close up, with the dish in every frame | 7 columns and 4 rows of 64 x 72 |

- **Left to right it grows:** the first column is all breathed out, the last all breathed in. The third or fourth is how it burns when nobody breathes.
- **Top to bottom it flickers,** four frames that go round and round, 7 a second. Nothing jumps: from one frame to the next, and from the
  fourth to the first, its tip moves 3 cells to the side at most and 2 up or down. From one size to the next, in the same row, it's 1 to the
  side, and it grows by 4 or 5.
- **The dish stands still,** in the same place in all 28. Only the light on it changes. The wick comes out of it at column 32, row 58.
- **The background is transparent.** It's drawn over the room, which has gone dark, so its glow belongs into the picture: four steps of
  warm orange, a tenth opaque at most. The topmost row and the columns at both sides stay empty, or one would see the edge.
- It's shown at a whole multiple of its size, 3 or 4 times as big.
