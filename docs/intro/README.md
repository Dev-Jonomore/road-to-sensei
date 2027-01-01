# The intro: seven shots and the sign

A draft, nothing of it is in the game yet. It tells [the story in DESIGN.md](../DESIGN.md#draft-the-story) first, and then
what you do all day.

![All seven shots and the sign, each with its line under it](sheet.png)

No picture has words in it, and every shot is a picture of its own. So a line can change without redrawing anything, and a
shot can be swapped without touching the others.

| Shot | Pictures | The line under it | Seconds |
|---|---|---|---|
| 1 | `1-0.png` to `1-6.png` | Every valley used to have a light at night. Then one night, they all went out. | 4.8 |
| 2 | `2.png`, `2-dry.png` | The old sensei took the last train to find out why. | 3.2 |
| 3 | `3.png` | He left his lamp on for whoever comes next. That's you. | 3.2 |
| 4 | `4.png` | Light the lamp and you train, even when you're gone. | 3.2 |
| 5 | `5.png` | Train long enough, and your belt changes color. | 2.4 |
| 6 | `6.png` | Your friends can blow it out. The cat gets the blame. | 3.2 |
| 7 | `7.png` | At black belt you choose. Sensei: stay and teach. Ronin: go after him. | 4.0 |
| Sign | `sign.png` | | 1.6 |

That's 25.6 seconds, the first eight bars of Midnight Oil. At 75 BPM a beat is 0.8 seconds, so every cut lands on one.

## What moves

In a DM nothing has to. Each picture tells its line by itself. For shot 1, use `1-0.png` or `1-6.png`, or a card for each.

On the page:

- **1:** `1-0.png` has every light on. From 1.6 seconds, go to the next picture every 0.4 seconds. The dark comes from far
  away, and the village right in front of him goes last. The second half of the line comes in with the first light that goes.
- **2:** The rain. `2-dry.png` is the same picture without it, so the page can let its own rain fall over it.
- **3:** The cat looks at the lamp, and after 0.8 seconds it looks at you. "That's you." comes in at 1.6.
- **4:** He sits for 0.8 seconds, takes three poses with the sword for 1.6, and has tea for the last 0.8.
- **5:** One student instead of four, and his belt goes through all eight colors, three to a beat.
- **6:** Lamp on for 0.8 seconds, the cat blows for 0.8, then it's dark. In the last 0.8 the cat looks at you as if nothing
  happened.
- **7:** "Sensei" comes in at 0.8 seconds and the kids jump. "Ronin" comes in at 1.6 and the light far out on the water starts
  to pulse.
- **Sign:** It flickers, then it stays on.

## Measures

Every picture is 216 x 205, one pixel per pixel. It starts 11 pixels left of the room and 3 above it, so the square that
phones show is the 194 x 194 from pixel 11, 3. Everything that tells the story is inside it.

Shots 3 to 6 are the game's own parts: the room, the lamp, the cats, the student and his belts. `stage.js` can draw them
live. Only two things in shot 3 are new, the empty cushion and the student with his bundle.

The landscapes in 1, 2 and 7 started out in an image generator. They were put on the game's pixel grid, and what it got wrong
was redrawn. The old sensei is only ever seen from behind.
