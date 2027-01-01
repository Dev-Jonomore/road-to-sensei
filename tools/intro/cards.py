"""Makes the intro's cards for Discord out of the pictures in src/intro/. Run it again after changing one.

    pip install pillow
    python tools/intro/cards.py

They're four times as big, because Discord doesn't enlarge small pictures. Shot 1 becomes a GIF in which the
lights go out.
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SHOTS, CARDS = ROOT / "src" / "intro", ROOT / "public" / "art" / "intro"
SCALE = 4


def enlarged(name):
    picture = Image.open(SHOTS / name).convert("RGB")
    picture = picture.resize((picture.width * SCALE, picture.height * SCALE), Image.NEAREST)
    few = len(picture.getcolors(1 << 20)) <= 256
    return picture.quantize(256, dither=Image.Dither.NONE) if few else picture


def main():
    CARDS.mkdir(parents=True, exist_ok=True)
    lights = [enlarged(f"1-{i}.png").convert("RGB") for i in range(7)]
    # One palette for all of them, or the colors would jump.
    strip = Image.new("RGB", (lights[0].width, lights[0].height * 2))
    strip.paste(lights[0], (0, 0))
    strip.paste(lights[-1], (0, lights[0].height))
    palette = strip.quantize(255, kmeans=1, dither=Image.Dither.NONE)
    film = [picture.quantize(palette=palette, dither=Image.Dither.NONE) for picture in lights]
    film[0].save(CARDS / "1.gif", save_all=True, append_images=film[1:], duration=[2400] + [400] * 5 + [4000], loop=0, optimize=True, disposal=1)
    for number, name in enumerate(["2.png", "3.png", "4.png", "5.png", "6.png", "7.png", "sign.png"], 2):
        enlarged(name).save(CARDS / f"{number}.png", optimize=True)


if __name__ == "__main__":
    main()
