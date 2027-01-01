# video-short: why does your hand go numb? (vertical 3D explainer)

**Deliverable:** `dist/explainer.html` - one self-contained file with the MP4 (1080x1920, 60 fps, H.264) embedded,
a player, a sound selector and a "Download MP4" button.

Sound choices: A creator hype, B cartoon comedy, C thriller, D no sound (no audio track), plus voice only.

## Rebuild
```bash
npm install && npx playwright install chromium
node tools/render.mjs stills 1.3 10.8        # check single frames -> build/stills
node tools/render.mjs frames 0 2120          # all frames -> build/frames (RS = 3D render scale, default 0.75)
python3 tools/mix_variants.py                # three sound designs -> build/mix_*.wav
python3 tools/build_html.py                  # MP4s + dist/explainer.html (template: tools/template.html)
```
Frames are deterministic by time. The shipped `dist/explainer.html` was a time-limited render on a machine
without a GPU: the file is 1080x1920 at 60 fps, but only 1077 of the 2120 frames are unique (the rest repeat),
and the 3D pass was rendered at 0.4-0.72 scale and upscaled. Captions are full resolution.

| Time (s) | Effective frame rate (approx.) |
|---|---|
| 0.0-4.0 and 18.0-20.0 | 60 |
| 4.0-16.5, 17.5-18.0, 20.0-22.0 and 32.5-35.3 | 30 |
| 16.5-17.5 and 22.0-32.5 | 15 |

### Full-quality render (computer with a GPU; needs Node, FFmpeg, Python with numpy)
```bash
npm install && npx playwright install chromium
rm -rf build/frames
GPU=1 RS=1 node tools/render.mjs frames 0 2120
python3 tools/mix_variants.py && python3 tools/build_html.py
```
The `GPU=1` path has not been tested here (no GPU available). Without it, software rendering is used.

Delete `build/frames` before re-rendering after a code change: existing frames are skipped.

- Shot code: `src/shots*.js`; captions: `src/captions.js`; engine: `src/engine.js`
- Transcript and shot list: `docs/transcript_and_shotlist.md`
- Licences: `CREDITS.md` (note the CC BY-SA 4.0 share-alike condition)

## Medical note
The voiceover says that if the numbness comes with face droop, slurred speech or one-sided weakness, it is a
matter of minutes: call 150. The call should be made immediately, without waiting; the call screen says so.
