# Writing with a brush

A sheet of paper, a brush that follows your finger, and a cat with no respect for either. Try it at `/tools/brush/`, with
`npx vite`.

| File | What's in it |
|---|---|
| `brush.js` | The picture, the finger, the cat, the seal and the wall |
| `ink.js` | What the brush and the ink do, cell by cell. No browser in it. `BRUSH` at the top has the numbers that make the feel |
| `words.js` | The twelve words, and how close somebody came to one (`judge`) |
| `places.js` | Table, wall and scroll, drawn in code so they fit any window |
| `things.png`, `cat_*.png` | The rest, one pixel per pixel. The cat walks in four frames and sits and peeks in two and three |

```js
const brush = createBrush(canvas, { // the canvas fills its parent, class "pixels"
  margins: () => ({ bottom: 130 }), // CSS pixels your buttons cover, or { right }
  onEvent({ type, ...more }) {},
});
await brush.ready;
```

- **`word("月")`** lays down a new sheet with the word in pale grey, one to three letters. **`clear()`** lays down an empty one.
- **`mark()`** has the old sensei look at it. It answers at once with `{ mark, covered, beside, reads }`, and then you watch him draw it:
  `"circle"` is fine, `"double"` is good, `"flower"` is the hanamaru. `null`: not this word, or no word on the sheet. Then the cat looks at it, then at you.
  He compares it with all twelve words, so a scribble gets nothing, and whoever writes a cat where the road should be has it in
  `reads`.
- **`cat()`** sends the cat across. While it walks nothing dries. Wet ink sticks to its paws, dry ink doesn't.
- **`hang()`** stamps the seal and hangs it up. It resolves once it's on the wall. `clear()` or `word()` leads back to the table.
- **`data()`** is the sheet as text, **always 4994 characters**, safe in a URL or JSON: a letter for the mark, one for the
  seal, then two bits for every one of the 104 x 144 cells. Wet ink counts as what it will be once it's dry.
- **`load(data)`** shows it again, cell for cell. `load(data, { hung: true })` shows it on the wall. Anything that isn't a sheet
  throws a `TypeError` and changes nothing. Check the length and the letters (`A-Z a-z 0-9 - _`) on the server too.
- **`picture(4)`** resolves to a PNG of the scroll, here four times enlarged.
- **`look()`** says what's going on, **`stop()`** ends everything.
- **Events:** `stroke`, `dry`, `mark` (with what `mark()` answered, once it's drawn), `cat` (`what`: `comes`, `steps in`,
  `sits` with the number of `prints`, `is back`), `seal`, `hung`, `clean`.

**When a friend sends the cat:** if it should spoil something, it has to come while the ink is wet, so while somebody is
writing. `cat()` works in the middle of a stroke. On a stored sheet everything is dry, and it just walks over it.

**Nothing flashes:** whatever appears, goes or changes place does it in one movement, and the numbers for it are at the top of
`brush.js`. A new sheet is rolled out over the old one. There is always exactly one brush: it lies there, it flies, or it's on
the ink. The ink never waits for it. Any call works in the middle of any movement, and whoever begins to write while a sheet
rolls out has it flat within a tenth of a second. `look().moves` says whether a sheet or the room is still on its way.

**Your buttons** can do the same. Leave the boxes where they are, also while it's being hung up (`margins` counts on their
height), and let only the words in them change. In `tools/brush/` that's `write()` in `main.js` and this:

```css
.melts { display: grid; justify-items: center; align-items: center; } /* around the words, the old ones lie over the new ones */
.melts > * { grid-area: 1 / 1; }
button { transition: background-color 0.18s, color 0.18s, opacity 0.18s, visibility 0.18s; }
button.gone { opacity: 0; visibility: hidden; }
```

**Less motion:** if that's what the device asks for, nothing slides or sways. Everything melts into what comes next, in 0.2 seconds.
Only the cat still walks.

The words are brushed from Yuji Boku, the font of the scrolls, so any word it knows works. The pictures were made with an image
generator and put on one pixel grid.
