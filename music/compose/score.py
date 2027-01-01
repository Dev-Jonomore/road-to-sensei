"""Write music as text and save it as MIDI. Used by the three tracks next to this file.

A melody is a string. Each item is a note and its length in beats, and | ends a bar:

    "r:1 D4:1 A4:1.5 G4:.5 | Bb4:.5 A4:3.5"        r is a rest

Marks go between the note and the colon:

    A4!   louder            A4?   softer (both can be doubled)
    A4~   pushed up a semitone after the pluck, then let go, as on a koto (~~ for two semitones)
    A4%   vibrato that starts late
    A4*   tremolo that speeds up
    C5/   slides into the note from below        C5\\   falls off at the end
    (G4)A4       a short grace note just before
    D4+G4+A4     a chord, rolled from the first note to the last

Drums are grids of sixteenths:  "X... ..x. ..o. .g.."   X loud, x normal, o soft, g ghost
"""
import re
from pathlib import Path

import mido
import numpy as np

TRACKS = Path(__file__).resolve().parent.parent / "tracks"
TICKS = 960
NAMES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
STEP = {"X": 110, "x": 88, "o": 66, "g": 42}
ITEM = re.compile(r"(?:\((?P<grace>[A-G][#b]?\d)\))?(?P<keys>r|[A-G][#b]?\d(?:\+[A-G][#b]?\d)*)(?P<marks>[!?~%*/\\]*):(?P<beats>\d*\.?\d+)")


def key(name):
    letter, sign, octave = re.fullmatch(r"([A-G])([#b]?)(\d)", name).groups()
    return NAMES[letter] + {"#": 1, "b": -1, "": 0}[sign] + 12 * (int(octave) + 1)


class Song:
    def __init__(self, slug, title, bars, beat_us, swing=0.5, seed=1):
        """beat_us: microseconds per beat. Multiples of 10000 keep a beat on a whole number of samples."""
        self.slug, self.title, self.bars, self.beat_us, self.swing = slug, title, bars, beat_us, swing
        self.beat = beat_us / 1e6
        self.rng = np.random.default_rng(seed)
        self.parts, self.markers = [], []

    def section(self, bar, name):
        self.markers.append(((bar - 1) * 4, name))

    def part(self, name, program=None, channel=None, **feel):
        if channel is None:  # channel 10 is for drums
            channel = [c for c in range(16) if c != 9][sum(p.channel != 9 for p in self.parts)]
        p = Part(self, name, program, channel, **feel)
        self.parts.append(p)
        return p

    def save(self):
        midi = mido.MidiFile(type=1, ticks_per_beat=TICKS)
        head = [(0, mido.MetaMessage("track_name", name=self.title)),
                (0, mido.MetaMessage("set_tempo", tempo=self.beat_us)),
                (0, mido.MetaMessage("time_signature", numerator=4, denominator=4))]
        head += [(beat, mido.MetaMessage("marker", text=text)) for beat, text in self.markers]
        head += [(self.bars * 4, mido.MetaMessage("marker", text="loop end"))]
        midi.tracks.append(self.pack(head, last=self.bars * 4))
        for p in self.parts:
            start = [(0, mido.MetaMessage("track_name", name=p.name))]
            if p.program is not None:
                start.append((0, mido.Message("program_change", program=p.program, channel=p.channel)))
            midi.tracks.append(self.pack(start + p.events()))
        TRACKS.mkdir(exist_ok=True)
        midi.save(TRACKS / f"{self.slug}.mid")
        print(f"{self.slug}.mid: {sum(len(p.notes) for p in self.parts)} notes in {len(self.parts)} tracks")

    @staticmethod
    def pack(events, last=None):
        """Sorts events and turns beats into the waiting times MIDI wants. Note-offs go first."""
        rank = {"note_off": 1, "pitchwheel": 2, "control_change": 2, "note_on": 3}
        ticks = sorted(((round(b * TICKS), rank.get(m.type, 0), i, m) for i, (b, m) in enumerate(events)))
        track, now = mido.MidiTrack(), 0
        for tick, _, _, message in ticks:
            track.append(message.copy(time=tick - now))
            now = tick
        track.append(mido.MetaMessage("end_of_track", time=max(0, round((last or 0) * TICKS) - now)))
        return track


class Part:
    def __init__(self, song, name, program, channel, late_ms=0, loose_ms=6, uneven=5, swing=None, breath=False,
                 arch=0, hold=0.96):
        """late_ms: how far behind the beat this player sits. loose_ms, uneven: small human differences
        in time and loudness. breath: slurs, swells and late vibrato, like a wind player. arch: how much
        a phrase grows towards its middle, and lingers at its end."""
        self.song, self.name, self.program, self.channel = song, name, program, channel
        self.late, self.loose, self.uneven, self.breath, self.hold = late_ms, loose_ms, uneven, breath, hold
        self.arch = arch
        self.swing = song.swing if swing is None else swing
        self.notes, self.controls, self.wheel = [], [], []

    # -- placing notes

    def seconds(self, ms):
        return ms / 1000 / self.song.beat  # milliseconds as beats

    def place(self, beat, steady=False):
        """Where a player really puts this beat: swung, a little late, never twice the same."""
        sixteenth = beat * 4
        if abs(sixteenth - round(sixteenth)) < 1e-6 and round(sixteenth) % 2:
            beat += (self.swing - 0.5) / 2
        if steady:
            return beat
        wander = np.clip(self.song.rng.normal(), -2, 2) * self.loose + self.late
        return max(0, beat + self.seconds(wander))

    def add(self, start, beats, pitch, velocity):
        velocity = int(np.clip(round(velocity + self.song.rng.normal() * self.uneven), 8, 126))
        pitch = key(pitch) if isinstance(pitch, str) else pitch
        self.notes.append((start, max(beats, 0.02), pitch, velocity))

    def line(self, bar, text, vel=80, octave=0):
        """Plays a melody from the given bar on. Every | must fall on a bar line."""
        beat = first = (bar - 1) * 4
        phrase = []
        for measure in text.split("|"):
            for item in measure.split():
                found = ITEM.fullmatch(item)
                assert found, f"{self.name}, bar {bar}: cannot read '{item}'"
                beats = float(found["beats"])
                if found["keys"] != "r":
                    keys = [key(k) + 12 * octave for k in found["keys"].split("+")]
                    grace = key(found["grace"]) + 12 * octave if found["grace"] else None
                    phrase.append((beat, beats, keys, found["marks"], grace))
                else:
                    self.phrase(phrase, vel)
                    phrase = []
                beat += beats
            bar_line = (beat - first) / 4
            assert abs(bar_line - round(bar_line)) < 1e-6, f"{self.name}, bar {bar}: '{measure.strip()}' does not fill the bar"
        self.phrase(phrase, vel)
        return self

    def phrase(self, notes, vel):
        """Notes without a rest between them. A wind player takes them in one breath."""
        for i, note in enumerate(notes):
            last = i + 1 == len(notes) or "/" in notes[i + 1][3]  # a slide needs a fresh start
            x = i / (len(notes) - 1) if len(notes) > 2 else 0.5
            swell = self.arch * (np.sin(np.pi * x ** 0.8) - 0.6)
            self.tone(*note, vel + swell, slur=self.breath and not last, drag=self.seconds(1.8 * self.arch * x ** 2))
        if self.breath and notes:
            start, end = notes[0][0], notes[-1][0] + notes[-1][1] * self.hold
            bloom = (end - start) * 0.35
            self.curve(11, start, bloom, 70, 114)
            self.curve(11, start + bloom, end - start - bloom, 114, 60)

    def tone(self, beat, beats, keys, marks, grace, vel, slur=False, drag=0):
        vel = vel + 11 * marks.count("!") - 13 * marks.count("?")
        start = self.place(beat) + drag
        length = beats + self.seconds(45) if slur else beats * self.hold
        if len(keys) > 1:  # rolled, arriving on the beat
            gap = self.seconds(1) * np.linspace(52, 34, len(keys) - 1)
            at = start - gap.sum() * 0.8
            for i, k in enumerate(keys):
                self.add(max(0, at), start + length - at, k, vel - 9 * (len(keys) - 1 - i) ** 0.7)
                at += gap[i] if i < len(gap) else 0
            return
        pitch = keys[0]
        if grace is not None:
            lead = self.seconds(self.song.rng.uniform(70, 95))
            self.add(start - lead, lead * 1.05, grace, vel - 16)
        if "*" in marks:
            return self.tremolo(start, beats, pitch, vel)
        self.add(start, length, pitch, vel)
        if "~" in marks:
            self.push(start, length, marks.count("~"))
        if "%" in marks:
            self.curve(1, start + length * 0.3, length * 0.5, 0, 90)
            self.controls.append((start + length, 1, 0))
        if "/" in marks:
            self.bend(start, self.seconds(150), -1, 0)
        if "\\" in marks:
            self.bend(start + length - self.seconds(220), self.seconds(200), 0, -1.3)
            self.wheel.append((start + length + self.seconds(10), 0))
        if self.breath and beats * self.song.beat > 1.1:  # long tones start plain and begin to sway late
            self.controls.append((start, 1, 0))
            self.curve(1, start + beats * 0.4, beats * 0.5, 0, 100)
            self.controls.append((start + beats, 1, 0))

    def push(self, start, length, semitones):
        """The left hand presses the string behind the bridge: up, hold, and back."""
        up = start + min(length * 0.25, self.seconds(260))
        down = start + min(length * 0.62, self.seconds(1000))
        self.bend(up, self.seconds(85), 0, semitones)
        self.bend(down, self.seconds(120), semitones, 0)

    def tremolo(self, start, beats, pitch, vel):
        """Repeated plucks, slow at first, then faster, swelling and fading."""
        gaps, total = [], 0
        while total < beats * 0.94:
            gaps.append(self.seconds(245 * (0.34 ** min(1, total / beats * 1.25)) + 5 * self.song.rng.normal()))
            total += gaps[-1]
        at = start
        for i, gap in enumerate(gaps):
            x = i / max(1, len(gaps) - 1)
            self.add(at, gap, pitch, vel - 24 + 26 * np.sin(np.pi * min(1, x * 1.15) ** 0.8) - 4 * (i % 2))
            at += gap

    # -- drums

    def grid(self, bar, grids, bars=None, vel=0, steady=False, beats=0.2):
        """grids: {key: "X... .... X... ...."}. A grid shorter than `bars` repeats."""
        for pitch, text in grids.items():
            steps = text.replace(" ", "")
            assert len(steps) % 16 == 0, f"{self.name}, bar {bar}: '{text}' is {len(steps)} steps"
            for i in range(16 * (bars or len(steps) // 16)):
                mark = steps[i % len(steps)]
                if mark in STEP:
                    self.add(self.place((bar - 1) * 4 + i / 4, steady), beats, pitch, STEP[mark] + vel)

    def hit(self, bar, beat, pitch, vel, beats=0.25):
        """One note. The first beat of a bar is 1."""
        self.add(self.place((bar - 1) * 4 + beat - 1), beats, pitch, vel)

    def bed(self, pitch, shortest, longest, first=1, last=None, vel=100):
        """Rain or crackle from one bar to another, in pieces of uneven length so no pattern repeats."""
        at, end, turn = (first - 1) * 4, (last or self.song.bars + 1) * 4 - 4, 0
        while at < end:
            beats = self.song.rng.uniform(shortest, longest)
            if end - at - beats < shortest:
                beats = end - at
            self.notes.append((at, beats, key(pitch) + turn % 2, vel))  # two keys take turns, so the ends can overlap
            at, turn = at + beats, turn + 1

    # -- wheels and knobs

    def curve(self, number, start, beats, first, last):
        steps = max(2, int(beats * self.song.beat / 0.03))
        for x in np.linspace(0, 1, steps):
            self.controls.append((start + beats * x, number, first + (last - first) * (0.5 - 0.5 * np.cos(np.pi * x))))

    def knob(self, number, points):
        """Moves a controller along [(bar, value), ...]."""
        for (bar, value), (after, target) in zip(points, points[1:]):
            self.curve(number, (bar - 1) * 4, (after - bar) * 4, value, target)
        if len(points) == 1:
            self.controls.append(((points[0][0] - 1) * 4, number, points[0][1]))

    def bend(self, start, beats, first, last):
        steps = max(3, int(beats * self.song.beat / 0.008))
        for x in np.linspace(0, 1, steps):
            self.wheel.append((start + beats * x, first + (last - first) * (0.5 - 0.5 * np.cos(np.pi * x))))

    # -- to MIDI

    def events(self):
        out, c, end = [], self.channel, self.song.bars * 4
        by_key = {}
        for note in sorted(self.notes):
            by_key.setdefault(note[2], []).append(note)
        for notes in by_key.values():
            for i, (start, beats, pitch, velocity) in enumerate(notes):
                stop = start + beats
                if i + 1 < len(notes):  # a string that is plucked again stops first
                    stop = min(stop, max(notes[i + 1][0] - 0.002, start + 0.01))
                out.append((start % end, mido.Message("note_on", note=pitch, velocity=velocity, channel=c)))
                out.append((start % end + stop - start, mido.Message("note_off", note=pitch, channel=c)))
        sent = {}
        for beat, number, value in sorted(self.controls):
            value = int(np.clip(round(value), 0, 127))
            if sent.get(number) != value:
                out.append((max(0, beat), mido.Message("control_change", control=number, value=value, channel=c)))
                sent[number] = value
        last = None
        for beat, semitones in sorted(self.wheel):
            pitch = int(np.clip(round(semitones / 2 * 8192), -8192, 8191))
            if pitch != last:
                out.append((max(0, beat), mido.Message("pitchwheel", pitch=pitch, channel=c)))
                last = pitch
        return out
