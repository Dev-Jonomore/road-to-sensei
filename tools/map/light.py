"""Lights up the sketch of the land, belt by belt. Reads docs/world-land.png, writes docs/world-belts.gif.

    pip install pillow numpy
    python tools/map/light.py                    the moving picture
    python tools/map/light.py --still look.png   four moments of it on one sheet, for a quick look

Which belt lights which place, its outline and where its lanterns hang: places.json.
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
DOCS = HERE.parents[1] / "docs"

FRAME_MS = 80
PER_BELT = 14  # frames from one belt to the next
CELL = 2       # one pixel of the drawing is 2 x 2 in the moving picture

# The light and the middle shade of every belt in src/scene/pixel/belts.js.
BELTS = {
    "yellow": ("#ffdb4d", "#e2ac2b"), "orange": ("#ff9c33", "#ee7b1e"), "green": ("#74d46f", "#41a550"),
    "blue": ("#66b8ff", "#3182e2"), "purple": ("#bf94ff", "#8a59e4"), "brown": ("#bf7f4e", "#8f5433"),
    "black": ("#35314a", "#171422"),
}
KNOT = (
    "  ####################  ",
    " #cccccccc####cccccccc# ",
    " #cccccccc#cc#cccccccc# ",
    " #ssssssss####ssssssss# ",
    "  ########c##c########  ",
    "        #cc##cc#        ",
    "       #cc#  #cc#       ",
    "       #c#    #c#       ",
    "       ##      ##       ",
)

# Everyone has a lantern color of their own, and it's the same one wherever they've been.
PLAYERS = ((255, 186, 92), (255, 96, 92), (104, 220, 255), (255, 134, 204), (164, 240, 140), (250, 240, 214), (192, 154, 255))
LANTERN = ("  #  ", " ### ", "#cwc#", "cwwwc", "cwwwc", "#cwc#", " ### ")


def outline_mask(size, outlines, soft):
    """1 inside the outlines, 0 outside, and seven steps of light at the edge, like the lamp in the dojo."""
    w, h = size
    mask = Image.new("L", size, 0)
    for outline in outlines:
        ImageDraw.Draw(mask).polygon([(x / 2, y / 2) for x, y in outline], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(soft / 2)).resize((w // CELL, h // CELL), Image.BOX)
    steps = np.round(np.asarray(mask, np.float32) / 255 * 7) / 7
    return np.kron(steps, np.ones((CELL, CELL), np.float32))[:, :, None]


def sprite(draw, rows, at, scale, colors):
    left, top = at[0] - len(rows[0]) * scale // 2, at[1] - len(rows) * scale // 2
    for j, row in enumerate(rows):
        for i, key in enumerate(row):
            if key != " ":
                x, y = left + i * scale, top + j * scale
                draw.rectangle([x, y, x + scale - 1, y + scale - 1], fill=colors[key])


class Land:
    def __init__(self):
        plan = json.loads((HERE / "places.json").read_text(encoding="utf-8"))
        picture = Image.open(DOCS / "world-land.png").convert("RGB")
        self.size = size = (picture.width // 2, picture.height // 2)
        lit = np.asarray(picture.resize(size, Image.BOX), np.float32) / 255

        # Without a lamp there's only the moon: dark, blue, hardly any color.
        gray = np.minimum((lit * (0.3, 0.59, 0.11)).sum(2, keepdims=True), 0.42)
        dark = (0.05 + 0.42 * gray) * np.array((0.62, 0.72, 1.25), np.float32) + lit * 0.05

        start = plan["from_the_start"]
        field = outline_mask(size, start["half_lit"], 26)
        base = dark * (1 - field) + (dark * 0.45 + lit * 0.55) * field
        always = outline_mask(size, start["lit"], 26) * (1 - outline_mask(size, start["but_not"], 6))
        base = base * (1 - always) + lit * always
        moon = outline_mask(size, start["moon"], 30)
        self.base = base * (1 - moon) + lit * moon

        self.places = []
        for place in plan["places"]:
            bright, halo = lit, [place["outline"]]
            if "tower" in place:  # one thin house has to be seen from far away, so it gets light of its own
                tower, halo = place["tower"], [place["tower"]["halo"]]
                body = outline_mask(size, [place["outline"]], 6)
                tint = np.array(tower["tint"], np.float32) * outline_mask(size, halo, 22)
                bright = np.clip(lit * (1 - body) + lit * tower["brighter"] * body + tint, 0, 1)
            self.places.append({**place, "mask": outline_mask(size, halo, 26), "bright": bright})

        reach = np.hypot(*np.mgrid[-15:17:2, -15:17:2]) / 17
        self.glow = np.kron(np.round(np.clip(1 - reach, 0, 1) ** 1.5 * 6) / 6, np.ones((2, 2)))[:, :, None] * 0.55

    def frame(self, done, now=None, t=1.0):
        """`done` places are lit. `now` is the one being lit, and `t` goes from 0 to 1 while it happens."""
        picture = self.base.copy()
        for place in self.places[:done]:
            picture = picture * (1 - place["mask"]) + place["bright"] * place["mask"]
        if now is not None and now < len(self.places):
            mask = self.places[now]["mask"] * min(1.0, t * 3)
            flash = 1 + 0.45 * max(0.0, 1 - abs(t - 0.3) / 0.3)
            picture = picture * (1 - mask) + np.clip(self.places[now]["bright"] * flash, 0, 1) * mask

        # Whenever a new place lights up, one more of the others has reached each place before it.
        hanging = []
        for i, place in enumerate(self.places):
            count = (done if now is None else now) - i - (now is not None and t < 0.5)
            hanging += [(at, PLAYERS[k]) for k, at in enumerate(place["lanterns"][:max(0, count)])]
        for (x, y), color in hanging:
            self.shine(picture, x // 2, y // 2, color)

        image = Image.fromarray((np.clip(picture, 0, 1) * 255).astype(np.uint8))
        draw = ImageDraw.Draw(image)
        for (x, y), color in hanging:
            white = tuple((c + 255) // 2 for c in color)
            sprite(draw, LANTERN, (x // 2, y // 2), 2, {"#": (38, 20, 30), "c": color, "w": white})
        if now is not None and now < len(self.places):
            belt, (x, y) = self.places[now]["belt"], self.places[now]["sign"]
            color, shade = BELTS[belt]
            edge = "#ebe4d6" if belt == "black" else "#140e1a"
            drop = 0 if t > 0.25 else int(8 * (1 - t * 4))
            sprite(draw, KNOT, (x // 2, y // 2 - drop), 4, {"#": edge, "c": color, "s": shade})
        return image

    def shine(self, picture, x, y, color):
        h, w = self.glow.shape[0] // 2, self.glow.shape[1] // 2
        top, left = max(0, y - h), max(0, x - w)
        spot = picture[top:y + h, left:x + w]
        glow = self.glow[top - (y - h):, left - (x - w):][:spot.shape[0], :spot.shape[1]]
        spot += glow * (np.array(color, np.float32) / 255)


def main():
    land, last = Land(), 7
    if "--still" in sys.argv:
        moments = [land.frame(0), land.frame(2, 2, 0.9), land.frame(4, 4, 0.9), land.frame(last)]
        w, h = land.size
        sheet = Image.new("RGB", (w * 2 + 8, h * 2 + 8), (12, 8, 18))
        for i, moment in enumerate(moments):
            sheet.paste(moment, (i % 2 * (w + 8), i // 2 * (h + 8)))
        sheet.save(sys.argv[sys.argv.index("--still") + 1])
        return

    frames = [(land.frame(0), 1500)]
    for now in range(last):
        frames += [(land.frame(now, now, k / PER_BELT), FRAME_MS) for k in range(PER_BELT)]
    frames.append((land.frame(last), 3000))

    # One palette for the whole film, or the colors would flicker.
    key = [image for image, _ in frames[PER_BELT - 1::PER_BELT]] + [frames[-1][0]]
    strip = Image.new("RGB", (land.size[0], land.size[1] * len(key)))
    for i, image in enumerate(key):
        strip.paste(image, (0, i * land.size[1]))
    palette = strip.quantize(255, method=Image.Quantize.MEDIANCUT, kmeans=1, dither=Image.Dither.NONE)
    film = [image.quantize(palette=palette, dither=Image.Dither.NONE) for image, _ in frames]
    film[0].save(DOCS / "world-belts.gif", save_all=True, append_images=film[1:], duration=[ms for _, ms in frames],
                 loop=0, optimize=True, disposal=1)


if __name__ == "__main__":
    main()
