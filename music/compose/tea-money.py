"""Tea Money: making tea. 93.75 BPM, 60 bars, a lazy swing.

Scale: yo on F (F G Bb C D), the bright scale of Japanese folk and festival songs, with no half
steps at all. It is also exactly what the bamboo flute and the dan tranh recordings are tuned to
(the dan tranh one half step lower). The bass makes it feel like a friendly B flat major.

The shared motif, home fifth fourth sixth fifth, is F C Bb D C here. It hides in the flute's long
notes in bars 21 to 24 (F, C, Bb, D, C) and the bass plays it as a punch line in bar 39.

The running joke: whenever everyone stops to take a sip, the bamboo in the garden has the last word.
"""
from score import Song

song = Song("tea-money", "Tea Money", bars=60, beat_us=640_000, swing=0.6, seed=33)
song.section(1, "kettle")
song.section(5, "first cup")
song.section(13, "second cup")
song.section(21, "steam")
song.section(29, "pour")
song.section(33, "small talk")
song.section(41, "third cup")
song.section(49, "coins")
song.section(57, "last drop")

zither = song.part("dan tranh", program=107, late_ms=7, loose_ms=7, uneven=4, arch=8, hold=0.9)
sung = song.part("dan tranh vibrato", program=107, late_ms=8, loose_ms=8, uneven=3)
sweeps = song.part("dan tranh glissando", program=107, loose_ms=0, uneven=0)
flute = song.part("bamboo flute", program=73, late_ms=12, loose_ms=9, uneven=4, breath=True, hold=0.92)
bell = song.part("glass bell", program=98, late_ms=6, loose_ms=6, uneven=4, hold=0.6)
pad = song.part("pad", program=89, loose_ms=12, uneven=2, hold=1.0)
bass = song.part("bass", program=38, late_ms=20, loose_ms=6, uneven=4, hold=0.86)
kick = song.part("kick", channel=9, late_ms=3, loose_ms=4, uneven=4)
snare = song.part("snare", channel=9, late_ms=15, loose_ms=5, uneven=4)
hats = song.part("hats", channel=9, late_ms=2, loose_ms=6, uneven=6)
shaker = song.part("shaker", channel=9, late_ms=5, loose_ms=6, uneven=5)
block = song.part("woodblock", channel=9, late_ms=4, loose_ms=6, uneven=6)
ticks = song.part("ticks", channel=9, loose_ms=5, uneven=8)
knock = song.part("bamboo knock", channel=9, loose_ms=0, uneven=3)
rain = song.part("rain", program=122)
vinyl = song.part("vinyl", program=122)

KICK, RIM, SNARE, HAT, PEDAL, OPEN, SHAKE_DOWN, SHAKE_UP, WOOD, TICK, BAMBOO = 36, 37, 38, 42, 44, 46, 70, 82, 76, 80, 77

# ------------------------------------------------- first cup: the tune, with a sip at the end

zither.line(1, "Bb3+D4+F4+C5?:2 r:2 | r:4", vel=62)  # where the last glissando lands
zither.line(5, """
    F4:.5 G4:.25 Bb4:.75 D5:.5 C5!:1 r:1          | r:.5 Bb4:.25 C5:.25 Bb4:.5 G4:.5 r:2
  | D5:.5 C5:.25 D5:.25 F5!:.75 D5:.25 C5:1 r:1   | r:.5 G4:.25 Bb4:.25 C5:.5 Bb4:.5 C5~~:1.5 r:.5
  | F4:.5 G4:.25 Bb4:.75 D5:.5 F5!:1 r:1          | r:.5 D5:.25 C5:.25 D5:.5 Bb4:.5 G4:1.25 r:.75
  | r:.5 C5:.25 Bb4:.25 G4:.5 F4:.5 G4:.5 r:1.5   | r:4
""", vel=82)
sung.line(6, "r:2 F4:1.5 r:.5", vel=84)
sung.line(11, "r:2.5 Bb4:1.5", vel=88)

# ------------------------------------------------- second cup: the flute nods along in the gaps

zither.line(13, """
    F4:.5 G4:.25 Bb4:.75 D5:.5 C5!:1 r:1          | r:.5 Bb4:.25 C5:.25 Bb4:.5 G4:.5 F4~~:1 r:1
  | D5:.5 C5:.25 D5:.25 F5!:.75 D5:.25 C5:1 r:1   | r:.5 G4:.25 Bb4:.25 C5:.5 D5:.5 C5:1 r:1
  | (D4)F4:.5 G4:.25 Bb4:.75 D5:.5 F5!:.75 G5:.25 F5:1 | r:.5 D5:.25 C5:.25 D5:.5 Bb4:.5 r:2
  | r:.5 C5:.25 Bb4:.25 G4:.5 F4:.5 G4:.5 r:1.5   | r:4
""", vel=80)
sung.line(18, "r:2 G4:1.25 r:.75 | r:2.5 Bb4:1.5", vel=84)
flute.line(13, """
    r:3.25 D5:.25 F5:.5                           | G5:.5 r:2.5 F5:.25 G5:.25 Bb5:.5
  | r:3.25 Bb5:.25 G5:.5                          | F5:.5 r:2.5 G5/:1
  | r:4                                           | r:3 F5:.5 D5:.5
  | r:4                                           | r:4
""", vel=72)

# ------------------------------------------------- steam: the flute drifts up, the dan tranh ripples under it

flute.line(21, """
    r:.5 F5/:2 G5:.5 Bb5:1                        | C6:3 r:1
  | (C6)Bb5:1.5 C6:.5 D6:2                        | C6:2.5 r:1.5
  | r:.5 Bb5/:1 G5:.5 F5:2                        | G5:1 Bb5:1 (Bb5)G5:.5 F5:1 r:.5
  | D5/:1 F5:1 G5:2                               | F5:3 r:1
""", vel=84)
zither.line(21, """
    r:.75 D4:.25 G4:.5 Bb4:.5 r:.75 F4:.25 G4:.5 D4?:.5 | r:1.75 G4:.25 C5:.5 F5:.5 D5?:1
  | r:.75 F4:.25 Bb4:.5 D5:.5 r:.75 C5:.25 Bb4:.5 F4?:.5 | r:1.75 F4:.25 C5:.5 D5:.5 C5?:1
  | r:.75 D4:.25 G4:.5 Bb4:.5 r:.75 F4:.25 G4:.5 D4?:.5 | r:1.75 G4:.25 C5:.5 D5:.5 Bb4?:1
  | r:.75 D4:.25 F4:.5 C5:.5 r:.75 D5:.25 C5:.5 G4?:.5  | r:1.5 C4:.25 F4:.25 G4:.25 Bb4:.25 C5:.5 D5?:1
""", vel=58)

# ------------------------------------------------- pour: drums stop, one long ripple, and a breath

zither.line(29, """
    Bb3+D4+G4+C5+F5:3 r:1                         | r:4
  | G3+D4+F4+C5:3 r:1                             | r:4
""", vel=88)
flute.line(30, "r:1 D6??/:1 C6??:.5 Bb5??:1.5 | r:4 | r:1 Bb5?:.5 G5?:.5 F5?:2", vel=88)

# ------------------------------------------------- small talk: the bass says something, the dan tranh has an opinion

zither.line(34, """
    r:.5 F5:.25 D5:.25 C5:.5 D5:.25 C5:.25 Bb4:.5 G4:.5 r:1
  | r:4
  | r:.5 D5:.25 C5:.25 Bb4:.5 C5:.25 Bb4:.25 G4:.5 F4:.5 r:1
  | r:4
  | r:.5 (G5)G5:.25 F5:.25 D5:.5 F5:.25 D5:.25 C5:.5 Bb4:.5 r:1
  | r:.5 F4+C5:.25 r:1 F4+Bb4:.25 r:2
  | r:4
""", vel=82)
bass.line(33, """
    Bb1:.5 r:.25 Bb1?:.25 D2:.5 F2:.5 G2!/:.75 F2?:.25 D2:.5 r:.5
  | Bb1:.5 r:3 D2??:.5
  | G1:.5 r:.25 G1?:.25 Bb1:.5 D2:.5 F2!/:.75 D2?:.25 C2:.5 r:.5
  | G1:.5 r:3 Bb1??:.5
  | C2:.5 r:.25 C2?:.25 F2:.5 G2:.5 Bb2!/:.75 G2?:.25 F2:.5 r:.5
  | C2:.5 r:3.5
  | F1:.75 C2:.75 Bb1:.5 D2!:.5 C2:1 r:.5
  | r:3.25 F2?:.25 D2?:.5
""", vel=92)

# ------------------------------------------------- third cup: both play the tune, each in its own way

zither.line(41, """
    F4:.5 G4:.25 Bb4:.75 D5:.5 C5!:1 r:1          | r:.5 Bb4:.25 C5:.25 Bb4:.5 G4:.5 r:2
  | D5:.5 C5:.25 D5:.25 F5!:.75 D5:.25 C5:1 r:1   | r:.5 G4:.25 Bb4:.25 C5:.5 Bb4:.5 C5~~:1.5 r:.5
  | F4:.5 G4:.25 Bb4:.5 C5:.25 D5:.5 F5!:1 r:1    | r:.5 D5:.25 C5:.25 D5:.5 Bb4:.5 r:2
  | r:.5 C5:.25 Bb4:.25 G4:.5 F4:.5 G4:.5 r:1.5   | r:4
""", vel=82)
sung.line(42, "r:2 F4:1.5 r:.5", vel=84)
sung.line(46, "r:2 G4:1.25 r:.75 | r:2.5 Bb4:1.5", vel=88)
flute.line(41, """
    r:.75 Bb5:.75 D6?:.5 C6?:1.5 r:.5             | r:1 Bb5:.5 G5:.5 F5:1.5 r:.5
  | r:.5 D6??:.5 C6?:.5 Bb5:.5 C6?:1.5 r:.5       | r:1 G5:.5 Bb5:.5 C6?:1.5 r:.5
  | r:.75 Bb5:.75 D6?:.5 C6?:.5 Bb5:1 r:.5        | r:1 D6??:.5 Bb5:.5 G5:1.5 r:.5
  | r:.5 C6?:.25 Bb5:.25 G5:.5 F5:.5 G5:.5 Bb5:1.5 | r:4
""", vel=77)

# ------------------------------------------------- coins: short change, back and forth

zither.line(49, """
    r:.5 D5:.25 F5:.25 D5:.5 Bb4:.25 G4:.5 r:1.75 | r:2 C5:.25 D5:.25 F5:.5 D5:.5 C5:.5
  | r:.5 F5:.25 D5:.25 C5:.5 Bb4:.25 F4:.5 r:1.75 | r:2 Bb4:.25 C5:.25 D5:.5 C5:.5 Bb4:.5
  | r:.5 D5:.25 F5:.25 D5:.5 Bb4:.25 G4:.5 r:1.75 | r:2 C5:.25 D5:.25 F5:.5 G5:.5 F5:.5
  | D5:.5 C5:.25 Bb4:.25 C5:.5 G4:.5 F4:.5 G4:.25 Bb4:.25 C5:1 | r:4
""", vel=80)
flute.line(49, """
    r:2.25 G5:.25 Bb5:.5 D6?:.5 r:.5              | C6?:1 r:3
  | r:2.25 F5:.25 Bb5:.5 C6?:.5 r:.5              | Bb5:1 r:3
  | r:2.25 G5:.25 Bb5:.5 D6?:.5 r:.5              | C6?:1 r:3
  | r:4                                           | Bb5/:1.5 G5:.5 F5:1 r:1
""", vel=82)
bell.line(49, """
    r:3.5 F5:.25 C6:.25                           | r:1.5 C6?:.5 r:2
  | r:3.5 D5:.25 Bb5:.25                          | r:1.5 Bb5?:.5 r:2
  | r:3.5 F5:.25 C6:.25                           | r:1.5 C6?:.5 r:2
  | r:4                                           | r:3.5 D5:.25 Bb5:.25
""", vel=66)

# ------------------------------------------------- last drop

zither.line(57, """
    r:2 F4:.5 G4:.25 Bb4:1.25                     | r:4
  | r:2 Bb4:.5 D5:.25 C5:1.25                     | r:4
""", vel=82)


def ripple(bar, beat, notes, ms, vel):
    """A quick run over the open strings, faster in the middle, like a sleeve brushing past."""
    at = (bar - 1) * 4 + beat - 1
    names = notes.split()
    for i, name in enumerate(names):
        x = i / (len(names) - 1)
        zither.add(at, 0.9, name, vel - 34 + 26 * x)
        at += zither.seconds(ms * (1.35 - 0.6 * x))


ripple(8, 4.25, "C4 D4 F4 G4 Bb4 C5", 48, 66)
ripple(24, 4.3, "D5 C5 Bb4 G4 F4 D4", 46, 64)
ripple(44, 4.2, "F4 G4 Bb4 C5 D5 F5", 46, 66)
ripple(52, 1.0, "Bb5 G5 F5 D5 C5 Bb4 G4 F4", 52, 66)

# The recorded glissandi. Each one needs about a second to reach its last string.
DOWN, UP = 48, 50
sweeps.hit(12, 3.5, DOWN, 76, 4)   # runs down into the second cup
sweeps.hit(28, 3.55, DOWN, 80, 5)  # opens the pour
sweeps.hit(48, 3.0, UP, 70, 4)
sweeps.hit(60, 2.95, UP, 72, 4)    # and up, back to the kettle

# ------------------------------------------------- chords and bass

CHORDS = {  # mostly stacked fourths, which is what this scale gives you for free
    "Bb": ("D3+G3+C4+F4", "Bb1", "F2", "G2", "D2"), "Gm": ("D3+G3+Bb3+F4", "G1", "D2", "F2", "Bb1"),
    "C": ("F3+Bb3+D4+G4", "C2", "G2", "Bb2", "D2"), "F": ("F3+Bb3+C4+G4", "F1", "C2", "D2", "C2"),
    "Dm": ("F3+C4+D4+G4", "D2", "F2", "G2", "C2"),
}
LAZY = "{0}:.75 r:.5 {0}?:.25 r:.5 {1}:.5 {2}/:.5 {1}?:.25 r:.25 {3}?:.5"
BUSY = "{0}:.5 r:.25 {0}?:.25 {1}:.75 r:.25 {2}:.5 {1}:.5 r:.25 {3}?:.25 {3}:.5"
LONG = "{0}:2.5 r:.5 {1}?:.5 {3}?:.5"


def band(bar, names, groove, pad_vel=70, bass_vel=88):
    for i, name in enumerate(names.split()):
        notes, *tones = CHORDS[name]
        if pad_vel:
            for voice, k in enumerate(notes.split("+")):
                pad.hit(bar + i, 1, k, pad_vel - 3 * abs(voice - 1), beats=4)
        if groove:
            bass.line(bar + i, groove.format(*tones), bass_vel)


bass.line(3, "r:3.5 F2?:.25 F2?:.25 | Bb1:1 r:2 F1?:.5 F1:.5", vel=84)
band(1, "Bb Gm C F", None, 52)
band(5, "Bb Gm C F Bb Gm C", LAZY, 66)
bass.line(12, "Bb1:.75 r:2.75 F1?:.5", vel=88)
band(12, "Bb", None, 66)
band(13, "Bb Gm C F Bb Gm C", LAZY, 70)
bass.line(20, "Bb1:.75 r:2.5 F2?:.25 D2?:.5", vel=88)
band(20, "Bb", None, 70)
band(21, "Gm C Bb F Gm C Dm F", BUSY, 66, 78)
band(29, "Bb Bb Gm F", None, 70)
bass.line(29, "Bb1:3.5 r:.5 | r:4 | G1:3.5 r:.5 | F1:2 r:2", vel=78)
band(39, "C F", None, 62)  # a soft chord holds the room while the bamboo talks
band(41, "Bb Gm C F Bb Gm C", LAZY, 72)
bass.line(48, "Bb1:.75 r:2.5 F2?:.25 D2?:.5", vel=90)
band(48, "Bb", None, 72)
band(49, "Gm C Bb F Gm C F", BUSY, 76, 88)
bass.line(56, "Bb1:1 r:2.5 F1:.5", vel=90)
band(56, "Bb", None, 76)
bass.line(57, "Bb1:.75 r:2.75 D2?:.5 | G1:.75 r:3.25 | C2:.75 r:2.75 C2?:.5 | F1:1 r:3", vel=82)
band(57, "Bb Gm C F", None, 52)

# ------------------------------------------------- drums

block.grid(1, {WOOD: "x..o ..x. ..o. .... x..o ..x. .... .go."}, bars=4)
shaker.grid(1, {SHAKE_DOWN: "g... g... g... g...", SHAKE_UP: "..g. ..g. ..g. ..g."}, bars=3)
hats.grid(3, {PEDAL: ".... o... .... o..."}, bars=1)
kick.grid(4, {KICK: "x... .... .... ..o."})
snare.grid(4, {RIM: ".... .... .... o.go"})


def groove(bar, kicks, snares, hat, wood, bars, hit=SNARE, soft=-10):
    kick.grid(bar, {KICK: kicks}, bars)
    snare.grid(bar, {hit: snares}, bars, vel=soft)
    hats.grid(bar, {HAT: hat}, bars)
    block.grid(bar, {WOOD: wood}, bars, vel=-4)


groove(5, "x... ..x. ..x. .... x... ..x. ..o. ..o.", ".... o... .... o... .... o... .... o..g",
       "o.g. o.go o.g. o.g.", ".... .... ..o. ..g. .... .... .... .go.", 7, RIM, 0)
groove(13, "x... ..x. ..x. .... x... ..x. .ox. ....", ".... x... .... x... .... x..g .... x..g",
       "o.go o.g. o.go o.gg", "..g. .... ..o. .... .... .... ..g. .go.", 7)
shaker.grid(13, {SHAKE_DOWN: "g... g... g... g...", SHAKE_UP: "..g. ..g. ..g. ..g."}, bars=7)
hats.grid(16, {OPEN: ".... .... .... ..g."})
groove(21, "x... ..o. ..x. ...o x... ..x. ..x. ....", ".... x... .... x... .... x... ..g. x...",
       "o.gg o.g. o.gg o.g.", ".... .... .... ....", 7)
hats.grid(21, {OPEN: ".... .... .... .... .... .... .... ..o."}, bars=6, vel=-8)
shaker.grid(21, {SHAKE_DOWN: "g.g. g.g. g.g. g.g.", SHAKE_UP: ".g.g .g.g .g.g .g.g"}, bars=7, vel=-4)
kick.grid(28, {KICK: "x... ..o. .... ...."})
hats.grid(28, {HAT: "o.g. o... .... ...."})
for bar in (12, 20, 48):  # the sip: everyone stops on one, and comes back with a shrug
    kick.grid(bar, {KICK: "x... .... .... ...o"})
    snare.grid(bar, {RIM: ".... .... .... o.g.", SNARE: ".... .... .... ...g"}, vel=-6)
    hats.grid(bar, {HAT: "o... .... .... o.g."})

for bar in (33, 35, 37):  # small talk: the drums listen more than they play
    kick.grid(bar, {KICK: "x... ..x. ..x. .... o... .... .... ...."})
    hats.grid(bar, {HAT: "o.g. o.g. o.g. o.g. o... .... .... ...."})
    block.grid(bar, {WOOD: ".... .... .... ...o ..x. ...o ..x. x.o."})
    snare.grid(bar, {RIM: ".... o... .... o... .... .... .... o..."})
kick.grid(39, {KICK: "x..x ..x. x.x. ...."})
snare.grid(39, {RIM: "x..x ..x. x.x. ...."}, vel=-8)
block.grid(40, {WOOD: ".... .... .... .gox"})

groove(41, "x... ..x. ..x. .... x... ..x. .ox. ....", ".... x... .... x... .... x..g .... x.gg",
       "o.go o.gg o.go o.g.", "..g. .... ..o. .... ..g. .... ..o. .go.", 7)
shaker.grid(41, {SHAKE_DOWN: "g... g... g... g...", SHAKE_UP: "..g. ..g. ..g. ..g."}, bars=7, vel=4)
hats.grid(44, {OPEN: ".... .... .... ..o."})
groove(49, "x..o ..x. ..x. .... x... ..x. .ox. ..o.", ".... x... .... x... .... x..g ..g. x...",
       "o.gg o.go o.gg o.g.", "...o .... .... ..o. .... ..o. ...g ....", 7)
hats.grid(49, {OPEN: ".... .... ..g. .... .... .... .... ..o."}, bars=6, vel=-6)
shaker.grid(49, {SHAKE_DOWN: "g.g. g.g. g.g. g.g.", SHAKE_UP: ".g.g .g.g .g.g .g.g"}, bars=7, vel=-2)
kick.grid(56, {KICK: "x... .... .... ..o."})
snare.grid(56, {SNARE: ".... .... .... x.gg"}, vel=-10)
kick.grid(57, {KICK: "x... .... ..o. ...."}, bars=3, vel=-6)
snare.grid(57, {RIM: ".... o... .... o..."}, bars=3, vel=-4)
block.grid(57, {WOOD: "x..o ..x. ..o. .... x..o ..x. .... .go."}, bars=3)
shaker.grid(57, {SHAKE_DOWN: "g... g... g... g...", SHAKE_UP: "..g. ..g. ..g. ..g."}, bars=3)

# Small change: clicks from a phone and a monitor, scattered where nobody else plays.
ticks.grid(1, {TICK: ".... ...g .... .g.. ...g .... .... ...o"}, bars=4)
ticks.grid(5, {TICK: ".... .... ...g .... .... .g.. .... ...g .... ...g .... .... .g.. .... ...g ...."}, bars=7)
ticks.grid(13, {TICK: ".g.. .... ...g .... .... ...g .... .g.g"}, bars=7)
ticks.grid(33, {TICK: ".... .... .... .... ...g .... .g.. .gog"}, bars=6)
ticks.grid(41, {TICK: ".g.. .... ...g .... .... ...g .... .g.g"}, bars=7)
ticks.grid(49, {TICK: ".g.g .... .g.g .... ...g .g.. ...g .gog"}, bars=7)
ticks.grid(57, {TICK: ".... ...g .... .g.. ...g .... .... ...o"}, bars=3)

# The last word.
for bar, beat in ((4, 2.5), (12, 2.52), (20, 2.5), (32, 3.5), (40, 2.0), (40, 3.06), (48, 2.52), (60, 2.0)):
    knock.hit(bar, beat, BAMBOO, 92)

# ------------------------------------------------- the room

rain.bed("C4", 9, 17)
rain.knob(11, [(1, 96), (5, 84), (28, 84), (30, 110), (33, 84), (56, 84), (61, 96)])
vinyl.bed("C4", 7, 13)

song.save()
