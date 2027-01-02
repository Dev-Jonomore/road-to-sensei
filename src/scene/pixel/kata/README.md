# The dojo from close up

Where one trains martial arts: a uniform with nobody in it shows a row of cuts, and you do them back. Try it at
[`/tools/kata/`](../../../../tools/kata/), with every frame as a button (`npx vite`).

**Everything in here is a stand-in, drawn by code.** Put a picture with the right name into this folder, and it takes the place of its
stand-in by itself. They can come one by one.

| File | What | Size |
|---|---|---|
| `me_student.png`, `me_robot.png`, ... | One of the eight from behind, with a wooden sword. The names are the ones in `shared/skins.js` | 7 frames of 80 x 72 |
| `teacher.png` | The uniform nobody wears, from the front. It looks at you | 10 frames of 80 x 72 |
| `ground.png`, `things.png`, `night.png` | The room, one on top of the other. Only `ground.png` has to be there | 480 x 520 |
| `broom.png` | It leans against the wall when you've lost the last bout of the day | 16 x 36 |

**The frames**, side by side: `ready`, cut to the `left`, `up`, `right`, `down`, `stumble`, `bow`. The teacher has three more: `folded`
on the floor, `stirs`, `rises`. The middle between the feet is column 40, in the lowest row.

- **A cut** only needs its end: where the sword is when it has arrived. The trail is drawn by `kata.js`, and it ends 31 cells to the
  side, 24 above the feet; or 56 above them, or 2. About there the tip should be.
- **Left is left on the screen**, for both of them. So the teacher is your mirror.
- **Code colors** as everywhere: pure cyan is the jacket, pure magenta the belt. The teacher isn't dyed.
- **The room:** the wall meets the floor at row 190, and the middle is column 240 (`ROOM` in `figures.js`, change it if yours is somewhere
  else). You stand 62 rows below that edge, the teacher 24. Every screen shows 70 cells to both sides, 92 up and 84 down from there.
- **Keep the wall free** where the board, the three lanterns and the three plates hang: 70 cells to both sides, from 28 to 68 above the
  floor. They're drawn by `kata.js`, because they change.

What happens when is in `src/game/kata.js`, the rules in `shared/kata.js`, and the moves in `shared/moves.js`: one line each.
