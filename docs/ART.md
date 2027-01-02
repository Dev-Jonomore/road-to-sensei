# What wants to be painted

The engine for each of these is in the game, with a stand-in drawn by code. A picture with the right name in the right folder replaces
its stand-in by itself, one at a time and in any order. The sizes, frames and colors are in the README of each folder.

| What | Where | Size | Try it |
|---|---|---|---|
| **The flame** you breathe with while you meditate | `src/scene/pixel/mind/flame.png`, see [README](../src/scene/pixel/mind/README.md) | 28 frames of 64 x 72 | Menu, Training, Meditate |
| **A cut that flies at you,** if the one made of code isn't good enough | Say so first, it needs a few lines | about 24 x 24 | Menu, Training, Step on the mat, Spar |

**Words are art, too.** One line each, and no engine needed:

- **Silly thoughts** that drift by while somebody meditates: `SILLY` in [shared/verses.js](../shared/verses.js). With `icon`, one of the
  pictures from `heads.png` floats along.
- **Haiku,** in our own English, after poets who have been dead for long enough: `HAIKU` in the same file.
- **Moves,** with a name, a row of cuts and a line about them: [shared/moves.js](../shared/moves.js).

Nothing religious in any of it, please: see [DESIGN.md](DESIGN.md).
