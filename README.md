# video-short: why does your hand go numb? (vertical 3D explainer)

**Deliverable:** `dist/explainer.html` - one self-contained file: the picture (1080x1920, 60 fps container, H.264),
the voiceover, the sound recordings and a sound editor. The page mixes the audio in the browser and muxes it with
the picture without re-encoding it, so the player and "Download MP4" give the same file.

In the page:
- sound style for the whole video: A creator hype, B cartoon comedy, C thriller, voice only, D no sound
- six choices for the stroke-warning part (0:21-0:26), combined with any of A, B or C
- timeline: click a block to change sound, start time, volume, speed or length; drag to move; add, duplicate,
  delete, undo, reset; one slider for all effects and one for the voice
- "Save timeline" / "Load timeline" keep your edits as a small JSON file

Use a recent desktop Chrome or Edge. Tested only in headless Chromium (which used the bundled AAC encoder and
cannot play H.264, so in-page playback is untested); Firefox, Safari and phones have not been tried.

## Rebuild
```bash
npm install && npx playwright install chromium
node tools/render.mjs stills 1.3 10.8        # check single frames -> build/stills
node tools/render.mjs frames 0 2120          # all frames -> build/frames (RS = 3D render scale, default 0.75)
python3 tools/mix_variants.py                # cue lists -> build/editor.json + reference mixes build/mix_*.wav
python3 tools/build_html.py                  # picture + editor -> dist/explainer.html
node tools/test_html.mjs                     # downloads every option and exercises the editor
```
Frames are deterministic by time. The shipped file was rendered without a GPU (`RS=0.6 STEP=2`): 30 unique
frames per second in a 60 fps file, 3D pass at 0.6 scale and upscaled. Captions are full resolution.

### Full-quality render (computer with a GPU; needs Node, FFmpeg, Python with numpy)
```bash
npm install && npx playwright install chromium
rm -rf build/frames
GPU=1 RS=1 node tools/render.mjs frames 0 2120
python3 tools/mix_variants.py && python3 tools/build_html.py
```
The `GPU=1` path has not been tested here (no GPU available). Without it, software rendering is used.

Delete `build/frames` before re-rendering after a code change: existing frames are skipped.

- Editor: `tools/editor.js`, page: `tools/template.html`; effect lists: `tools/mix_variants.py`
- Moroccan bedroom: `src/room.js`; pyjamas: `src/pyjama.js`
- Shot code: `src/shots*.js`; captions: `src/captions.js`; engine: `src/engine.js`
- Transcript and shot list: `docs/transcript_and_shotlist.md`
- Licences: `CREDITS.md` (note the CC BY-SA 4.0 share-alike condition)

## Medical note
The voiceover says that if the numbness comes with face droop, slurred speech or one-sided weakness, it is a
matter of minutes: call 150. The call should be made immediately, without waiting; the call screen says so.
