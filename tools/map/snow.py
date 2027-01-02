"""Lets it snow on a place, as two layers of their own. The pictures of the place stay as they are.

    pip install pillow numpy scipy
    python tools/map/snow.py street          or several names, or nothing for all of them in snow.json

It reads `ground.png`, `things.png`, `walk.png` and `places.js` in `src/scene/pixel/places/<name>/` and writes `snow.png`, which
lies over the ground, and `things_snow.png`, which has the same cuts as `things.png`. After a change in a place's pictures
just run it again.

What it finds by itself: trees and fields by their green, water and warm light by their color (no snow there), the way by
walk.png: trodden in the middle, white at the edges. What it has to be told is in `snow.json`, all in pixels of the ground:
`roofs` are outlines (`thatch` when they are of straw), `ledges` are [x0, x1, y, rows], `awnings` are boxes, `steps` are [x0, y0, x1, y1, how far it lies in from both sides, rows
of one step], `terraces` are stones nobody walks on, `walls` are boxes that stand upright, `bare` are boxes that stay dry,
`mats` are [box, how far it comes in], `rocks` are [x, y, half the width, half the height] of a flat top, `beds` are boxes of soil, `shaded` are boxes of green where it lies in the shade of a tree, `melted` are [x, y, half the width, half the height] around a fire, `bamboo` are boxes where stalks grow, `fields` are boxes with rows of plants in them.
Of the things, `dry` stand under a roof, `cold` are bright but not lit, `fruit` hangs in them and gets a cap of its own, `rims` are the
ledges of a thing, in its own pixels, for what would get snow on the sky behind it, of `roofed` ones only the highest part gets any, `crowns` have leaves, and `deep` is
how deep it lies.
"""
import json
import pathlib
import re
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

HERE = pathlib.Path(__file__).resolve().parent
PLACES = HERE.parents[1] / "src" / "scene" / "pixel" / "places"
# From the shade to the top, in the violet of the night.
SNOW = np.array([(70, 74, 136), (106, 112, 176), (146, 154, 210), (184, 192, 234), (216, 222, 250), (243, 245, 255)], np.uint8)


def noise(shape, size, seed):
    """Soft hills from 0 to 1, `size` cells wide, the same every time."""
    tall, wide = shape
    grid = np.random.default_rng(seed).random((tall // size + 3, wide // size + 3))
    rows, columns = np.mgrid[0:tall, 0:wide] / size
    return ndimage.map_coordinates(grid, [rows, columns], order=1)


class Snow:
    def __init__(self, picture, seed):
        self.rgb = picture[..., :3].astype(int)
        self.solid = picture[..., 3] > 0
        self.tone = np.full(self.solid.shape, -1)
        self.reach = 15 # cells from the edge of the way, as far as there is a lot
        red, green, blue = (self.rgb[..., i] for i in range(3))
        self.light = (red * 3 + green * 5 + blue * 2) / 10
        self.warm = (red > blue + 12) & (red > 70)
        self.glows = (red > 190) & (red > blue + 50) & (green > 90)
        self.green = (green >= red + 8) & (green > 30) & (green * 1.9 > blue)
        self.fine = noise(self.solid.shape, 2, seed)
        self.soft = noise(self.solid.shape, 7, seed + 1)
        self.wide = noise(self.solid.shape, 19, seed + 2)

    def lay(self, where, tone):
        where = where & self.solid
        self.tone[where] = np.broadcast_to(np.clip(np.round(tone), 0, 5), where.shape)[where].astype(int)

    def picture(self):
        out = np.zeros((*self.tone.shape, 4), np.uint8)
        here = self.tone >= 0
        out[here, :3] = SNOW[self.tone[here]]
        out[here, 3] = 255
        return out


def inside(shape, points):
    image = Image.new("1", shape[::-1])
    ImageDraw.Draw(image).polygon([tuple(point) for point in points], fill=1)
    return np.array(image)


def box(shape, x0, y0, x1, y1):
    here = np.zeros(shape, bool)
    here[max(0, y0):y1, max(0, x0):x1] = True
    return here


def run_below(here):
    """For every cell how many cells of `here` come right under it."""
    deep = np.zeros(here.shape, int)
    for y in range(here.shape[0] - 2, -1, -1):
        deep[y] = np.where(here[y] & here[y + 1], deep[y + 1] + 1, 0)
    return deep


def run_above(here):
    return run_below(here[::-1])[::-1]


def roof(s, points, thatch=False):
    """Deep snow. The rows of tiles stay as waves in it, and at the eaves it ends in a soft line with the tiles below."""
    here = inside(s.solid.shape, points)
    if not thatch:
        here &= ~ndimage.binary_dilation(s.glows | (s.rgb[..., 0] > s.rgb[..., 2] + 34), iterations=1) & ~s.green
    here = ndimage.binary_opening(ndimage.binary_closing(here, iterations=1), iterations=1)
    below, above = run_below(here), run_above(here)
    bare = 2 + s.soft * 3.4 + (s.wide > 0.62) * 3
    wave = ndimage.uniform_filter(s.light, (1, 3))
    tone = 4.2 + (wave > 46) * 0.9 - (wave < 16) * 1.5 - (s.wide < 0.33) * 0.5 + (s.fine - 0.5) * 0.7
    if thatch: # straw: it slides in long soft waves
        drift = s.soft * 0.8 + np.roll(s.wide, 5, 0) * 0.9 + (np.sin((np.mgrid[0:s.solid.shape[0], 0:s.solid.shape[1]][0] + s.wide * 14) * 0.62) + 1) * 0.35
        tone = 2.9 + drift + (wave > ndimage.uniform_filter(s.light, 9) + 9) * 0.6
    tone = np.where(above < 3, 5, tone)
    s.lay(here & (below >= bare), tone)
    s.lay(here & (below >= bare) & (below < bare + 1), 1)
    s.lay(here & (below >= bare + 1) & (below < bare + 2), 3)


def trees(s, here, stalks=None):
    """White on top of every bough, green below it. Of bamboo only the leaves."""
    top = here & (run_above(here) < 2 + (s.soft > 0.55))
    bright = here & (s.light > ndimage.percentile_filter(np.where(here, s.light, 0), 72, 15)) & (s.light > 48)
    if stalks is not None:
        bright &= ~stalks
        top &= ~stalks | (s.fine > 0.45)
    s.lay((bright & (s.fine > 0.2)) | (top & (s.light > 42) & (s.fine > 0.35)), np.where(s.light > 88, 4.6, np.where(s.light > 62, 3.7, 2.6)))


def field(s, where):
    """It fills the furrows, and lies on the leaves. What looks out is green."""
    leaves = s.green & where
    dark = where & ~s.green & ~s.warm & (s.light < 40)
    s.lay(dark, 1 + s.soft * 1.5 + (run_above(dark) > 1) * 0.6)
    top = leaves & (run_above(leaves) < 2 + (s.soft > 0.5)) & (s.fine > 0.18)
    s.lay(top, 4 + (s.light > 70))


def way(s, walk, where):
    """Trodden in the middle. Towards the edges there is more and more, and it stays in the joints."""
    far = ndimage.distance_transform_edt(walk)
    here = where & ~s.green & ~s.glows
    joint = here & (s.light < ndimage.uniform_filter(s.light, 7) - 12) & (s.light < 92)
    edge = np.clip(1 - far / np.where(s.warm & (s.rgb[..., 1] < 130), min(11, s.reach), s.reach), 0, 1) # a path is narrow
    amount = edge * 0.95 + (s.soft - 0.5) * 0.75 + (s.wide - 0.5) * 0.5
    deep = here & (amount > 0.5)
    s.lay(joint & (s.fine + edge * 0.5 > 0.36) & ~s.warm, 2.2 + edge * 1.6)
    s.lay(deep, 3.1 + np.clip(amount - 0.5, 0, 0.6) * 3.4 + (s.fine - 0.5) * 0.5)
    s.lay(deep & ~np.roll(deep, -1, 0), 1.8)


def steps(s, x0, y0, x1, y1, side, every):
    """Stairs and planks: it lies at both ends of each, and in the middle feet have taken it away."""
    for y in range(y0, y1):
        for x in range(x0, x1):
            far = min(x - x0, x1 - 1 - x)
            lip = (y - y0) % every
            if far < side + (s.soft[y, x] - 0.5) * 5 and lip != every - 1:
                s.tone[y, x] = 5 if lip == 0 else 4 if lip < every - 2 else 3
            elif lip == 0 and s.fine[y, x] > 0.42 and not s.glows[y, x]:
                s.tone[y, x] = 4


def mat(s, x0, y0, x1, y1, deep):
    """It's kept clear in the middle, and at the edges it comes in."""
    rows, columns = np.mgrid[0:s.tone.shape[0], 0:s.tone.shape[1]]
    far = np.minimum(np.minimum(columns - x0, x1 - 1 - columns), np.minimum(rows - y0, y1 - 1 - rows))
    reach = deep * (0.35 + s.soft * 0.9 + (s.wide - 0.5) * 0.9)
    here = (far >= 0) & (far < reach)
    s.lay(here, np.where(far > reach - 1.3, 3, 4.2 + s.fine * 0.9))


def close(s, where):
    """No single dark cells in the white."""
    for _ in range(2):
        white = ndimage.uniform_filter((s.tone >= 0).astype(float), 3)
        hole = where & (s.tone < 0) & (white > 0.52) & ~s.green & ~s.glows
        s.lay(hole, 3)


def ledge(s, x0, x1, y, rows):
    """A rim one sees from the front: a cushion with a lower edge that isn't straight."""
    for x in range(x0, x1):
        deep = rows + int(round((s.soft[y, x] - 0.5) * 2.2))
        for row in range(max(1, deep)):
            if 0 <= y + row < s.tone.shape[0] and s.rgb[y + row, x, 1] < 190:
                s.tone[y + row, x] = 5 if row == 0 else 2 if row == deep - 1 and deep > 1 else 4


def bed(s, x0, y0, x1, y1):
    """Loose soil: nearly all of it is white, a few clods look out, and its side stays dark."""
    for y in range(y0, y1 - 2):
        for x in range(x0 + 1, x1 - 1):
            if y < y0 + 2:
                s.tone[y, x] = 5
            elif y < y1 - 5 and (s.soft[y, x] + s.fine[y, x] * 0.5 > 0.42 or y < y0 + 4):
                s.tone[y, x] = int(np.clip(round(3.1 + s.soft[y, x] * 1.8 - (s.fine[y, x] < 0.3)), 2, 5))
            elif y >= y1 - 5:
                s.tone[y, x] = -1 if s.soft[y, x] < 0.62 or y > y1 - 4 else 2


def melt(s, x, y, wide, tall):
    """Around a fire the ground is bare, and wet where the white ends."""
    rows, columns = np.mgrid[0:s.tone.shape[0], 0:s.tone.shape[1]]
    far = ((columns - x) / wide) ** 2 + ((rows - y) / tall) ** 2 + (s.soft - 0.5) * 0.5
    s.tone[far < 1] = -1
    s.tone[(far >= 1) & (far < 1.18) & (s.tone > 2)] = 2


def fruit(s, x0, y0, x1, y1):
    """A persimmon that hangs there in the winter has a white hat."""
    red, green, blue = (s.rgb[y0:y1, x0:x1, i] for i in range(3))
    ripe = s.solid[y0:y1, x0:x1] & (red > 130) & (red > blue + 90)
    names, many = ndimage.label(ripe)
    for i, (rows, columns) in enumerate(ndimage.find_objects(names), 1):
        if rows.stop - rows.start < 4 or columns.stop - columns.start < 4:
            continue
        for x in range(columns.start, columns.stop):
            tops = np.nonzero(names[:, x] == i)[0]
            if len(tops) and tops[0] < rows.start + 3:
                s.tone[y0 + tops[0] - 1, x0 + x] = 5
                s.tone[y0 + tops[0], x0 + x] = 4


def cap(s, x0, y0, x1, y1, deep, highest=False, cold=False):
    """Snow on what stands free: on everything that looks up, unless it's too steep."""
    part = s.solid[y0:y1, x0:x1]
    for x in range(x1 - x0):
        for y in range(y1 - y0):
            if not part[y, x] or (y and part[y - 1, x]):
                continue
            beside = [next((d for d in range(-3, 4) if 0 <= x + side < x1 - x0 and 0 <= y + d < y1 - y0 and part[y + d, x + side]), None) for side in (-1, 1)]
            if beside == [None, None]:
                continue
            if not cold and s.glows[max(0, y0 + y - 2):y0 + y + 3, max(0, x0 + x - 5):x0 + x + 6].any():
                continue # the shine around a lantern
            under = run = 0
            while y + run < y1 - y0 and part[y + run, x]:
                run += 1
            under = min(run - 1, deep + (s.soft[y0 + y, x0 + x] > 0.55))
            if highest and part[:y, x].any():
                continue
            for row in range(max(1, under)):
                at = (y0 + y + row, x0 + x)
                if s.glows[at] and not cold:
                    break
                s.tone[at] = 5 if row == 0 else 2 if row == under - 1 and under > 1 else 4


def read_place(name):
    text = (PLACES / name / "places.js").read_text(encoding="utf-8")
    cut = {key: [int(v) for v in numbers.split(",")] for key, numbers in re.findall(r"(\w+): \{ cut: \[([\d, ]+)\]", text)}
    waters = re.search(r"waters?: (\[.*\]),", text)
    boxes = json.loads(waters.group(1)) if waters else []
    wet = re.search(r"water_colors: (\[.*\]),", text)
    return cut, boxes if boxes and isinstance(boxes[0], list) else [boxes] if boxes else [], json.loads(wet.group(1)) if wet else []


def pieces(folder, told):
    """The grove grows out of single pieces, so they get it, and grow.js puts it together the same way."""
    s = Snow(np.array(Image.open(folder / "pieces.png").convert("RGBA")), 5)
    stalks = np.zeros(s.solid.shape, bool)
    for area in told["stalks"]:
        stalks |= box(s.solid.shape, *area)
    trees(s, s.green & s.solid, stalks)
    for x0, y0, x1, y1 in told["bare"]:
        s.tone[y0:y1, x0:x1] = -1
    Image.fromarray(s.picture()).save(folder / "pieces_snow.png", optimize=True)


def main(name):
    told = json.loads((HERE / "snow.json").read_text(encoding="utf-8"))[name]
    folder = PLACES / name
    if told.get("pieces"):
        pieces(folder, told)
        return
    ground = Snow(np.array(Image.open(folder / "ground.png").convert("RGBA")), 7)
    shape = ground.solid.shape
    walk = np.array(Image.open(folder / "walk.png").convert("RGBA"))[..., 3] > 0
    cuts, waters, wet = read_place(name)
    fields, dry, more = np.zeros(shape, bool), np.zeros(shape, bool), np.zeros(shape, bool)
    for area in told.get("walls", []):
        dry |= box(shape, *area)
    for area in told.get("terraces", []):
        more |= box(shape, *area)
    walk |= more
    for area in told.get("fields", []):
        fields |= inside(shape, area) if isinstance(area[0], list) else box(shape, *area)
    trodden = ndimage.binary_dilation(walk, iterations=told.get("beside", 9)) & ~dry
    paved = trodden & (~fields | (ground.warm & (ground.light > 60)))
    roofs = np.zeros(shape, bool)
    for points in told.get("roofs", []):
        roofs |= inside(shape, points)
    stalks = np.zeros(shape, bool)
    for area in told.get("bamboo", []):
        stalks |= box(shape, *area)
    ground.reach = told.get("reach", 15)
    trees(ground, ground.green & ~fields & ~roofs & ~dry, stalks)
    field(ground, fields & ~paved & ~roofs & ~dry)
    way(ground, walk, paved & ~roofs)
    for points in told.get("roofs", []):
        roof(ground, points, told.get("thatch", False))
    for x0, y0, x1, y1 in told.get("awnings", []):
        for x in range(x0, x1):
            deep = int((y1 - y0) * 0.5 + (ground.soft[y0, x] - 0.5) * 9)
            for row in range(deep):
                ground.tone[y0 + row, x] = 1 if row == deep - 1 else 3 if row == deep - 2 else 5 if row < 3 else 4
    close(ground, (paved | fields) & ~dry & ~roofs)
    for area in told.get("mats", []):
        mat(ground, *area)
    rows, columns = np.mgrid[0:shape[0], 0:shape[1]]
    for x, y, wide, tall in told.get("rocks", []):
        # Round, and where somebody sits on it there's none.
        top = ((columns - x) / wide) ** 2 + ((rows - y) / tall) ** 2 + (ground.soft - 0.5) * 0.3 < 1
        seat = ((columns - x + 1) / (wide * 0.72)) ** 2 + ((rows - y - tall * 0.3) / (tall * 0.72)) ** 2 < 1
        ground.lay(top & ~seat, 4.3 + ground.fine * 0.8)
        ground.lay(top & ~seat & np.roll(seat, -1, 0), 3)
    for area in told.get("shaded", []): # so that what stands in front of it can be seen
        here = box(shape, *area) & ground.green & (ground.tone > 2)
        ground.tone[here] -= 2
    for area in told.get("beds", []):
        bed(ground, *area)
    for line in told.get("steps", []):
        ground.tone[line[1]:line[3], line[0]:line[2]] = -1
        steps(ground, *line)
    for line in told.get("ledges", []):
        ledge(ground, *line)
    for area in told.get("melted", []):
        melt(ground, *area)
    for color in wet: # water by its color, as paddies.js finds it
        ground.tone[(ground.rgb == [int(color[i:i + 2], 16) for i in (1, 3, 5)]).all(2)] = -1
    for x0, y0, x1, y1 in told.get("bare", []):
        ground.tone[y0:y1, x0:x1] = -1
    for x0, y0, x1, y1 in waters:
        ground.tone[y0 + 1:y1, x0:x1 + 1] = np.where(walk[y0 + 1:y1, x0:x1 + 1], ground.tone[y0 + 1:y1, x0:x1 + 1], -1)
    Image.fromarray(ground.picture()).save(folder / "snow.png", optimize=True)

    things = Snow(np.array(Image.open(folder / "things.png").convert("RGBA")), 11)
    for thing, (x, y, wide, tall) in cuts.items():
        if thing in told.get("dry", []) or re.match("seller_|sitter|.*cat$|train|curtain|.*_inside$|fuse|.*screen|light_|farmer_|crow_|dog_|mole_|frog|stove|.*_up$", thing):
            continue
        if thing in told.get("rims", {}):
            for x0, x1, top, rows in told["rims"][thing]:
                ledge(things, x + x0, x + x1, y + top, rows)
            continue
        if thing in told.get("crowns", []):
            trees(things, box(things.solid.shape, x, y, x + wide, y + tall) & things.solid, things.solid if "bamboo" in thing else None)
        cap(things, x, y, x + wide, y + tall, told.get("deep", {}).get(thing, 2), thing in told.get("roofed", []), thing in told.get("cold", []))
        if thing in told.get("fruit", []):
            fruit(things, x, y, x + wide, y + tall)
    Image.fromarray(things.picture()).save(folder / "things_snow.png", optimize=True)
    print(name, f"{(ground.tone >= 0).mean():.0%} white")


if __name__ == "__main__":
    for each in sys.argv[1:] or json.loads((HERE / "snow.json").read_text(encoding="utf-8")):
        main(each)
