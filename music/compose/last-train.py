"""Last Train: martial arts. 125 BPM, 80 bars, techno on rails.

The old sensei left the dojo on the last train. This is that train, and him looking out of the window.

Scale: in, or miyako-bushi, on A (A Bb D E F) like Neon Kata, so one can follow the other on the beat.
But the chords lean on D, which makes the same five notes sound less like a fight and more like a
long way.

- The wheels: dagu and taiko strike twice, wait, strike twice, wait. That's what rails sounded like
  before they were welded.
- The crossing: two glass bells taking turns, at the start and at the end. You hear it from the train.
- The shared motif is A E D F E. The koto plays it very slowly in the tunnel, bars 41 to 48, one note
  for every bar and a half or so, with the city gone.
"""
from score import Song, key

song = Song("last-train", "Last Train", bars=80, beat_us=480_000, swing=0.52, seed=23)
song.section(1, "crossing")
song.section(9, "platform")
song.section(17, "departure")
song.section(25, "window seat")
song.section(41, "tunnel")
song.section(49, "open country")
song.section(65, "signal")
song.section(73, "crossing again")

taisho = song.part("taishogoto", program=106, late_ms=3, loose_ms=4, uneven=5, hold=0.7)
koto = song.part("koto", program=107, late_ms=8, loose_ms=9, uneven=3, arch=9)
answer = song.part("taishogoto 2", program=106, late_ms=6, loose_ms=5, uneven=5, arch=6, hold=0.8)
bell = song.part("glass bell", program=98, late_ms=2, loose_ms=3, uneven=3, hold=0.6)
pad = song.part("pad", program=89, loose_ms=10, uneven=2, hold=1.0)
reese = song.part("reese", program=39, loose_ms=0, uneven=0, hold=0.99)
bass = song.part("bass", program=38, late_ms=1, loose_ms=2, uneven=3)
kick = song.part("kick", channel=9, loose_ms=0, uneven=1)
clap = song.part("clap", channel=9, late_ms=7, loose_ms=3, uneven=3)
hats = song.part("hats", channel=9, loose_ms=3, uneven=5)
shaker = song.part("shaker", channel=9, late_ms=2, loose_ms=3, uneven=4)
shime = song.part("shime", channel=9, loose_ms=4, uneven=6)
clappers = song.part("clappers", channel=9, loose_ms=5, uneven=4)
taiko = song.part("taiko", program=116, late_ms=4, loose_ms=6, uneven=6)
dagu = song.part("dagu", program=116, late_ms=3, loose_ms=5, uneven=5)
city = song.part("city", program=122)
riser = song.part("riser", program=119, loose_ms=0, uneven=0)

KICK, CLAP, HAT, OPEN, SHAKE_DOWN, SHAKE_UP, SHIME, STICKS = 36, 39, 42, 46, 70, 82, 60, 75
DON, KA = 50, 62                # taiko: skin and rim
CENTER, EDGE, RIM = 43, 45, 57  # dagu

# ------------------------------------------------- the crossing: ding, dong, every beat, and then it's behind you


def crossing(bar, loud):
    """Two bars. `loud` from 0 to 1: how close it is."""
    for beat in range(8):
        bell.hit(bar, 1 + beat, "E6" if beat % 2 == 0 else "D6", 34 + 44 * loud, beats=0.5)


for i, loud in enumerate((0.55, 1.0, 0.7, 0.3)):
    crossing(1 + 2 * i, loud)
for i, loud in enumerate((0.2, 0.55, 0.9)):
    crossing(73 + 2 * i, loud)

# ------------------------------------------------- the ostinato: telegraph poles going by
# Three, three and two, over and over. The third one is always the lower one.

POLES = {
    "Dm": "D4!:.75 A4:.75 F4:.5 E4!:.75 A4:.75 D4?:.5",
    "Bb": "D4!:.75 Bb4:.75 F4:.5 E4!:.75 Bb4:.75 D4?:.5",
    "F": "F4!:.75 A4:.75 E4:.5 D4!:.75 A4:.75 F4?:.5",
    "A": "E4!:.75 A4:.75 D4:.5 E4!:.75 A4:.75 Bb3?:.5",
    "A!": "E4!:.75 A4:.75 D4:.5 E4:.25 F4:.25 A4:.25 Bb4:.25 A4!:.5 E4:.5",
    "rest": "r:4",
}


def poles(bar, names, vel, octave=0):
    taisho.line(bar, " | ".join(POLES[n] for n in names.split()), vel, octave)


poles(13, "Dm Dm A A", 62)
poles(17, "Dm Dm Bb Bb F F A A!", 76)
poles(25, "Dm Dm Bb Bb F F A A Dm Dm Bb Bb F F A A!", 62)
poles(49, "Dm Dm Bb Bb F F A A! Dm Dm Bb Bb F F A A!", 74)
poles(69, "Dm Dm A A!", 70)
poles(73, "Dm Dm A A", 64)
taisho.knob(74, [(9, 22), (17, 66), (25, 58), (33, 74), (41, 30), (49, 88), (57, 104), (65, 60), (73, 70), (81, 14)])

# ------------------------------------------------- window seat: the tune

koto.line(25, """
    A4!:2 F4:1 E4:1                       | D4:3 r:1
  | F4:1.5 E4:.5 D4:1 A3:1                | Bb3:3 r:1
  | A4!:2 Bb4:1 A4:1                      | F4:2.5 E4:.5 D4:1
  | E4:3 (F4)E4:1                         | A4%:3 r:1
  | A4!:1.5 Bb4:.5 A4:1 F4:1              | E4:1 D4:2 r:1
  | F4:1 A4:1 Bb4:1.5 A4:.5               | F4:3 r:1
  | A4:1 D5!:2 A4:1                       | Bb4:1 A4:1 F4:1 E4:1
  | E4~:3 r:1                             | A3+D4+E4+A4:3 r:1
""", vel=84)
answer.line(33, """
    r:2.5 D5:.5 E5:.5 F5:.5               | E5:1 r:3
  | r:2.5 F5:.5 D5:.5 Bb4:.5              | D5:1 r:3
  | r:4                                   | r:2 D5:.5 F5:.5 E5:.5 D5:.5
  | E5:1.5 r:2.5                          | r:4
""", vel=64)

# ------------------------------------------------- tunnel: the lights go out, and he thinks

koto.line(41, """
    A3!:4                                 | r:2 E4!:2
  | r:4                                   | D4:4
  | r:2 F4!:2                             | r:4
  | E4%:4                                 | r:4
""", vel=86)
taisho.line(47, "A3*:4 | A3+E4+A4!:1 r:3", vel=66)

# ------------------------------------------------- open country: the tune again, higher, with company

koto.line(49, """
    A4!:2 F4:1 E4:1                       | D4:2 r:1 A4:1
  | D5!:1.5 Bb4:.5 A4:1 F4:1              | D4:3 r:1
  | A4!:1 D5:1.5 Bb4:.5 A4:1              | F4:2.5 E4:.5 D4:1
  | E4:3 (F4)E4:1                         | A4%:3 r:1
  | A4!:1.5 Bb4:.5 A4:1 F4:1              | E4:1 D4:2 r:1
  | F4:1 A4:1 Bb4:1.5 A4:.5               | D5:3 r:1
  | A4:1 D5!:2 A4:1                       | Bb4:1 A4:1 F4:1 E4:1
  | E4~:3 r:1                             | A3+E4+A4:3 r:1
""", vel=88)
answer.line(49, """
    r:4                                   | r:.5 D5:.5 E5:.5 F5:.5 E5:2
  | r:4                                   | r:.5 F5:.5 D5:.5 Bb4:.5 D5:2
  | r:4                                   | r:.5 A4:.5 D5:.5 F5:.5 E5:1 D5:1
  | r:2 E5:.5 D5:.5 Bb4:.5 A4:.5          | r:4
  | r:2.5 D5:.5 E5:.5 F5:.5               | E5:1.5 r:2.5
  | r:2.5 F5:.5 D5:.5 Bb4:.5              | r:.5 D5:.5 F5:.5 E5:.5 D5:2
  | r:4                                   | r:2 D5:.5 F5:.5 E5:.5 D5:.5
  | E5:1.5 r:2.5                          | r:2 E5*:2
""", vel=70)

# ------------------------------------------------- chords and bass


def chord(bar, bars, names, vel):
    for voice, k in enumerate(names.split("+")):
        pad.hit(bar, 1, k, vel - 3 * abs(voice - 1), beats=4 * bars)


WIDE = {"Dm": "D3+A3+E4+F4", "Bb": "D3+F3+Bb3+E4", "F": "F3+A3+D4+E4", "A": "E3+A3+D4+E4"}
for bar in (17, 25, 33, 49, 57):
    for i, name in enumerate(("Dm", "Bb", "F", "A")):
        chord(bar + 2 * i, 2, WIDE[name], {17: 58, 25: 72, 33: 76, 49: 78, 57: 82}[bar])
chord(41, 4, "D3+A3+D4", 84)
chord(45, 2, "D3+F3+Bb3+D4", 84)
chord(47, 1, "E3+A3+D4+E4", 84)
chord(69, 2, WIDE["Dm"], 64)
chord(71, 2, WIDE["A"], 64)

for bar in (17, 25, 33):
    reese.line(bar, "D2:8 Bb1:8 F2:8 A1:8", vel=96)
reese.line(41, "D2:16 Bb1:8 A1:7 r:1", vel=94)
for bar in (49, 57):
    reese.line(bar, "D2:8 Bb1:8 F2:8 A1:8", vel=100)
reese.line(69, "D2:8 A1:8", vel=92)
reese.line(73, "D2:16 A1:16", vel=92)
reese.knob(74, [(17, 20), (25, 42), (33, 56), (41, 30), (45, 12), (48.75, 88), (49, 70), (57, 84), (64, 104), (65, 50),
                (69, 44), (73, 54), (81, 0)])

GALLOP = "..xo ..xo ..xo ..xo"   # the kick is the first of the three
TROT = "..x. ..x. ..x. ..x."
ROOTS = ("D2", "Bb1", "F2", "A1")


def pulse(bar, bars, root, grid, vel=0):
    bass.grid(bar, {key(root): grid}, bars, vel, beats=0.4)


pulse(1, 8, "D2", TROT, vel=-4)
pulse(9, 7, "D2", TROT)
pulse(16, 1, "A1", "..x. ..x. .... ....")
for bar, grid, vel in ((17, GALLOP, 0), (25, GALLOP, 0), (33, GALLOP, 2), (49, GALLOP, 3), (57, GALLOP, 4)):
    for i, root in enumerate(ROOTS):
        last = (bar, i) in ((33, 3), (57, 3))
        pulse(bar + 2 * i, 1 if last else 2, root, grid, vel)
        if last:
            pulse(bar + 2 * i + 1, 1, root, "..xo ..xo ..x. ....", vel)
bass.line(41, "D2:15.5 r:.5 Bb1:7.5 r:.5", vel=72)
pulse(65, 4, "D2", TROT)
pulse(69, 2, "D2", GALLOP, vel=-2)
pulse(71, 2, "A1", GALLOP, vel=-2)
pulse(73, 4, "D2", TROT)
pulse(77, 4, "A1", TROT, vel=-6)

# ------------------------------------------------- the engine

FOUR = "x... x... x... x..."
kick.grid(1, {KICK: FOUR}, bars=15, steady=True)
kick.grid(16, {KICK: "x... x... x... ...."}, steady=True)
kick.grid(17, {KICK: FOUR}, bars=23, steady=True)
kick.grid(40, {KICK: "x... x... x..x ...."}, steady=True)
kick.grid(49, {KICK: FOUR}, bars=15, steady=True)
kick.grid(64, {KICK: "x... x... x... ..x."}, steady=True)
kick.grid(65, {KICK: FOUR}, bars=16, steady=True)

# Steam: sixteenths that lean on every other one, like something heavy being pulled.
shaker.grid(1, {SHAKE_DOWN: "o.g. o.g. o.g. o.g.", SHAKE_UP: ".g.g .g.g .g.g .g.g"}, bars=40, vel=-8)
shaker.grid(41, {SHAKE_DOWN: "g... .... g... ....", SHAKE_UP: "..g. .... ..g. ...."}, bars=6, vel=-4)
shaker.grid(49, {SHAKE_DOWN: "o.g. o.g. o.g. o.g.", SHAKE_UP: ".g.g .g.g .g.g .g.g"}, bars=32, vel=-4)
hats.grid(9, {HAT: "..o. ..o. ..o. ..o."}, bars=8, vel=-6)
hats.grid(17, {OPEN: "..o. ..o. ..o. ..o.", HAT: "g..g g..g g..g g..g"}, bars=24, vel=-6)
hats.grid(49, {OPEN: "..o. ..o. ..o. ..o.", HAT: "gg.g gg.g gg.g gg.g"}, bars=16, vel=-2)
hats.grid(65, {HAT: "..o. ..o. ..o. ..o."}, bars=16, vel=-6)
clap.grid(25, {CLAP: ".... x... .... x..."}, bars=16, vel=-16)
clap.grid(49, {CLAP: ".... x... .... x..."}, bars=15, vel=-10)
clap.grid(64, {CLAP: ".... x... .... x..o"}, vel=-10)

# The wheels: two axles, then the gap. In open country the second pair gets an echo from the other side.
dagu.grid(1, {CENTER: "...x o... .... .... ...o g... .... ...."}, bars=16, vel=-8)
dagu.grid(17, {CENTER: "...x o... .... .... ...o g... .... ...."}, bars=24, vel=-4)
dagu.grid(41, {CENTER: "x.o. .... .... .... .... .... .... ...."}, bars=6, vel=-4)
dagu.grid(47, {CENTER: "x.o. .... x.o. ....", EDGE: ".... ..o. .... ..o."})
dagu.grid(48, {CENTER: "x.o. x.o. x.x. ...."})
dagu.grid(49, {CENTER: "...x o... .... .... ...x o... .... ....", EDGE: ".... .... ...o g... .... .... .... ...."}, bars=16)
dagu.grid(73, {CENTER: "...x o... .... .... ...o g... .... ...."}, bars=8, vel=-6)
taiko.grid(24, {DON: ".... .... ..x. x.o."})
taiko.grid(25, {DON: ".... .... .... .... .... .... ..xo ..x."}, bars=14, vel=-6)
taiko.grid(39, {DON: ".... .... ..x. ..x. x.ox ..x. xoxo x..."})
taiko.grid(49, {DON: "x... .... .... .... .... .... ..xo ..x.", KA: ".... ..o. .... ..o. .... ..o. .... ...."}, bars=14)
taiko.grid(63, {DON: "...o ..x. ..x. ..x. xoxo x.x. x.x. ...."})

# The crossing keeper's sticks, and the drummer who has nothing else to do on the way.
clappers.grid(16, {STICKS: ".... .... .... x.x."}, vel=-4)
clappers.grid(17, {STICKS: "x... .... .... ...."}, vel=4)
clappers.grid(32, {STICKS: ".... .... ..x. x..."}, vel=-6)
clappers.grid(49, {STICKS: "X... .... .... ...."})
clappers.grid(56, {STICKS: ".... .... ..x. x.x."}, vel=-4)
shime.grid(17, {SHIME: ".... ..g. .... ..g. .... ..g. .... .gog"}, bars=24, vel=-2)
shime.grid(49, {SHIME: "..g. ..gg ..g. ..g. ..g. ..gg ..g. .gog"}, bars=16)
for i, mark in enumerate("g.g.g.g. g.g.g.g. o.g.o.g. o.g.o.g. ogogogog ogogogog oooooooo oxoxoxox".replace(" ", "")):  # 45 to 48: pulling out of the tunnel
    if mark != ".":
        shime.hit(45, 1 + i * 0.25, SHIME, {"g": 36, "o": 52, "x": 68}[mark] + i * 0.35)

# signal: the train stands still, the drums don't
taiko.grid(65, {DON: "x..o ..x. x.x. .... ...o x.ox ..x. ....", KA: ".... .... .... o.o. .... .... .... o.oo"}, bars=4)
dagu.grid(65, {CENTER: ".... .... .... ..x. .... .... .... x...", EDGE: "..o. .... .... .... ..o. .... .... ..o."}, bars=4)
shime.grid(65, {SHIME: "g.gg .gg. g.gg .gg. g.gg .gg. gogo gogo"}, bars=4)
taiko.grid(69, {DON: "x..o ..x. x.x. .... ...o x.ox ..x. ....", KA: ".... .... .... o.o. .... .... .... o.oo"}, bars=2, vel=-4)
taiko.grid(71, {DON: "..x. ..x. .xo. ..x. x.ox x.ox xoxo x..."}, vel=-2)
clappers.grid(68, {STICKS: ".... .... .... x.x."}, vel=-4)

# ------------------------------------------------- around the train

city.bed("C4", 20, 32)
city.knob(11, [(1, 104), (17, 78), (33, 70), (40, 72), (42, 112), (47, 112), (49, 66), (65, 84), (81, 104)])
riser.hit(46, 1.18, 60, 92, beats=11.8)
riser.hit(14, 1.18, 60, 62, beats=11.8)

song.save()
