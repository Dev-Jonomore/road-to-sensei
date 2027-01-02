# The dojo from close up

Where one trains martial arts: a uniform with nobody in it shows a row of cuts, and you do them back. Try it at
[`/tools/kata/`](../../../../tools/kata/), with every frame as a button (`npx vite`).

**All of it is painted.** A picture with the right name in this folder is taken by itself. Is one missing, `standIns.js` draws something in its
place.

| File | What | Size |
|---|---|---|
| `me_student.png`, `me_robot.png`, ... | One of the eight from behind, with a wooden sword. The names are the ones in `shared/skins.js` | 7 frames of 80 x 72 |
| `teacher.png` | The uniform nobody wears, from the front. It looks at you | 10 frames of 80 x 72 |
| `ground.png`, `things.png`, `night.png` | The room, one on top of the other. Only `ground.png` has to be there | 480 x 520 |
| `broom.png` | It leans against the wall when you've lost the last bout of the day | 16 x 36 |

**The frames**, side by side: `ready`, cut to the `left`, `up`, `right`, `down`, `stumble`, `bow`. The teacher has three more: `folded`
on the floor, `stirs`, `rises`. The middle between the feet is column 40, in the lowest row.

- **A cut** only needs its end: where the sword is when it has arrived. The trail is drawn by `kata.js`, and it ends at the tip: `tips.js` has
  one for everybody and every cut. A new sheet needs its line in there, or the trail hangs in the air.
- **Everybody is as tall as outside,** so somebody can walk up to the teacher and begin. Only the ninja isn't in all of his frames: in `stumble`
  there's a log.
- **The teacher's sword** never touches the sleeve, there are two cells of air where the hand would be. In `ready`, in `bow` and while it gets up it's
  on the left of the screen, because it faces you. The cuts are where you see them.
- **Left is left on the screen**, for both of them. So the teacher is your mirror.
- **Code colors** as everywhere: pure cyan is the jacket, pure magenta the belt. The teacher isn't dyed.
- **The room** is the same as [`../places/dojo_hall/`](../places/dojo_hall/), in three layers without any code, with everything in it that stands
  there. The wall meets the floor at row 190, and the middle is column 240 (`ROOM` in `figures.js`). You stand 62 rows below that edge,
  the teacher 24. Every screen shows 70 cells to both sides, 92 up and 84 down from there.
- **Outside it goes on:** `alive.js` draws the rain in the window, or white roofs and flakes when it snows on the street, the neon behind
  the paper, which stumbles now and then, and who walks by behind it. It's drawn over the room and under everything else. On a phone one
  only sees the window. With `still` nothing of it is there.
- **Keep the wall free** where the board, the three lanterns and the three plates hang: 70 cells to both sides, from 28 to 68 above the
  floor. They're drawn by `kata.js`, because they change.

The Discord card for martial arts is a moment of this, taken by [`tools/cards/`](../../../../tools/cards/README.md). Take it again after changing a
figure, the room or what hangs on the wall: `node tools/cards/take.js martial`.

What happens when is in `src/game/kata.js`, the rules in `shared/kata.js`, and the moves in `shared/moves.js`: one line each.
