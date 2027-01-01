"""Midnight Oil: meditation. 75 BPM, 48 bars, swung, lofi.

Scale: hirajoshi (D Eb G A Bb), the tuning the recorded koto already has, felt as G minor.
Bars 25 to 31 move to kumoi-joshi (D Eb G Ab C). A koto player gets there by sliding two
bridges, A down to Ab and Bb up to C, and slides them back in bar 32.

The motif all three tracks share is D A G Bb A: home, fifth, fourth, sixth, fifth, counted from D.
The koto says it in bars 1 and 2.
"""
from score import Song

song = Song("midnight-oil", "Midnight Oil", bars=48, beat_us=800_000, swing=0.6, seed=11)
song.section(1, "lamp")
song.section(9, "oil")
song.section(17, "six panes")
song.section(25, "breath")
song.section(33, "cat")
song.section(41, "embers")

koto = song.part("koto", program=107, late_ms=12, loose_ms=8, uneven=3, arch=9)
gayageum = song.part("gayageum", program=107, late_ms=8, loose_ms=8, uneven=4, arch=7)
shakuhachi = song.part("shakuhachi", program=77, late_ms=5, loose_ms=14, uneven=2, breath=True)
bell = song.part("glass bell", program=98, late_ms=16, loose_ms=8, uneven=3, hold=0.6)
pad = song.part("pad", program=89, loose_ms=12, uneven=2, hold=1.0)
bass = song.part("bass", program=38, late_ms=12, loose_ms=5, uneven=3, hold=0.94)
kick = song.part("kick", channel=9, late_ms=4, loose_ms=4, uneven=3)
snare = song.part("snare", channel=9, late_ms=17, loose_ms=5, uneven=4)
hats = song.part("hats", channel=9, late_ms=2, loose_ms=6, uneven=5)
shaker = song.part("shaker", channel=9, late_ms=6, loose_ms=7, uneven=5)
rain = song.part("rain", program=122)

KICK, RIM, SNARE, HAT, PEDAL, OPEN, SHAKE_DOWN, SHAKE_UP = 36, 37, 38, 42, 44, 46, 70, 82

# ------------------------------------------------- lamp: the motif, nearly alone

koto.line(1, """
    r:1 D4:1 A4!:1.5 G4:.5                | Bb4:.5 A4%:3.5
  | r:4                                   | r:2 D4??:1 A3??:1
  | r:1 D4:1 A4!:1.5 G4:.5                | Eb4:.5 D4~:3.5
  | r:4                                   | r:1 D4+G4+A4:3
""", vel=80)
gayageum.line(1, """
    G2:4                                  | Bb2:4
  | Eb2:1.5 Bb2:.5 G3:.5 D4:.75 Bb3?:.75  | D2:1.5 A2:.5 G3?:2
  | G2:4                                  | Bb2:4
  | Eb2:1.5 Bb2:.5 G3:.5 Bb3:.5 D4?:1     | D2:4
""", vel=62)

# ------------------------------------------------- oil: the whole song

koto.line(9, """
    r:1 D4:.75 A4!:1.5 G4:.75             | Bb4:.5 A4~:2 r:1.5
  | r:.5 G4:1 Eb4:.5 D4:1.25 Bb3?:.75     | A3:.75 D4%:2.25 r:1
  | r:1 D4:.75 A4:.75 G4:.5 Bb4:1         | (A5)G5:1 D5:.75 A4:1.5 r:.75
  | r:.5 Bb4:.5 A4:.5 G4:1 Eb4:.5 D4:1    | G3+D4+G4:2.5 r:1.5
""", vel=84)
gayageum.line(9, """
    r:4                                   | r:2.5 D3:.5 A3:.5 G3:.5
  | r:4                                   | r:2 D3:.5 G3:.5 A3%:1
  | r:4                                   | r:2.25 Eb3:.25 D3:.5 A2:1
  | r:4                                   | r:1.5 G2:.5 D3:.5 A3:.5 Bb3:1
""", vel=68)

# ------------------------------------------------- six panes: six notes in every bar
# The koto answers from an octave above with the same motif, like light on the glass.

gayageum.line(17, """
    G2!:.75 D3:.75 A3:.5 Bb3:.75 A3?:.75 D3?:.5
  | Bb2!:.75 D3:.75 G3:.5 A3:.75 D4?:.75 A3?:.5
  | Eb2!:.75 Bb2:.75 G3:.5 D4:.75 Bb3?:.75 G3?:.5
  | D2!:.75 A2:.75 G3:.5 A3:.75 D4?:.75 A3?:.5
  | Eb2!:.75 Bb2:.75 G3:.5 Bb3:.75 D4?:.75 G3?:.5
  | A2!:.75 Eb3:.75 G3:.5 D4:.75 G3?:.75 Eb3?:.5
  | D3!:.75 A2:.75 D3:.5 G3:.75 A3?:.75 D4?:.5
  | G2!:.75 D3:.75 G3:.5 D4:2
""", vel=66)
koto.line(17, """
    r:4                                   | r:1 D5:.75 A5?:1.5 G5?:.75
  | Bb5?:.5 A5?:2 r:1.5                   | r:4
  | r:1.5 G4:.5 A4:.5 Bb4%:1.5            | r:.5 Bb4?:.5 A4:1 G4:.5 Eb4:1.5
  | D4~:2.5 r:1.5                         | r:1.5 G4*:2.5
""", vel=78)

# ------------------------------------------------- breath: two bridges move, the shakuhachi sings
# The same motif a fourth higher and twice as slow: G D C Eb D.

shakuhachi.line(25, """
    G4/:2 D5/:3 C5:1 Eb5:1 D5:4 r:1       | r:4
  | C5/:3 Ab4:1                           | G4:3 r:1
  | r:1 Eb4:1 D4:3.5 r:2.5
""", vel=84)
koto.line(25, """
    r:4                                   | r:2 C4+Eb4+G4:2
  | r:4                                   | r:.5 G4:.5 D4:.5 C4:.5 G3:2
  | r:4                                   | r:2.5 G3?:.5 C4:.5 D4:.5
  | r:4                                   | r:2 D4+G4+A4:2
""", vel=72)
gayageum.line(25, """
    C3:1.5 G3:1 D4?:1.5                   | Ab2:1.5 Eb3:1 C4?:1.5
  | Eb3:1.5 G3:1 D4?:1.5                  | G2:1.5 D3:1 C4?:1.5
  | Ab2:1.5 G3:1 C4?:1.5                  | C3:1.5 Eb3:1 G3?:1.5
  | D3:1.5 G3:1 C4?:1.5                   | D3:1.5 G3:1 A3:1.5
""", vel=60)

# ------------------------------------------------- cat: the song again, answered with quick small steps

koto.line(33, """
    r:1 D4:.75 A4!:1.5 G4:.75             | Bb4:.5 A4:1 r:2.5
  | r:1 A4:.5 Bb4:.5 G5:1 A5?:1           | G5:.5 D5:.5 A4%:2 r:1
  | r:.5 Bb4:.5 A4:.5 G4:.5 Eb4:.5 D4:1.5 | r:1 (D4)Eb4:.5 G4:.5 A4~:2
  | r:.5 Bb4:.5 A4:.5 G4:.5 A3:.5 D4:1.5  | G3+Bb3+D4+G4:3 r:1
""", vel=86)
gayageum.line(33, """
    G2:1 r:3                              | r:1.5 Eb3:.25 G3:.25 Bb3:.5 D4:.5 Bb3:1
  | Bb2:1 r:3                             | r:2 D3:.25 G3:.25 A3:.5 G3:1
  | Eb3:1 r:3                             | r:2.5 A2:.25 D3:.25 G3:1
  | Eb3:1 r:3                             | r:1.5 G2:.5 D3:.25 G3:.25 A3:.5 Bb3:1
""", vel=70)
bell.line(34, "r:2.5 Bb5:.5 A5:1 | r:4 | r:3 D6?:1 | r:4 | r:3 A5?:.5 Bb5?:.5", vel=58)

# ------------------------------------------------- embers: the motif once more, four times as slow

koto.line(41, """
    r:2 D4:2                              | A4%:4
  | r:2 G4:2                              | Bb4:1 A4~:3
  | r:4                                   | r:2 Eb4?:.5 D4?:1.5
""", vel=82)
gayageum.line(41, """
    Eb3:1.5 Bb3:1 G3?:1.5                 | Bb2:1.5 D3:1 G3?:1.5
  | A2:1.5 Eb3:1 G3?:1.5                  | D3:1.5 A3:1 G3?:1.5
  | Eb2:1.5 Bb2:1 G3?:1.5                 | A2:1.5 Eb3:2.5
  | D2:1.5 A2:1 G3?:1.5                   | D2:2.5 A2?:1.5
""", vel=60)

# ------------------------------------------------- chords and bass
# i III VI v, then VI ii v i. The scale has only five notes, the bass gives them a new colour each bar.

CHORDS = {
    "G": "D3+Bb3+D4+A4", "Bb": "D3+A3+D4+G4", "Eb": "Eb3+Bb3+D4+G4", "D": "D3+A3+D4+G4", "A": "Eb3+A3+D4+G4",
    "Eb high": "Eb3+G3+D4+Bb4", "A open": "Eb3+A3+G4", "D high": "D3+G3+D4+A4", "D low": "D3+G3+A3+D4",
    "Cm": "Eb3+G3+D4+G4", "Cm low": "Eb3+G3+C4+Eb4", "Ab": "Eb3+G3+C4+D4", "G sus": "D3+G3+C4+D4", "D7 sus": "D3+G3+C4+G4",
    "Eb low": "Eb3+G3+D4", "Bb low": "D3+A3+D4", "A low": "Eb3+G3+A3",
}


def chords(bar, names, vel, beats=4):
    for i, name in enumerate(names.split(", ")):
        for voice, k in enumerate(CHORDS[name].split("+")):
            pad.hit(bar, 1 + i * beats, k, vel - 3 * abs(voice - 1), beats=beats)


chords(1, "G, Bb, Eb high, D high, G, Bb, Eb, D", 76)  # the top voice hums A G Bb A
chords(9, "G, Bb, Eb, D, Eb, A, D, G", 70)
chords(21, "Eb high, A open, D high, G", 74)  # the pad rests for the first half of six panes
chords(25, "Cm, Cm low, Ab, G sus, Ab, Cm low, D7 sus, D low", 84)
chords(33, "G, Eb, Bb, D", 76)
chords(37, "Eb, D, G, Bb, Eb", 78, beats=2)  # twice as fast at the top of the loop
pad.line(39, "r:2 Eb3:1 D3:1", 78)
for k in ("A3", "D4", "G4"):
    pad.hit(39, 3, k, 75, beats=2)
chords(40, "G", 78)
chords(41, "Eb low, Bb low, A low, D low, Eb low, A low, D low, D low", 76)

bass.line(5, "G1:3.5 r:.5 | Bb1:3.5 r:.5 | Eb2:3.5 r:.5 | D2:3 A1?:1", vel=78)
bass.line(9, """
    G1:1.5 r:1 G1?:.5 D2?:1               | Bb1:1.5 r:1.25 Bb1?:.25 D2:1
  | Eb2:1.5 r:1 Eb2?:.5 Bb1:1             | D2:1.5 r:1 D2?:.5 A1:1
  | Eb2:1.5 r:1 Eb2?:.5 Bb1:1             | A1:1.5 r:1.25 A1?:.25 Eb2:1
  | D2:1.5 r:1 D2?:.5 A1:1                | G1:2.5 r:.5 G1?:1
""", vel=86)
bass.line(17, """
    G1:2.5 r:.5 D2?:1                     | Bb1:2.5 r:.5 D2?:1
  | Eb2:2.5 r:.5 Bb1?:1                   | D2:2.5 r:.5 A1?:.5 D2?:.5
  | Eb2:1.5 r:1 Eb2?:.5 Bb1:1             | A1:1.5 r:1 A1?:.5 Eb2:1
  | D2:1.5 r:1 D2?:.5 A1:1                | G1:3 r:1
""", vel=84)
bass.line(25, "C2:3 r:1 | Ab1:3 r:1 | Eb2:3 r:1 | G1:3 r:1 | Ab1:3 r:1 | C2:3 r:1 | D2:3 r:1 | D2:2.5 A1?:1.5", vel=80)
bass.line(33, """
    G1:1.5 r:.25 G1?:.5 r:.75 D2:.75 D2?:.25 | Eb2:1.5 r:1 Eb2?:.5 Bb1:1
  | Bb1:1.5 r:.25 Bb1?:.5 r:.75 A1:.75 Bb1?:.25 | D2:1.5 r:1 D2?:.5 A1:1
  | Eb2:1.5 r:.25 Eb2?:.25 D2:1.5 D2?:.5  | G1:1.5 r:.25 G1?:.25 Bb1:1.5 D2?:.5
  | Eb2:1.5 r:.5 A1:1 D2:1                | G1:2.5 r:.5 G1?:1
""", vel=88)
bass.line(41, "Eb2:3 r:1 | Bb1:3 r:1 | A1:3 r:1 | D2:3 r:1 | Eb2:3.5 r:.5 | A1:3.5 r:.5 | D2:3.5 r:.5", vel=78)

# ------------------------------------------------- drums

hats.grid(5, {HAT: "o.g.o.g.o.g.o.g."}, bars=3, vel=-10)
hats.grid(8, {HAT: "o.g.o.g.o.g....."}, vel=-10)
kick.grid(7, {KICK: "x.............o. x.........o....."}, vel=-10)
snare.grid(7, {RIM: "....o........... ....o.......o.g."}, vel=-8)

kick.grid(9, {KICK: "X.........x..... x......o..x....."}, bars=6)
kick.grid(15, {KICK: "X.........x..... x......o..x...o."})
snare.grid(9, {SNARE: "....x.......x... ....x.......x..g"}, bars=6, vel=-12)
snare.grid(15, {SNARE: "....x.......x... ....x..g....x.gg"}, vel=-12)
hats.grid(9, {HAT: "o.g.o.g.o.g.o.gg o.g.o.gg..g.o.g."}, bars=8)
hats.grid(12, {OPEN: "..............g."})
hats.grid(16, {OPEN: "..............g."})

kick.grid(17, {KICK: "x.........o..... x..............."}, bars=4)
snare.grid(17, {RIM: "....o.......o... ....o....g..o..."}, bars=4, vel=-4)
shaker.grid(17, {SHAKE_DOWN: "g...g...g...g...", SHAKE_UP: "..g...g...g...g."}, bars=7)
kick.grid(21, {KICK: "X.....o...x..... x..o......x....."}, bars=2)
kick.grid(23, {KICK: "X.....o...x..... x..............."})
snare.grid(21, {SNARE: "....x.......x... ....x....g..x..."}, bars=2, vel=-12)
snare.grid(23, {SNARE: "....x.......x..g ....x..........."}, vel=-12)
hats.grid(21, {HAT: "o.g.o.ggo.g.o.g. ogg.o.g.o.gg..g."}, bars=3)
hats.grid(24, {HAT: "o.g.o.g........."})

kick.grid(25, {KICK: "o............... o.........g....."}, bars=8)
snare.grid(25, {RIM: "............o... ....g.......o..."}, bars=8, vel=-6)
shaker.grid(27, {SHAKE_DOWN: "g.......g.......", SHAKE_UP: "....g.......g..."}, bars=6)

kick.grid(33, {KICK: "X......o..x..... x..o...o..x....."}, bars=6)
kick.grid(39, {KICK: "X......o..x..... x......o..x....."})
snare.grid(33, {SNARE: "....x.......x... ....x..g....x.g."}, bars=6, vel=-8)
snare.grid(39, {SNARE: "....x.......x..g ....x....g.gx..."}, vel=-8)
hats.grid(33, {HAT: "o.g.o.ggo.g.o.gg o.ggo.g.o.g...g."}, bars=8)
hats.grid(34, {OPEN: "..............o. ................"}, bars=7, vel=-10)
hats.grid(33, {PEDAL: "....g.......g..."}, bars=8)
shaker.grid(33, {SHAKE_DOWN: "g...g...g...g...", SHAKE_UP: "..g...g...g...g."}, bars=8)

kick.grid(41, {KICK: "x.........o..... o..............."}, bars=4, vel=-8)
snare.grid(41, {RIM: "....o.......o... ....o.......o..g"}, bars=4, vel=-8)
hats.grid(41, {HAT: "o.g.o.g.o.g.o.g."}, bars=4, vel=-8)
shaker.grid(45, {SHAKE_DOWN: "g...g...g...g...", SHAKE_UP: "..g...g...g...g."}, bars=2, vel=-8)

# ------------------------------------------------- the room: rain, heavier when the music is thin.
# No crackle on top of it: one or the other, never both. The crackle belongs to Tea Money.

rain.bed("C4", 9, 17)
rain.knob(11, [(1, 106), (9, 88), (23, 88), (26, 104), (33, 84), (41, 86), (49, 106)])

song.save()
