#!/usr/bin/env python3
"""Prepares the one instrument that isn't in this repository: a real Tsugaru shamisen.

It comes from https://okubo-shamisen.com/?p=7981. Using it in music and games is allowed, passing on the
recordings themselves is not. So everyone who wants to render Neon Kata, Leave the Light On or Exact Change gets them from that page:

1. Download the three sounds there (the button at the right end of each player).
2. python shamisen.py folder/with/the/downloads

That cuts them into single strokes in samples-private/, which git ignores. Please keep it that way.
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
SR = 44100
# file, where the stroke starts and ends in seconds (None: let it ring), which of the two groups it belongs to
STROKES = [
    ("1-1s-C.wav", 0.1300, None, "ring"), ("2-1s-C.wav", 0.2640, None, "ring"), ("3-1s-C.wav", 0.3790, None, "ring"),
    ("2-1s-C.wav", 0.1120, 0.2600, "short"), ("3-1s-C.wav", 0.0790, 0.2080, "short"), ("3-1s-C.wav", 0.2110, 0.3700, "short"),
]
PITCH = {"1-1s-C.wav": 47.86, "2-1s-C.wav": 47.85, "3-1s-C.wav": 47.85}  # measured by their overtones, C3 is 48


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    source, out = Path(sys.argv[1]), HERE / "samples-private" / "shamisen"
    out.mkdir(parents=True, exist_ok=True)
    files = []
    for number, (name, start, end, group) in enumerate(STROKES, 1):
        audio, rate = sf.read(source / name, always_2d=True)
        assert rate == SR, f"{name} is not {SR} Hz"
        stroke = audio[int(start * SR):int(end * SR) if end else None].copy()
        fade_in, fade_out = int(0.0015 * SR), int((0.02 if end else 0.25) * SR)
        stroke[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
        stroke[-fade_out:] *= (np.cos(np.linspace(0, np.pi, fade_out))[:, None] + 1) / 2
        stroke *= 0.7 / np.abs(stroke).max()
        file = f"shamisen/{group}_{number}.flac"
        sf.write(HERE / "samples-private" / file, stroke, SR, subtype="PCM_16")
        files.append({"file": file, "midi": 48, "tune_cents": round((48 - PITCH[name]) * 100, 1), "velocity_layer": "single"})
    (HERE / "samples-private" / "manifest.json").write_text(json.dumps({"instruments": {"shamisen": {
        "source_url": "https://okubo-shamisen.com/?p=7981", "author": "澤田勝邦, 大久保津軽三味線教室",
        "license": "Free for any use in works, games and products included. The recordings themselves may not be passed on.", "files": files}}},
        ensure_ascii=False, indent=1) + "\n")
    print(f"{len(files)} strokes in {out}")


if __name__ == "__main__":
    main()
