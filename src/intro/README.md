# The intro: seven shots and the sign

New players see it before anything else, and everyone can watch it again from the bottom of the page or from the message
`/play` sends. It tells [the story in DESIGN.md](../../docs/DESIGN.md#the-story) first, and then what you do all day.

![All seven shots and the sign, each with its line under it](sheet.png)

No picture has words in it, and every shot is a picture of its own. So a line can change without redrawing anything, and a
shot can be swapped without touching the others.

| To change | Edit |
|---|---|
| A line, or how long a shot takes | `shared/story.js`, for the page and DMs at once |
| A picture | The PNG here, then `python tools/intro/cards.py` for the DMs |
| What moves | `film.js` |

| Shot | Pictures | The line under it | Seconds |
|---|---|---|---|
| 1 | `1-0.png` to `1-6.png` | Every valley used to have a light at night. Then one night, they all went out. | 8.0 |
| 2 | `2.png`, `2-dry.png` | The old sensei took the last train to find out why. | 4.8 |
| 3 | `3.png` | He left his lamp on for whoever comes next. That's you. | 6.4 |
| 4 | `4.png` | Pour in some oil and you train, even when you're gone. | 6.4 |
| 5 | `5.png` | Train long enough, and your belt changes color. | 6.4 |
| 6 | `6.png` | Your friends can drain your oil. The cat gets the blame. | 6.4 |
| 7 | `7.png` | One day, the road is open. Go after him, for as long as you like. Come home, and you're the sensei. | 9.6 |
| Sign | `sign.png` | | 3.2 |

That's 51.2 seconds, the first sixteen bars of Midnight Oil. At 75 BPM a beat is 0.8 seconds, so every cut lands on one, and
the drums come in with the belts. It was half as long at first, and that was too fast to read along. A tap goes to the next
shot, so nobody who reads faster has to wait.

## What moves

In a DM nothing has to, each picture tells its line by itself. Only shot 1 is a GIF there, so the lights can go out. People who
asked their device for less motion get the single pictures on the page, too.

On the page:

- **1:** `1-0.png` has every light on. From 4 seconds, go to the next picture every 0.4 seconds. The dark comes from far
  away, and the village right in front of him goes last. The second half of the line comes in with the first light that goes.
- **2:** The rain. `2-dry.png` is the same picture without it, so the page can let its own rain fall over it.
- **3:** The room is the game's own, so it rains outside. `3-guest.png` is only the student and the cushion, cut out of
  `3.png`, and lies on top. The cat looks at the lamp. At 3.2 seconds it looks at you, and "That's you." comes in.
- **4:** He sits for 1.6 seconds, takes three poses with the sword for 2.4, and has tea for the last 2.4. "Even when you're gone."
  comes in at 2.4.
- **5:** One student instead of four, and his belt goes through all eight colors, one on every beat.
- **6:** At 1.6 seconds the cat drinks from the lamp, and the oil goes down by two panes. At 3.6 it looks at you as if nothing
  had happened, and at 4 the second half of the line comes in. He wears the black belt here, because shot 5 ended with it.
- **7:** At 2.4 seconds he can go, and the light far out on the water starts to pulse. At 5.6 he comes home and the kids jump.
- **Sign:** It flickers, then it stays on.

## Measures

Every picture is 216 x 205, one pixel per pixel. It starts 11 pixels left of the room and 3 above it, so the square that
phones show is the 194 x 194 from pixel 11, 3. Everything that tells the story is inside it.

Shots 3 to 6 are the game's own parts: the room, the lamp, the cats, the student and his belts. `stage.js` draws them live.
Only two things in shot 3 are new, the empty cushion and the student with his bundle.

The landscapes in 1, 2 and 7 started out in an image generator. They were put on the game's pixel grid, and what it got wrong
was redrawn. The old sensei is only ever seen from behind.
