# The pictures on the Discord cards

Everybody, in every scene, with every belt. Nothing in them is painted for it: it's the game's own drawing code with its clock stopped.

After changing a place, a figure, a jacket or a belt, take them again:

```
node tools/cards/take.js                  # all of them, half a minute
node tools/cards/take.js martial          # only those that start like that
node tools/cards/take.js --browser <path to Chrome, Edge or Chromium>   # if it isn't found by itself
```

To look at one, run `npx vite` and open `/tools/cards/`.

**How they come to be**

1. `scenes.js` says which scenes there are, which piece of a place is in the picture, and which moment. Chance comes out the same every
   time (`seed.js`), so the eight belts of one person are the same moment, and only the belt is different.
2. `take.js` opens the page in a browser without a window. `png.js` turns the eight into one file, `cards/<scene>-<skin>.png`. Every
   cell that isn't the same in all eight is belt. Its colors come last in the palette, and a chunk of its own, `blTS`, says what they are
   with each belt. They come from the drawing and not from `belts.js`, because light and night change them.
3. Before every build `scripts/cards.js` writes one picture per belt into `public/art/cards/`, which git leaves out. Only the palette
   changes, so that takes about a second.

The files in `cards/` are for the script. A program that saves one of them again throws the other seven belts away.

**Something new**

- **Another scene:** a line in `SCENES` or `PIECES` in `scenes.js`, and its name in `TAKEN` in `worker/discord/render.js`. Until then the card
  has no picture, which is fine, too.
- **Another person or belt:** nothing to do but take them all again. The build stops and says so if there's a belt the pictures don't have.
- **A room that looks different now:** the same. If it's drawn by something else than `stage.js`, `open()` of its scene has to be, too.

**Who is where:** one meditates in the quiet room with the round window, which is `stage.js`. Martial arts are trained in the dojo, and that's
`kata/kata.js`: a row is being played, his last cut went to the right, and what's left of its trail is gold. To the right, because there one
sees everybody's belt, and grandma's knitting. A cut up would lie over the teacher. It's taken from close up, so the board and the window aren't
in it: from behind and small one doesn't know oneself.

**Sizes:** every picture is 1200 x 672, and a cell is always a whole number of pixels. A room and most places are 300 x 168 cells. The yard
and the bamboo are 200 x 112: in the yard he trains, and there would be half a straw dummy beside him, and in the bamboo he sits at the edge of the
place. The dojo is 150 x 84, the tea room 400 x 224.
