# video-short: why does your hand go numb? (vertical 3D explainer)

**Deliverable:** `dist/explainer.html` - one self-contained file with the MP4 (1080x1920, 60 fps, H.264) embedded,
a player and a "Download MP4" button.

## Rebuild
```bash
npm install && npx playwright install chromium
node tools/render.mjs stills 1.3 10.8        # check single frames -> build/stills
node tools/render.mjs frames 0 2120          # all frames -> build/frames (RS = 3D render scale, default 0.75)
python3 tools/mix_audio.py                   # voice + effects -> build/mix.wav
python3 tools/build_html.py                  # MP4 + dist/explainer.html
```
Frames are deterministic by time. The final render used RS=0.72 for the 3D pass (software rendering, no GPU),
upscaled to 1080x1920; captions are drawn at full resolution.

Delete `build/frames` before re-rendering after a code change: existing frames are skipped.

- Shot code: `src/shots*.js`; captions: `src/captions.js`; engine: `src/engine.js`
- Transcript and shot list: `docs/transcript_and_shotlist.md`
- Licences: `CREDITS.md` (note the CC BY-SA 4.0 share-alike condition)

## Medical note
The voiceover says that if the numbness comes with face droop, slurred speech or one-sided weakness, it is a
matter of minutes: call 150. The call should be made immediately, without waiting; the call screen says so.
