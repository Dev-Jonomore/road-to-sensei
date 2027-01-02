"""Last Guest: tea. 93.75 BPM, 60 bars, but it feels half as fast. The slow one.

Scale: yo on F (F G Bb C D) like the other two, so they can follow each other.

The chairs are up, the cups are washed, and one guest is still sitting there. Nobody minds. Two zithers
talk about nothing in particular: the koto high, the gayageum low. Now and then a glass goes back on the
shelf (glass bell).

The shared motif is F C Bb D C. The koto has it in bar 9 and 10, as the beginning of the tune, and the flute
says it once more from outside, in bars 41 to 44, already on the way home.
"""
from score import Song

song = Song("last-guest", "Last Guest", bars=60, beat_us=640_000, swing=0.6, seed=35)
song.section(1, "chairs up")
song.section(9, "no hurry")
song.section(25, "the other one talks")
song.section(33, "nothing in particular")
song.section(41, "from outside")
song.section(49, "one last time")
song.section(57, "lamp")

koto = song.part("koto", program=107, late_ms=12, loose_ms=9, uneven=3, arch=9)
gayageum = song.part("gayageum", program=107, late_ms=12, loose_ms=9, uneven=4, arch=7)
flute = song.part("bamboo flute", program=73, late_ms=12, loose_ms=11, uneven=3, breath=True, hold=0.94)
bell = song.part("glass bell", program=98, late_ms=10, loose_ms=9, uneven=4, hold=0.6)
pad = song.part("pad", program=89, loose_ms=12, uneven=2, hold=1.0)
bass = song.part("bass", program=38, late_ms=18, loose_ms=6, uneven=3, hold=0.92)
kick = song.part("kick", channel=9, late_ms=5, loose_ms=4, uneven=3)
snare = song.part("snare", channel=9, late_ms=20, loose_ms=6, uneven=4)
hats = song.part("hats", channel=9, late_ms=3, loose_ms=7, uneven=6)
shaker = song.part("shaker", channel=9, late_ms=6, loose_ms=7, uneven=5)
knock = song.part("bamboo knock", channel=9, loose_ms=0, uneven=3)
vinyl = song.part("vinyl", program=122)

KICK, RIM, SNARE, HAT, PEDAL, OPEN, SHAKE_DOWN, SHAKE_UP, BAMBOO = 36, 37, 38, 42, 44, 46, 70, 82, 77

# ------------------------------------------------- chairs up

gayageum.line(1, """
    Bb2:1.5 F3:1 D4?:1.5                          | D3:1.5 F3:1 C4?:1.5
  | G2:1.5 D3:1 Bb3?:1.5                          | C3:1.5 G3:1 D4?:1.5
  | Bb2:1.5 F3:1 D4?:1.5                          | G2:1.5 D3:1 Bb3?:1.5
  | C3:1.5 G3:1 Bb3?:1.5                          | F2:1.5 C3:1 G3?:1.5
""", vel=62)
koto.line(3, "r:2 D5??:2 | r:4 | r:2.5 C5?:.5 Bb4?:1 | r:4 | r:2 G4?:.5 F4?:1.5", vel=76)

# ------------------------------------------------- no hurry: the tune, twice

TUNE = """
    F4:1 C5!:2 Bb4:1                              | D5:1 C5%:2 r:1
  | r:1 Bb4:.5 G4:.5 F4:1 D4:1                    | r:1 C4:.5 D4:.5 F4:1 G4:1
  | F4:1 C5!:2 D5:1                               | Bb4:2.5 G4:.5 Bb4:1
  | C5:1 Bb4:.5 G4:.5 F4:1 G4:1                   | F4:3 r:1
"""
koto.line(9, TUNE, vel=82)
koto.line(17, """
    F4:1 C5!:2 Bb4:1                              | D5:1 (F5)C5%:2 r:1
  | r:1 Bb4:.5 C5:.25 Bb4:.25 G4:.5 F4:.5 D4:1    | r:1 C4:.5 D4:.5 F4:.5 G4:.5 Bb4:1
  | F4:1 C5!:1.5 D5:.5 F5:1                       | D5:1 Bb4:1.5 G4:.5 Bb4:1
  | C5:1 Bb4:.5 G4:.5 F4:.5 D4:.5 G4:1            | C4+F4+Bb4:3 r:1
""", vel=84)
gayageum.line(9, """
    Bb2:1 r:3                                     | r:2 D3:.5 F3:.5 C4?:1
  | G2:1 r:3                                      | r:2.5 C3:.5 G3:.5 D4?:.5
  | Bb2:1 r:3                                     | r:2 D3:.5 G3:.5 Bb3?:1
  | C3:1 r:3                                      | r:1.5 F2:.5 C3:.5 F3:.5 G3?:1
  | Bb2:1 r:3                                     | r:2 D3:.5 F3:.5 C4?:1
  | G2:1 r:3                                      | r:2.5 C3:.5 G3:.5 D4?:.5
  | Bb2:1 r:3                                     | r:2 D3:.5 G3:.5 Bb3?:1
  | C3:1 r:3                                      | r:1.5 F2:.5 C3:.5 F3:.5 G3?:1
""", vel=66)
bell.line(12, "r:3.5 D6??:.5 | r:4 | r:4 | r:4 | r:3 C6??:1 | r:4 | r:4 | r:4 | r:3.5 F5??:.5 | r:4 | r:4 | r:4 | r:2.5 Bb5??:.5 D6??:1", vel=62)

# ------------------------------------------------- the other one talks: low, and a bit longer than planned

gayageum.line(25, """
    G3:1 Bb3:.5 D4:1.5 C4:1                       | Bb3:1 G3:.5 F3:.5 G3:2
  | r:1 F3:.5 G3:.5 Bb3:1 C4:1                    | D4%:2.5 r:1.5
  | G3:1 Bb3:.5 D4:1.5 F4:1                       | D4:1 C4:.5 Bb3:.5 G3:2
  | F3:1 G3:.5 Bb3:.5 C4:1 G3:1                   | F3:3 r:1
""", vel=80)
koto.line(26, "r:3 D5?:1 | r:4 | r:2.5 C5?:.5 Bb4?:.5 G4?:.5 | r:4 | r:3 F5?:1 | r:4 | r:1.5 C5?:.5 D5?:.5 C5?:1.5", vel=76)

# ------------------------------------------------- nothing in particular: small phrases, back and forth

koto.line(33, """
    r:.5 D5:.5 C5:.5 Bb4:.5 C5:1 r:1              | r:4
  | r:.5 C5:.5 Bb4:.5 G4:.5 Bb4:1 r:1             | r:4
  | r:.5 Bb4:.5 C5:.5 D5:.5 F5:1 r:1              | r:4
  | r:.5 D5:.5 C5:.5 Bb4:.5 G4:.5 F4:1.5          | r:4
""", vel=80)
gayageum.line(33, """
    G2:1 r:3                                      | r:.5 Bb3:.5 C4:.5 D4:.5 Bb3:1 r:1
  | C3:1 r:3                                      | r:.5 G3:.5 Bb3:.5 C4:.5 G3:1 r:1
  | Bb2:1 r:3                                     | r:.5 D4:.5 C4:.5 Bb3:.5 G3:1 r:1
  | C3:1 r:3                                      | r:.5 C3:.5 F3:.5 G3:.5 C4:1 r:1
""", vel=74)

# ------------------------------------------------- from outside

flute.line(41, """
    r:1 F5/:3                                     | C6:3 r:1
  | Bb5:2 D6:2                                    | C6:3 r:1
  | r:1 Bb5/:1 G5:1 F5:1                          | G5:1.5 Bb5:2 r:.5
  | r:1 C6/?:.5 Bb5?:.5 G5?:1 F5?:1               | F5?:3 r:1
""", vel=76)
gayageum.line(41, """
    Bb2:1.5 F3:1 D4?:1.5                          | D3:1.5 F3:1 C4?:1.5
  | G2:1.5 D3:1 Bb3?:1.5                          | C3:1.5 G3:1 D4?:1.5
  | Bb2:1.5 F3:1 D4?:1.5                          | G2:1.5 D3:1 Bb3?:1.5
  | C3:1.5 G3:1 Bb3?:1.5                          | F2:1.5 C3:1 G3?:1.5
""", vel=62)
bell.line(44, "r:3 Bb5??:1 | r:4 | r:4 | r:4 | r:3.5 D6??:.5", vel=60)

# ------------------------------------------------- one last time

koto.line(49, TUNE, vel=84)
gayageum.line(49, """
    Bb2:1 r:1 D4:.5 F4?:1.5                       | r:2 D3:.5 F3:.5 C4?:1
  | G2:1 r:1 Bb3:.5 D4?:1.5                       | r:2.5 C3:.5 G3:.5 D4?:.5
  | Bb2:1 r:1 D4:.5 F4?:1.5                       | r:2 D3:.5 G3:.5 Bb3?:1
  | C3:1 r:1 G3:.5 Bb3?:1.5                       | r:1.5 F2:.5 C3:.5 F3:.5 G3?:1
""", vel=68)
bell.line(52, "r:3.5 D6??:.5 | r:4 | r:4 | r:4 | r:2.5 F5??:.5 C6??:1", vel=62)

koto.line(57, "r:2 F4?:1 C5?:1 | r:2.5 Bb4?:1.5 | r:2 D5?:1 C5?:1 | r:4", vel=78)
gayageum.line(57, "Bb2:1.5 F3:1 D4?:1.5 | G2:1.5 D3:1 Bb3?:1.5 | C3:1.5 G3:1 Bb3?:1.5 | F2:1.5 C3:1 G3?:1.5", vel=60)
for bar, beat in ((8, 3.5), (32, 3.5), (40, 3.5), (60, 3.0)):
    knock.hit(bar, beat, BAMBOO, 78)

# ------------------------------------------------- chords and bass

CHORDS = {
    "Bb": ("D3+F3+C4+D4", "Bb1", "F2"), "Dm": ("F3+C4+D4+G4", "D2", "F2"), "Gm": ("D3+G3+Bb3+F4", "G1", "D2"),
    "C": ("F3+Bb3+D4+G4", "C2", "G1"), "F": ("F3+Bb3+C4+G4", "F1", "C2"),
}
SLOW = "{0}:2.5 r:.25 {0}?:.25 {1}:.75 r:.25"
LONG = "{0}:3.5 r:.5"


def band(bar, names, groove, pad_vel=74, bass_vel=86):
    for i, name in enumerate(names.split()):
        notes, root, other = CHORDS[name]
        for voice, k in enumerate(notes.split("+")):
            pad.hit(bar + i, 1, k, pad_vel - 3 * abs(voice - 1), beats=4)
        if groove:
            bass.line(bar + i, groove.format(root, other), bass_vel)


band(1, "Bb Dm Gm C", None, 70)
band(5, "Bb Gm C F", LONG, 72, 76)
for bar, vel in ((9, 74), (17, 76)):
    band(bar, "Bb Dm Gm C Bb Gm C F", SLOW, vel, 86)
band(25, "Gm Dm Bb C Gm Dm C F", SLOW, 78, 86)
band(33, "Gm Gm C C Bb Gm C F", SLOW, 74, 84)
band(41, "Bb Dm Gm C Bb Gm C F", LONG, 84, 78)
band(49, "Bb Dm Gm C Bb Gm C F", SLOW, 78, 88)
band(57, "Bb Gm C F", LONG, 72, 76)

# ------------------------------------------------- drums: half as fast as the clock says

shaker.grid(1, {SHAKE_DOWN: "g... .... g... ....", SHAKE_UP: ".... g... .... g..."}, bars=8, vel=-4)
kick.grid(5, {KICK: "x... .... .... ...."}, bars=4, vel=-10)


def slow(bar, bars, loud=0, hit=SNARE, soft=-12, extra=""):
    kick.grid(bar, {KICK: "x... ...o .... ..o. x... ...o ..o. ...." if not extra else extra}, bars, vel=loud - 2)
    snare.grid(bar, {hit: ".... .... x... .... .... .... x... ..g."}, bars, vel=soft + loud)
    hats.grid(bar, {HAT: "o.g. g.g. o.g. g.gg"}, bars, vel=loud - 4)


slow(9, 7, hit=RIM, soft=-6)
slow(16, 1, hit=RIM, soft=-6, extra="x... .... ..o. ..o.")
slow(17, 8, loud=2)
shaker.grid(17, {SHAKE_DOWN: "g... g... g... g...", SHAKE_UP: "..g. ..g. ..g. ..g."}, bars=8, vel=-4)
slow(25, 8, loud=1, hit=RIM, soft=-6)
shaker.grid(25, {SHAKE_DOWN: "g... g... g... g...", SHAKE_UP: "..g. ..g. ..g. ..g."}, bars=8, vel=-6)
slow(33, 8, loud=2)
hats.grid(34, {OPEN: ".... .... .... ..g. .... .... .... ...."}, bars=6)
shaker.grid(33, {SHAKE_DOWN: "g... g... g... g...", SHAKE_UP: "..g. ..g. ..g. ..g."}, bars=8, vel=-4)
kick.grid(41, {KICK: "x... .... .... .... o... .... .... ...."}, bars=8, vel=-8)
hats.grid(41, {PEDAL: ".... .... o... ...."}, bars=8, vel=-4)
slow(49, 8, loud=3)
shaker.grid(49, {SHAKE_DOWN: "g... g... g... g...", SHAKE_UP: "..g. ..g. ..g. ..g."}, bars=8, vel=-2)
hats.grid(50, {OPEN: ".... .... .... ..g. .... .... .... ...."}, bars=6)
kick.grid(57, {KICK: "x... .... .... ...."}, bars=3, vel=-8)
shaker.grid(57, {SHAKE_DOWN: "g... .... g... ....", SHAKE_UP: ".... g... .... g..."}, bars=4, vel=-4)

# ------------------------------------------------- the room: the same old record, and it's late

vinyl.bed("C4", 7, 13)

song.save()
