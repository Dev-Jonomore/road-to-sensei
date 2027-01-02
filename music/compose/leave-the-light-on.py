"""Leave the Light On: the theme, for everywhere outside. 93.75 BPM, 60 bars, a walking pace.

One song, and nine ways to hear it. With a white belt there's a single flute in the street. Every belt brings
another player, and whoever becomes Sensei has the whole band. Who joins when is in the mix file ("joins").

D minor. The tune is the motif all our songs share, D A G Bb A: home, fifth, fourth, sixth, fifth. Here it's finally out in the open. It's
the first thing you hear, then it climbs a third (F C Bb D C), and in the bridge it comes back twice as slow.

The chords under the middle part are IV V iii vi, which Japanese songwriters call the royal road.
"""
from score import Song, key

song = Song("leave-the-light-on", "Leave the Light On", bars=60, beat_us=640_000, swing=0.56, seed=93)
song.section(1, "one light")
song.section(9, "down the steps")
song.section(17, "royal road")
song.section(25, "the whole town")
song.section(33, "the last train")
song.section(41, "home")
song.section(57, "night")

flute = song.part("shakuhachi", program=77, late_ms=4, loose_ms=11, uneven=2, breath=True)      # white
koto = song.part("koto", program=107, late_ms=10, loose_ms=7, uneven=4, arch=6)                 # yellow
answer = song.part("koto answers", program=107, late_ms=10, loose_ms=8, uneven=4, arch=6)
bass = song.part("bass", program=38, late_ms=12, loose_ms=5, uneven=3, hold=0.93)               # orange
kick = song.part("kick", channel=9, late_ms=3, loose_ms=4, uneven=3)                            # green
snare = song.part("snare", channel=9, late_ms=14, loose_ms=5, uneven=4)
hats = song.part("hats", channel=9, late_ms=2, loose_ms=6, uneven=6)
shaker = song.part("shaker", channel=9, late_ms=5, loose_ms=6, uneven=5)
shamisen = song.part("shamisen", program=106, late_ms=2, loose_ms=4, uneven=6, hold=0.97)       # blue
pad = song.part("pad", program=89, loose_ms=12, uneven=2, hold=1.0)                             # purple
taiko = song.part("taiko", channel=9, late_ms=3, loose_ms=5, uneven=6)                          # brown
dagu = song.part("dagu", channel=9, late_ms=3, loose_ms=5, uneven=5)
neon = song.part("glass bell", program=98, loose_ms=3, uneven=5, hold=0.6)                      # black
reese = song.part("reese", program=39, loose_ms=4, uneven=2, hold=1.0)
riser = song.part("riser", program=97, loose_ms=0, uneven=0)
second = song.part("bamboo flute", program=73, late_ms=14, loose_ms=10, uneven=3, breath=True)  # sensei
gayageum = song.part("gayageum", program=107, late_ms=14, loose_ms=9, uneven=4, arch=5)
sweep = song.part("dan tranh glissando", program=107, loose_ms=0, uneven=0)
city = song.part("city", program=122)

KICK, RIM, SNARE, HAT, PEDAL, OPEN, SHAKE_DOWN, SHAKE_UP = 36, 37, 38, 42, 44, 46, 70, 82
DRUM, SIDE, LOW, EDGE = 50, 62, 43, 45

# ------------------------------------------------- the chords, two to a bar where there's a slash

CHORDS = {  # five strings from low to high, and what the pad holds
    "Dm": ("D3 A3 D4 F4 A4", "D3+A3+C4+F4"), "Bb": ("Bb2 F3 A3 D4 F4", "Bb2+F3+A3+D4"), "F": ("F3 A3 C4 F4 A4", "F3+A3+C4+G4"),
    "C": ("C3 G3 C4 E4 G4", "C3+G3+D4+E4"), "Am": ("A2 E3 A3 C4 E4", "A2+E3+G3+C4"), "Gm": ("G2 D3 G3 Bb3 D4", "G2+D3+F3+Bb3"),
    "A7": ("A2 E3 G3 C#4 E4", "A2+E3+G3+C#4"), "As": ("A2 E3 G3 D4 E4", "A2+E3+G3+D4"), "Eb": ("Eb3 Bb3 D4 G4 Bb4", "Eb3+Bb3+D4+G4"),
    "Cm": ("C3 G3 C4 Eb4 G4", "C3+G3+Bb3+Eb4"),
}
VERSE = "Dm Bb F C Bb Am Gm/A7 Dm".split()
LIFT = "Dm Bb F C Bb Am Gm/C F".split()
PLAN = (VERSE + LIFT + "Bb C Am Dm Bb C Dm As/A7".split() + "Bb C Am Dm Gm Am Bb C".split()
        + "Gm Gm Dm Dm Eb Cm As A7".split() + VERSE + VERSE + "Dm Bb Gm As/A7".split())
assert len(PLAN) == song.bars


def halves(bar):
    """[(beat in the bar, length, chord), ...]"""
    names = PLAN[bar - 1].split("/")
    return [(i * 4 / len(names), 4 / len(names), name) for i, name in enumerate(names)]


def strings(bar, figure, part, vel):
    """Plays a figure on the five strings of the chord: "0:.5 1:.5 ...", with the marks of a melody."""
    beat, text = 0, []
    for item in figure.split():
        which, beats = item.split(":")
        chord = [name for start, _, name in halves(bar) if start <= beat][-1]
        digit = which.rstrip("!?%~*")
        text.append(f"{CHORDS[chord][0].split()[int(digit)] if digit != 'r' else 'r'}{which[len(digit):]}:{beats}")
        beat += float(beats)
    part.line(bar, " ".join(text), vel=vel)


# ------------------------------------------------- white: one flute

TUNE = """
    D4:1 A4!:1.5 G4:.5 Bb4:1              | A4:3 r:1
  | F4:1 C5!:1.5 Bb4:.5 D5:1              | C5:2.5 A4:.5 G4:.5 r:.5
  | D5/:1 F5!:1.5 E5:.5 D5:1              | C5:1 A4:2 G4:.5 A4:.5
"""
flute.line(1, TUNE + "| Bb4:1.5 A4:.5 G4:1 E4:1 | D4:3 r:1", vel=78)
flute.line(9, """
    (C4)D4:1 A4!:1.5 G4:.5 Bb4:1          | A4:2 G4:.5 A4:.5 r:1
  | (D4)F4:1 C5!:1.5 Bb4:.5 D5:1          | C5:2.5 A4:.5 G4:.5 r:.5
  | D5/:1 F5!:1.5 E5:.5 D5:1              | C5:1 A4:1.5 C5:.5 A4:.5 G4:.5
  | Bb4:1 A4:.5 G4:.5 C5:1 D5:.5 E5:.5    | F5!:3 r:1
""", vel=82)
flute.line(17, """
    D5:1.5 C5:.5 D5:1 F5:1                | E5:1.5 C5:.5 G4:1.5 r:.5
  | C5:1.5 A4:.5 C5:1 E5:1                | D5:3 r:1
  | D5:1.5 C5:.5 D5:1 F5:1                | G5!:1.5 F5:.5 E5:1 C5:1
  | D5:1 A4:2 G4:.5 Bb4:.5                | A4:3 r:1
""", vel=84)
flute.line(25, """
    D5/:1.5 C5:.5 D5:1 F5:1               | E5:1.5 G5:.5 E5:1 C5:1
  | C5:1.5 D5:.5 E5:1 C5:1                | F5!:1 E5:.5 D5:1.5 r:1
  | D5:1 Bb4:1 D5:1 F5:1                  | E5:1.5 D5:.5 C5:1 A4:1
  | Bb4:1 C5:1 D5:1 F5:1                  | E5!:3 r:1
""", vel=88)
flute.line(33, """
    D4:2 A4:2                             | G4:2 Bb4:2
  | A4:3.5 r:.5                           | r:4
  | G4:2 D5:2                             | C5:2 Eb5:2
  | D5:4                                  | C#5:2.5 r:1.5
""", vel=76)
flute.line(41, TUNE + "| Bb4:1.5 A4:.5 G4:1 E4:1 | D4:2.5 r:1.5", vel=90)
flute.line(49, """
    (A4)D5/:1 A4!:1.5 G4:.5 Bb4:1         | A4:2 C5:.5 D5:.5 r:1
  | (D4)F4:1 C5!:1.5 Bb4:.5 D5:1          | C5:1.5 D5:.5 C5:.5 A4:.5 G4:.5 r:.5
  | D5/:1 F5!:1.5 G5:.5 F5:.5 D5:.5       | C5:1 A4:2 G4:.5 A4:.5
  | Bb4:1.5 A4:.5 G4:1 E4:1               | D4:4
""", vel=92)
flute.line(57, "D4:1 r:3 | r:2 G4?:.5 Bb4?:.5 A4?:1 | A4?:2 r:2 | r:4", vel=70)  # somebody far away still has the tune in their head

# ------------------------------------------------- yellow: the koto walks along, and answers whenever the flute breathes

STROLL = "0:.5 1?:.5 2:.5 3?:.5 4:.5 3?:.5 2?:.5 1?:.5"
LILT = "0!:.75 2:.75 3?:.5 4:.75 3?:.75 2?:.5"
SKIP = "0!:.5 2?:.25 3:.25 4:.5 3?:.5 1:.5 2?:.25 3?:.25 4?:.5 2?:.5"
for bar in range(1, 9):
    strings(bar, "0:1 2?:.5 3?:.5 4:1 2?:1" if bar % 2 else "0:1 1?:.5 2?:.5 3:2", koto, 62)
for bar in range(9, 17):
    strings(bar, STROLL, koto, 66)
for bar in range(17, 33):
    strings(bar, LILT, koto, 66 if bar < 25 else 70)
koto.line(33, """
    G2+D3+Bb3+D4:4                        | r:2 G3?:.5 Bb3?:.5 D4:1
  | D3+A3+D4+F4:4                         | r:4
  | Eb3+Bb3+D4+G4:4                       | C3+G3+C4+Eb4:4
  | A2+E3+G3+D4:4                         | A2+E3+G3+C#4:2 r:2
""", vel=66)
for bar in range(41, 57):
    strings(bar, SKIP if bar % 8 else STROLL, koto, 72)
koto.line(57, "D3+A3+D4+F4:4 | Bb2:1 F3:1 D4?:2 | G2:1 D3:1 Bb3?:2 | A2+E3+G3+D4:2 A2+E3+G3+C#4:2", vel=60)

answer.line(1, """
    r:4                                   | r:1.5 D5:.5 F5:.5 E5:.5 D5?:1
  | r:4                                   | r:3.5 C5?:.5
  | r:4                                   | r:4
  | r:4                                   | r:1 A4:.5 C5:.5 D5~:1.5 r:.5
""", vel=72)
answer.line(9, """
    r:4                                   | r:2.5 F5:.5 D5:.5 C5?:.5
  | r:4                                   | r:4
  | r:4                                   | r:4
  | r:4                                   | r:1 C5:.25 D5:.25 F5:.5 A5!:1 G5?:.5 F5?:.5
""", vel=76)
answer.line(17, """
    r:4                                   | r:2.5 E5?:.5 G5:.5 C5?:.5
  | r:4                                   | r:1 D5:.5 F5:.5 A5:1 G5?:.5 F5?:.5
  | r:4                                   | r:4
  | r:4                                   | r:1 D5:.5 E5:.5 G5:.5 E5?:.5 C#5:1
""", vel=74)
answer.line(28, "r:2.5 A5:.5 G5:.5 F5?:.5 | r:4 | r:4 | r:4 | r:1 G5:.5 E5:.5 C5:.5 D5?:.5 E5?:1", vel=78)
answer.line(35, "r:1.5 D5:.5 A5:1.5 G5?:.5 | Bb5:1 A5%:3", vel=72)  # the motif again, like an echo from up the hill
answer.line(39, "r:1 E5?:.5 G5?:.5 A5:2 | r:2 E5*:2", vel=70)
answer.line(42, """
    r:1.5 D5:.5 F5:.5 E5:.5 D5?:1         | r:4
  | r:3.5 C5?:.5                          | r:4
  | r:4                                   | r:4
  | r:1 A4:.5 C5:.5 D5:.5 F5:.5 A5!:1
""", vel=82)
answer.line(50, "r:3 F5:.5 D5?:.5 | r:4 | r:4 | r:4 | r:4 | r:4 | r:1 A5:.5 G5:.5 F5:.5 D5:.5 C5?:.5 A4?:.5", vel=82)
answer.line(57, "D5%:3 r:1 | r:4 | r:1 D5?:1 F5??:2 | r:4", vel=66)

# ------------------------------------------------- orange: a bass, so there's ground under your feet

ROOTS = {"Dm": ("D2", "A2"), "Bb": ("Bb1", "F2"), "F": ("F1", "C2"), "C": ("C2", "G2"), "Am": ("A1", "E2"), "Gm": ("G1", "D2"),
         "A7": ("A1", "E2"), "As": ("A1", "E2"), "Eb": ("Eb2", "Bb2"), "Cm": ("C2", "G2")}


def ground(bar, figure, vel):
    """r is the root, f the fifth, . a rest. Where two chords share a bar, each gets its root."""
    parts = halves(bar)
    if len(parts) == 2:
        bass.line(bar, " ".join(f"{ROOTS[name][0]}:1.5 {ROOTS[name][0]}?:.5" for _, _, name in parts), vel=vel)
        return
    root, fifth = ROOTS[parts[0][2]]
    names = {"r": root, "f": fifth, ".": "r"}
    bass.line(bar, " ".join(names[item[0]] + item[1:] for item in figure.split()), vel=vel)


for bar in range(1, 9):
    ground(bar, "r:3 .:1", 72)
for bar in range(9, 17):
    ground(bar, "r:1.5 r?:.5 f:1 r?:1", 78)
for bar in range(17, 33):
    ground(bar, "r:.75 r?:.75 f:1 r:.75 f?:.75" if bar % 4 else "r:1.5 r?:.5 f:1 f?:.5 r?:.5", 82)
for bar in (33, 35, 37, 38, 39):
    ground(bar, "r:4", 70)
for bar in range(41, 57):
    ground(bar, "r:.75 r?:.75 f:.5 r:.5 r?:.5 f:.5 r?:.5" if bar % 4 else "r:1.5 r?:.5 f:1 f?:.5 r?:.5", 86)
for bar in (57, 58, 59, 60):
    ground(bar, "r:3 .:1", 68)

# ------------------------------------------------- green: drums, sleepy at first

kick.grid(1, {KICK: "x... .... .... ...."}, bars=8, vel=-8)
snare.grid(1, {RIM: ".... .... o... ...."}, bars=8)
shaker.grid(1, {SHAKE_DOWN: "o... o... o... o...", SHAKE_UP: "..g. ..g. ..g. ..g."}, bars=32)
kick.grid(9, {KICK: "X... ..x. ..x. ....  X... ..x. ...x ..o."}, bars=8)
snare.grid(9, {RIM: ".... x... .... x..."}, bars=7)
snare.grid(16, {RIM: ".... x... ...."  " ....", SNARE: ".... .... ..o. xogo"})
hats.grid(9, {HAT: "x.o. x.og x.o. x.o."}, bars=8, vel=-6)
kick.grid(17, {KICK: "X... ..x. ..X. ....  X..x ..x. ..X. ...o"}, bars=16)
snare.grid(17, {SNARE: ".... X... .... X..g  .... X..g .g.. X..."}, bars=15)
snare.grid(32, {SNARE: ".... X... x.x. xxXX"})
hats.grid(17, {HAT: "x.o. x.og x.o. x.o.  x.o. xgo. x.o. x...", OPEN: ".... .... .... ....  .... .... .... ..x."}, bars=16)
shaker.grid(37, {SHAKE_DOWN: "g... g... g... g...", SHAKE_UP: "..g. ..g. ..g. ..g."}, bars=4)
snare.grid(40, {SNARE: ".... .... g.g. oxxX"})
kick.grid(41, {KICK: "X... ..x. ..X. ...o  X..x ..x. ..X. ...."}, bars=16, vel=4)
snare.grid(41, {SNARE: ".... X..g .... X...  .... X... .g.g X..g"}, bars=15, vel=3)
snare.grid(56, {SNARE: ".... X... .... ...."})
hats.grid(41, {HAT: "x.og x.og x.og x.o.  x.og x.o. xgog x...", OPEN: ".... .... .... ....  .... .... .... ..x."}, bars=15)
shaker.grid(41, {SHAKE_DOWN: "x... x... x... x...", SHAKE_UP: "..o. ..o. ..o. ..o."}, bars=16)
kick.grid(57, {KICK: "x... .... .... ...."}, bars=3, vel=-10)
snare.grid(57, {RIM: ".... .... o... ...."}, bars=3)

# ------------------------------------------------- blue: a samurai's belt, and a real shamisen
# Recorded on its lowest string, so it stays down there: it hammers the root of every chord and hooks notes onto it.

DRONE = {"Dm": "D3", "Bb": "Bb2", "F": "F3", "C": "C3", "Am": "A2", "Gm": "G2", "A7": "A2", "As": "A2", "Eb": "Eb3", "Cm": "C3"}
HOOK = {"Dm": "F3", "Bb": "D3", "F": "G3", "C": "D3", "Am": "C3", "Gm": "Bb2", "A7": "C#3", "As": "D3", "Eb": "F3", "Cm": "Eb3"}


def strum(bar, figure, vel):
    """d is the drone, h the note hooked onto it."""
    beat, text = 0, []
    for item in figure.split():
        which, beats = item.split(":")
        chord = [name for start, _, name in halves(bar) if start <= beat][-1]
        text.append(({"d": DRONE[chord], "h": HOOK[chord], ".": "r"}[which[0]]) + which[1:] + ":" + beats)
        beat += float(beats)
    shamisen.line(bar, " ".join(text), vel=vel)


shamisen.line(1, "D3!:4 | r:4 | F3:4 | r:4 | r:4 | r:4 | r:4 | r:2.25 F3!:.75 D3:1", vel=70)
for bar in range(9, 17):
    strum(bar, "d!:1.5 .:.75 h!:.75 d:.5 d?:.5" if bar % 2 else ".:2.25 h!:.75 d:.5 d?:.25 d?:.25", 76)
shamisen.line(17, """
    D3:1 F3!:1.5 E3:.5 F3:1               | G3!:.75 F3:.75 E3:.5 C3:1 r:1
  | C3:1 E3!:1.5 D3:.5 C3:1               | D3!:.75 D3?:.25 D3:.5 F3!:.5 D3:.5 D3?:.25 D3?:.25 D3:1
  | D3:1 F3!:1.5 E3:.5 F3:1               | G3!:.75 F3:.75 E3:.5 C3:1 r:1
  | D3:1 F3!:1.5 E3:.5 D3:.5 E3:.5        | E3!:1.5 D3:.5 A2!:.75 A2?:.25 A2?:.5 A2?:.5
""", vel=80)  # the rhythm of the motif from below, while the flute is up on the royal road
RIDE = "d!:.25 d?:.25 d:.25 h!:.5 d:.25 d?:.25 d?:.25 d!:.5 h:.5 d:.5 d?:.25 d?:.25"
for bar in range(25, 32):
    strum(bar, RIDE if bar % 2 else "d!:.75 h!:.75 d:.5 d!:.75 h:.75 d?:.5", 82)
strum(32, "d!:.25 d:.25 h:.25 d!:.25 d:.25 h:.25 d!:.25 d:.25 h!:.5 h:.5 d!:1", 88)
shamisen.line(34, "r:2.25 Bb2!:.75 G2:1 | r:4 | r:1 D3:.5 D3?:.5 F3!:.75 D3:1.25", vel=70)
shamisen.line(40, "r:2 A2!:.25 A2?:.25 A2:.25 A2?:.25 A2!:.25 A2:.25 C#3!:.25 E3!:.25", vel=86)
for bar in range(41, 56):
    strum(bar, RIDE if bar % 2 else "d!:.75 h!:.75 d:.5 d!:.25 d?:.25 h:.5 d:.5 d?:.5", 86)
shamisen.line(56, "D3!:.75 F3!:.75 D3:.5 D3!:2 | D3?:4 | r:4 | r:4 | r:2.25 E3?:.75 A2?:1", vel=78)

# ------------------------------------------------- purple: a warm pad, like all the windows at once

for bar in range(1, 61):
    for start, beats, name in halves(bar):
        keys = CHORDS[name][1].split("+")
        level = 58 if bar < 9 else 66 if bar < 17 else 74 if bar < 33 else 70 if bar < 41 else 80 if bar < 57 else 56
        for k in keys:
            pad.add((bar - 1) * 4 + start, beats, k, level)

# ------------------------------------------------- brown: big drums, from far up the hill

dagu.grid(9, {LOW: "x... .... .... ....  .... .... .... ..o."}, bars=8, vel=-6)
dagu.grid(17, {LOW: "X... .... ..x. ....  x... .... ..x. ..x."}, bars=16)
taiko.grid(24, {DRUM: ".... .... x.x. xoxX", SIDE: "x..x ..x. .... ...."})
taiko.grid(25, {SIDE: "..x. ..x. ..x. ..x.  ..x. ..x. ..xx ..x.", DRUM: ".... .... .... ....  .... .... .... x..."}, bars=7)
taiko.grid(32, {DRUM: "X... x..x x.x. xxXX"})
dagu.grid(33, {LOW: "X..o .... .... ....  .... .... .... ...."}, bars=6, vel=-4)  # a heart, or a train over the bridge
dagu.grid(39, {LOW: "x..o .... x..o ....  x.o. x.o. xoxo xxXX"})
taiko.grid(41, {DRUM: "X... ..x. ..x. ....  X... ..x. x..x ..x.", SIDE: ".... x... .... x.x.  .... x... .... x..."}, bars=15)
dagu.grid(41, {LOW: "X... .... ..X. ....  X... .... ..X. x..."}, bars=15, vel=4)
taiko.grid(56, {DRUM: "X... ..X. X... ...."})
dagu.grid(56, {LOW: "X... ..X. X... ...."}, vel=6)
dagu.grid(57, {LOW: "o... .... .... ...."}, bars=3, vel=-8)

# ------------------------------------------------- black: the city answers

UP = {"Dm": "D5 F5 A5 C6", "Bb": "D5 F5 A5 C6", "F": "C5 F5 A5 C6", "C": "C5 E5 G5 B5", "Am": "C5 E5 G5 C6", "Gm": "D5 F5 G5 Bb5",
      "A7": "C#5 E5 G5 A5", "As": "D5 E5 G5 A5", "Eb": "D5 Eb5 G5 Bb5", "Cm": "C5 Eb5 G5 Bb5"}
UP["C"] = "C5 E5 G5 C6"
RUN = [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2]
for bar in list(range(17, 33)) + list(range(41, 57)):
    for step, which in enumerate(RUN):
        chord = [name for start, _, name in halves(bar) if start <= step / 4][-1]
        loud = 74 if step % 4 == 0 else 58 if step % 2 == 0 else 46
        neon.hit(bar, 1 + step / 4, UP[chord].split()[which], loud + (6 if bar >= 41 else 0))
neon.line(35, "r:2 A5?:1 D5?:1 | r:3 F5?:.5 A5?:.5 | r:2 G5?:1 D5?:1 | r:3 G5?:.5 Bb5?:.5", vel=62)
neon.line(57, "A5?:1 F5?:1 D5??:2 | r:4 | r:2 D5??:1 F5??:1", vel=58)
for bar in list(range(25, 33)) + list(range(41, 57)):
    for start, beats, name in halves(bar):
        reese.add((bar - 1) * 4 + start, beats * 0.98, ROOTS[name][0], 84)
reese.knob(74, [(25, 20), (32, 92), (33, 20), (41, 45), (48, 88), (49, 50), (56, 96), (57, 20)])
riser.hit(37, 1.9, 60, 96, beats=15)

# ------------------------------------------------- sensei: a second flute, and now it's the whole band

second.line(17, """
    r:4                                   | r:4
  | r:4                                   | r:1 F5:1 A5:1.5 r:.5
  | r:4                                   | r:4
  | r:4                                   | r:1 E5:1 G5:.5 E5:1 r:.5
""", vel=72)
second.line(25, """
    r:2 A5:2                              | G5:3 r:1
  | r:2 G5:2                              | A5:2.5 r:1.5
  | r:2 Bb5:2                             | C6:2 A5:1 r:1
  | D5:1 F5:1 G5:1 A5:1                   | C6!:3 r:1
""", vel=78)
second.line(36, "r:1 D5?:1 A5:2 | Bb5:3 r:1", vel=66)
DUET = """
    r:1 F5!:1.5 E5:.5 G5:1                | F5:3 r:1
  | r:1 A5!:1.5 G5:.5 Bb5:1               | G5:2.5 F5:.5 E5:.5 r:.5
  | F5:1 A5!:1.5 G5:.5 F5:1               | E5:3 r:1
"""  # a sixth above the tune, the way two people sing who have known each other for a long time
second.line(41, DUET + "| D5:2 E5:1 C#5:1 | D5:2.5 r:1.5", vel=82)
second.line(49, DUET + "| D5:2 E5:1 C#5:1 | D5:2 F5:1 A5:1", vel=86)
second.line(57, "A5?:2 r:2", vel=66)
for bar in range(41, 57):
    strings(bar, "0:1 r:.5 4?:.5 3:.5 4:.5 2?:.5 1?:.5", gayageum, 66)
for bar in range(25, 33):
    strings(bar, "0:1.5 3?:.5 4:1 3?:.5 2?:.5", gayageum, 62)
sweep.hit(16, 3.1, 50, 62, beats=2)
sweep.hit(56, 3.0, 48, 54, beats=2)

# ------------------------------------------------- and under all of it, the city. No crackle: there'll be weather

city.bed("C4", 14, 24, vel=100)

assert min(n[2] for n in flute.notes) >= key("C4") and max(n[2] for n in flute.notes) <= key("G5"), "outside what the shakuhachi can do"
song.save()
