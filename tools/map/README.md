# The sketch of the land

`docs/world-land.png` shows how the regions in [WORLD.md](../../docs/WORLD.md) could look as one land, with every light on.
`light.py` turns the lights off and lets the belts bring them back one by one. That's `docs/world-belts.gif`.

It's for planning, not for the game. A place you can walk into gets drawn for real, one pixel per pixel, like the dojo.

## Changing the lights

```bash
pip install pillow numpy
python tools/map/light.py
```

Everything it needs to know is in `places.json`. All points are pixels of `world-land.png`.

| | |
|---|---|
| `from_the_start` | What already has light, and what gets half of it (the field) |
| `places` | The rest, in the order they light up |
| `belt` | The belt that lights it |
| `sign` | Where that belt appears |
| `outline` | The edge of the place |
| `lanterns` | Where they hang. The first person to come after the one who lit it gets the first spot |

## Changing the land

The land was made with an image generator, so the same text gives a different picture every time. To change one region,
give the generator `world-land.png` and rewrite the line about that region. Look at the other places afterwards, because
they tend to change a little too. If one has moved, its outline has to move with it.

This is the text it was given, together with an earlier sketch of the same land:

> Make ONE picture with your image generation tool, landscape 1536x1024, then stop. No other text needed.
>
> Picture 1 is the first sketch of the world map of a cozy pixel art game. Draw the same map again: same view from above, same clear night with the same moon, same chunky pixel art, same wide calm field in the middle with the one old tree, the pale roads, the small lanterns and the tiny walking people, all in the same sizes. Only the places around the field change, because now it is known what they are. Every place keeps one strong colour of its own, and dark woods lie between the places so that they stand clearly apart:
>
> - TOP LEFT, green: the grove. A tall dense bamboo forest with one small clearing, in it a low wooden deck with a cushion, quiet, a little mist. No tea rows here.
> - MIDDLE LEFT, orange: stays as it is. The valley of orange maple trees with the brick kilns and the clay jars.
> - BOTTOM LEFT, yellow: the farms. Fields of bright yellow flowers around an oil press house with big jars in front of it, and above them green tea terraces like steps up a slope.
> - TOP CENTER, white and brown: the mountains. The same huge snow mountain, by far the tallest thing. At its foot, beside the road, a mine in brown rock with wooden scaffolds and ore carts, and a forge with an orange furnace and smoke.
> - TOP RIGHT, black and red: the far side. Jagged black rock with narrow streams of glowing red lava and bare trees, one lonely road leads in through a narrow pass, one small campfire beside it.
> - MIDDLE RIGHT, blue: the river. It comes down from the mountain over small falls and winds along here, wide and bright blue. Two wooden houses with water wheels stand on its bank, one of them a paper mill with big white sheets of paper hung up to dry on lines. Low mist over the water, a small wooden bridge.
> - BOTTOM CENTER, warm yellow light: the hill. The same big dojo with the large round window, and beside it one smaller school house with wooden practice posts, dark pine trees around both.
> - BOTTOM RIGHT, purple: the city. The same dense neon city with wet streets, now with one slim dark tower that is twice as high as all other houses and has one lit window at its very top, a small square with strings of lanterns and a wooden stage, a few market stalls, and an elevated railway on pillars, on which a short train with lit windows leaves the city towards the right edge of the picture into the mist.
>
> Real pixel art, as if drawn on a canvas of 384 x 256 pixels and enlarged four times: every pixel a clean square, all of one size, no blur, no anti-aliasing, no smooth gradients, at most 48 colours. Tidy and readable, not crowded. ONE connected land, no sea, no islands, no coast. No letters, no labels, no numbers, no frame, no compass, no buttons. No temple, no shrine, no red gate, no statue, no cross, no grave. An original world, not the map of any known game.
