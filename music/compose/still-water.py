"""Still Water: meditation. 75 BPM, 48 bars, the quiet one of the three.

Scale: hirajoshi (D Eb G A Bb) felt as G minor, like Midnight Oil, so either can follow the other.
Bars 25 to 32 move the same two bridges, A down to Ab and Bb up to C.

The shared motif is D A G Bb A: home, fifth, fourth, sixth, fifth. Here it falls into the water, one
drop at a time, from the koto's high strings in bars 1 to 4. Then the shakuhachi sings it in one breath
in bars 9 to 11. At the end the drops come in the opposite order, and the last one is D, where all
three songs begin.

There is no beat to nod to, only a heart (kick) and somebody breathing (shaker): in for one bar, out
for the next.
"""
from score import Song

song = Song("still-water", "Still Water", bars=48, beat_us=800_000, swing=0.6, seed=12)
song.section(1, "drops")
song.section(9, "first ripple")
song.section(17, "reeds")
song.section(25, "deep")
song.section(33, "second ripple")
song.section(41, "still")

koto = song.part("koto", program=107, late_ms=10, loose_ms=10, uneven=3, arch=8)
gayageum = song.part("gayageum", program=107, late_ms=10, loose_ms=10, uneven=4, arch=6)
shakuhachi = song.part("shakuhachi", program=77, late_ms=5, loose_ms=14, uneven=2, breath=True)
bell = song.part("glass bell", program=98, late_ms=16, loose_ms=10, uneven=3, hold=0.6)
pad = song.part("pad", program=89, loose_ms=12, uneven=2, hold=1.0)
bass = song.part("bass", program=38, late_ms=12, loose_ms=5, uneven=3, hold=0.94)
kick = song.part("kick", channel=9, late_ms=4, loose_ms=5, uneven=3)
snare = song.part("snare", channel=9, late_ms=14, loose_ms=6, uneven=4)
hats = song.part("hats", channel=9, late_ms=4, loose_ms=7, uneven=5)
shaker = song.part("shaker", channel=9, late_ms=6, loose_ms=9, uneven=5)
rain = song.part("rain", program=122)

KICK, RIM, PEDAL, SHAKE_DOWN, SHAKE_UP = 36, 37, 44, 70, 82

# ------------------------------------------------- drops: the motif, one note at a time

koto.line(1, """
    r:1 D5:3                              | r:2.5 A5?:1.5
  | r:1 G5:3                              | r:2 Bb5?:.5 A5:1.5
  | r:4                                   | r:1 D5:1 A4:2
  | r:2.5 G4:.5 Eb4:1                     | D4%:4
""", vel=76)
gayageum.line(1, """
    G2:4                                  | r:2 D3?:2
  | Eb2:4                                 | r:2 Bb2?:2
  | Bb2:4                                 | r:2.5 G3?:1.5
  | A2:2.5 Eb3?:1.5                       | D2:4
""", vel=58)

# ------------------------------------------------- first ripple: the same five notes in one breath

shakuhachi.line(9, """
    r:1 D4/:3                             | A4:2.5 G4:.5 Bb4:1
  | A4:4                                  | r:4
  | r:1 G4/:1.5 A4:.5 Bb4:1               | D5:2.5 Bb4:.5 A4:1
  | G4:1 Eb4:1 D4:2                       | r:4
""", vel=82)
gayageum.line(9, """
    G2:1.5 D3:1 Bb3?:1.5                  | D2:1.5 A2:1 G3?:1.5
  | Eb2:1.5 Bb2:1 G3?:1.5                 | r:.5 Eb3:.5 Bb3:.5 D4:.5 G4?:2
  | Bb2:1.5 D3:1 G3?:1.5                  | G2:1.5 D3:1 Bb3?:1.5
  | A2:1.5 Eb3:1 G3?:1.5                  | D2:.5 A2:.5 D3:.5 G3:.5 A3%:2
""", vel=60)
koto.line(12, "r:3 D5??:1 | r:4 | r:4 | r:4 | r:2.5 A5??:1.5", vel=74)

# ------------------------------------------------- reeds: three, three, three, three and four
# The rhythm of Neon Kata's ostinato, four times as slow. Nobody has to notice.

koto.line(17, """
    G4:.75 A4:.75 D5!:.75 A4:.75 G4?:1    | D4:.75 A4:.75 Bb4!:.75 A4:.75 G4?:1
  | Eb4:.75 G4:.75 D5!:.75 Bb4:.75 G4?:1  | D4:.75 G4:.75 A4!:.75 G4:.75 D4?:1
  | G4:.75 A4:.75 D5!:.75 Bb4:.75 A4?:1   | Bb4:.75 D5:.75 G5!:.75 D5:.75 Bb4?:1
  | A4:.75 G4:.75 Eb4!:.75 G4:.75 A4?:1   | D4~:2.5 r:1.5
""", vel=70)
gayageum.line(17, """
    G2:4                                  | D2:4
  | Eb2:4                                 | Bb2:4
  | G2:4                                  | Eb3:2.5 Bb2?:1.5
  | A2:2 Eb3?:2                           | D2:1 A2:1 G3?:2
""", vel=62)
shakuhachi.line(20, "r:2 D5/?:2 | A4?:3 r:1 | r:4 | r:1 Bb4/?:1 A4?:1 G4?:1 | A4?:3.5 r:.5", vel=80)
bell.line(18, "r:3 D6?:1 | r:4 | r:4 | r:4 | r:2.5 A5?:.5 Bb5?:1", vel=54)

# ------------------------------------------------- deep: two bridges move, and it gets dark down there

shakuhachi.line(25, """
    r:2 C5/:2                             | Ab4:3 G4:1
  | G4:3.5 r:.5                           | r:4
  | r:1 Eb4/:1 G4:1 Ab4:1                 | G4:2 Eb4:.5 D4:1.5
  | D4:3.5 r:.5                           | r:4
""", vel=82)
koto.line(28, "r:.5 Eb4:.5 G4:.5 C5:.5 D5?:2 | r:4 | r:4 | r:2.5 G3?:.5 C4:.5 D4:.5 | r:1 D4:.5 G4:.5 A4%:2", vel=70)
gayageum.line(25, """
    Ab2:1.5 Eb3:1 C4?:1.5                 | r:2 G3?:2
  | C3:1.5 G3:1 Eb4?:1.5                  | r:4
  | Ab2:1.5 Eb3:1 C4?:1.5                 | G2:1.5 D3:1 C4?:1.5
  | D3:1.5 G3:1 C4?:1.5                   | D3:1.5 G3:1 A3?:1.5
""", vel=60)
bell.line(26, "r:3 G5?:1 | r:4 | r:4 | r:4 | r:3 D6??:1", vel=54)

# ------------------------------------------------- second ripple: two of them, taking turns

koto.line(33, """
    r:1 D4:1 A4!:2                        | (A4)G4:.5 Bb4:1 A4~:2.5
  | r:4                                   | r:.5 G4:.5 A4:.5 Bb4:.5 D5:2
  | Bb4:.5 A4:1.5 G4:.5 Eb4:1.5           | r:4
  | r:1 D4:.5 Eb4:.5 G4:1 A4%:1           | D4+G4+A4:3 r:1
""", vel=84)
shakuhachi.line(35, "r:.5 D5/:1.5 Bb4:.5 A4:1.5 | r:4 | r:4 | r:.5 D5/:1 A4:.5 Bb4:.5 G4:1.5 | r:4 | r:2 D5/?:2", vel=78)
gayageum.line(33, """
    G2:1.5 D3:1 Bb3?:1.5                  | Eb2:1.5 Bb2:1 G3?:1.5
  | Bb2:1.5 D3:1 G3?:1.5                  | G2:1.5 D3:1 A3?:1.5
  | Eb2:1.5 Bb2:1 G3?:1.5                 | A2:1.5 Eb3:1 G3?:1.5
  | Eb2:1.5 Bb2:1 D3?:1.5                 | D2:1.5 A2:1 G3?:1.5
""", vel=62)

# ------------------------------------------------- still: the drops again, the other way round

koto.line(41, """
    r:1 A5:3                              | r:2.5 Bb5?:1.5
  | r:1 G5:3                              | r:2 A5?:2
  | r:1 D5:3                              | r:4
  | r:2 Eb4?:.5 D4?:1.5                   | r:4
""", vel=76)
gayageum.line(41, """
    Eb2:1.5 Bb2:1 G3?:1.5                 | Bb2:4
  | G2:1.5 D3:1 Bb3?:1.5                  | D2:4
  | Eb2:1.5 Bb2:1 D3?:1.5                 | A2:4
  | D2:1.5 A2:1 G3?:1.5                   | D2:2.5 A2?:1.5
""", vel=58)

# ------------------------------------------------- chords and bass: they change like light does, not like traffic

CHORDS = {
    "G": "D3+Bb3+D4+A4", "Bb": "D3+A3+D4+G4", "Eb": "Eb3+Bb3+D4+G4", "D": "D3+A3+D4+G4", "A": "Eb3+A3+D4+G4",
    "G wide": "D3+G3+Bb3+A4", "Eb low": "Eb3+G3+D4", "Bb low": "D3+A3+D4", "A low": "Eb3+G3+A3", "D low": "D3+G3+A3+D4",
    "Ab": "Eb3+G3+C4+D4", "Cm": "Eb3+G3+D4+G4", "Cm low": "Eb3+G3+C4+Eb4", "G sus": "D3+G3+C4+D4", "D7 sus": "D3+G3+C4+G4",
}


def chords(bar, names, vel, bars=1):
    for i, name in enumerate(names.split(", ")):
        for voice, k in enumerate(CHORDS[name].split("+")):
            pad.hit(bar + i * bars, 1, k, vel - 3 * abs(voice - 1), beats=4 * bars)


chords(1, "G wide, Eb, Bb", 80, bars=2)
chords(7, "A, D", 80)
chords(9, "G, D, Eb, Eb, Bb, G, A, D", 76)
chords(17, "G, D, Eb, Bb, G, Eb, A, D", 72)
chords(25, "Ab", 84, bars=2)
chords(27, "Cm, Cm low, Ab, G sus, D7 sus, D low", 84)
chords(33, "G, Eb, Bb, G, Eb, A, Eb, D", 76)
chords(41, "Eb low, Bb low, G, D low, Eb low, A low, D low, D low", 80)

bass.line(7, "Eb2:3.5 r:.5 | D2:3 A1?:1", vel=72)
bass.line(9, """
    G1:3.5 r:.5 | D2:3.5 r:.5 | Eb2:3.5 r:.5 | Eb2:2.5 r:.5 Bb1?:1
  | Bb1:3.5 r:.5 | G1:3.5 r:.5 | A1:3.5 r:.5 | D2:2.5 r:.5 A1?:1
""", vel=76)
bass.line(17, """
    G1:2.5 r:.5 D2?:1 | D2:3 r:1 | Eb2:2.5 r:.5 Bb1?:1 | Bb1:3 r:1
  | G1:2.5 r:.5 D2?:1 | Eb2:3 r:1 | A1:2.5 r:.5 Eb2?:1 | D2:3 A1?:1
""", vel=78)
bass.line(25, "Ab1:3.5 r:.5 | Ab1:3.5 r:.5 | C2:3.5 r:.5 | C2:3.5 r:.5 | Ab1:3.5 r:.5 | G1:3.5 r:.5 | D2:3.5 r:.5 | D2:2.5 A1?:1.5", vel=78)
bass.line(33, """
    G1:2.5 r:.5 G1?:1 | Eb2:2.5 r:.5 Bb1?:1 | Bb1:2.5 r:.5 D2?:1 | G1:2.5 r:.5 D2?:1
  | Eb2:2.5 r:.5 Bb1?:1 | A1:2.5 r:.5 Eb2?:1 | Eb2:2.5 r:.5 Bb1?:1 | D2:3 r:1
""", vel=80)
bass.line(41, "Eb2:3.5 r:.5 | Bb1:3.5 r:.5 | G1:3.5 r:.5 | D2:3.5 r:.5 | Eb2:3.5 r:.5 | A1:3.5 r:.5 | D2:3.5 r:.5", vel=76)

# ------------------------------------------------- a heart, and breath

kick.grid(1, {KICK: "o.g............. ................"}, bars=8, vel=-4)
kick.grid(9, {KICK: "x.o............."}, bars=8, vel=-8)
kick.grid(17, {KICK: "x.o.......o....."}, bars=7, vel=-4)
kick.grid(24, {KICK: "x.o............."}, vel=-4)
kick.grid(25, {KICK: "o.g............. ................"}, bars=8)
kick.grid(33, {KICK: "x.o.......o....."}, bars=8, vel=-2)
kick.grid(41, {KICK: "o.g............. ................"}, bars=6, vel=-2)

shaker.grid(1, {SHAKE_UP: "....g.g.g.o.o... ................", SHAKE_DOWN: "................ o.o.g.g.g......."}, bars=16)
shaker.grid(17, {SHAKE_DOWN: "g...g...g...g...", SHAKE_UP: "..g...g...g...g."}, bars=7, vel=-6)
shaker.grid(25, {SHAKE_UP: "....g.g.g.o.o... ................", SHAKE_DOWN: "................ o.o.g.g.g......."}, bars=8, vel=-4)
shaker.grid(33, {SHAKE_DOWN: "g...g...g...g...", SHAKE_UP: "..g...g...g...g."}, bars=8, vel=-4)
shaker.grid(41, {SHAKE_UP: "....g.g.g.o.o... ................", SHAKE_DOWN: "................ o.o.g.g.g......."}, bars=8)

snare.grid(17, {RIM: "........o......."}, bars=7, vel=-8)
snare.grid(33, {RIM: "........o....... ........o.....g."}, bars=8, vel=-6)
hats.grid(20, {PEDAL: "....g.......g..."}, bars=4, vel=-4)
hats.grid(33, {PEDAL: "....g.......g..."}, bars=7)

# ------------------------------------------------- the room: the same rain as in Midnight Oil

rain.bed("C4", 9, 17)
rain.knob(11, [(1, 106), (9, 92), (17, 88), (25, 108), (33, 90), (41, 94), (49, 106)])

song.save()
