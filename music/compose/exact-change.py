"""Exact Change: the market. 100 BPM, 64 bars, with a swing in the sixteenths.

D major, and the same five notes as outside on the street: home, fifth, fourth, sixth, fifth. There it's a lonely tune in D
minor. Here somebody has switched on all the stalls.

The chorus walks down from IV to III to vi, like half of all city pop. In between, somebody haggles: the shamisen names a
price, the flute isn't sure, they get faster and louder, and then it's exactly the right change, and a little bell.
"""
from score import Song, key

song = Song("exact-change", "Exact Change", bars=64, beat_us=600_000, swing=0.57, seed=64)
song.section(1, "shutters up")
song.section(5, "first stall")
song.section(13, "the tune")
song.section(21, "haggling")
song.section(29, "every stall at once")
song.section(37, "festival drums")
song.section(45, "every stall again")
song.section(53, "one more round")
song.section(61, "shutters down")

pick = song.part("taishogoto", program=107, late_ms=3, loose_ms=5, uneven=5, hold=0.9)
flute = song.part("bamboo flute", program=73, late_ms=6, loose_ms=8, uneven=3, breath=True, hold=0.94)
koto = song.part("koto", program=107, late_ms=6, loose_ms=6, uneven=5, arch=4)
zither = song.part("dan tranh", program=107, late_ms=8, loose_ms=7, uneven=4, arch=6)
sweep = song.part("dan tranh glissando", program=107, loose_ms=0, uneven=0)
shamisen = song.part("shamisen", program=106, late_ms=1, loose_ms=4, uneven=6, hold=0.97)
bell = song.part("glass bell", program=98, loose_ms=2, uneven=3, hold=0.7)
pad = song.part("pad", program=89, loose_ms=10, uneven=2, hold=1.0)
bass = song.part("bass", program=38, late_ms=8, loose_ms=4, uneven=4, hold=0.82)
kick = song.part("kick", channel=9, late_ms=1, loose_ms=3, uneven=3)
snare = song.part("snare", channel=9, late_ms=9, loose_ms=4, uneven=4)
hats = song.part("hats", channel=9, late_ms=1, loose_ms=5, uneven=6)
shaker = song.part("shaker", channel=9, late_ms=3, loose_ms=5, uneven=5)
block = song.part("woodblock", channel=9, late_ms=2, loose_ms=5, uneven=6)
clappers = song.part("clappers", channel=9, late_ms=2, loose_ms=4, uneven=4)
taiko = song.part("taiko", channel=9, late_ms=2, loose_ms=5, uneven=6)
dagu = song.part("dagu", channel=9, late_ms=2, loose_ms=5, uneven=5)
shime = song.part("shime", channel=9, loose_ms=4, uneven=7)
city = song.part("city", program=122)

KICK, RIM, SNARE, HAT, PEDAL, OPEN, DOWN, UP, WOOD, CLAP = 36, 37, 38, 42, 44, 46, 70, 82, 76, 75
DRUM, SIDE, LOW, EDGE, SHIME = 50, 62, 43, 45, 60

CHORDS = {  # the pad, the koto's chop, the bass: root, fifth, a step up to the root
    "D": ("D3+A3+B3+F#4", "F#4+A4+B4", "D2 A2 C#2"), "Bm": ("B2+F#3+A3+D4", "D4+F#4+A4", "B1 F#2 A1"),
    "Em": ("E3+B3+D4+G4", "G4+B4+D5", "E2 B2 D2"), "A": ("A2+E3+G3+C#4", "G4+C#5+E5", "A1 E2 G1"),
    "G": ("G2+D3+F#3+B3", "F#4+B4+D5", "G1 D2 F#1"), "F#": ("F#2+C#3+E3+A#3", "E4+A#4+C#5", "F#1 C#2 E#1".replace("E#1", "F1")),
    "Am": ("A2+E3+G3+C4", "G4+C5+E5", "A1 E2 G1"), "D7": ("D3+A3+C4+F#4", "F#4+A4+C5", "D2 A2 C2"), "E": ("E3+B3+D4+G#4", "G#4+B4+D5", "E2 B2 D2"),
}
ROUND = "D Bm Em A".split()
TUNE_CHORDS = "D Bm Em A D Bm G A".split()
CHORUS = "G F# Bm Am/D7 G F# Bm Em/A".split()
PLAN = ROUND * 3 + TUNE_CHORDS + "Bm Bm Em Em G F# Bm/E A".split() + CHORUS + ["Bm"] * 8 + CHORUS + TUNE_CHORDS + ROUND
assert len(PLAN) == song.bars


def halves(bar):
    names = PLAN[bar - 1].split("/")
    return [(i * 4 / len(names), 4 / len(names), name) for i, name in enumerate(names)]


# ------------------------------------------------- the riff: a steel-string zither that thinks it's a guitar

RIFF = {
    "D": "D4!:.5 r:.25 D4:.25 A4:.25 G4?:.25 A4:.5 r:.25 B4:.25 A4:.25 F#4:.25 E4:.25 D4:.25 F#4:.5",
    "Bm": "B3!:.5 r:.25 B3:.25 F#4:.25 E4?:.25 F#4:.5 r:.25 A4:.25 F#4:.25 E4:.25 D4:.25 B3:.25 D4:.5",
    "Em": "E4!:.5 r:.25 E4:.25 B4:.25 A4?:.25 B4:.5 r:.25 C#5:.25 B4:.25 A4:.25 G4:.25 E4:.25 G4:.5",
    "A": "A3!:.5 r:.25 A3:.25 E4:.25 D4?:.25 E4:.5 r:.25 G4:.25 E4:.25 D4:.25 C#4:.25 E4:.25 A4:.5",
}
CALM = {  # under the tune it only nods
    "D": "D4!:.5 r:.25 D4?:.25 A4:.5 r:1.75 F#4:.25 E4?:.5", "Bm": "B3!:.5 r:.25 B3?:.25 F#4:.5 r:1.75 D4:.25 E4?:.5",
    "Em": "E4!:.5 r:.25 E4?:.25 B4:.5 r:1.75 G4:.25 A4?:.5", "A": "A3!:.5 r:.25 A3?:.25 E4:.5 r:1.75 C#4:.25 E4?:.5",
    "G": "G3!:.5 r:.25 G3?:.25 D4:.5 r:1.75 B3:.25 D4?:.5",
}
pick.line(1, "r:3.5 D4:.5 | r:3.5 B3:.5 | r:2.5 E4:.5 G4:.5 B4:.5 | A4!:.5 r:.25 A3:.25 E4:.25 D4?:.25 E4:.5 G4:.5 E4:.5 C#4:.5 A3:.5", vel=76)
for bar in range(5, 13):
    pick.line(bar, RIFF[PLAN[bar - 1]], vel=84)
for bar in list(range(13, 21)) + list(range(53, 61)):
    pick.line(bar, CALM[PLAN[bar - 1]], vel=74)
CHOP = {"G": "B3 D4 F#4", "F#": "A#3 C#4 E4", "Bm": "B3 D4 F#4", "Am": "C4 E4 G4", "D7": "C4 D4 F#4", "Em": "B3 D4 G4", "A": "C#4 E4 G4"}
for bar in list(range(29, 37)) + list(range(45, 53)):  # the chorus: short chords, off the beat
    for start, beats, name in halves(bar):
        for beat in ((0.75, 1.5, 2.75, 3.5) if beats == 4 else (0.75, 1.5)):
            for note in CHOP[name].split():
                pick.add((bar - 1) * 4 + start + beat, 0.22, note, 72)
for bar, chord in zip(range(61, 65), ROUND):
    pick.line(bar, RIFF[chord] if bar < 63 else {63: "E4!:.5 r:.25 E4:.25 B4:.25 A4?:.25 B4:.5 r:2", 64: "A3!:.5 r:.25 A3:.25 E4:.5 r:2.5"}[bar], vel=76)

# ------------------------------------------------- the flute: shouts at first, then the tune

flute.line(5, """
    r:4                                           | r:3 F#5:.25 A5:.75
  | r:4                                           | r:2.5 A5:.25 B5:.25 A5!:1
  | r:4                                           | r:3 B5:.25 A5:.75
  | r:2 E5:.5 G5:.5 B5:1                          | A5!:1.5 r:2.5
""", vel=78)
TUNE = """
    D5:.5 A5!:1 G5:.5 B5:.5 A5:1.5                | r:.5 F#5:.5 A5:.5 B5:.5 A5:1 F#5:.5 r:.5
  | E5:.5 B5!:1 A5:.5 C#6:.5 B5:1.5               | r:.5 A5:.5 B5:.5 C#6:.5 A5:1 E5:.5 r:.5
  | D5:.5 A5!:1 G5:.5 B5:.5 A5:1 D6:.5            | r:.5 B5:.5 A5:.5 F#5:.5 E5:.5 F#5:1 r:.5
"""
flute.line(13, TUNE + """
  | G5:.75 A5:.25 B5:1 A5:.5 G5:.5 F#5:.5 G5:.5   | A5!:2 r:2
""", vel=86)
flute.line(29, """
    B5:1 A5:.5 F#5:.5 A5!:1.5 B5:.5               | C#6:1.5 B5:.5 A#5:1.5 r:.5
  | B5:1 F#5:.5 A5:.5 B5!:1.5 D6:.5               | C6:1.5 B5:.5 A5:1 F#5:1
  | G5:.5 A5:.5 B5:1 D6!:1.5 B5:.5                | C#6:1.5 A#5:.5 F#5:1.5 r:.5
  | D6:1 C#6:.5 B5:.5 A5:1 F#5:1                  | G5:1.5 E5:.5 A5!:1.5 r:.5
""", vel=90)
flute.line(41, "r:4 | r:2 F#5:.25 A5:.25 B5:.25 A5:.25 F#5:.5 r:.5 | r:4 | r:1 B5:.25 D6:.25 B5:.25 A5:.25 F#5:.25 A5:.25 B5!:1.5", vel=82)
flute.line(45, """
    B5:1 A5:.5 F#5:.5 A5!:1 B5:.5 D6:.5           | C#6:1.5 D6:.5 C#6:.5 A#5:1 r:.5
  | B5:1 F#5:.5 A5:.5 B5!:1.5 D6:.5               | E6:1 C6:.5 B5:.5 A5:1 F#5:1
  | G5:.5 A5:.5 B5:1 D6!:1.5 B5:.5                | C#6:1.5 A#5:.5 F#5:1.5 r:.5
  | D6:1 C#6:.5 B5:.5 A5:.5 B5:.5 D6:1            | E6!:1.5 D6:.5 C#6:1 A5:.5 r:.5
""", vel=94)
flute.line(53, TUNE + """
  | G5:.75 A5:.25 B5:1 D6:.5 B5:.5 A5:.5 G5:.5    | A5!:1.5 E5:.5 A5:1 r:1
  | D5:1 A5:2 G5:1                                | B5:1 A5:2.5 r:.5
  | r:4                                           | r:4
""", vel=90)

# ------------------------------------------------- haggling

shamisen.line(21, """
    F#3!:.75 E3:.25 D3:.5 B2!:.5 r:2              | r:4
  | G3!:.75 F#3:.25 E3:.5 B2!:.5 r:2              | r:4
  | F#3!:.5 D3:.25 B2:.25 D3!:.5 r:.75 F#3!:.25 D3:.25 B2:.25 D3!:.5 r:.5
  | E3!:.25 C#3:.25 E3!:.5 r:.5 E3!:.25 C#3:.25 E3!:.5 r:.5 C#3:.25 E3:.25 F#3!:.5
  | D3!:.25 D3:.25 D3:.25 F#3!:.25 D3:.25 D3:.25 D3:.25 F#3!:.25 E3!:.25 E3:.25 E3:.25 G3!:.25 E3:.25 E3:.25 E3:.25 G3!:.25
  | A2!:.5 r:3.5
""", vel=90)
flute.line(21, """
    r:2.5 D5?:.5 F#5?:1                           | r:1 B5?:.5 A5:.5 F#5~:1.5 r:.5
  | r:2.5 E5?:.5 G5?:1                            | r:.5 D6?:.5 B5:.5 A5:.5 B5~:1.5 r:.5
  | r:1.25 D5:.25 F#5:.5 r:1.25 D5:.25 G5:.5      | r:1 F#5:.5 r:1 F#5:.5 A#5:.5 C#6:.5
  | D6:.5 C#6:.5 B5:.5 D6:.5 C#6:.5 B5:.5 D6:.5 E6:.5 | E6!:.5 r:3.5
""", vel=82)
bell.line(28, "r:1.5 A5!:.25 D6!:1.25 r:1", vel=96)  # exact change

# ------------------------------------------------- koto and dan tranh: lanterns, and everything that glitters

for bar in list(range(9, 21)) + list(range(53, 61)):
    for start, beats, name in halves(bar):
        for beat, loud in ((1, 70), (2.5, 62)):
            for note in CHORDS[name][1].split("+"):
                koto.add((bar - 1) * 4 + beat, 0.45, note, loud)
koto.line(21, "r:4 | F#4:.5 A4?:.5 B4:.5 D5?:.5 r:2 | r:4 | G4:.5 B4?:.5 D5:.5 E5?:.5 r:2", vel=62)
LANTERNS = {"G": "D5 B4 F#4 B4", "F#": "C#5 A#4 E4 A#4", "Bm": "D5 B4 F#4 B4", "Am": "E5 C5 G4 C5", "D7": "D5 C5 F#4 A4", "Em": "D5 B4 G4 B4", "A": "E5 C#5 G4 C#5"}
for bar in list(range(29, 37)) + list(range(45, 53)):
    for start, beats, name in halves(bar):
        notes = LANTERNS[name].split()
        for step in range(int(beats * 2)):
            koto.add((bar - 1) * 4 + start + step / 2, 0.45, notes[step % 4], 74 if step % 4 == 0 else 58)
zither.line(13, """
    r:4                                           | r:3 D5:.25 F#5:.25 A5:.5
  | r:4                                           | r:3 E5:.25 G5:.25 A5:.5
  | r:4                                           | r:3 B4:.25 D5:.25 F#5:.5
  | r:4                                           | r:1.5 C#5:.25 E5:.25 G5:.25 E5:.25 A5!:.5 G5?:.25 E5?:.25 C#5?:.5
""", vel=76)
zither.line(45, """
    G5:1 F#5:.5 D5:.5 F#5!:1 G5:.5 B5:.5           | A#5:1.5 B5:.5 A#5:.5 F#5:1 r:.5
  | F#5:1 D5:.5 F#5:.5 F#5!:1.5 B5:.5              | G5:1 E5:.5 G5:.5 F#5:1 D5:1
  | D5:.5 F#5:.5 G5:1 B5!:1.5 G5:.5                | A#5:1.5 F#5:.5 C#5:1.5 r:.5
  | B5:1 A5:.5 F#5:.5 F#5:.5 F#5:.5 B5:1           | G5!:1.5 B5:.5 A5:1 E5:.5 r:.5
""", vel=80)  # a third below the flute
zither.line(53, "r:4 | r:3 D5:.25 F#5:.25 A5:.5 | r:4 | r:3 E5:.25 G5:.25 A5:.5 | r:4 | r:3 B4:.25 D5:.25 F#5:.5", vel=76)
zither.line(63, "r:2 E5:.25 G5:.25 B5:.25 D6?:.25 B5?:1 | r:4", vel=72)
for bar in (4, 20, 44):
    sweep.hit(bar, 3.0, 50, 66, beats=2)
sweep.hit(28, 3.2, 50, 74, beats=2)
sweep.hit(36, 3.4, 48, 58, beats=2)
bell.line(8, "r:3 F#5:.25 A5:.25 D6:.5", vel=60)
bell.line(16, "r:2.5 G5?:.25 A5:.25 C#6:1", vel=60)
bell.line(29, "D6:.5 r:3.5 | r:4 | r:4 | r:4 | D6:.5 r:3.5", vel=70)
bell.line(45, "D6:.5 r:3.5 | r:4 | r:4 | r:4 | D6:.5 r:3.5", vel=70)
bell.line(64, "r:2 A5!:.25 D6!:1.25 r:.5", vel=90)  # and keep the receipt

# ------------------------------------------------- bass and pad

GROOVE = "r!:.5 .:.25 r?:.25 f:.25 .:.25 r:.5 .:.25 r?:.25 f:.5 s:.25 f?:.25 s:.5"
DRIVE = "r!:.75 r?:.25 f:.5 r:.5 .:.25 r:.25 f:.5 s:.25 f:.25 s:.5"
SHORT = "r!:.75 r?:.25 f:.5 s:.5"


def ground(bar, figure, vel):
    words = []
    for _, beats, name in halves(bar):
        root, fifth, step = CHORDS[name][2].split()
        names = {"r": root, "f": fifth, "s": step, ".": "r"}
        words += [names[item[0]] + item[1:] for item in (figure if beats == 4 else SHORT).split()]
    bass.line(bar, " ".join(words), vel=vel)


for bar in range(5, 21):
    ground(bar, GROOVE, 84)
for bar in range(21, 28):
    ground(bar, "r!:.5 .:1.5 r:.5 .:1 f?:.5" if bar < 25 else GROOVE, 82)
bass.line(28, "A1!:.5 r:3.5", vel=92)
for bar in list(range(29, 37)) + list(range(45, 61)):
    ground(bar, DRIVE, 90)
bass.line(41, "B1!:.5 r:3.5 | r:4 | B1!:.5 r:3.5 | B1:.5 r:.5 B1:.5 r:.5 D2:.5 E2:.5 F#2:.5 A1:.5", vel=86)
for bar in (61, 62):
    ground(bar, GROOVE, 80)
bass.line(63, "E2!:.5 r:3.5 | A1!:.5 r:3.5", vel=84)
for bar in list(range(9, 37)) + list(range(45, 65)):
    if bar == 28:
        continue
    for start, beats, name in halves(bar):
        for note in CHORDS[name][0].split("+"):
            pad.add((bar - 1) * 4 + start, beats, note, 76 if 29 <= bar < 37 or 45 <= bar < 53 else 62)

# ------------------------------------------------- drums

block.grid(1, {WOOD: "x.o. x..o .ox. x.o."}, bars=12)
clappers.grid(3, {CLAP: ".... x... .... x..."}, bars=10)
shaker.grid(2, {DOWN: "x... x... x... x...", UP: "..o. ..o. ..o. ..o."}, bars=26)
kick.grid(5, {KICK: "X... ..x. ..x. ....  X... ..x. ..X. ...o"}, bars=16)
snare.grid(5, {RIM: ".... x... .... x..."}, bars=7)
snare.grid(12, {SNARE: ".... x... ..x. xoXX"})
snare.grid(13, {SNARE: ".... X... .... X..g  .... X..g .g.. X..."}, bars=7)
snare.grid(20, {SNARE: ".... X... x.x. xoXX"})
hats.grid(9, {HAT: "x.og x.og x.og x.og"}, bars=12)
kick.grid(21, {KICK: "X... .... ..x. ...."}, bars=4)
kick.grid(25, {KICK: "X... ..x. ..X. ...."}, bars=2)
kick.grid(27, {KICK: "X... X... X... X..."})
snare.grid(25, {SNARE: ".... x... .... x..."}, bars=2)
snare.grid(27, {SNARE: "g.g. g.g. oooo xxXX"})
block.grid(21, {WOOD: ".... ..x. ...x ..o."}, bars=6)
kick.grid(28, {KICK: "X... .... .... ...."})
snare.grid(28, {SNARE: "X... .... .... ...x"})
FULL_KICK = "X... ..X. ..X. ...x  X..x ..X. ..X. ...."
FULL_HATS = {HAT: "x.x. x.xg x.x. x.x.  x.xg x.x. x.x. x...", OPEN: ".... .... .... ....  .... .... .... ..X."}
for start, bars in ((29, 8), (45, 16)):
    kick.grid(start, {KICK: FULL_KICK}, bars=bars, vel=4)
    hats.grid(start, FULL_HATS, bars=bars)
    shaker.grid(start, {DOWN: "x... x... x... x...", UP: "..o. ..o. ..o. ..o."}, bars=bars)
    clappers.grid(start, {CLAP: ".... x... .... x..."}, bars=bars)
snare.grid(29, {SNARE: ".... X..g .g.. X...  .... X... .g.g X..g"}, bars=7, vel=3)
snare.grid(36, {SNARE: ".... X... x.xx XXXX"})
snare.grid(45, {SNARE: ".... X..g .g.. X...  .... X... .g.g X..g"}, bars=15, vel=3)
snare.grid(60, {SNARE: ".... X... x.x. xoXX"})
taiko.grid(29, {DRUM: "x... .... ..x. ....  x... .... ..x. x..."}, bars=8)
# the festival: don, don, kaka
taiko.grid(37, {DRUM: "X... X... .... X...  X... X... x.x. ....", SIDE: ".... .... x.x. ....  .... .... .... x.x."}, bars=6, vel=4)
taiko.grid(43, {DRUM: "X.x. X.x. x.x. X...  X.xx X.xx xxxx XXXX"}, bars=2)
dagu.grid(37, {LOW: "X... .... X... ....  X... .... X... ...."}, bars=6)
dagu.grid(43, {LOW: "X... X... X... X...  X.X. X.X. XXXX X..."}, bars=2)
shime.grid(37, {SHIME: "x.go x.go x.go xogo"}, bars=8)
shime.grid(45, {SHIME: "..g. ..go ..g. ..go"}, bars=16)
clappers.grid(39, {CLAP: ".... .... .... x.x."}, bars=6)
shamisen.line(37, " | ".join([
    "B2!:.5 B2?:.25 B2:.25 D3!:.5 B2:.5 E3!:.25 D3:.25 B2:.5 r:1", "B2!:.5 B2?:.25 B2:.25 D3!:.5 B2:.5 F#3!:.5 E3:.25 D3:.25 B2:1",
] * 2 + [
    "B2!:.25 B2?:.25 B2:.25 D3!:.25 B2:.25 B2?:.25 E3!:.25 D3:.25 B2!:.25 B2?:.25 B2:.25 D3!:.25 B2:1", "F#3!:.5 E3:.25 D3:.25 B2:1 r:2",
    "B2!:.25 B2?:.25 B2:.25 D3!:.25 B2:.25 B2?:.25 E3!:.25 D3:.25 F#3!:.25 F#3?:.25 E3:.25 D3!:.25 B2:1", "B2!:.5 D3!:.5 E3!:.5 F#3!:.5 A2!:.25 A2:.25 A2:.25 A2:.25 A2!:1",
]), vel=92)
taiko.grid(45, {DRUM: "X... .... ..x. ....  X... ..x. ..x. x...", SIDE: ".... ..x. .... ..x.  .... .... .... ..x."}, bars=16)
dagu.grid(45, {LOW: "X... .... ..x. ...."}, bars=16)
for bar in range(45, 53):
    root = {"G": "G2", "F#": "F#3", "Bm": "B2", "Am": "A2", "Em": "E3"}[PLAN[bar - 1].split("/")[0]]
    shamisen.line(bar, f"{root}!:.25 {root}?:.25 {root}:.25 {root}!:.75 r:2.5" if root != "G2" else "G3!:.25 G3?:.25 G3:.25 G3!:.75 r:2.5", vel=80)
kick.grid(61, {KICK: "X... ..x. ..x. ...."}, bars=2)
kick.grid(63, {KICK: "X... .... .... ...."}, bars=2)
snare.grid(61, {RIM: ".... x... .... x..."}, bars=2)
block.grid(61, {WOOD: "x.o. x..o .ox. x.o."}, bars=3)
block.grid(64, {WOOD: "x.o. x..o .... ...."})
shaker.grid(61, {DOWN: "x... x... x... x...", UP: "..o. ..o. ..o. ..o."}, bars=3)

city.bed("C4", 14, 24, vel=100)

assert all(key("D5") <= n[2] <= key("F#6") for n in flute.notes), "outside what the flute can do"
song.save()
