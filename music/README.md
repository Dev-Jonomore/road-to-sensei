# Road to Sensei: the music

Nine loops for the dojo, three for each activity, and two for the world outside: recorded instruments and synths, played from MIDI.
The game plays them from `src/music/`.

| For | Tracks | Tempo | Scale |
|---|---|---|---|
| meditation | Midnight Oil, Still Water, Lantern River | 75 BPM, 48 bars | hirajoshi |
| martial arts | Neon Kata, Last Train, Straw Dummies | 125 BPM, 80 bars | in (miyako-bushi) on A |
| tea | Tea Money, Three Cups, Last Guest | 93.75 BPM, 60 bars | yo on F |
| outside | Leave the Light On | 93.75 BPM, 60 bars | D minor |
| the market | Exact Change | 100 BPM, 64 bars | D major |

Midnight Oil, Neon Kata and Tea Money share one motif of five notes: home, fifth, fourth, sixth, fifth. The koto plays it openly at the start of Midnight Oil. In the other two it is hidden. In Leave the Light On it is the tune itself, and in Exact Change the same tune in major. The top of each file in `compose/` says what its track is about.

**Leave the Light On exists twice.** Outside plays the whole band. In the menu it starts with one flute, and the others come back one after the other. Under `grows` its mix file says who joins in which bar. Both run side by side to the sample, so one can take over from the other anywhere.

**The three of an activity can follow each other in any order.** They have the same tempo, the same scale and the same length, and each ends on the chord that leads home. A new one has to keep to that.

## Render

You need ffmpeg and Python 3.12 or newer (tested with 3.13).

```
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python render.py                       # everything, about a minute each
python render.py midnight-oil --stems  # one track, plus drums, bass, melody and texture
python render.py --game                # also writes what the game plays into src/music/
```

The results land in `out/`: the MP3, a picture of the track, and a JSON file with everything a game needs. `out/` isn't in the
repo, because the same files always come out the same.

**Neon Kata, Leave the Light On and Exact Change need one thing that isn't here:** a real Tsugaru shamisen. Its owner allows using the recordings in music and games, but not passing them on. `shamisen.py` explains where to get them and prepares them. Everything lands in `samples-private/`, which git ignores. Leave it that way, and don't upload the shamisen on its own.

## Change a track

**The notes.** Open `tracks/<slug>.mid` in any music program, change it, save it under the same name and render. Keep the track names and the single tempo. Or edit the melodies in `compose/<slug>.py` and run that file, which overwrites the MIDI. They are written as text, explained at the top of `compose/score.py`.

Besides notes, the renderer listens to pitch bend (two semitones), controller 1 (vibrato), 11 (volume) and 74 (filter, where a track has `sweep_hz`). Notes that overlap on the flutes are slurred.

**The sound.** `tracks/<slug>.mix.json` says for every track which samples it plays and how:

- `play`: sample sets and the keys they answer to. `samples` is a set (`koto`) or the start of a file name (`lofi_kit/snare_lofi`).
- `level_db`, `pan`, `eq`, `echo`, `send_db` (reverbs, defined under `rooms`).
- `duck_db`: how far the track dips on every kick.
- `saturate_db`: the level where peaks start to round off. Lower is warmer.
- `stem`: which of the four groups it belongs to.
- `grows`, for the theme: who joins in which bar, how loud it is by then, and how much more room there is around it (`room_db`).

The volume of the finished file is always set to `loudness_lufs`, so turning one track up turns the others down a little.

## Loop it in a browser

`<audio loop>` leaves a gap. Use Web Audio:

```js
const info = await (await fetch("midnight-oil.json")).json();
const data = await (await fetch("midnight-oil.mp3")).arrayBuffer();
const src = ctx.createBufferSource();
src.buffer = await ctx.decodeAudioData(data);
src.loop = true;
// Some browsers keep the hidden lead at both ends of an MP3. Then start inside it.
src.loopStart = src.buffer.duration > info.loop_seconds + 0.01 ? info.mp3_safe_start_s : 0;
src.loopEnd = src.loopStart + info.loop_seconds;
src.connect(ctx.destination);
src.start(0, src.loopStart);
```

All loops last exactly 153.6 seconds. The four stems of a track add up to the full mix. The game plays two layers, the drums and everything else, so the drums can stop when the lamp goes out. (Not outside. There's no lamp there, so those are one file: `"one_file": true`.) That's in `src/game/music.js`, and so is the way from one song to the next: the new one starts exactly where the old one would have started over, comes in 12 milliseconds early with the end of its own loop so that nothing clicks, and the old one rings out under it for 0.8 seconds.

## Add a song

1. Write it in `compose/<slug>.py` and mix it in `tracks/<slug>.mix.json`. The quickest way is to start from a sibling.
2. `python render.py <slug> --game`
3. Add the two MP3s to `src/music/tracks.js`.
4. Add `{ id, name, level }` to the activity's `songs` in `shared/rules.js`. The level is what unlocks it.

## What only people can hear

This music was written and mixed by Claude with measurements, not by ear. Pitch, loudness, clicks, the loop point and the balance between instruments were measured. Whether it feels right and what gets on your nerves after an hour, only people can tell, so every note from a listener counts.

- **Rain or vinyl crackle, never both in one track.** Meditation has the rain, tea the crackle.
