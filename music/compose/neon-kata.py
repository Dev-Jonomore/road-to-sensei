"""Neon Kata: martial arts. 125 BPM, 80 bars, techno with taiko.

Scale: in, also called miyako-bushi, on A (A Bb D E F). Its half step above home (Bb to A) is the
same dark step that techno basslines lean on, so the old scale and the new genre meet in one note.
The kick drum rings at A as well.

Bars 57 to 64 move the scale up a fourth, to D (D Eb G A Bb), as a koto player would by sliding
two bridges. That is the scale of Midnight Oil.

The shared motif is hidden twice: its five notes A E D F E are the accents of the taishogoto
ostinato (every third sixteenth), and from bar 49 the bass plays them once, over eight bars.
In bar 57 the ostinato lands on the very notes the koto plays in Midnight Oil: D A G Bb A.
"""
from score import Song, key

song = Song("neon-kata", "Neon Kata", bars=80, beat_us=480_000, swing=0.53, seed=22)
song.section(1, "gate")
song.section(9, "stance")
song.section(17, "answer")
song.section(25, "first form")
song.section(33, "rain")
song.section(45, "door")
song.section(49, "second form")
song.section(57, "shadow")
song.section(65, "drums")
song.section(73, "bow")

taisho = song.part("taishogoto", program=106, late_ms=3, loose_ms=4, uneven=5, hold=0.7)
answer = song.part("taishogoto 2", program=106, late_ms=6, loose_ms=5, uneven=5, arch=6, hold=0.75)
koto = song.part("koto", program=107, late_ms=8, loose_ms=10, uneven=3, arch=9)
pad = song.part("pad", program=89, loose_ms=10, uneven=2, hold=1.0)
reese = song.part("reese", program=39, loose_ms=0, uneven=0, hold=0.99)
bass = song.part("bass", program=38, late_ms=1, loose_ms=2, uneven=3)
kick = song.part("kick", channel=9, loose_ms=0, uneven=1)
clap = song.part("clap", channel=9, late_ms=7, loose_ms=3, uneven=3)
hats = song.part("hats", channel=9, loose_ms=3, uneven=5)
shaker = song.part("shaker", channel=9, late_ms=3, loose_ms=4, uneven=5)
shime = song.part("shime", channel=9, loose_ms=4, uneven=6)
clappers = song.part("clappers", channel=9, loose_ms=5, uneven=4)
taiko = song.part("taiko", program=116, late_ms=4, loose_ms=6, uneven=6)
dagu = song.part("dagu", program=116, late_ms=6, loose_ms=7, uneven=5)
rain = song.part("rain", program=122)
city = song.part("city", program=122)
riser = song.part("riser", program=119, loose_ms=0, uneven=0)

KICK, CLAP, HAT, OPEN, SHAKE_DOWN, SHAKE_UP, SHIME, STICKS = 36, 39, 42, 46, 70, 82, 60, 75
DON, KA = 50, 62                # taiko: skin and rim
CENTER, EDGE, RIM = 43, 45, 57  # dagu

# ------------------------------------------------- the ostinato
# Accents 3 + 3 + 3 + 3 + 4 against the straight kick. The soft A in between is the gallop.

ASK = "A3!:.5 A3??:.25 E4:.5 A3??:.25 D4:.5 A3??:.25 F4!:.5 A3??:.25 E4:.5 A3??:.5"
REPLY = "A3!:.5 A3??:.25 E4:.5 A3??:.25 D4:.5 A3??:.25 Bb3!:.5 A3??:.25 A3:.5 A3??:.5"
CLIMB = "A3!:.5 A3??:.25 E4:.5 A3??:.25 D4:.5 A3??:.25 F4:.5 E4:.25 D4:.25 E4:.25 F4:.25 A4!:.25"
SPARSE = "A3!:.75 E4:.75 D4:.75 F4!:.75 E4:1"
UP = "D4!:.5 D4??:.25 A4:.5 D4??:.25 G4:.5 D4??:.25 Bb4!:.5 D4??:.25 A4:.5 D4??:.5"


def ostinato(bar, *measures, vel=78):
    taisho.line(bar, " | ".join(measures), vel)


ostinato(9, SPARSE, SPARSE, SPARSE, REPLY, ASK, REPLY, ASK, REPLY, vel=74)
ostinato(17, ASK, "r:4", REPLY, "r:4", ASK, REPLY, ASK, CLIMB)  # leaves every other bar to the taiko
ostinato(25, ASK, REPLY, ASK, REPLY, ASK, REPLY, ASK, REPLY, vel=80)
ostinato(49, ASK, REPLY, ASK, CLIMB, SPARSE, SPARSE, SPARSE, CLIMB, vel=75)  # steps back, the bass has the motif
ostinato(57, UP, "r:4", UP, "r:4", UP, "r:4", UP, "D4!:.5 D4??:.25 A4:.5 D4??:.25 G4:.5 D4??:.25 Eb4!:.5 D4??:.25 D4:.5 D4??:.5", vel=80)
ostinato(73, ASK, REPLY, ASK, REPLY, SPARSE, SPARSE, SPARSE, "A3:.75 E4:.75 D4:2.5", vel=74)
taisho.knob(74, [(9, 20), (17, 78), (25, 96), (33, 60), (49, 92), (57, 104), (65, 90), (73, 84), (81, 12)])

# A second player, higher and on the other side.
answer.line(25, """
    r:1 D5:.5 A4:.75 F4:.75 A4:1          | r:2.5 E4:.25 F4:.25 A4:1
  | r:1 F4:.5 A4:.75 D5:.75 A4:1          | r:4
  | r:1 D5:.5 Bb4:.75 F4:.75 Bb4:1        | r:2.5 F4:.25 Bb4:.25 D5:1
  | r:1 E4:.5 A4:.75 Bb4!:.75 A4:1        | r:4
""", vel=66)
answer.line(57, """
    r:4     | r:.5 D5:.5 A4:.75 G4:.75 A4:.5 D5:1
  | r:4     | r:.5 D5:.5 A4:.75 Bb4:.75 A4:.5 G4:1
  | r:4     | r:.5 Eb5:.5 D5:.75 Bb4:.75 A4:.5 G4:1
  | r:2.5 D4:.25 G4:.25 A4:1              | r:2.5 Bb4*:1.5
""", vel=76)

# ------------------------------------------------- rain: half as fast, a koto alone with the city

koto.line(33, """
    r:4                                   | r:2 E4:2
  | F4:1.5 E4:2.5                         | D4%:4
  | r:4                                   | r:2 A4:2
  | F4:1 E4~:1 D4:2                       | (D4)Bb3:1 A3:3
  | r:4                                   | r:2 D4:1 E4:1
  | F4:2 A4:2                             | Bb4:.5 A4%:3.5
""", vel=80)
taisho.line(47, "A3*:4 | A3+E4+A4!:1 r:3", vel=66)

# ------------------------------------------------- chords and bass


def chord(bar, bars, names, vel):
    for voice, k in enumerate(names.split("+")):
        pad.hit(bar, 1, k, vel - 3 * abs(voice - 1), beats=4 * bars)


# One chord, four basses: the same few notes mean something else over each of them.
for i, names in ((0, "F3+A3+D4+E4"), (2, "F3+A3+D4+E4"), (4, "F3+A3+D4+E4"), (6, "E3+A3+D4+E4")):
    chord(25 + i, 2, names, 68)
for i, names in ((0, "D3+G3+A3+D4"), (2, "D3+G3+A3+D4"), (4, "D3+G3+Bb3+D4"), (6, "D3+G3+A3+D4")):
    chord(57 + i, 2, names, 78)
for bar, names in ((33, "D3+F3+A3+E4"), (35, "F3+A3+D4"), (37, "F3+A3+D4+E4"), (39, "E3+A3+D4+E4"),
                   (41, "D3+F3+A3+E4"), (43, "D3+F3+Bb3+D4")):
    chord(bar, 2, names, 82)
chord(45, 3, "E3+Bb3+D4+A4", 80)

reese.line(17, "A1:14 Bb1:2 A1:12 F2:2 E2:2", vel=100)
reese.line(25, "D2:8 F2:8 Bb1:8 A1:6 Bb1:2", vel=100)
reese.line(45, "A1:15 r:1", vel=90)
reese.line(49, "A1:8 E2:8 D2:6 F2:2 E2:8", vel=100)   # the motif
reese.line(57, "D2:8 Bb1:8 Eb2:8 D2:6 A1:2", vel=100)
reese.line(65, "A1:16 r:8 A1:8", vel=96)
reese.line(73, "A1:16 A1:16", vel=96)
reese.knob(74, [(17, 18), (21, 48), (25, 62), (29, 84), (33, 40), (45, 10), (48.75, 92), (49, 80), (53, 106),
                (57, 74), (61, 100), (65, 36), (72, 58), (73, 60), (81, 0)])

OFF = "..x. ..x. ..x. ..x."
ROLL = "..x. ..x. ..xo ..xo"


def pulse(bar, bars, root, grid, vel=0):
    bass.grid(bar, {key(root): grid}, bars, vel, beats=0.42)


pulse(1, 7, "A1", OFF)
pulse(8, 1, "A1", "..x. ..x. ..x. ....")
pulse(9, 7, "A1", OFF + ROLL)
pulse(16, 1, "A1", "..x. ..x. ..x. ....")
bass.hit(16, 4.5, "Bb1", 92, 0.45)
pulse(17, 3, "A1", ROLL)
pulse(20, 1, "A1", "..x. ..x. .... ....")
bass.grid(20, {key("Bb1"): ".... .... ..xo ..x."}, beats=0.42)
pulse(21, 3, "A1", ROLL)
bass.grid(24, {key("F2"): "..x. ..x. .... ....", key("E2"): ".... .... ..x. ..x."}, beats=0.42)
for i, root in enumerate(("D2", "F2", "Bb1")):
    pulse(25 + 2 * i, 2, root, ROLL, vel=4 if root == "F2" else 0)
pulse(31, 1, "A1", ROLL)
bass.grid(32, {key("A1"): "..x. ..x. .... ....", key("Bb1"): ".... .... ..xo ..xo"}, beats=0.42)
for i, root in enumerate(("D2", "Bb1", "Eb2")):
    pulse(57 + 2 * i, 2, root, "..xo ..x. ..xo ..xo")
pulse(63, 1, "D2", "..xo ..x. ..xo ..xo")
bass.grid(64, {key("D2"): "..xo ..x. .... ....", key("A1"): ".... .... ..xo ..xo"}, beats=0.42)
bass.line(33, "D2:7.5 r:.5 Bb1:7.5 r:.5 F2:7.5 r:.5 A1:7.5 r:.5 D2:7.5 r:.5 Bb1:7.5 r:.5", vel=74)
for bar, bars, root in ((49, 2, "A1"), (51, 2, "E2"), (53, 1, "D2"), (55, 2, "E2")):
    pulse(bar, bars, root, ROLL)
bass.grid(54, {key("D2"): "..x. ..x. .... ....", key("F2"): ".... .... ..xo ..x."}, beats=0.42)
pulse(65, 4, "A1", OFF)
pulse(71, 2, "A1", OFF)
pulse(73, 4, "A1", OFF + ROLL)
pulse(77, 4, "A1", OFF, vel=-6)

# ------------------------------------------------- drums

FOUR = "x... x... x... x..."
kick.grid(1, {KICK: FOUR}, bars=15, steady=True)
kick.grid(16, {KICK: "x... x... x... ...."}, steady=True)
kick.grid(17, {KICK: FOUR}, bars=15, steady=True)
kick.grid(32, {KICK: "x... x... x..x ...."}, steady=True)
kick.grid(49, {KICK: FOUR}, bars=15, steady=True)
kick.grid(64, {KICK: "x... x... x... ..x."}, steady=True)
kick.grid(65, {KICK: FOUR}, bars=4, steady=True)
kick.grid(71, {KICK: FOUR}, bars=10, steady=True)

hats.grid(1, {HAT: "..o. ..o. ..o. ..o."}, bars=8, vel=-4)
hats.grid(9, {HAT: "g.og g.og g.og g.og"}, bars=8)
hats.grid(17, {HAT: "ogg. ogg. ogg. oggg", OPEN: "..o. ..o. ..o. ..o."}, bars=15, vel=-4)
hats.grid(49, {HAT: "ogg. ogg. oggg ogg.", OPEN: "..o. ..o. ..o. ..o."}, bars=16)
hats.grid(65, {HAT: "..o. ..o. ..o. ..o."}, bars=4)
hats.grid(71, {HAT: "g.og g.og g.og g.og"}, bars=6)
hats.grid(77, {HAT: "..o. ..o. ..o. ..o."}, bars=4, vel=-6)
shaker.grid(13, {SHAKE_DOWN: "g... g... g... g...", SHAKE_UP: "..g. ..g. ..g. ..g."}, bars=4)
shaker.grid(25, {SHAKE_DOWN: "o.g. o.g. o.g. o.g.", SHAKE_UP: ".g.g .g.g .g.g .g.g"}, bars=8, vel=-6)
shaker.grid(49, {SHAKE_DOWN: "o.g. o.g. o.g. o.g.", SHAKE_UP: ".g.g .g.g .g.g .g.g"}, bars=16, vel=-4)
clap.grid(21, {CLAP: ".... x... .... x..."}, bars=11, vel=-14)
clap.grid(49, {CLAP: ".... x... .... x..."}, bars=15, vel=-10)
clap.grid(64, {CLAP: ".... x... .... x..o"}, vel=-10)

shime.grid(5, {SHIME: ".... .... .... .... .... .... .... .g.o"}, bars=4)
shime.grid(9, {SHIME: ".... ...g .... ..g. .... ...g .... .gog"}, bars=8)
shime.grid(25, {SHIME: "...g ..g. ...g ..g. ...g ..g. ..gg .gog"}, bars=8)
shime.grid(49, {SHIME: "...g ..g. ...g ..g. ...g ..g. ..gg .gog"}, bars=16, vel=2)
for i, mark in enumerate("gggg gggg gogo gogo ogog oooo oxox".replace(" ", "")):   # bars 45 and 46 in eighths, then sixteenths
    beat = i * 0.5 if i < 16 else 8 + (i - 16) * 0.25
    shime.hit(45, 1 + beat, SHIME, {"g": 38, "o": 54, "x": 70}[mark] + i * 0.8)
for i in range(24):                                                                  # bar 48: thirty-seconds, up to the breath
    shime.hit(48, 1 + i * 0.125, SHIME, 50 + i * 1.6 - 8 * (i % 2), beats=0.1)

# The sticks that open a kabuki scene: slow, then faster and faster.
clappers.grid(12, {STICKS: ".... .... .... x..."}, vel=-6)
for bar, last in ((16, 4.0), (48, 4.0)):
    for i, before in enumerate((3.5, 2.5, 1.75, 1.2, 0.8, 0.5, 0.25, 0.0)):
        clappers.hit(bar, last - before, STICKS, 60 + 6 * i)
clappers.grid(17, {STICKS: "x... .... .... ...."}, vel=6)
clappers.grid(24, {STICKS: ".... .... .... x.x."}, vel=-4)
clappers.grid(28, {STICKS: ".... .... ..x. x..."}, vel=-6)
clappers.grid(49, {STICKS: "X... .... .... ...."})
clappers.grid(52, {STICKS: ".... .... ..x. x..."}, vel=-6)
clappers.grid(56, {STICKS: ".... .... ..x. x.x."}, vel=-4)
clappers.grid(60, {STICKS: ".... .... ..x. x..."}, vel=-6)

# Taiko and dagu answer the kick: it speaks for a bar, they reply in the next.
dagu.grid(4, {EDGE: ".... .... .... ..o."})
dagu.grid(8, {EDGE: ".... .... ..o. ....", CENTER: ".... .... .... x.o."})
dagu.grid(12, {EDGE: ".... .... .... ..o."})
taiko.grid(17, {DON: ".... .... .... .... ...o ..x. ..xo ..x."}, bars=4)
taiko.grid(21, {DON: "...o ..x. .... .... ...o ..x. ..xo ..x.", KA: ".... .... ..o. o... .... .... .... ...."}, bars=4)
taiko.grid(25, {DON: "...o ..x. .... .... ...o ..x. ..xo ..x.", KA: ".... .... ..o. o... .... .... .... ...."}, bars=6)
taiko.grid(31, {DON: "...o ..x. ..x. ..x. x.ox ..x. xoxo x..."})
dagu.grid(25, {CENTER: ".... .... .... ..x. .... .... .... ....", EDGE: ".... .... ..o. .... .... .... .... ...o"}, bars=8, vel=-4)
dagu.grid(41, {CENTER: "x..o .... .... .... .... .... .... ...."}, bars=4, vel=-8)
dagu.grid(45, {CENTER: "x..o .... x..o ...."}, bars=2, vel=-4)
dagu.grid(47, {CENTER: "x..o .... x..o ....", EDGE: ".... ..o. .... ..o."})
dagu.grid(48, {CENTER: "x..o x..o x.x. ...."})
taiko.grid(49, {DON: "...o ..x. ...o ..x. ...o ..x. ..xo ..x.", KA: ".... .... .... .... .... .... o... o..."}, bars=6)
taiko.grid(55, {DON: "...o ..x. ...o ..x. x.ox ..x. xoxo x..."})
taiko.grid(57, {DON: ".... .... .... .... ...o ..x. ..xo x.x.", KA: "..o. ...o ..o. .... .... .... .... ...."}, bars=6)
taiko.grid(63, {DON: "...o ..x. ..x. ..x. xoxo x.x. x.x. ...."})
dagu.grid(49, {CENTER: "x... .... .... .... .... .... .... ..x.", EDGE: ".... .... ..o. .... .... .... .... ...."}, bars=8, vel=-6)
dagu.grid(57, {CENTER: "x... .... .... ..x. .... .... .... ....", EDGE: ".... .... ..o. .... .... .... ..o. ...."}, bars=8, vel=-6)

# drums: the form performed alone. Twice the two big drums trade phrases, then the kick
# steps back and they strike together, then everyone rolls home.
taiko.grid(65, {DON: "x..o ..x. x.x. .... ...o x.ox ..x. ....", KA: ".... .... .... o.o. .... .... .... o.oo"})
dagu.grid(65, {CENTER: ".... .... .... ..x. .... .... .... x...", EDGE: ".... .... .... .... .... .... .... ..o."})
dagu.grid(67, {CENTER: "x.o. ..x. .... .... x.o. ..x. x.x. ....", EDGE: ".... .... .... .... .... .... .... xoxo"})
taiko.grid(67, {DON: ".... .... x.ox x.x. .... .... .... ....", KA: "..o. o... .... .... ..o. o... .... ...."})
taiko.grid(69, {DON: "X... ..X. ..X. .... X... ..X. X.X. X..."})
dagu.grid(69, {CENTER: "X... ..X. ..X. .... X... ..X. X.X. X..."}, vel=-6)
clappers.grid(69, {STICKS: ".... .... .... x.x. .... .... .... ..x."}, vel=-4)
shime.grid(69, {SHIME: ".... .... ...o gogo .... .... .... .ogo"})
taiko.grid(71, {DON: "..x. ..x. .xo. ..x. x.ox x.ox xoxo x..."})
dagu.grid(71, {CENTER: ".... .... .... .... .... .... .... ..x.", EDGE: ".... .... .... x... .... .... .... ...."})

taiko.grid(73, {DON: ".... .... .... .... ...o ..x. .... ....", KA: ".... .... .... .... .... .... ..o. o..."}, bars=4, vel=-10)
dagu.grid(76, {EDGE: ".... .... .... ..o."})
dagu.grid(80, {EDGE: ".... .... ..o. ....", CENTER: ".... .... .... x.o."})

# ------------------------------------------------- around the dojo

city.bed("C4", 20, 32)
city.knob(11, [(1, 96), (17, 70), (31, 72), (34, 118), (44, 118), (49, 70), (65, 76), (81, 96)])
rain.bed("C4", 12, 20, first=32, last=48)
rain.knob(11, [(1, 30), (32, 30), (35, 112), (44, 112), (48, 30), (81, 30)])
riser.hit(46, 1.18, 60, 100, beats=11.8)

# ------------------------------------------------- a real shamisen, on its lowest string
# Three recordings of the open string, cut into six strokes and tuned down to A (see shamisen.py). It stays low
# and close to home, which is how a Tsugaru shamisen plays anyway: hammer the open string, hook notes onto it.

shamisen = song.part("shamisen", program=106, late_ms=2, loose_ms=4, uneven=6, hold=0.97)
roll = song.part("shamisen roll", program=106, loose_ms=4, uneven=6, hold=0.97)
OPEN_STRING = key("A2")

TURN = "r:2.25 Bb2!:.75 A2:.5 A2?:.25 A2?:.25"
LOW_ASK = "A2!:.75 E3:.75 D3:.75 F3!:.75 E3:.5 A2?:.25 A2?:.25"    # the ostinato's accents, an octave down: the motif
LOW_REPLY = "A2!:.75 E3:.75 D3:.75 Bb2!:.75 A2:.5 A2?:.25 A2?:.25"

# stance: it only says that it's there
shamisen.line(9, "A2!:4 | r:4 | r:4 | r:2.25 Bb2!:.75 A2:1 | A2!:4 | r:4 | r:4 | r:2.25 Bb2!:.75 A2:1", vel=72)
# first form: answers at first, then walks along with the ostinato
shamisen.line(25, " | ".join(["A2!:4", TURN, "A2!:4", TURN, LOW_ASK, LOW_REPLY, LOW_ASK, "A2!:.75 E3:.75 D3:.75 F3!:.75 E3:.5 r:.5"]), vel=80)

# door: one string, faster and faster, and then the breath before the drop
roll.grid(45, {OPEN_STRING: "g... g... g... g... g.g. g.g. g.g. g.g. o.g. o.g. oggg oggg oggo oggo xoxo ...."}, vel=2)

# second form: it takes the lead, in gallops around the open string
GALLOP = "A2!:.25 A2?:.25 A2:.25 Bb2!:.5 A2:.25 A2?:.25 A2?:.25 "
shamisen.line(49, " | ".join([
    GALLOP + "D3!:.25 E3:.25 D3:.25 Bb2!:.5 A2:.25 A2?:.25 A2?:.25",
    GALLOP + "F3!:.5 E3:.5 r:.5 A2!:.25 A2:.25",
    GALLOP + "D3!:.25 E3:.25 D3:.25 Bb2!:.5 A2:.25 A2?:.25 A2?:.25",
    "E3!:.25 E3?:.25 E3:.25 F3!:.5 E3:.25 D3:.25 Bb2:.25 A2!:.5 A2?:.25 A2!:.5 A2:.25 A2?:.25 A2?:.25",
    GALLOP + "D3!:.25 E3:.25 D3:.25 Bb2!:.5 A2:.25 A2?:.25 A2?:.25",
    GALLOP + "F3!:.5 E3:.5 r:.5 A2!:.25 A2:.25",
    GALLOP + "D3!:.25 E3:.25 D3:.25 Bb2!:.5 A2:.25 A2?:.25 A2?:.25",
    "A2!:.25 A2:.25 Bb2:.25 D3!:.25 D3:.25 E3:.25 F3!:.25 F3:.25 E3!:.5 r:.5 A2!:.25 A2:.25 A2!:.5",
]), vel=84)

# shadow: the same gallop a fourth up, in the gaps of the ostinato
UP_GALLOP = "D3!:.25 D3?:.25 D3:.25 Eb3!:.5 D3:.25 D3?:.25 D3?:.25 "
shamisen.line(57, " | ".join(["D3!:4", UP_GALLOP + "r:2"] * 3 + ["D3!:4", "D3!:.25 D3?:.25 D3:.25 Eb3!:.5 D3:.25 Bb2:.25 A2!:.25 A2:2"]), vel=78)

# drums: it strikes with the big drums
shamisen.line(66, "r:2.5 A2!:.5 A2!:1", vel=96)
shamisen.line(68, "r:2 A2!:.5 Bb2!:.5 A2!:1 | A2!:1.5 A2!:1 Bb2!:1.5 | A2!:1.5 A2!:.5 Bb2!:.5 A2!:.5 A2!:1", vel=104)
roll.grid(72, {OPEN_STRING: "x.gg x.gg xoxo x..."})

# bow
shamisen.line(73, "A2!:4 | " + TURN + " | A2:4 | r:2.25 Bb2!:.75 A2:1 | A2!:4 | r:4 | A2?:4 | r:4", vel=70)

song.save()
