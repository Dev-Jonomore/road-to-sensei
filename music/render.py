#!/usr/bin/env python3
"""Plays tracks/<slug>.mid with the recorded samples and writes the finished loop to out/.

    python render.py                        every track in tracks/
    python render.py midnight-oil           one track
    python render.py midnight-oil --stems   also drums, bass, melody and texture on their own

Reads only tracks/<slug>.mid (the notes), tracks/<slug>.mix.json (the sound) and samples/.

The track is treated as a circle. A note that rings past the last bar carries on in the first
one, and every filter, echo and reverb runs around the circle too. So the loop has no seam.
"""
import argparse
import concurrent.futures
import json
import os
import re
import shutil
import subprocess
from dataclasses import dataclass, field
from pathlib import Path

import mido
import numpy as np
import pyloudnorm
import soundfile as sf
from scipy import fft, signal

HERE = Path(__file__).resolve().parent
GAME = HERE.parent / "src" / "music"
SR = 44100
STEMS = ("drums", "bass", "melody", "texture")
BEND_RANGE = 2.0  # semitones at full pitch wheel, the MIDI default
CUT = 0.03  # seconds it takes to silence a string that is plucked again


def gain(db):
    return 10 ** (db / 20)


def to_db(x):
    return 20 * np.log10(np.maximum(x, 1e-9))


# --------------------------------------------------------------------------- samples

@dataclass
class Sample:
    name: str
    audio: np.ndarray    # frames x channels
    pitch: float         # MIDI number after tuning, None for drums and noises
    layer: str
    loop: tuple          # (start, end) in frames, None if the sound dies away by itself
    lead_in: int         # frames before the hit is really heard


class Library:
    """Loads samples the first time a track asks for them."""

    def __init__(self, folder):
        self.sets, self.home = {}, {}
        for place in (folder, folder.with_name("samples-private")):  # the second one is only there for who made it, see shamisen.py
            if (place / "manifest.json").exists():
                sets = json.loads((place / "manifest.json").read_text())["instruments"]
                self.sets.update(sets)
                self.home.update(dict.fromkeys(sets, place))
        self.loaded = {}

    def find(self, prefix):
        """'koto' is a whole set, 'lofi_kit/snare_lofi' is every snare in the kit."""
        if prefix not in self.loaded:
            name = prefix.split("/")[0]
            if name not in self.sets:
                raise SystemExit(f"The {name} isn't in this repository. {name}.py says how to get it.")
            files = self.sets[name]["files"]
            picked = [f for f in files if (f["file"] + "/").startswith(prefix)]
            if not picked:
                raise SystemExit(f"No sample matches '{prefix}'")
            self.loaded[prefix] = [self.load(f) for f in picked]
        return self.loaded[prefix]

    def load(self, info):
        audio, rate = sf.read(self.home[info["file"].split("/")[0]] / info["file"], always_2d=True)
        assert rate == SR, f"{info['file']} is not {SR} Hz"
        loop = (info["loop_start"], info["loop_end"]) if "loop_start" in info else None
        pitch = info["midi"] - info.get("tune_cents", 0) / 100 if "midi" in info else None
        level = np.abs(audio).max(axis=1)
        lead_in = 0 if loop else int(np.argmax(level > 0.3 * level.max()))
        if lead_in > 0.15 * SR:  # a slow swell like the riser is not a late hit
            lead_in = 0
        return Sample(info["file"], audio, pitch, info["velocity_layer"], loop, lead_in)


NAMES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def key_number(key):
    """60, or 'C4' or 'Eb5' or 'F#3'."""
    if isinstance(key, int):
        return key
    letter, sign, octave = re.fullmatch(r"([A-G])([#b]?)(-?\d)", key).groups()
    return NAMES[letter] + {"#": 1, "b": -1, "": 0}[sign] + 12 * (int(octave) + 1)


# The velocity at which each recorded layer sounds as loud as it was played.
LAYER_VELOCITY = {"soft": 50, "mid": 80, "loud": 108, "hard": 122}


class Rule:
    """One line of "play" in the mix file: which samples answer to which keys, and how."""

    def __init__(self, spec, library):
        self.spec = spec
        names = spec["samples"] if isinstance(spec["samples"], list) else [spec["samples"]]
        self.samples = [s for name in names for s in library.find(name)]
        if "layer" in spec:
            self.samples = [s for s in self.samples if s.layer == spec["layer"]]
        else:  # recorded ornaments are only used when asked for
            self.samples = [s for s in self.samples if s.layer not in ("vibrato", "gliss", "breathy")]
        self.keys = {key_number(k) for k in spec["keys"]} if "keys" in spec else None
        self.low, self.high = key_number(spec.get("from", 0)), key_number(spec.get("to", 127))
        self.turn = 0
        peaks = {}
        for s in self.samples:
            peaks.setdefault(s.layer, []).append(np.abs(s.audio).max())
        self.peak_db = {layer: to_db(np.mean(p)) for layer, p in peaks.items()}
        self.ladder = sorted((LAYER_VELOCITY.get(layer, 100), p) for layer, p in self.peak_db.items())

    def answers(self, key):
        return key in self.keys if self.keys else self.low <= key <= self.high

    def choose(self, key, velocity):
        """Nearest pitch, then the layer that fits the velocity, then the next take."""
        pool = self.samples
        if pool[0].pitch is not None:
            nearest = min(abs(s.pitch - key) for s in pool)
            pool = [s for s in pool if abs(s.pitch - key) < nearest + 0.6]
        reach = min(abs(LAYER_VELOCITY.get(s.layer, 100) - velocity) for s in pool)
        pool = [s for s in pool if abs(LAYER_VELOCITY.get(s.layer, 100) - velocity) == reach]
        self.turn += 1
        return pool[self.turn % len(pool)]

    def level_db(self, sample, velocity):
        """How much to turn this sample up or down so that loudness follows velocity smoothly."""
        def curve(v):
            steps, peaks = zip(*self.ladder)
            edge = np.clip(v, steps[0], steps[-1])
            return np.interp(v, steps, peaks) + 30 * np.log10(max(v, 1) / edge)
        natural = curve(velocity) - curve(100)
        return curve(100) + natural * self.spec.get("dynamics", 1.0) - self.peak_db[sample.layer]


# --------------------------------------------------------------------------- MIDI

@dataclass
class Note:
    start: float         # seconds
    end: float
    key: int
    velocity: int
    cut: float = np.inf  # when another note on the same string or hi-hat silences this one
    slurred: bool = False  # starts before the last note ended: same breath, no new attack
    steps: list = field(default_factory=list)  # (seconds, semitones) for slurs inside one recording


@dataclass
class Part:
    notes: list = field(default_factory=list)
    wheel: list = field(default_factory=list)     # (seconds, semitones)
    controls: dict = field(default_factory=dict)  # number -> [(seconds, 0..127)]


def read_midi(path):
    """Returns the parts by track name, the section markers and the seconds per beat."""
    midi = mido.MidiFile(path)
    tempos = {m.tempo for t in midi.tracks for m in t if m.type == "set_tempo"}
    if len(tempos) != 1:
        raise SystemExit(f"{path.name}: needs exactly one tempo, or the loop is not a whole number of bars")
    beat = tempos.pop() / 1e6
    parts, markers = {}, []
    for track in midi.tracks:
        part, now, held = Part(), 0.0, {}
        for m in track:
            now += m.time / midi.ticks_per_beat * beat
            if m.type == "marker" and m.text != "loop end":
                markers.append((now, m.text))
            elif m.type == "note_on" and m.velocity:
                held.setdefault(m.note, []).append(Note(now, now, m.note, m.velocity))
            elif m.type in ("note_off", "note_on") and held.get(m.note):
                note = held[m.note].pop(0)
                note.end = now
                part.notes.append(note)
            elif m.type == "pitchwheel":
                part.wheel.append((now, m.pitch / 8192 * BEND_RANGE))
            elif m.type == "control_change":
                part.controls.setdefault(m.control, []).append((now, m.value))
        if part.notes:
            part.notes.sort(key=lambda n: (n.start, n.key))
            for before, n in zip(part.notes, part.notes[1:]):
                n.slurred = before.start < n.start < before.end
            parts[track.name] = part
    return parts, sorted(markers), beat


class Curve:
    """A controller around the circle. MIDI sends steps; this glides between them to avoid clicks."""

    def __init__(self, points, seconds, rest=0.0, glide=0.012):
        points = sorted(points) or [(0.0, rest)]
        times, values = [0.0], [points[-1][1]]  # the loop starts with whatever it ended on
        for t, v in points:
            times += [max(t - glide, times[-1]), max(t, times[-1])]
            values += [values[-1], v]
        self.times, self.values, self.seconds = np.array(times), np.array(values, float), seconds
        self.flat = np.ptp(self.values) == 0

    def at(self, t):
        return np.interp(t % self.seconds, self.times, self.values)


# --------------------------------------------------------------------------- playing notes

TAPS, PHASES = 16, 2048
TAP = np.arange(TAPS) - TAPS // 2 + 1
_d = TAP - np.arange(PHASES + 1)[:, None] / PHASES
SINC = np.sinc(_d * 0.97) * np.cos(np.pi * _d / (TAPS + 2)) ** 2
SINC /= SINC.sum(axis=1, keepdims=True)


def read_at(audio, where, circular=False):
    """Reads audio between its samples. This is how a recording plays at another pitch."""
    edge = TAPS
    if circular:
        padded = np.concatenate([audio[-edge:], audio, audio[:edge + 1]])
    else:
        padded = np.pad(audio, ((edge, edge + 1), (0, 0)))
    out = np.empty((len(where), audio.shape[1]))
    for a in range(0, len(where), 1 << 16):
        w = where[a:a + (1 << 16)]
        whole = np.floor(w).astype(np.int64)
        weights = SINC[np.round((w - whole) * PHASES).astype(np.int64)]
        out[a:a + len(w)] = np.einsum("nt,ntc->nc", weights, padded[whole[:, None] + TAP + edge])
    return out


def add_round(circle, start, audio):
    """Adds audio into the loop. What runs past the end carries on at the beginning."""
    at, size = start % len(circle), len(circle)
    while len(audio):
        n = min(size - at, len(audio))
        circle[at:at + n] += audio[:n]
        audio, at = audio[n:], 0


def pitch_over_time(note, sample, spec, curves, t, hold, rng):
    """Playback speed for every moment of a note, and how far its vibrato is swinging."""
    semitones = spec.get("tune", 0) + rng.normal(0, spec.get("loose_cents", 3)) / 100
    if sample.pitch is not None:
        semitones += note.key - sample.pitch
    held = note.start + np.minimum(t, hold)  # after letting go, a string keeps the bend it had
    moving, sway = np.zeros(len(t)), np.zeros(len(t))
    if not curves["wheel"].flat:
        moving += curves["wheel"].at(held)
    if note.steps:
        moving += np.interp(note.start + t, *zip(*note.steps))
    if not curves["vibrato"].flat:
        rate = 5.1 * (1 + 0.04 * rng.normal())
        sway = curves["vibrato"].at(held) / 127 * np.sin(2 * np.pi * rate * t)
        moving += sway * spec.get("vibrato_cents", 35) / 100
    return 2 ** ((semitones + moving) / 12), sway


def loudness_over_time(note, spec, curves, t, hold, release):
    attack = spec.get("attack_ms", 1.5) / 1000
    fading = np.clip((t - hold) / release, 0, 1)
    if spec.get("crossfade"):  # equal power, so a noise bed can overlap itself without a bump
        shape = np.sin(np.pi / 2 * np.clip(t / attack, 0, 1)) * np.cos(np.pi / 2 * fading)
    else:
        shape = (0.5 - 0.5 * np.cos(np.pi * np.clip(t / attack, 0, 1))) * np.exp(-5 * fading) * (1 - fading ** 4)
    if note.cut < np.inf:
        shape *= np.clip((note.cut + CUT - note.start - t) / CUT, 0, 1)
    return shape * (curves["expression"].at(note.start + t) / 127) ** 2


def play(note, sample, rule, curves, rng):
    """One note as audio, and the frame it starts on."""
    spec = rule.spec
    hold = max(note.end - note.start, 0.01)
    release = spec.get("release_ms", 120) / 1000
    if spec.get("ring"):  # drums are not stopped by letting go of the key
        hold, release = len(sample.audio) / SR, 0.005
    t = np.arange(int(min(hold + release, note.cut - note.start + CUT) * SR)) / SR
    speed, sway = pitch_over_time(note, sample, spec, curves, t, hold, rng)
    where = np.concatenate([[0], np.cumsum(speed[:-1])])
    if note.slurred and "slur_from_ms" in spec:
        where += spec["slur_from_ms"] / 1000 * SR

    source = sample.audio
    if sample.loop:
        a, b = sample.loop
        if spec.get("anywhere"):  # a noise bed never starts at the same spot, so it has no pattern
            where += a + rng.integers(b - a)
        source = np.concatenate([source[:b]] + [source[a:b]] * (int(max(0, where[-1] - b) // (b - a)) + 2))
    else:
        where = where[where < len(source)]
    t, sway = t[:len(where)], sway[:len(where)]
    audio = read_at(source, where)

    if "soft_lowpass_hz" in spec:  # only one loudness was recorded, and a soft pluck is also a darker one
        dark, bright = spec["soft_lowpass_hz"]
        cutoff = dark * (bright / dark) ** np.clip((note.velocity - 25) / 85, 0, 1)
        audio = signal.lfilter(*signal.butter(1, cutoff, fs=SR), audio, axis=0)

    shape = loudness_over_time(note, spec, curves, t, hold, release) * (1 + 0.12 * sway)  # breath sways with pitch
    level = gain(rule.level_db(sample, note.velocity) + spec.get("gain_db", 0))
    early = spec.get("early_ms", 0) / 1000 * SR + sample.lead_in / speed[0]
    return round(note.start * SR - early), audio * shape[:, None] * level


def perform(part, spec, library, frames, seed):
    """Every note of one track, panned, as a stereo circle."""
    rng = np.random.default_rng(seed)
    seconds = frames / SR
    rules = [Rule(r, library) for r in spec["play"]]
    curves = {
        "wheel": Curve(part.wheel, seconds),
        "vibrato": Curve(part.controls.get(1, []), seconds),
        "expression": Curve(part.controls.get(11, []), seconds, rest=127, glide=0.02),
    }
    notes = part.notes
    if "choke" in spec:  # "same": one string, one note. "all": a hi-hat or a one-voice synth.
        again = [(n.start + lap, n.key) for lap in (0, seconds) for n in notes]
        for i, n in enumerate(notes):
            n.cut = next(start for start, key in again[i + 1:]
                         if start > n.start + 0.004 and (spec["choke"] == "all" or key == n.key))
    voices = []
    for note in notes:
        answering = [r for r in rules if r.answers(note.key)]
        if not answering:
            raise SystemExit(f"Nothing in the mix file answers to key {note.key}")
        for rule in answering:
            sample = rule.choose(note.key, note.velocity)
            if note.slurred and "slur_from_ms" in rule.spec and voices and voices[-1][1] is sample:
                first = voices[-1][0]  # the finger moves, the breath goes on
                first.steps = first.steps or [(first.start, 0.0)]
                first.steps += [(note.start - 0.02, first.steps[-1][1]), (note.start + 0.03, note.key - first.key)]
                first.end = note.end
            else:
                voices.append((note, sample, rule))
    circle = np.zeros((frames, 2))
    for note, sample, rule in voices:
        start, audio = play(note, sample, rule, curves, rng)
        pan = spec.get("pan", 0) + rule.spec.get("pan", 0) + spec.get("spread", 0) * (note.key - 62) / 12
        angle = (np.clip(pan, -1, 1) + 1) * np.pi / 4
        sides = np.array([np.cos(angle), np.sin(angle)]) * np.sqrt(2)
        add_round(circle, start, (audio if audio.shape[1] == 2 else audio.repeat(2, axis=1)) * sides)
    return circle


# --------------------------------------------------------------------------- effects

def spectrum(x):
    return fft.rfft(x, axis=0, workers=-1)


def back(s, frames):
    return fft.irfft(s, n=frames, axis=0, workers=-1)


def eq_curve(bands, freqs):
    """Frequency response of a list like ["highpass", 90], ["bell", 300, -3, 1.0], ["highshelf", 6000, -2]."""
    z = np.exp(-2j * np.pi * freqs / SR)
    total = np.ones(len(freqs), complex)
    for kind, hz, *rest in bands:
        if kind in ("highpass", "lowpass"):
            for b0, b1, b2, a0, a1, a2 in signal.butter(rest[0] if rest else 2, hz, kind, fs=SR, output="sos"):
                total *= (b0 + b1 * z + b2 * z * z) / (a0 + a1 * z + a2 * z * z)
            continue
        boost, q = rest[0], rest[1] if len(rest) > 1 else 0.7
        A, w = 10 ** (boost / 40), 2 * np.pi * hz / SR
        c, alpha = np.cos(w), np.sin(w) / (2 * q)
        if kind == "bell":
            b, a = (1 + alpha * A, -2 * c, 1 - alpha * A), (1 + alpha / A, -2 * c, 1 - alpha / A)
        else:
            s, r = (1 if kind == "highshelf" else -1), 2 * np.sqrt(A) * alpha
            b = (A * (A + 1 + s * (A - 1) * c + r), -2 * s * A * (A - 1 + s * (A + 1) * c), A * (A + 1 + s * (A - 1) * c - r))
            a = (A + 1 - s * (A - 1) * c + r, 2 * s * (A - 1 - s * (A + 1) * c), A + 1 - s * (A - 1) * c - r)
        total *= (b[0] + b[1] * z + b[2] * z * z) / (a[0] + a[1] * z + a[2] * z * z)
    return total


def equalize(x, bands):
    if not bands:
        return x
    return back(spectrum(x) * eq_curve(bands, fft.rfftfreq(len(x), 1 / SR))[:, None], len(x))


def sweep(x, cutoff_hz, resonance):
    """A low-pass that moves: short overlapping windows, each with its own cutoff."""
    frames = len(x)
    steps = round(frames / 512)
    starts = np.round(np.arange(steps) * frames / steps).astype(int)
    window = np.sin(np.pi * (np.arange(2048) + 0.5) / 2048)
    freqs = fft.rfftfreq(2048, 1 / SR)
    out, weight = np.zeros_like(x), np.zeros(frames)
    for s in starts:
        where = np.arange(s, s + 2048) % frames
        r = freqs / cutoff_hz[(s + 1024) % frames]
        response = 1 / np.sqrt((1 - r * r) ** 2 + (r / resonance) ** 2)
        out[where] += fft.irfft(fft.rfft(x[where] * window[:, None], axis=0) * response[:, None], axis=0) * window[:, None]
        weight[where] += window ** 2
    return out / weight[:, None]


def saturate(x, at_db, lean=0.0):
    """Rounds off what goes above at_db, like tape. `lean` bends one side of the wave more than
    the other; that adds the overtones that let a small speaker suggest a low bass."""
    frames, limit, offset = len(x), gain(at_db), np.tanh(lean)
    s = spectrum(x)
    fine = fft.irfft(s, n=2 * frames, axis=0, workers=-1) * 2  # twice the rate keeps new overtones clean
    fine = (np.tanh(fine / limit + lean) - offset) * limit / (1 - offset ** 2)
    out = fft.rfft(fine, axis=0, workers=-1)[:len(s)] / 2
    out[0] = 0
    return back(out, frames)


def widen(x, depth_ms, above_hz):
    """Chorus for a mono synth. The low end stays in the middle."""
    frames = len(x)
    low = equalize(x, [["lowpass", above_hz, 2]])
    high = x - low
    t = np.arange(frames)
    out = low + 0.7 * high
    for side, sign in ((0, 1), (1, -1)):
        for rate, share in ((0.31, 0.5), (0.83, 0.3)):
            turns = round(rate * frames / SR)  # whole turns, so the wobble also closes the circle
            delay = (14 + depth_ms * np.sin(2 * np.pi * turns * t / frames + sign * 1.3)) / 1000 * SR
            out[:, side] += share * sign * read_at(high[:, side:side + 1], (t - delay) % frames, True)[:, 0]
    return out


def echo(x, beat, spec):
    """Echoes that hop from side to side and get darker each time, all the way around the circle."""
    frames = len(x)
    freqs = fft.rfftfreq(frames, 1 / SR)
    tone = eq_curve([["highpass", spec.get("highpass_hz", 350), 1], ["lowpass", spec.get("lowpass_hz", 2600), 1]], freqs)
    hop = gain(spec["each_db"]) * tone * np.exp(-2j * np.pi * freqs * spec["beats"] * beat)
    middle = spectrum(x.mean(axis=1))
    first, second = hop / (1 - hop ** 2), hop ** 2 / (1 - hop ** 2)
    wet = np.stack([back(middle * first, frames), back(middle * second, frames)], axis=1)
    narrow = spec.get("narrow", 0.3)
    wet = wet * (1 - narrow / 2) + wet[:, ::-1] * narrow / 2
    return wet * gain(spec["level_db"] - spec["each_db"])


def duck(frames, kicks, depth_db, back_ms):
    """Volume that dips on every kick and swings back: sidechain compression, drawn by hand."""
    dip = np.zeros(frames)
    rise = int(back_ms / 1000 * SR)
    fall = int(0.006 * SR)
    swing = np.concatenate([np.linspace(0, 1, fall), 0.5 + 0.5 * np.cos(np.pi * np.linspace(0, 1, rise) ** 0.8)])
    for kick in kicks:
        where = (int(kick.start * SR) - fall + np.arange(len(swing))) % frames
        dip[where] = np.maximum(dip[where], swing * min(1, kick.velocity / 100))
    return gain(-depth_db * dip)


def make_room(spec, frames, seed):
    """Spectrum of a reverb: noise that dies away, high notes sooner than low ones."""
    rng = np.random.default_rng(seed)
    seconds = spec["seconds"]
    n = int(seconds * 1.3 * SR)
    t = np.arange(n) / SR
    noise = rng.normal(size=(n, 2))
    edges = [0, 250, 700, 1800, 4000, 8000, SR / 2]
    lasting = [0.9, 1.0, 0.92, 0.7, 0.45, 0.28]
    s, freqs = spectrum(noise), fft.rfftfreq(n, 1 / SR)
    tail = np.zeros((n, 2))
    for low, high, share in zip(edges, edges[1:], lasting):
        band = back(s * ((freqs >= low) & (freqs < high))[:, None], n)
        tail += band * np.exp(-6.9 * t / (seconds * share))[:, None]
    tail *= (1 - np.exp(-t / (spec.get("bloom_ms", 8) / 1000)))[:, None]
    for _ in range(spec.get("reflections", 0)):  # a few walls close by
        at = int(rng.uniform(0.004, 0.038) * SR)
        tail[at] += rng.normal(size=2) * tail.std() * 14 * np.exp(-at / SR / 0.02)
    tail /= np.sqrt((tail ** 2).sum(axis=0))
    wall = np.zeros((frames, 2))
    add_round(wall, int(spec.get("wait_ms", 10) / 1000 * SR), tail)
    shape = eq_curve([["highpass", spec["highpass_hz"]], ["lowpass", spec["lowpass_hz"]]], fft.rfftfreq(frames, 1 / SR))
    return spectrum(wall) * shape[:, None]


def tape_wobble(frames, cents, seed):
    """Where a slightly uneven tape motor would be reading. Whole turns only, to close the circle."""
    rng = np.random.default_rng(seed)
    t = np.arange(frames)
    drift = np.zeros(frames)
    for rate, share in ((0.17, 0.5), (0.53, 0.8), (0.81, 0.4), (6.3, 0.12)):
        turns = max(1, round(rate * frames / SR))
        slope = cents * share / 1200 * np.log(2)
        drift += slope * frames / (2 * np.pi * turns) * np.sin(2 * np.pi * (turns * t / frames + rng.uniform()))
    return (t + drift) % frames


# --------------------------------------------------------------------------- the mix

def channel(x, spec, part, kicks, beat):
    """One track through its channel strip: filter, tone, saturation, width, ducking, fader, echo."""
    frames = len(x)
    if "sweep_hz" in spec:  # controller 74 moves the filter
        low, high = spec["sweep_hz"]
        knob = Curve(part.controls.get(74, []), frames / SR, rest=64, glide=0.05).at(np.arange(frames) / SR)
        x = sweep(x, low * (high / low) ** (knob / 127), spec.get("resonance", 0.8))
    x = equalize(x, spec.get("eq"))
    if "saturate_db" in spec:
        x = saturate(x, spec["saturate_db"], spec.get("lean", 0))
    if "widen_ms" in spec:
        x = widen(x, spec["widen_ms"], spec.get("widen_above_hz", 220))
    if "duck_db" in spec:
        x = x * duck(frames, kicks, spec["duck_db"], spec.get("duck_ms", 240))[:, None]
    x = x * gain(spec["level_db"])
    return x + echo(x, beat, spec["echo"]) if "echo" in spec else x


def at_once(jobs):
    """Runs (name, function, arguments) on all processors. @returns {name: result}"""
    results = {}
    with concurrent.futures.ThreadPoolExecutor(os.cpu_count()) as pool:  # numpy lets go of the lock while it works
        waiting = {name: pool.submit(work, *args) for name, work, args in jobs}
        for name, job in waiting.items():
            results[name] = job.result()
    return results


def play_all(slug):
    """Every instrument of a song on its own, before any room: what has to be worked out only once."""
    mix = json.loads((HERE / "tracks" / f"{slug}.mix.json").read_text())
    parts, markers, beat = read_midi(HERE / "tracks" / f"{slug}.mid")
    frames = round(mix["bars"] * mix["beats_per_bar"] * beat * SR)
    missing = set(parts) ^ set(mix["tracks"])
    if missing:
        raise SystemExit(f"{slug}: these tracks are only in the MIDI or only in the mix file: {sorted(missing)}")
    library = Library(HERE / "samples")
    kicks = parts[mix["kick"]].notes if "kick" in mix else []
    def one(i, name, spec):
        return channel(perform(parts[name], spec, library, frames, seed=100 + i), spec, parts[name], kicks, beat)

    solo = at_once([(name, one, (i, name, spec)) for i, (name, spec) in enumerate(mix["tracks"].items())])
    return {"mix": mix, "parts": parts, "markers": markers, "beat": beat, "frames": frames, "solo": solo,
            "rooms": {room: make_room(spec, frames, seed=7 + i) for i, (room, spec) in enumerate(mix["rooms"].items())}}


def mix_track(slug, log=print):
    """Returns the four stems, already at their final level, and everything the report needs."""
    return together(play_all(slug), log=log)


def together(played, names=None, master=None, room_db=None, log=print):
    """Puts the instruments into the same rooms and onto the same tape. @param names who's playing, or None for everybody"""
    mix, frames = played["mix"], played["frames"]
    dry = {s: np.zeros((frames, 2)) for s in STEMS}
    sends = {}
    for name, spec in mix["tracks"].items():
        if names is not None and name not in names:
            continue
        dry[spec["stem"]] += played["solo"][name]
        for room, level in spec.get("send_db", {}).items():
            key = (spec["stem"], room)
            sends[key] = sends.get(key, 0) + played["solo"][name] * gain(level + (room_db or {}).get(room, 0))

    for (stem, room), sent in sends.items():
        dry[stem] += back(spectrum(sent) * played["rooms"][room], frames)

    # From here on everything is the same for each stem, so the stems always add up to the mix.
    master = {**mix["master"], **(master or {})}
    for stem, spec in master.get("stems", {}).items():
        dry[stem] = saturate(dry[stem], spec["saturate_db"])
    freqs = fft.rfftfreq(frames, 1 / SR)
    tone = eq_curve(master.get("eq", []), freqs)
    middle_only = eq_curve([["highpass", master.get("mono_below_hz", 120)]], freqs)
    wobble = tape_wobble(frames, master["wobble_cents"], 3) if master.get("wobble_cents") else None
    for stem in STEMS:
        mid, side = dry[stem].mean(axis=1), (dry[stem][:, 0] - dry[stem][:, 1]) / 2
        mid, side = back(spectrum(mid) * tone, frames), back(spectrum(side) * tone * middle_only, frames)
        dry[stem] = np.stack([mid + side, mid - side], axis=1)
        if wobble is not None:
            dry[stem] = read_at(dry[stem], wobble, circular=True)

    total = sum(dry.values())
    lift = master["loudness_lufs"] - loudness(total)
    room_left = master["true_peak_dbtp"] - true_peak(total)
    if lift > room_left:
        log(f"  ! {lift - room_left:.1f} dB quieter than asked for, to keep the peaks below {master['true_peak_dbtp']} dBTP")
        lift = room_left
    for stem in STEMS:
        dry[stem] *= gain(lift)
    return {**played, "stems": dry, "lift": lift}


def growing(played, join_s=0.5):
    """The same song with a band that grows: the first one plays alone, and whoever comes next stays until the end."""
    mix, t = played["mix"], np.arange(played["frames"]) / SR
    seconds, bar = played["frames"] / SR, played["beat"] * mix["beats_per_bar"]
    starts = [(entry["from_bar"] - 1) * bar for entry in mix["grows"]] + [seconds]

    def one(n, entry):
        playing = [name for earlier in mix["grows"][:n + 1] for name in earlier["joins"]]
        done = together(played, playing, {k: entry[k] for k in ("loudness_lufs",) if k in entry}, entry.get("room_db"))
        since, left = (t - starts[n] + seconds / 2) % seconds - seconds / 2, (starts[n + 1] - t + seconds / 2) % seconds - seconds / 2
        if starts[n + 1] - starts[n] > seconds / 2:
            raise SystemExit("one line-up can't play for more than half of the song")
        fade = np.clip(since / join_s + 0.5, 0, 1) * np.clip(left / join_s + 0.5, 0, 1)
        return sum(done["stems"].values()) * fade[:, None]

    return sum(at_once([(n, one, (n, entry)) for n, entry in enumerate(mix["grows"])]).values())


def loudness(x):
    return pyloudnorm.Meter(SR).integrated_loudness(np.asarray(x, float))


def true_peak(x):
    """Peak between the samples too, which is what a speaker sees."""
    s = spectrum(x)
    return float(to_db(np.abs(fft.irfft(s, n=4 * len(x), axis=0, workers=-1) * 4).max()))


# --------------------------------------------------------------------------- files

LEAD = 2304  # two MP3 frames


ENCODER_GAIN = {"192k": 0.97, "160k": 0.95, "128k": 0.95}  # LAME turns files down a little, by this much


def write_mp3(path, loop, rate="192k"):
    """An MP3 normally has a gap at both ends. Here it gets a bit of its own end in front and of
    its own start behind, and the header tells the player to hide exactly that. Browsers that
    follow the header get the exact loop; those that don't get extra music instead of a gap."""
    audio = np.concatenate([loop[-LEAD:], loop, loop[:LEAD]]) / ENCODER_GAIN[rate]
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                    "-c:a", "libmp3lame", "-b:a", rate, "-map_metadata", "-1", str(path)], input=audio.astype("<f4").tobytes(), check=True)
    data = bytearray(path.read_bytes())
    tag = data.find(b"Info", 0, 4000)
    assert tag > 0, "unexpected MP3 header"
    delays = tag + 141  # three bytes: 12 bits to skip at the start, 12 bits to skip at the end
    start, end = data[delays] << 4 | data[delays + 1] >> 4, (data[delays + 1] & 15) << 8 | data[delays + 2]
    start, end = start + LEAD, end + LEAD
    assert max(start, end) < 4096, "the MP3 header has no room for the lead"
    data[delays:delays + 3] = bytes([start >> 4, (start & 15) << 4 | end >> 8, end & 255])
    frame, crc = data.rfind(b"\xff\xfb", 0, tag), 0
    for byte in data[frame:tag + 154]:  # the header carries a checksum of itself
        crc ^= byte
        for _ in range(8):
            crc = crc >> 1 ^ (0xA001 if crc & 1 else 0)
    data[tag + 154:tag + 156] = crc.to_bytes(2, "big")
    path.write_bytes(data)


def describe(slug, done, total):
    """What a game needs to know to loop the file, and what a person wants to read."""
    mix, beat, frames = done["mix"], done["beat"], done["frames"]
    bar = beat * mix["beats_per_bar"]
    starts = [t for t, _ in done["markers"]] + [frames / SR]
    return {
        "slug": slug,
        "title": mix["title"],
        "bpm": round(60 / beat, 4),
        "bars": mix["bars"],
        "beats_per_bar": mix["beats_per_bar"],
        "sample_rate": SR,
        "loop_samples": frames,
        "loop_seconds": round(frames / SR, 6),
        "mp3_safe_start_s": 0.08,  # only for browsers that keep the hidden lead, see README
        "scale": mix["scale"],
        "sections": [{"name": name, "bar": round(t / bar) + 1, "start_s": round(t, 3), "end_s": round(after, 3)}
                     for (t, name), after in zip(done["markers"], starts[1:])],
        "loudness_lufs": round(loudness(total), 2),
        "true_peak_dbtp": round(true_peak(total), 2),
    }


def draw(path, info, done, total):
    """Waveform, spectrogram and who plays when, with the sections marked."""
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    surface, ink, quiet, hairline = "#191919", "#efefef", "#9c9c9c", "#383838"
    colors = {"drums": "#338ced", "bass": "#e76624", "melody": "#00a888", "texture": "#d28e05"}
    plt.rcParams.update({"font.size": 10, "text.color": ink, "axes.labelcolor": quiet, "xtick.color": quiet,
                         "ytick.color": quiet, "axes.edgecolor": hairline, "axes.facecolor": surface,
                         "figure.facecolor": surface, "axes.spines.top": False, "axes.spines.right": False})
    seconds = info["loop_seconds"]
    names = list(done["mix"]["tracks"])
    fig, (wave, spec, lanes) = plt.subplots(
        3, 1, figsize=(16, 10.5), sharex=True, constrained_layout=True,
        gridspec_kw={"height_ratios": [1.3, 3, 0.21 * len(names) + 0.4]})

    hop = SR // 20
    mono = total.mean(axis=1)
    chunks = mono[:len(mono) // hop * hop].reshape(-1, hop)
    t = (np.arange(len(chunks)) + 0.5) * hop / SR
    wave.fill_between(t, chunks.min(axis=1), chunks.max(axis=1), color=quiet, alpha=0.45, lw=0)
    level = np.sqrt((chunks ** 2).mean(axis=1))
    wave.fill_between(t, -level, level, color=ink, lw=0)
    wave.set_ylabel("level")
    wave.set_ylim(-0.9, 0.9)

    f, when, power = signal.spectrogram(mono, SR, nperseg=8192, noverlap=4096, window="hann")
    rows = np.geomspace(30, 18000, 360)
    picture = np.array([np.interp(rows, f, column) for column in power.T]).T
    picture = 10 * np.log10(picture * rows[:, None] + 1e-12)  # times frequency: an octave up counts the same
    top = np.percentile(picture, 99.7)
    spec.pcolormesh(when, rows, picture, vmin=top - 52, vmax=top, cmap="Blues_r", shading="auto", rasterized=True)
    spec.set_yscale("log")
    spec.set_ylim(30, 18000)
    spec.set_yticks([50, 100, 200, 500, 1000, 2000, 5000, 10000], ["50", "100", "200", "500", "1k", "2k", "5k", "10k"])
    spec.minorticks_off()
    spec.set_ylabel("frequency (Hz)")

    for row, name in enumerate(names):  # brighter is louder
        notes = done["parts"][name].notes
        color = matplotlib.colors.to_rgb(colors[done["mix"]["tracks"][name]["stem"]])
        lanes.broken_barh([(n.start, max(n.end - n.start, 0.12)) for n in notes], (row - 0.31, 0.62), lw=0,
                          facecolors=[(*color, 0.35 + 0.65 * n.velocity / 127) for n in notes])
    lanes.set_yticks(range(len(names)), names)
    lanes.set_ylim(len(names) - 0.4, -0.6)
    lanes.set_xlim(0, seconds)
    lanes.set_xlabel("seconds")
    handles = [plt.Rectangle((0, 0), 1, 1, color=c) for c in colors.values()]
    lanes.legend(handles, colors, ncols=4, loc="upper right", bbox_to_anchor=(1, -0.16), frameon=False, labelcolor=ink)

    for s in info["sections"]:
        for ax in (wave, spec, lanes):
            ax.axvline(s["start_s"], color=ink, lw=0.8, alpha=0.5)
        wave.text(s["start_s"] + 0.5, 0.97, f"{s['name']}\nbar {s['bar']}", va="top", fontsize=9.5,
                  transform=wave.get_xaxis_transform())
    fig.suptitle(f"{info['title']}   {info['bpm']:g} BPM, {info['bars']} bars, {seconds:g} s, {info['scale']}\n"
                 f"{info['loudness_lufs']} LUFS, true peak {info['true_peak_dbtp']} dBTP", x=0.01, ha="left", fontsize=12)
    fig.savefig(path, dpi=100)
    plt.close(fig)


def main():
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("slugs", nargs="*", help="track names, for example midnight-oil")
    args.add_argument("--stems", action="store_true", help="also write drums, bass, melody and texture")
    args.add_argument("--game", action="store_true", help="also write what the game plays, into src/music: the drums, and everything else. Or one for outside, where there's no lamp")
    args = args.parse_args()
    out = HERE / "out"
    out.mkdir(exist_ok=True)
    for slug in args.slugs or sorted(p.stem for p in (HERE / "tracks").glob("*.mid")):
        print(slug)
        played = play_all(slug)
        done = together(played)
        total = sum(done["stems"].values())
        info = describe(slug, done, total)
        write_mp3(out / f"{slug}.mp3", total)
        grown = growing(played) if "grows" in played["mix"] else None
        if grown is not None:
            write_mp3(out / f"{slug}-grows.mp3", grown)
        if args.stems:
            for stem, audio in done["stems"].items():
                write_mp3(out / f"{slug}.{stem}.mp3", audio)
        if args.game and "one_file" in played["mix"]:
            write_mp3(GAME / f"{slug}.mp3", total, "160k")
            if grown is not None:
                write_mp3(GAME / f"{slug}-grows.mp3", grown, "160k")
        elif args.game:  # two layers, so the drums can stop when the lamp goes out
            drums = done["stems"]["drums"]
            write_mp3(GAME / f"{slug}.mp3", total - drums, "160k")
            write_mp3(GAME / f"{slug}-drums.mp3", drums, "128k")
        (out / f"{slug}.json").write_text(json.dumps(info, indent=2, ensure_ascii=False) + "\n")
        draw(out / f"{slug}.png", info, done, total)
        print(f"  {info['loop_seconds']} s, {info['loudness_lufs']} LUFS, true peak {info['true_peak_dbtp']} dBTP")


if __name__ == "__main__":
    main()
