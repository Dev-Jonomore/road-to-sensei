"""Lantern River: meditation. 75 BPM, 48 bars, swung. The hopeful one.

Scale: hirajoshi (D Eb G A Bb) like the other two, but it leans on Eb instead of G. The same five notes
sound like the lights are back on. Bars 21 to 28 move the two bridges, A down to Ab and Bb up to C.

The river is the dan tranh: eight notes in every bar, always moving, never in a hurry. The lanterns are
glass bells that come by now and then. The koto has the tune, and the shared motif, D A G Bb A, is the
turn in the middle of it: the end of bar 10 and all of bar 11.
"""
from score import Song

song = Song("lantern-river", "Lantern River", bars=48, beat_us=800_000, swing=0.6, seed=13)
song.section(1, "river")
song.section(5, "first lantern")
song.section(13, "many lanterns")
song.section(21, "under the bridge")
song.section(29, "everyone is here")
song.section(37, "around the bend")
song.section(45, "out of sight")

river = song.part("dan tranh", program=107, late_ms=4, loose_ms=8, uneven=5, hold=0.9)
koto = song.part("koto", program=107, late_ms=12, loose_ms=8, uneven=3, arch=9)
gayageum = song.part("gayageum", program=107, late_ms=9, loose_ms=8, uneven=4, arch=7)
shakuhachi = song.part("shakuhachi", program=77, late_ms=5, loose_ms=14, uneven=2, breath=True)
bell = song.part("glass bell", program=98, late_ms=14, loose_ms=9, uneven=4, hold=0.6)
pad = song.part("pad", program=89, loose_ms=12, uneven=2, hold=1.0)
bass = song.part("bass", program=38, late_ms=14, loose_ms=5, uneven=3, hold=0.92)
kick = song.part("kick", channel=9, late_ms=4, loose_ms=4, uneven=3)
snare = song.part("snare", channel=9, late_ms=17, loose_ms=5, uneven=4)
hats = song.part("hats", channel=9, late_ms=2, loose_ms=6, uneven=5)
shaker = song.part("shaker", channel=9, late_ms=6, loose_ms=7, uneven=5)
rain = song.part("rain", program=122)

KICK, RIM, SNARE, HAT, PEDAL, OPEN, SHAKE_DOWN, SHAKE_UP = 36, 37, 38, 42, 44, 46, 70, 82

# ------------------------------------------------- the river: up, over a stone, and down again

WATER = {
    "Eb": "Eb4!:.5 G4?:.5 A4?:.5 D5:.5 A4?:.5 G4?:.5 Bb4:.5 G4?:.5",
    "Bb": "D4!:.5 G4?:.5 Bb4?:.5 D5:.5 Bb4?:.5 G4?:.5 A4:.5 G4?:.5",
    "G": "D4!:.5 G4?:.5 A4?:.5 Bb4:.5 A4?:.5 G4?:.5 D4:.5 G4?:.5",
    "D": "D4!:.5 G4?:.5 A4?:.5 D5:.5 A4?:.5 G4?:.5 A4:.5 D4?:.5",
    "A": "Eb4!:.5 A4?:.5 G4?:.5 D5:.5 G4?:.5 A4?:.5 Eb4:.5 G4?:.5",
    "Ab": "Eb4!:.5 G4?:.5 C5?:.5 D5:.5 C5?:.5 Ab4?:.5 G4:.5 Eb4?:.5",
    "Cm": "Eb4!:.5 G4?:.5 C5?:.5 Eb5:.5 D5?:.5 C5?:.5 G4:.5 Eb4?:.5",
    "Gs": "D4!:.5 G4?:.5 C5?:.5 D5:.5 C5?:.5 G4?:.5 C4:.5 D4?:.5",
    # the same with a splash at the end
    "Bb*": "D4!:.5 G4?:.5 Bb4?:.5 D5:.5 Bb4?:.5 G4?:.5 G4?:.25 A4?:.25 Bb4:.25 D5:.25",
    "D*": "D4!:.5 G4?:.5 A4?:.5 D5:.5 A4?:.5 G4?:.5 A4?:.25 Bb4?:.25 D5:.25 G5:.25",
    "still": "D4!:.5 G4?:.5 A4?:.5 D5:1 r:1.5",
}


def flow(bar, names, vel):
    river.line(bar, " | ".join(WATER[name] for name in names.split()), vel)


flow(1, "Eb Bb G D*", 62)
flow(5, "Eb Bb G D Eb Bb A D*", 54)
flow(13, "Eb Bb* G D Eb Bb* A D*", 54)
flow(21, "Ab Ab Cm Gs Ab Cm Gs D", 58)
flow(29, "Eb Bb* G D Eb Bb* A D*", 55)
flow(37, "Eb Bb G D Eb Bb* A D", 64)
flow(45, "Eb Bb A still", 60)

# ------------------------------------------------- the tune

koto.line(5, """
    r:1 G4:.75 A4:.25 Bb4:1 D5:1          | D5:1.5 Bb4:.5 A4:1 G4:1
  | r:.5 Bb4:.5 A4:.5 G4:.5 D4:2          | r:2 D4:.5 G4:.5 A4:1
  | Bb4!:1.5 A4:.5 G4:1 Eb4:1             | G4:1 D4:1.5 r:.5 D4:1
  | A4!:1.5 G4:.5 Bb4:1 A4:1              | A4~:2.5 r:1.5
""", vel=84)
koto.line(13, """
    r:1 G4:.5 A4:.5 Bb4:.75 D5:1.25       | D5:1 (D5)G5:.5 D5:.5 Bb4:.5 A4:.5 G4:1
  | r:.5 Bb4:.5 A4:.5 G4:.5 D4:1 G4:1     | A4%:2.5 r:1.5
  | Bb4!:1 D5:.5 Bb4:.5 A4:.5 G4:.5 Eb4:1 | G4:.5 A4:.5 D4:1.5 r:.5 D4:1
  | A4!:1.5 G4:.5 Bb4:1 A4:.5 G4:.5       | D4+G4+A4:2.5 r:1.5
""", vel=86)
bell.line(13, """
    r:4 | r:3.5 D6?:.5 | r:4 | r:2.5 A5?:.5 D6?:1 | r:4 | r:3.5 Bb5?:.5 | r:4 | r:2.5 G5?:.5 A5?:.5 D6?:.5
""", vel=58)

# ------------------------------------------------- under the bridge: it's darker, and somebody plays there

shakuhachi.line(21, """
    r:1 C5/:2 D5:1                        | Eb5:1.5 D5:.5 C5:2
  | G4:3 r:1                              | r:4
  | r:1 C5/:1 Ab4:1 G4:1                  | Eb4:1 G4:3
  | r:1 C5/:.5 D5:1.5 C5:1                | D5:3 r:1
""", vel=84)
gayageum.line(21, """
    Ab2:1.5 Eb3:1 C4?:1.5                 | Ab2:1.5 Eb3:1 G3?:1.5
  | C3:1.5 G3:1 C4?:1.5                   | G2:1 D3:.5 G3:.5 C4:.5 D4:1.5
  | Ab2:1.5 Eb3:1 C4?:1.5                 | C3:1.5 G3:1 Eb3?:1.5
  | G2:1.5 D3:1 C4?:1.5                   | D3:1 A3:.5 D4:.5 G4?:2
""", vel=62)
bell.line(24, "r:3 D6??:1 | r:4 | r:4 | r:4 | r:3 A5?:1", vel=56)

# ------------------------------------------------- everyone is here: the tune with an answer from the other bank

koto.line(29, """
    r:1 G4:.75 A4:.25 Bb4:1 D5!:1         | D5:1.5 Bb4:.5 A4:1 G4:1
  | r:.5 Bb4:.5 A4:.5 G4:.5 D4:2          | r:2 D4:.5 G4:.5 A4:1
  | Bb4!:1.5 A4:.5 G4:1 Eb4:1             | G4:1 D4:1.5 r:.5 D4:1
  | A4!:1.5 G4:.5 Bb4:1 A4:1              | G4+A4+D5:3 r:1
""", vel=88)
shakuhachi.line(29, """
    r:4                                   | r:4
  | r:2.5 D5/:1.5                         | Bb4:1 A4:.5 G4:1.5 r:1
  | r:4                                   | r:2 A4/?:1 Bb4?:1
  | D5?:2 r:2                             | r:1.5 D5/:1 Bb4:.5 A4:1
""", vel=78)
gayageum.line(29, """
    Eb2:1 r:3                             | r:2.5 D3:.5 G3:.5 Bb3:.5
  | G2:1 r:3                              | r:1.5 A2:.5 D3:.5 G3:.5 A3:1
  | Eb3:1 r:3                             | r:2.5 Bb2:.5 D3:.5 G3:.5
  | A2:1 r:3                              | r:2 D3:.5 G3:.5 A3:1
""", vel=70)
bell.line(29, "r:3.5 D6?:.5 | r:4 | r:4 | r:4 | r:3.5 Bb5?:.5 | r:4 | r:3.5 A5?:.5 | r:3 D6?:1", vel=58)

# ------------------------------------------------- around the bend: the low strings take the tune, half as fast

gayageum.line(37, """
    r:2 G3:1.5 A3:.5                      | Bb3:2 D4:2
  | Bb3:1 A3:1 G3:2                       | D3:3 r:1
  | Bb3:2.5 A3:.5 G3:1                    | D3:2 r:1 D3:1
  | A3!:1.5 G3:.5 Bb3:1 A3:1              | A3~:3 r:1
""", vel=78)
koto.line(40, "r:2 D5?:1 A4?:1 | r:4 | r:4 | r:4 | r:1 D5?:.5 A4?:.5 G4?:2", vel=78)
bell.line(38, "r:2.5 D6?:.5 A5?:1 | r:4 | r:4 | r:2.5 Bb5?:.5 G5?:1 | r:4 | r:3 D6?:1", vel=56)

# ------------------------------------------------- out of sight

koto.line(45, "r:1 D5?:1 Bb4?:2 | r:2 A4?:2 | r:1 G4?:1 Eb4?:2 | D4??:4", vel=80)

# ------------------------------------------------- chords and bass

CHORDS = {
    "Eb": ("Eb3+G3+D4+A4", "Eb2", "Bb1"), "Bb": ("D3+A3+D4+G4", "Bb1", "D2"), "G": ("D3+Bb3+D4+G4", "G1", "D2"),
    "D": ("D3+A3+D4+G4", "D2", "A1"), "A": ("Eb3+A3+D4+G4", "A1", "Eb2"),
    "Ab": ("Eb3+G3+C4+D4", "Ab1", "Eb2"), "Cm": ("Eb3+G3+D4+G4", "C2", "G1"), "Gs": ("D3+G3+C4+D4", "G1", "D2"),
    "Dl": ("D3+G3+A3+D4", "D2", "A1"),
}
LONG = "{0}:3 r:1"
SWAY = "{0}:1.5 r:1 {0}?:.5 {1}:1"
STEP = "{0}:1.5 r:.25 {0}?:.25 {1}:.75 r:.25 {0}?:.5 {1}?:.5"


def band(bar, names, groove, pad_vel, bass_vel=84):
    for i, name in enumerate(names.split()):
        notes, root, other = CHORDS[name]
        for voice, k in enumerate(notes.split("+")):
            pad.hit(bar + i, 1, k, pad_vel - 3 * abs(voice - 1), beats=4)
        if groove:
            bass.line(bar + i, groove.format(root, other), bass_vel)


band(1, "Eb Bb G D", None, 76)
bass.line(4, "r:3 A1?:1", vel=78)
band(5, "Eb Bb G D Eb Bb A D", LONG, 74, 80)
band(13, "Eb Bb G D Eb Bb A D", SWAY, 72, 86)
band(21, "Ab Ab Cm Gs Ab Cm Gs Dl", LONG, 86, 80)
band(29, "Eb Bb G D Eb Bb A D", STEP, 74, 88)
band(37, "Eb Bb G D Eb Bb A D", LONG, 80, 80)
band(45, "Eb Bb A Dl", None, 78)
bass.line(45, "Eb2:3.5 r:.5 | Bb1:3.5 r:.5 | A1:3.5 r:.5 | D2:3 r:1", vel=76)

# ------------------------------------------------- drums

shaker.grid(1, {SHAKE_DOWN: "g...g...g...g...", SHAKE_UP: "..g...g...g...g."}, bars=4, vel=-8)
kick.grid(5, {KICK: "x.........o..... x..............."}, bars=8, vel=-6)
snare.grid(5, {RIM: "....o.......o... ....o.......o.g."}, bars=8, vel=-6)
shaker.grid(5, {SHAKE_DOWN: "g...g...g...g...", SHAKE_UP: "..g...g...g...g."}, bars=8, vel=-6)
hats.grid(9, {HAT: "o.g.o.g.o.g.o.g."}, bars=4, vel=-8)

kick.grid(13, {KICK: "X.....o...x..... x..o......x....."}, bars=6)
kick.grid(19, {KICK: "X.....o...x..... x..o......x...o."})
snare.grid(13, {SNARE: "....x.......x... ....x.......x..g"}, bars=6, vel=-10)
snare.grid(19, {SNARE: "....x.......x... ....x..g....x.gg"}, vel=-10)
hats.grid(13, {HAT: "o.g.o.ggo.g.o.g. o.g.ogg.o.g.o.gg"}, bars=8)
hats.grid(14, {OPEN: "..............o. ................"}, bars=7, vel=-10)
shaker.grid(13, {SHAKE_DOWN: "g...g...g...g...", SHAKE_UP: "..g...g...g...g."}, bars=8)

kick.grid(21, {KICK: "o............... o.........g....."}, bars=8)
snare.grid(21, {RIM: "............o... ....g.......o..."}, bars=8, vel=-6)
shaker.grid(23, {SHAKE_DOWN: "g.......g.......", SHAKE_UP: "....g.......g..."}, bars=6)
hats.grid(28, {HAT: "........o.g.o.gg"}, vel=-4)

kick.grid(29, {KICK: "X..o..x...x..... x..o..o...x..o.."}, bars=8)
snare.grid(29, {SNARE: "....x.......x... ....x..g....x.g."}, bars=6, vel=-8)
snare.grid(35, {SNARE: "....x.......x..g ....x....g.gx..."}, vel=-8)
hats.grid(29, {HAT: "o.ggo.g.o.ggo.g. o.g.ogg.o.g.oggg"}, bars=8)
hats.grid(30, {OPEN: "..............o. ................"}, bars=7, vel=-8)
hats.grid(29, {PEDAL: "....g.......g..."}, bars=8)
shaker.grid(29, {SHAKE_DOWN: "g.g.g.g.g.g.g.g.", SHAKE_UP: ".g.g.g.g.g.g.g.g"}, bars=8, vel=-6)

kick.grid(37, {KICK: "x.........o..... o..............."}, bars=8, vel=-4)
snare.grid(37, {RIM: "............o... ............o..g"}, bars=8, vel=-4)
shaker.grid(37, {SHAKE_DOWN: "g...g...g...g...", SHAKE_UP: "..g...g...g...g."}, bars=8, vel=-4)
kick.grid(45, {KICK: "o............... ................"}, bars=4, vel=-4)
shaker.grid(45, {SHAKE_DOWN: "g...g...g...g...", SHAKE_UP: "..g...g...g...g."}, bars=3, vel=-10)

# ------------------------------------------------- the room: the same rain again, a little lighter

rain.bed("C4", 9, 17)
rain.knob(11, [(1, 102), (5, 88), (13, 82), (21, 102), (29, 80), (37, 92), (49, 104)])

song.save()
