"""Three Cups: tea. 93.75 BPM, 60 bars, a bossa that has had enough sleep.

Scale: yo on F (F G Bb C D), heard as a friendly B flat major, like Tea Money, so either can follow the
other.

One pot is good for three cups, so the tune comes three times. The first cup is the flute's. The second
one goes to the dan tranh, with the flute nodding along. The third they have together. And after every
cup somebody sets it down: three small clinks (glass bell), and the bamboo in the garden answers.

The shared motif, home fifth fourth sixth fifth, is F C Bb D C here. The bass says it once, very calmly,
in bars 29 to 33, while the other two are talking.
"""
from score import Song

song = Song("three-cups", "Three Cups", bars=60, beat_us=640_000, swing=0.56, seed=34)
song.section(1, "a table by the window")
song.section(5, "first cup")
song.section(17, "second cup")
song.section(29, "small talk")
song.section(37, "third cup")
song.section(49, "one more?")
song.section(57, "no, thank you")

flute = song.part("bamboo flute", program=73, late_ms=12, loose_ms=9, uneven=4, breath=True, hold=0.92)
zither = song.part("dan tranh", program=107, late_ms=7, loose_ms=7, uneven=4, arch=8, hold=0.9)
sweeps = song.part("dan tranh glissando", program=107, loose_ms=0, uneven=0)
gayageum = song.part("gayageum", program=107, late_ms=10, loose_ms=8, uneven=4, arch=6, hold=0.9)
bell = song.part("glass bell", program=98, late_ms=6, loose_ms=6, uneven=4, hold=0.6)
pad = song.part("pad", program=89, loose_ms=12, uneven=2, hold=1.0)
bass = song.part("bass", program=38, late_ms=14, loose_ms=6, uneven=4, hold=0.9)
kick = song.part("kick", channel=9, late_ms=3, loose_ms=4, uneven=4)
snare = song.part("snare", channel=9, late_ms=10, loose_ms=5, uneven=5)
hats = song.part("hats", channel=9, late_ms=2, loose_ms=6, uneven=6)
shaker = song.part("shaker", channel=9, late_ms=4, loose_ms=6, uneven=5)
block = song.part("woodblock", channel=9, late_ms=5, loose_ms=6, uneven=6)
knock = song.part("bamboo knock", channel=9, loose_ms=0, uneven=3)
vinyl = song.part("vinyl", program=122)

KICK, RIM, SNARE, HAT, PEDAL, OPEN, SHAKE_DOWN, SHAKE_UP, WOOD, BAMBOO = 36, 37, 38, 42, 44, 46, 70, 82, 76, 77

# ------------------------------------------------- first cup: the tune

TUNE = """
    r:.5 F5:.5 G5:.5 Bb5!:1 G5:.5 F5:1            | D5:1.5 F5:.5 G5:1.5 r:.5
  | r:.5 G5:.5 Bb5:.5 C6!:1 Bb5:.5 G5:1           | Bb5:2.5 r:1.5
  | r:.5 C6:.5 D6:.5 C6!:1 Bb5:.5 G5:1            | F5:1.5 G5:.5 F5:1.5 r:.5
  | r:.5 G5:.5 F5:.5 D5:1 F5:.5 G5:1              | F5:3 r:1
"""
flute.line(5, TUNE + """
  | r:1 D6?:.5 C6:.5 Bb5:1 G5:1                   | F5:.5 G5:.5 Bb5:2 r:1
  | r:1 C6?:.5 Bb5:.5 G5:.5 F5:1.5                | r:4
""", vel=80)
COMP = {  # what the zither does when somebody else has the tune: small chords off the beat
    "Bb": "r:.75 F4+Bb4?:.5 r:.25 D4+G4?:.5 r:.5 F4+Bb4:.75 r:.75", "Dm": "r:.75 F4+C5?:.5 r:.25 D4+G4?:.5 r:.5 F4+C5:.75 r:.75",
    "Gm": "r:.75 G4+Bb4?:.5 r:.25 D4+F4?:.5 r:.5 G4+Bb4:.75 r:.75", "C": "r:.75 G4+C5?:.5 r:.25 D4+G4?:.5 r:.5 G4+C5:.75 r:.75",
    "F": "r:.75 F4+C5?:.5 r:.25 D4+G4?:.5 r:.5 F4+Bb4:.75 r:.75", "stop": "Bb3+D4+F4+Bb4:1 r:3",
}


def comp(bar, names, vel):
    zither.line(bar, " | ".join(COMP[n] for n in names.split()), vel)


comp(3, "Gm F", 56)
comp(5, "Bb Dm Gm C Bb Dm C F Gm Dm C stop", 60)

# ------------------------------------------------- second cup: the zither's turn, with its own ornaments

zither.line(17, """
    r:.5 F4:.5 G4:.5 Bb4!:1 G4:.25 Bb4:.25 F4:1   | D4:1 C4:.25 D4:.25 F4:.5 G4:1.5 r:.5
  | r:.5 G4:.5 Bb4:.5 (D5)C5!:1 Bb4:.5 G4:1       | Bb4:.5 C5:.25 Bb4:.25 G4:.5 Bb4:1.25 r:1.25
  | r:.5 C5:.5 D5:.5 (F5)C5!:1 Bb4:.5 G4:1        | F4:1 G4:.25 F4:.25 D4:.5 F4:1.5 r:.5
  | r:.5 G4:.5 F4:.5 D4:.5 C4:.5 F4:.5 G4:1       | C4+F4+Bb4:2.5 r:1.5
  | r:1 D5?:.5 C5:.5 Bb4:.5 C5:.25 Bb4:.25 G4:1   | F4:.5 G4:.5 Bb4:2 r:1
  | r:1 C5?:.5 Bb4:.5 G4:.5 F4:1.5                | r:4
""", vel=82)
flute.line(17, """
    r:4                                           | r:3 D6?:.5 C6?:.5
  | Bb5?:.5 r:3.5                                 | r:2.75 F5:.25 G5:.25 Bb5:.75
  | r:4                                           | r:3 G5?:.5 Bb5?:.5
  | C6?:.5 r:3.5                                  | r:1.5 C6:.5 Bb5:.5 G5:1 r:.5
  | r:4                                           | r:3 F5?:.5 G5?:.5
  | Bb5?:.5 r:3.5                                 | r:4
""", vel=74)

# ------------------------------------------------- small talk: the low zither asks, the high one and the flute answer

gayageum.line(29, """
    G2:.75 D3:.25 G3:.5 Bb3:.5 D4:1 r:1           | r:4
  | G2:.75 D3:.25 F3:.5 G3:.5 Bb3:1 r:1           | r:4
  | C3:.75 G3:.25 Bb3:.5 C4:.5 D4:1 r:1           | r:4
  | F2:.75 C3:.25 F3:.5 G3:.5 C4:1 r:1            | r:4
""", vel=76)
zither.line(30, "r:.5 D5:.25 C5:.25 Bb4:.5 G4:1 r:1.5 | r:4 | r:4 | r:4 | r:.5 F5:.25 D5:.25 C5:.5 Bb4:.5 G4:.5 r:1.5", vel=78)
flute.line(32, "r:.5 D6?:.25 C6?:.25 Bb5:.5 G5:.5 F5:1 r:1 | r:4 | r:4 | r:4 | r:.5 G5:.5 Bb5/:1.5 r:1.5", vel=78)

# ------------------------------------------------- third cup: together

flute.line(37, TUNE + """
  | r:1 D6?:.5 C6:.5 Bb5:1 G5:1                   | F5:.5 G5:.5 Bb5:2 r:1
  | r:1 C6?:.5 Bb5:.5 G5:.5 F5:1.5                | r:4
""", vel=82)
zither.line(37, """
    F4+Bb4:.5 r:1 D4:.25 F4:.25 G4:.5 Bb4:.5 C5:1 | r:.5 C5:.25 Bb4:.25 G4:.5 F4:.5 D4:1 r:1
  | G4+Bb4:.5 r:1 F4:.25 G4:.25 Bb4:.5 C5:.5 D5:1 | r:.5 D5:.25 C5:.25 Bb4:.5 G4:.5 F4:.5 G4:.5 Bb4:1
  | F4+Bb4:.5 r:1 D4:.25 F4:.25 G4:.5 Bb4:.5 C5:1 | r:.5 C5:.25 Bb4:.25 G4:.5 F4:.5 D4:1 r:1
  | G4+C5:.5 r:1 Bb4:.5 G4:.5 F4:.5 D4:1          | C4+F4+G4+C5:2.5 r:1.5
  | r:.5 G4:.25 Bb4:.25 D5:.5 C5:.5 Bb4:1 r:1     | r:.5 C5:.25 Bb4:.25 G4:.5 F4:.5 G4:1 r:1
  | r:.5 G4:.25 Bb4:.25 C5:.5 Bb4:.5 G4:1 r:1     | r:4
""", vel=72)

# ------------------------------------------------- one more? a little show on all the strings

zither.line(49, """
    r:.5 D5:.25 F5:.25 D5:.5 Bb4:.25 C5:.25 D5:.5 Bb4:.5 G4:1
  | r:.5 C5:.25 D5:.25 C5:.5 Bb4:.25 G4:.25 F4:.5 G4:1.5
  | r:.5 Bb4:.25 C5:.25 D5:.5 F5:.5 D5:.25 C5:.25 Bb4:.5 C5:1
  | r:.5 Bb4:.25 G4:.25 F4:.5 G4:.25 Bb4:.25 C5:.5 F4:1.5
  | r:.5 D5:.25 F5:.25 G5:.5 F5:.25 D5:.25 C5:.5 Bb4:.5 D5:1
  | C5:.5 Bb4:.25 C5:.25 D5:.5 C5:.25 Bb4:.25 G4:.5 Bb4:1.5
  | r:.5 C5:.25 D5:.25 F5:.5 D5:.25 C5:.25 Bb4:.5 G4:.5 F4:1
  | r:4
""", vel=80)
flute.line(50, "r:2 D6?:1 C6?:1 | Bb5?:2 r:2 | r:2 C6?:1 Bb5?:1 | G5?:2 r:2 | r:4 | r:1 C6?:.5 D6?:.5 C6?:1 Bb5?:1", vel=70)

# ------------------------------------------------- no, thank you

flute.line(57, "r:.5 F5:.5 G5:.5 Bb5:1 G5:1.5 | F5:3 r:1 | r:1 D6?:.5 C6?:.5 Bb5?:2", vel=76)
comp(57, "Bb Gm C", 54)
bell.line(1, "r:2 F5?:.25 r:.25 Bb5?:.25 r:1.25 | r:4 | r:2.5 C6?:.5 r:1", vel=60)


def clink(bar):
    """Three cups are set down, and the bamboo says thank you."""
    for beat, name in ((2.0, "F5"), (2.5, "Bb5"), (3.0, "D6")):
        bell.hit(bar, beat, name, 70, beats=0.4)
    knock.hit(bar, 4.0, BAMBOO, 88)


for bar in (16, 28, 48, 56):
    clink(bar)
for bar, beat in ((4, 3.0), (36, 3.5), (60, 2.5)):
    knock.hit(bar, beat, BAMBOO, 86)
DOWN, UP = 48, 50
sweeps.hit(28, 3.55, DOWN, 66, 4)
sweeps.hit(60, 2.95, UP, 70, 4)  # and up, back to the first bar of whatever comes next

# ------------------------------------------------- chords and bass

CHORDS = {
    "Bb": ("D3+G3+C4+F4", "Bb1", "F2"), "Dm": ("F3+C4+D4+G4", "D2", "F2"), "Gm": ("D3+G3+Bb3+F4", "G1", "D2"),
    "C": ("F3+Bb3+D4+G4", "C2", "G2"), "F": ("F3+Bb3+C4+G4", "F1", "C2"),
}
BOSSA = "{0}:1.25 r:.25 {1}?:.25 r:.25 {1}:1.25 r:.25 {0}?:.5"
EASY = "{0}:2.5 r:.5 {1}?:1"


def band(bar, names, groove, pad_vel=70, bass_vel=88):
    for i, name in enumerate(names.split()):
        notes, root, fifth = CHORDS[name]
        for voice, k in enumerate(notes.split("+")):
            pad.hit(bar + i, 1, k, pad_vel - 3 * abs(voice - 1), beats=4)
        if groove:
            bass.line(bar + i, groove.format(root, fifth), bass_vel)


band(1, "Bb Gm", None, 54)
band(3, "Gm F", BOSSA, 56, 78)
band(5, "Bb Dm Gm C Bb Dm C F Gm Dm C", BOSSA, 66, 86)
bass.line(16, "Bb1:.75 r:2.5 F1?:.25 F1:.5", vel=88)
band(16, "Bb", None, 66)
band(17, "Bb Dm Gm C Bb Dm C F Gm Dm C", BOSSA, 68, 88)
bass.line(28, "Bb1:.75 r:3.25", vel=88)
band(28, "Bb", None, 66)
bass.line(29, "F2:3 r:1 | C2:3 r:1 | Bb1:3 r:1 | D2:3 r:1 | C2:3.5 r:.5 | C2:2 r:2 | F1:3 r:1 | F1:1.5 r:1.5 F1?:.5 F1:.5", vel=84)  # the motif
band(29, "Gm Gm Gm Gm C C F F", None, 76)
band(37, "Bb Dm Gm C Bb Dm C F Gm Dm C", BOSSA, 70, 90)
bass.line(48, "Bb1:.75 r:2.5 D2?:.25 D2:.5", vel=90)
band(48, "Bb", None, 68)
band(49, "Gm C Bb F Gm C F", BOSSA, 70, 88)
bass.line(56, "Bb1:.75 r:3.25", vel=88)
band(56, "Bb", None, 66)
band(57, "Bb Gm C F", EASY, 56, 80)

# ------------------------------------------------- drums: a shaker, a stick on the rim, and no hurry

CLAVE = "x..x ..x. ..x. .x.."
shaker.grid(1, {SHAKE_DOWN: "o.g. o.g. o.g. o.g.", SHAKE_UP: ".g.g .g.g .g.g .g.g"}, bars=60, vel=-2)
block.grid(1, {WOOD: CLAVE}, bars=4, vel=-10)
kick.grid(3, {KICK: "x..o x..o x..o x..."}, bars=2, vel=-8)


def bossa(bar, bars, rim=0, loud=0, snares=None):
    kick.grid(bar, {KICK: "x..o x..o x..o x..o"}, bars, vel=-6 + loud)
    snare.grid(bar, {RIM: CLAVE}, bars, vel=rim)
    hats.grid(bar, {HAT: "o.g. o.g. o.g. o.go"}, bars, vel=-6 + loud)
    if snares:
        snare.grid(bar, {SNARE: snares}, bars, vel=-16 + loud)


bossa(5, 11, rim=-8)
bossa(17, 11, rim=-6, loud=2)
block.grid(18, {WOOD: ".... .... .... ..g. .... .... .... .ogo"}, bars=10, vel=-6)
bossa(37, 11, rim=-4, loud=4, snares=".... g..g .... g... .... g..g .... g.gg")
hats.grid(37, {OPEN: ".... .... .... .... .... .... .... ..g."}, bars=10)
bossa(49, 7, rim=-4, loud=4, snares=".... g..g .... g... .... g..g .... g.gg")
bossa(57, 3, rim=-10, loud=-4)
for bar in (16, 48):  # the cup is down: one beat, and a small shrug to come back in
    kick.grid(bar, {KICK: "x... .... .... ..o."}, vel=-4)
    snare.grid(bar, {RIM: ".... .... .... o.go"}, vel=-4)
kick.grid(28, {KICK: "x... .... .... ...."}, vel=-4)
kick.grid(56, {KICK: "x... .... .... ...."}, vel=-4)
kick.grid(29, {KICK: "x... .... o... ...."}, bars=7, vel=-8)
block.grid(29, {WOOD: "..x. ...o .... .... .... x..o ..x. x.o."}, bars=7, vel=-4)
hats.grid(29, {PEDAL: ".... o... .... o..."}, bars=7, vel=-4)
kick.grid(36, {KICK: "x... .... .... o.oo"}, vel=-4)

# ------------------------------------------------- the room: the same old record as in Tea Money

vinyl.bed("C4", 7, 13)

song.save()
