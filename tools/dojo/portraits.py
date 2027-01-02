"""Makes the portraits on the Discord cards out of src/scene/pixel/front.png: everybody at every belt, in the jacket they
wear by themselves. Run it again after changing that picture, a belt or a jacket.

    pip install pillow
    python tools/dojo/portraits.py

They're four times as big, because Discord doesn't enlarge small pictures.
"""

import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
PIXEL, CARDS = ROOT / "src" / "scene" / "pixel", ROOT / "public" / "art" / "who"
WIDTH, HEIGHT, STEPS = 44, 60, 3  # FRONT in heroes.js
SCALE = 4


def colors_in(path, name):
    """{ id: [light, middle, dark] } out of a table in one of the .js files."""
    table = re.search(rf"export const {name} = (?:Object\.freeze\()?\{{(.*?)\n\}}", (PIXEL / path).read_text(), re.S)[1]
    return {
        key: [tuple(int(color[i:i + 2], 16) for i in (0, 2, 4)) for color in re.findall(r"#([0-9a-f]{6})", line)]
        for key, line in re.findall(r"^\s*(\w+): (\[.*\]),$", table, re.M)
    }


def shade(value):
    return 0 if value > 224 else 1 if value > 160 else 2


def dyed(picture, belt, jacket):
    """Like dye() in outside/people.js: pure magenta is the belt, pure cyan the jacket, three shades each."""
    picture = picture.copy()
    cells = picture.load()
    for x in range(picture.width):
        for y in range(picture.height):
            r, g, b, a = cells[x, y]
            if a and g <= 12 and r >= 100 and abs(r - b) <= 12:
                cells[x, y] = (*belt[shade(r)], a)
            elif a and r <= 12 and g >= 100 and abs(g - b) <= 12:
                cells[x, y] = (*jacket[shade(g)], a)
    return picture


def main():
    CARDS.mkdir(parents=True, exist_ok=True)
    belts, jackets = colors_in("belts.js", "BELTS"), colors_in("outside/people.js", "SKINS")
    front = Image.open(PIXEL / "front.png").convert("RGBA")
    assert front.size == (WIDTH * STEPS * len(jackets), HEIGHT), "front.png has other people in it than SKINS"
    for row, (who, jacket) in enumerate(jackets.items()):
        for at, (belt, colors) in enumerate(belts.items()):
            left = (row * STEPS + min(STEPS - 1, at * STEPS // len(belts))) * WIDTH
            one = dyed(front.crop((left, 0, left + WIDTH, HEIGHT)), colors, jacket)
            card = Image.new("RGBA", (HEIGHT, HEIGHT))  # square, as Discord shows it
            card.paste(one, ((HEIGHT - WIDTH) // 2, 0))
            big = card.resize((HEIGHT * SCALE, HEIGHT * SCALE), Image.NEAREST)
            big.quantize(64, dither=Image.Dither.NONE).save(CARDS / f"{who}-{belt}.png", optimize=True)


if __name__ == "__main__":
    main()
