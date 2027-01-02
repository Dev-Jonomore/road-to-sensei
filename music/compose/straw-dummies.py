"""Straw Dummies: martial arts. 125 BPM, 80 bars, a broken beat with a sense of humour.

Scale: in, or miyako-bushi, on A (A Bb D E F) like the other two, so they can follow each other on the beat.

Training, seen from the side. The taishogoto shows off for three bars, and in the fourth everybody
counts: one, two, three, thump. The thump is the dummy.

The shared motif is A E D F E. It's on top of the first five of those counting bars, one note each: bars
12, 16, 20, 24 and 28.

In the middle (bars 41 to 52) somebody has to put the dummies back up. The woodblock is the wood they're
made of.
"""
from score import Song

song = Song("straw-dummies", "Straw Dummies", bars=80, beat_us=480_000, swing=0.56, seed=24)
song.section(1, "bow")
song.section(9, "first dummy")
song.section(25, "second dummy")
song.section(41, "putting them back up")
song.section(53, "third dummy")
song.section(69, "straw everywhere")
song.section(77, "bow again")

taisho = song.part("taishogoto", program=106, late_ms=4, loose_ms=5, uneven=5, hold=0.62)
answer = song.part("taishogoto 2", program=106, late_ms=7, loose_ms=6, uneven=5, arch=5, hold=0.7)
koto = song.part("koto", program=107, late_ms=9, loose_ms=10, uneven=3, arch=9)
pad = song.part("pad", program=89, loose_ms=10, uneven=2, hold=1.0)
reese = song.part("reese", program=39, loose_ms=0, uneven=0, hold=0.99)
bass = song.part("bass", program=38, late_ms=4, loose_ms=3, uneven=4, hold=0.8)
kick = song.part("kick", channel=9, loose_ms=2, uneven=2)
snare = song.part("snare", channel=9, late_ms=6, loose_ms=3, uneven=4)
hats = song.part("hats", channel=9, late_ms=1, loose_ms=4, uneven=6)
shaker = song.part("shaker", channel=9, late_ms=3, loose_ms=4, uneven=5)
shime = song.part("shime", channel=9, loose_ms=4, uneven=6)
clappers = song.part("clappers", channel=9, loose_ms=4, uneven=4)
block = song.part("woodblock", channel=9, late_ms=3, loose_ms=6, uneven=7)
taiko = song.part("taiko", program=116, late_ms=4, loose_ms=6, uneven=6)
dagu = song.part("dagu", program=116, late_ms=4, loose_ms=6, uneven=5)
city = song.part("city", program=122)
riser = song.part("riser", program=119, loose_ms=0, uneven=0)

KICK, SNARE, HAT, OPEN, SHAKE_DOWN, SHAKE_UP, SHIME, STICKS, WOOD = 36, 38, 42, 46, 70, 82, 60, 75, 76
DON, KA = 50, 62                # taiko: skin and rim
CENTER, EDGE, RIM = 43, 45, 57  # dagu

# ------------------------------------------------- showing off

SHOW = {
    "a": "A4!:.25 r:.25 A4:.25 Bb4:.25 A4:.5 E4:.5 r:.25 E4:.25 F4:.25 E4:.25 D4:.5 r:.5",
    "b": "A3!:.25 r:.25 D4:.25 E4:.25 F4:.5 E4:.5 r:.25 D4:.25 E4:.25 F4:.25 A4:.5 r:.5",
    "c": "A4!:.25 r:.25 A4:.25 Bb4:.25 D5:.5 A4:.5 r:.25 Bb4:.25 A4:.25 F4:.25 E4:.5 r:.5",
    "d": "D4!:.25 r:.25 E4:.25 F4:.25 A4:.5 F4:.5 r:.25 E4:.25 D4:.25 Bb3:.25 A3:.5 r:.5",
    "rest": "r:4",
}


def show(bar, names, vel=78):
    taisho.line(bar, " | ".join(SHOW[n] for n in names.split()), vel)


def count(bar, top, vel=86, low="A3+E4"):
    """One, two, three. The fourth beat belongs to the dummy."""
    taisho.line(bar, f"{low}+{top}!:.25 r:.75 {low}+{top}:.25 r:.75 {low}+{top}!:.25 r:1.75", vel)


show(9, "a b c", 74)
count(12, "A4")
show(13, "a b d", 76)
count(16, "E5", low="E4+A4")
show(17, "a b c", 78)
count(20, "D5", low="D4+A4")
show(21, "a c d", 78)
count(24, "F5", low="D4+A4")
show(25, "a b c", 76)
count(28, "E5", low="E4+A4")
show(29, "a b d", 76)
count(32, "A4")
show(33, "c d c", 78)
count(36, "Bb4", low="D4+F4")
show(37, "a b d", 78)
count(40, "A4")
show(53, "a b c", 80)
count(56, "A4")
show(57, "a b d", 80)
count(60, "E5", low="E4+A4")
show(61, "c d c", 82)
count(64, "D5", low="D4+A4")
show(65, "a c d", 82)
count(68, "A4")
taisho.knob(74, [(9, 40), (17, 78), (25, 88), (41, 50), (53, 92), (61, 108), (69, 60), (81, 40)])

# ------------------------------------------------- the one who comments on everything

answer.line(25, """
    r:3.5 D5:.25 E5:.25                   | F5:.5 r:3 E5:.25 D5:.25
  | r:3.5 F5:.25 E5:.25                   | r:3.25 A4??:.75
  | r:3.5 D5:.25 F5:.25                   | E5:.5 r:3 D5:.25 Bb4:.25
  | r:3.5 A4:.25 Bb4:.25                  | r:3.25 E5??:.75
  | r:1.5 D5:.5 F5:.5 E5:1 r:.5           | r:1.5 A4:.5 D5:.5 Bb4:1 r:.5
  | r:1.5 D5:.5 F5:.5 E5:1 r:.5           | r:3.25 F5??:.75
  | r:3.5 D5:.25 E5:.25                   | F5:.5 r:3 E5:.25 D5:.25
  | r:1 E5*:3                             | r:3.25 A4??:.75
""", vel=66)
answer.line(53, """
    r:3.5 D5:.25 E5:.25                   | F5:.5 r:3 E5:.25 D5:.25
  | r:3.5 F5:.25 E5:.25                   | r:3.25 A4??:.75
  | r:3.5 D5:.25 F5:.25                   | E5:.5 r:3 D5:.25 Bb4:.25
  | r:3.5 A4:.25 Bb4:.25                  | r:3.25 E5??:.75
  | r:1.5 D5:.5 F5:.5 E5:1 r:.5           | r:1.5 A4:.5 D5:.5 Bb4:1 r:.5
  | r:1.5 D5:.5 F5:.5 E5:1 r:.5           | r:3.25 F5??:.75
  | r:.5 A4:.5 D5:.5 E5:.5 F5:1.5 r:.5    | r:.5 E5:.5 D5:.5 Bb4:.5 A4:1.5 r:.5
  | r:1 E5*:3                             | r:3.25 A4??:.75
""", vel=72)

# ------------------------------------------------- putting them back up: half as fast, and a bit sorry

koto.line(41, """
    r:2 A4:1 F4:1                         | E4:1.5 F4:.5 D4:2
  | r:2 D4:1 E4:1                         | F4:1 E4:.5 D4:.5 A3:2
  | r:2 A4:1 Bb4:1                        | A4:1.5 F4:.5 E4:2
  | D4:1 E4:.5 F4:.5 E4:2                 | r:4
  | r:2 D5:1 A4:1                         | Bb4:1 A4:.5 F4:.5 E4:2
  | D4~:2 r:2                             | A3+D4+E4:3 r:1
""", vel=82)
block.grid(41, {WOOD: "x... .... ..o. .... .... x..o .... ...."}, bars=10, vel=-6)
block.grid(51, {WOOD: "x... x... x.x. x.x. xoxo xoxo xxxx ...."}, vel=-14)

# ------------------------------------------------- chords and bass


def chord(bar, bars, names, vel):
    for voice, k in enumerate(names.split("+")):
        pad.hit(bar, 1, k, vel - 3 * abs(voice - 1), beats=4 * bars)


for i, (bars, names) in enumerate(((2, "D3+F3+A3+E4"), (2, "D3+F3+Bb3+D4"), (2, "F3+A3+D4+E4"), (2, "E3+A3+D4+E4"),
                                   (2, "D3+F3+Bb3+D4"), (2, "E3+A3+D4+E4"))):
    chord(41 + 2 * i, bars, names, 84)
for bar in (33, 61):
    for i, names in enumerate(("F3+A3+D4+E4", "E3+Bb3+D4+E4")):
        chord(bar + i, 1, names, 64)
    chord(bar + 2, 1, "D3+A3+D4+F4", 64)

WALK = "{0}!:.5 r:.25 {0}?:.25 r:.5 {1}:.25 {0}?:.25 r:.5 {2}:.5 {0}:.5 r:.5"
NOTES = {"A": ("A1", "E2", "Bb1"), "F": ("F2", "A2", "E2"), "D": ("D2", "A2", "E2"), "E": ("E2", "Bb2", "F2"), "Bb": ("Bb1", "F2", "A1")}
STOP = "A1!:.25 r:.75 A1:.25 r:.75 {0}!:.25 r:1.75"


def walk(bar, roots, vel=92):
    for i, root in enumerate(roots.split()):
        text = STOP.format("A1") if root == "stop" else STOP.format("D2") if root == "stop D" else WALK.format(*NOTES[root])
        bass.line(bar + i, text, vel)


bass.line(1, "A1:.5 r:3.5 | r:4 | A1:.5 r:3.5 | r:3 Bb1?:.5 A1:.5", vel=84)
bass.line(5, "A1:.5 r:2.5 E2?:.25 A1?:.25 r:.5 | r:4 | A1:.5 r:2.5 E2?:.25 A1?:.25 r:.5 | r:2.5 F2:.5 E2:.5 Bb1:.5", vel=86)
for bar in (9, 13, 17, 21):
    walk(bar, "A A A stop", 90)
walk(25, "A A F stop A A D stop F E D stop A A Bb stop", 93)
walk(53, "A A F stop A A D stop F E D stop A Bb A stop", 96)
bass.line(41, "D2:3.5 r:.5 | D2:3.5 r:.5 | Bb1:3.5 r:.5 | Bb1:3.5 r:.5 | F2:3.5 r:.5 | F2:3.5 r:.5 | A1:3.5 r:.5 | A1:3.5 r:.5 | Bb1:3.5 r:.5 | Bb1:3.5 r:.5 | A1:3.5 r:.5 | r:4", vel=76)
bass.line(69, "A1!:.25 r:3.75 | A1:.25 r:3.75 | A1!:.25 r:3.75 | r:4 | A1!:.25 r:3.75 | A1:.25 r:3.75 | A1!:.25 r:3.75 | r:3 Bb1:.5 A1:.5", vel=90)
bass.line(77, "A1:.5 r:2.5 E2?:.25 A1?:.25 r:.5 | r:4 | A1:.5 r:2.5 E2?:.25 A1?:.25 r:.5 | r:4", vel=84)

reese.line(25, "A1:8 F2:4 A1:3 r:1 A1:8 D2:4 A1:3 r:1 F2:4 E2:4 D2:4 A1:3 r:1 A1:8 Bb1:4 A1:3 r:1", vel=90)
reese.line(53, "A1:8 F2:4 A1:3 r:1 A1:8 D2:4 A1:3 r:1 F2:4 E2:4 D2:4 A1:3 r:1 A1:4 Bb1:4 A1:4 A1:3 r:1", vel=96)
reese.line(49, "A1:12 r:4", vel=84)
reese.knob(74, [(25, 24), (33, 52), (41, 10), (49, 10), (52, 84), (53, 48), (61, 78), (69, 20), (81, 20)])

# ------------------------------------------------- the broken beat


def beat(bar, soft=0, hat="ogog ogoo ogog oggo", rolls=True):
    """Three bars of it, and then everybody counts."""
    kick.grid(bar, {KICK: "x..x ..x. ..x. .... x... ..x. .xx. .... x..x ..x. ..x. ...."}, vel=soft)
    snare.grid(bar, {SNARE: ".... x... .... x..g .... x..g .g.. x... .... x... .... x.gg"}, vel=soft - 6)
    hats.grid(bar, {HAT: hat}, bars=3, vel=soft - 2)
    kick.grid(bar + 3, {KICK: "x... x... x... ...."}, vel=soft)
    clappers.grid(bar + 3, {STICKS: "x... x... x... ...."}, vel=soft - 2)
    dagu.grid(bar + 3, {CENTER: ".... .... .... X..."}, vel=soft + 4)
    taiko.grid(bar + 3, {DON: ".... .... .... x..."}, vel=soft)
    if rolls:
        shime.grid(bar + 3, {SHIME: ".... .... .... ..gg"}, vel=soft)


kick.grid(1, {KICK: "x..x ..x. ..x. .... x... ..x. .xx. ...."}, bars=8, vel=-4)
snare.grid(1, {SNARE: ".... g... .... g..."}, bars=4, vel=-4)
snare.grid(5, {SNARE: ".... o... .... o..g .... o..g .g.. o..."}, bars=3, vel=-2)
snare.grid(8, {SNARE: ".... x... ..g. xogg"}, vel=-8)
hats.grid(1, {HAT: "g.g. g.gg g.g. ggg."}, bars=8, vel=-2)
shime.grid(3, {SHIME: "..g. ..g. ..gg ..g."}, bars=6, vel=-2)
clappers.grid(4, {STICKS: ".... .... .... x..."}, vel=-8)
clappers.grid(8, {STICKS: ".... .... .... x.x."}, vel=-4)

for bar in (9, 13):
    beat(bar, -3)
for bar in (17, 21, 25, 29, 33, 37):
    beat(bar)
for bar in (53, 57, 61, 65):
    beat(bar, 3, hat="oggg oggo oggg ogoo")
for bar in (9, 13, 17, 21, 25, 29, 33, 37, 53, 57, 61, 65):
    shaker.grid(bar, {SHAKE_DOWN: "g.g. g.g. g.g. g.g.", SHAKE_UP: ".g.g .g.g .g.g .g.g"}, bars=3, vel=-4 if bar < 53 else 0)
    shime.grid(bar, {SHIME: "..g. ...g ..g. .g.. ..g. ...g ..g. .gg. ..g. ...g ..g. .gog"}, vel=-2 if bar < 53 else 3)
for bar in (26, 30, 34, 38, 54, 58, 62, 66):
    hats.grid(bar, {OPEN: ".... .... .... ..o."}, vel=-4)
    dagu.grid(bar, {EDGE: ".... ..o. .... .... .... .... ..o. ...."}, vel=-8)
for bar in (53, 57, 61, 65):
    taiko.grid(bar, {DON: ".... .... .... ..o. .... .... .... .o.. .... .... ..o. x.x.", KA: "..o. .... ..o. .... ..o. .... .... .... ..o. .... .... ...."}, vel=-4)

kick.grid(41, {KICK: "x... .... .... .... .... .... ..o. ...."}, bars=10, vel=-4)
snare.grid(41, {SNARE: ".... .... x... ...."}, bars=10, vel=-12)
hats.grid(41, {HAT: "o... g... o... g..."}, bars=10, vel=-4)
for i in range(40):  # bars 50 to 52: here we go again
    snare.hit(50, 3 + i * 0.25, SNARE, 24 + i * 1.5 + (6 if i % 4 == 0 else 0))

# ------------------------------------------------- straw everywhere: everyone counts at once, and nobody the same

kick.grid(69, {KICK: "x... .... .... .... x... .... .... .... x... .... .... .... x... x... x... ...."}, bars=8)
taiko.grid(69, {DON: "..x. x.x. .... .... .... ..x. x.x. .... x.x. x... ..x. x.x. .... .... .... x..."}, bars=8)
dagu.grid(69, {CENTER: ".... .... .... x... .... .... .... ..x. .... ..x. .... .... .... .... .... X...",
               EDGE: ".... .... o.o. .... o.o. .... .... .... .... .... .... .... .... .... .... ...."}, bars=8)
shime.grid(69, {SHIME: "g.g. g.g. ..gg .... g.g. .... gogo .... g.g. g.g. ..gg .gog .... .... .... ..gg"}, bars=8, vel=2)
clappers.grid(72, {STICKS: "x... x... x... .... .... .... .... .... .... .... .... .... .... .... .... .... x... x... x... ...."}, vel=0)
block.grid(69, {WOOD: ".o.. .... .o.. ..o. .... .o.. .... ..oo .o.. .... .o.. ...o .... .... .... .ooo"}, bars=8)
hats.grid(69, {HAT: "..g. ..g. ..g. ..g."}, bars=8)
snare.grid(76, {SNARE: ".... .... .... .ogx"}, vel=-8)

kick.grid(77, {KICK: "x..x ..x. ..x. .... x... ..x. .xx. ...."}, bars=4, vel=-4)
snare.grid(77, {SNARE: ".... g... .... g..."}, bars=4, vel=-4)
hats.grid(77, {HAT: "g.g. g.gg g.g. ggg."}, bars=4, vel=-2)
shime.grid(77, {SHIME: "..g. ..g. ..gg ..g."}, bars=3, vel=-4)
clappers.grid(80, {STICKS: ".... .... .... x.x."}, vel=-8)

# ------------------------------------------------- around the dojo

city.bed("C4", 20, 32)
city.knob(11, [(1, 92), (17, 66), (40, 68), (43, 104), (50, 104), (53, 62), (69, 76), (81, 92)])
riser.hit(50, 1.18, 60, 84, beats=11.0)

song.save()
