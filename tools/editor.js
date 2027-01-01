/* Sound editor: mixes voice + effects in the browser and muxes them with the embedded picture (no re-encode). */
const SR = 48000, D = DATA, N = D.samples, DUR = N / SR, SEC = [21.0, 25.8], STORE = 'hand-video-editor-v1';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const bytes = t => { const s = atob(t), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
const VIDEO = new Blob([bytes($('b').textContent)], { type: 'video/mp4' });

const NAMES = { bell: 'Bell', boing: 'Boing', boom: 'Deep boom', breath: 'Breath', bubble: 'Bubble pop', bubbles: 'Bubbles', buzz: 'Electric hum', cloth: 'Cloth rustle', cork: 'Cork pop', creak: 'Creak', crickets: 'Crickets', dive: 'Dive', drip: 'Water drop', gasp2: 'Gasp', geiger: 'Crackle clicks', glass: 'Glass', gurgle: 'Gurgle', heart: 'Heartbeat', honk: 'Honk', knock: 'Knock', paper: 'Paper', pop: 'Pop', punch: 'Punch', rattle: 'Rattle', register: 'Cash register', ring: 'Alarm clock', rope: 'Rope strain', scratch: 'Record scratch', shutter: 'Camera shutter', slam: 'Metal slam', slap: 'Slap', slide: 'Slide whistle', snore: 'Snore', spark: 'Spark', splash: 'Splash', squeak: 'Squeak', squish: 'Squish', stretch: 'Stretch', switch: 'Switch', tap: 'Phone tap', tesla: 'Tesla coil', tick: 'Clock tick', underwater: 'Underwater', uwheart: 'Muffled heartbeat', vibe: 'Phone vibration', whoosh: 'Whoosh', whooshbig: 'Big whoosh', zap: 'Zap' };
const label = n => `${NAMES[n.split('_')[0]] || n.split('_')[0]} · ${n.split('_')[1]}`;

/* ---------- state ---------- */
const PRESETS = [...D.packs,
  { key: 'voice', label: 'Voice only', desc: 'No effects. Also a blank page for your own', cues: [] },
  { key: 'silent', label: 'D · No sound', desc: 'No audio track at all', cues: [] }];
const original = {};
for (const g of D.section) original['s:' + g.key] = g.cues;
for (const g of PRESETS) original['p:' + g.key] = g.cues;
let uid = 1;
const fresh = key => original[key].map(c => ({ ...c, id: uid++ }));
let S = { preset: 'hype', section: D.section[0].key, fx: 0, voice: 0, groups: {} };
try {
  const saved = JSON.parse(localStorage.getItem(STORE));
  if (saved && valid(saved)) S = saved;
} catch { /* no storage on this origin: edits last until the page is closed */ }
function valid(s) {
  return s && PRESETS.some(p => p.key === s.preset) && D.section.some(p => p.key === s.section) && Number.isFinite(s.fx) && Number.isFinite(s.voice) && s.groups &&
    Object.entries(s.groups).every(([k, v]) => original[k] && Array.isArray(v) && v.every(c => D.lib[c.n] && ['t', 's', 'd', 'db', 'r'].every(f => Number.isFinite(c[f]))));
}
uid = 1 + Math.max(0, ...Object.values(S.groups).flat().map(c => c.id || 0));
const group = key => S.groups[key] || (S.groups[key] = fresh(key));
const hasSection = () => S.preset !== 'voice' && S.preset !== 'silent';
const keys = () => S.preset === 'silent' ? [] : hasSection() ? ['p:' + S.preset, 's:' + S.section] : ['p:voice'];
const cues = () => keys().flatMap(group);
let selected = null;
const find = () => cues().find(c => c.id === selected);
const history = [];
const snapshot = () => { history.push(JSON.stringify(S)); if (history.length > 100) history.shift(); };

/* ---------- audio engine (same processing as tools/mix_variants.py) ---------- */
const decoder = new OfflineAudioContext(1, 1, SR), RAW = {}, LOWPASSED = new Map(), RENDERED = new Map();
let VOICE, ENV;
async function decode(b64) { return (await decoder.decodeAudioData(bytes(b64).buffer)).getChannelData(0); }
function lowpass(x, f) {
  const w = 2 * Math.PI * f / SR, al = Math.sin(w) / (2 * Math.SQRT1_2), cw = Math.cos(w), a0 = 1 + al;
  const b0 = (1 - cw) / 2 / a0, b1 = (1 - cw) / a0, a1 = -2 * cw / a0, a2 = (1 - al) / a0;
  let y = Float32Array.from(x);
  for (let pass = 0; pass < 2; pass++) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; i++) { const v = y[i], o = b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o; }
  }
  return y;
}
function renderCue(c) {
  const sig = [c.n, c.s, c.d, c.db, c.r, c.lp, c.rev, c.echo].join();
  if (RENDERED.has(sig)) return RENDERED.get(sig);
  let src = RAW[c.n];
  if (c.lp) { const k = c.n + c.lp; if (!LOWPASSED.has(k)) LOWPASSED.set(k, lowpass(src, c.lp)); src = LOWPASSED.get(k); }
  let s = src.subarray(Math.floor(c.s * SR), Math.floor((c.s + c.d) * SR));
  if (c.r !== 1) {
    const o = new Float32Array(Math.max(0, Math.ceil((s.length - 1) / c.r)));
    for (let i = 0; i < o.length; i++) { const p = i * c.r, j = Math.floor(p), f = p - j; o[i] = s[j] * (1 - f) + (s[j + 1] || 0) * f; }
    s = o;
  } else s = s.slice();
  if (c.rev) s.reverse();
  const fi = Math.min(s.length, Math.floor(.003 * SR));
  const fo = Math.min(s.length, c.rev ? Math.floor(.012 * SR) : Math.max(1, Math.floor(Math.min(.25, s.length / SR * .35) * SR)));
  for (let i = 0; i < fi; i++) s[i] *= i / (fi - 1);
  for (let i = 0; i < fo; i++) { const g = 1 - i / Math.max(1, fo - 1); s[s.length - fo + i] *= g * g; }
  let peak = 0; for (const v of s) peak = Math.max(peak, Math.abs(v));
  const gain = peak > 1e-5 ? 10 ** (c.db / 20) / peak : 0;
  for (let i = 0; i < s.length; i++) s[i] *= gain;
  if (c.echo) {
    const d = Math.floor(.16 * SR), o = new Float32Array(s.length + d * 3); o.set(s);
    for (let k = 1; k <= 3; k++) for (let i = 0; i < s.length; i++) o[k * d + i] += s[i] * c.echo ** k;
    s = o;
  }
  if (RENDERED.size > 600) RENDERED.clear();
  RENDERED.set(sig, s);
  return s;
}
const startOf = c => c.end ? c.t - renderCue(c).length / SR : c.t;
function boxSmooth(x, k) {
  const o = new Float32Array(x.length), h = k >> 1; let sum = 0;
  for (let i = -h; i < x.length; i++) { if (i + h < x.length) sum += x[i + h]; if (i + h - k >= 0) sum -= x[i + h - k]; if (i >= 0) o[i] = sum / k; }
  return o;
}
function prepareVoice(v) {
  VOICE = new Float32Array(N); VOICE.set(v.subarray(0, N));
  let peak = 0; for (const x of VOICE) peak = Math.max(peak, Math.abs(x));
  for (let i = 0; i < N; i++) VOICE[i] /= peak;
  const talk = boxSmooth(VOICE.map(Math.abs), SR / 50).map(x => x > .03 ? 1 : 0);
  ENV = boxSmooth(talk, SR / 10).map(x => Math.min(1, Math.max(0, x)));
}
function mix() {
  const fx = new Float32Array(N), fxGain = 10 ** (S.fx / 20), vGain = 10 ** (S.voice / 20);
  for (const c of cues()) {
    const s = renderCue(c), at = Math.floor(startOf(c) * SR);
    for (let i = Math.max(0, -at), e = Math.min(s.length, N - at); i < e; i++) fx[at + i] += s[i];
  }
  const out = new Float32Array(N), boost = 10 ** (3.5 / 20), limit = .84;
  for (let i = 0; i < N; i++) out[i] = (VOICE[i] * .84 * vGain + fx[i] * .9 * fxGain * (1 - .38 * ENV[i])) * boost;
  // look-ahead peak limiter: 3 ms attack, 80 ms release
  const la = Math.floor(.003 * SR), need = new Float32Array(N), rel = Math.exp(-1 / (.08 * SR));
  for (let i = 0; i < N; i++) need[i] = Math.min(1, limit / (Math.abs(out[i]) || 1e-9));
  const q = new Int32Array(N); let head = 0, tail = 0, j = 0, g = 1;
  const ahead = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    for (; j < N && j <= i + la; j++) { while (tail > head && need[q[tail - 1]] >= need[j]) tail--; q[tail++] = j; }
    while (q[head] < i) head++;
    ahead[i] = need[q[head]];
  }
  let sum = la;                                              // trailing average = smooth 3 ms attack
  for (let i = 0; i < N; i++) {
    sum += ahead[i] - (i >= la ? ahead[i - la] : 1);
    g = Math.min(sum / la, need[i], 1 - (1 - g) * rel);
    out[i] *= g;
  }
  return out;
}

/* ---------- MP4 ---------- */
let aacReady;
async function buildMp4() {
  if (S.preset === 'silent') return VIDEO;
  const M = Mediabunny;
  aacReady = aacReady || (async () => { if (!await M.canEncodeAudio('aac', { numberOfChannels: 1, sampleRate: SR, bitrate: 192000 })) MediabunnyAacEncoder.registerAacEncoder(); })();
  await aacReady;
  const audio = mix();
  const input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(VIDEO) });
  const track = await input.getPrimaryVideoTrack();
  const output = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
  const vs = new M.EncodedVideoPacketSource(await track.getCodec()), as = new M.AudioSampleSource({ codec: 'aac', bitrate: 192000 });
  output.addVideoTrack(vs, { frameRate: 60 }); output.addAudioTrack(as);
  await output.start();
  const meta = { decoderConfig: await track.getDecoderConfig() };
  const feedVideo = (async () => { for await (const p of new M.EncodedPacketSink(track).packets()) await vs.add(p, meta); vs.close(); })();
  const feedAudio = (async () => {
    for (let i = 0; i < N; i += SR) {
      const part = audio.subarray(i, Math.min(N, i + SR));
      const sample = new M.AudioSample({ data: part, format: 'f32-planar', numberOfChannels: 1, sampleRate: SR, timestamp: i / SR });
      await as.add(sample); sample.close();
    }
    as.close();
  })();
  await Promise.all([feedVideo, feedAudio]);
  await output.finalize();
  return new Blob([output.target.buffer], { type: 'video/mp4' });
}
const v = $('v'), dl = $('d');
let version = 0, built = -1, building = false, url = null, timer = null;
function status(text, bad) { $('status').textContent = text; $('status').className = bad ? 'bad' : ''; }
function changed(delay = 600) {
  version++; dl.removeAttribute('href'); dl.setAttribute('aria-disabled', 'true');
  status('Updating the video…'); clearTimeout(timer); timer = setTimeout(rebuild, delay);
  try { localStorage.setItem(STORE, JSON.stringify(S)); } catch { /* ignore */ }
}
async function rebuild() {
  if (building) return;
  building = true;
  try {
    while (built !== version) {
      const want = version, blob = await buildMp4();
      if (want !== version) continue;
      const t = v.currentTime, playing = !v.paused, old = url;
      url = URL.createObjectURL(blob);
      v.src = url;
      await new Promise(done => { for (const e of ['loadedmetadata', 'error']) v.addEventListener(e, done, { once: true }); setTimeout(done, 4000); });
      v.currentTime = t; if (playing) v.play().catch(() => {});
      if (old) URL.revokeObjectURL(old);
      dl.href = url; dl.download = `hand-numbness-${S.preset}${hasSection() ? '-' + S.section : ''}.mp4`; dl.removeAttribute('aria-disabled');
      built = want; window.builtVersion = want; status('Ready. The player and the download are the same file.');
    }
  } catch (e) { console.error(e); built = version; status('Could not build the video in this browser: ' + e.message + '. Try the latest Chrome or Edge.', true); }
  building = false;
}

/* ---------- audition ---------- */
let ac, playing;
function audition(c) {
  ac = ac || new AudioContext({ sampleRate: SR }); ac.resume();
  const s = renderCue(c); if (!s.length) return;
  const b = ac.createBuffer(1, s.length, SR), g = ac.createGain(); b.copyToChannel(s, 0); g.gain.value = 10 ** (S.fx / 20) * 1.35;
  if (playing) playing.stop();
  playing = ac.createBufferSource(); playing.buffer = b; playing.connect(g).connect(ac.destination); playing.start();
}
let stopAt = null;
async function playRange(a, b) {
  while (built !== version) await new Promise(r => setTimeout(r, 100));
  stopAt = b; v.currentTime = a; v.play().catch(() => {});
}

/* ---------- timeline ---------- */
const cv = $('tl'), cx = cv.getContext('2d'), scroll = $('scroll');
let zoom = 2, lanes = [], boxes = [], W = 0, H = 0;
const TOP = 66, LANE = 22;
const xOf = t => t / DUR * W, tOf = x => x / W * DUR;
function layout() {
  const ends = [];
  boxes = cues().map(c => ({ c, a: startOf(c), len: renderCue(c).length / SR })).sort((p, q) => p.a - q.a);
  W = Math.max(320, scroll.clientWidth * zoom);
  for (const b of boxes) {
    b.w = Math.max(9, xOf(b.len)); b.x = xOf(b.a);
    let l = ends.findIndex(e => e <= b.x); if (l < 0) l = ends.length;
    ends[l] = b.x + b.w + 2; b.l = l;
  }
  H = TOP + Math.max(5, ends.length) * LANE + 6;
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function draw() {
  cx.clearRect(0, 0, W, H);
  if (hasSection()) { cx.fillStyle = '#2b1511'; cx.fillRect(xOf(SEC[0]), 0, xOf(SEC[1] - SEC[0]), H); }
  cx.font = '11px system-ui,sans-serif'; cx.textBaseline = 'middle';
  const step = W / DUR > 60 ? 1 : W / DUR > 24 ? 2 : 5;
  for (let s = 0; s <= DUR; s += step) { cx.fillStyle = '#4a3326'; cx.fillRect(xOf(s), 0, 1, H); cx.fillStyle = '#b9a391'; cx.fillText('0:' + String(s).padStart(2, '0'), xOf(s) + 3, 8); }
  if (VOICE) {                                             // voice waveform
    cx.fillStyle = '#6d8fc4';
    const per = N / W;
    for (let x = 0; x < W; x += 2) {
      let m = 0; for (let i = Math.floor(x * per), e = Math.min(N, Math.floor((x + 2) * per)); i < e; i += 16) m = Math.max(m, Math.abs(VOICE[i]));
      cx.fillRect(x, 40 - m * 20, 1.4, Math.max(1, m * 40));
    }
  }
  for (const b of boxes) {
    const y = TOP + b.l * LANE, sel = b.c.id === selected;
    const inSec = hasSection() && group('s:' + S.section).includes(b.c);
    cx.fillStyle = sel ? '#ffd9a8' : inSec ? '#d8644a' : '#a86a38';
    cx.globalAlpha = sel ? 1 : .45 + .55 * Math.min(1, Math.max(0, (b.c.db + 30) / 26));
    cx.fillRect(b.x, y, b.w, LANE - 4); cx.globalAlpha = 1;
    if (b.w > 34) { cx.save(); cx.beginPath(); cx.rect(b.x, y, b.w - 2, LANE - 4); cx.clip(); cx.fillStyle = sel ? '#2a1406' : '#fff'; cx.fillText(label(b.c.n).split(' · ')[0], b.x + 4, y + (LANE - 4) / 2); cx.restore(); }
  }
  cx.fillStyle = '#fff'; cx.fillRect(xOf(v.currentTime), 0, 1.5, H);
}
function refresh() { layout(); draw(); inspector(); }
let drag = null;
const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
cv.addEventListener('pointerdown', e => {
  const [x, y] = pos(e);
  const hit = [...boxes].reverse().find(b => x >= b.x && x <= b.x + b.w && y >= TOP + b.l * LANE && y <= TOP + b.l * LANE + LANE - 4);
  if (hit) { selected = hit.c.id; drag = { x, t: hit.c.t, c: hit.c, moved: false }; cv.setPointerCapture(e.pointerId); }
  else { selected = null; v.currentTime = Math.max(0, Math.min(DUR - .05, tOf(x))); }
  draw(); inspector();
});
cv.addEventListener('pointermove', e => {
  if (!drag) return;
  const [x] = pos(e);
  if (!drag.moved && Math.abs(x - drag.x) < 3) return;
  if (!drag.moved) { snapshot(); drag.moved = true; }
  drag.c.t = clampT(drag.c, drag.t + tOf(x - drag.x)); layout(); draw(); inspector();
});
const drop = () => { if (drag?.moved) changed(); drag = null; };
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
const clampT = (c, t) => { const len = c.end ? renderCue(c).length / SR : 0; return Math.round(Math.max(len, Math.min(DUR - .05 + len, t)) * 1000) / 1000; };

/* ---------- inspector ---------- */
const sounds = Object.keys(D.lib).sort((a, b) => label(a).localeCompare(label(b)));
for (const n of sounds) $('addName').append(el('option', { value: n, textContent: label(n) })), $('e_n').append(el('option', { value: n, textContent: label(n) }));
function inspector() {
  const c = find();
  $('insp').hidden = !c; $('hint').hidden = !!c;
  $('add').disabled = $('addName').disabled = S.preset === 'silent';
  if (!c) return;
  $('e_n').value = c.n; $('e_t').value = startOf(c).toFixed(2);
  $('e_db').value = c.db; $('o_db').textContent = c.db.toFixed(1) + ' dB';
  $('e_r').value = c.r; $('o_r').textContent = c.r.toFixed(2) + '×';
  const max = RAW[c.n].length / SR - c.s;
  $('e_d').max = max.toFixed(2); $('e_d').value = Math.min(c.d, max); $('o_d').textContent = Math.min(c.d, max).toFixed(2) + ' s';
}
function edit(fn) { const c = find(); if (!c) return; snapshot(); fn(c); refresh(); changed(); }
$('e_n').onchange = e => edit(c => { const start = startOf(c); Object.assign(c, D.lib[e.target.value].use, { n: e.target.value, db: c.db, rev: 0, end: 0, echo: 0 }); c.t = clampT(c, start); audition(c); });
$('e_t').onchange = e => edit(c => { const len = c.end ? renderCue(c).length / SR : 0, n = parseFloat(e.target.value); if (Number.isFinite(n)) c.t = clampT(c, n + len); });
for (const f of ['db', 'r', 'd']) {
  $('e_' + f).oninput = e => { $('o_' + f).textContent = (+e.target.value).toFixed(f === 'db' ? 1 : 2) + { db: ' dB', r: '×', d: ' s' }[f]; };
  $('e_' + f).onchange = e => edit(c => { c[f] = +e.target.value; });
}
$('e_play').onclick = () => { const c = find(); if (c) audition(c); };
$('e_ctx').onclick = () => { const c = find(); if (c) playRange(Math.max(0, startOf(c) - .8), startOf(c) + renderCue(c).length / SR + .6); };
$('e_del').onclick = remove;
$('e_dup').onclick = () => { const c = find(); if (!c) return; snapshot(); const copy = { ...c, id: uid++ }; copy.t = clampT(copy, c.t + .35); group(keys().find(k => group(k).includes(c))).push(copy); selected = copy.id; refresh(); changed(); };
function remove() {
  const c = find(); if (!c) return; snapshot();
  for (const k of keys()) S.groups[k] = group(k).filter(x => x.id !== c.id);
  selected = null; refresh(); changed();
}
$('add').onclick = () => {
  snapshot();
  const n = $('addName').value, t = Math.round(v.currentTime * 100) / 100;
  const c = { ...D.lib[n].use, n, t, db: -10, rev: 0, end: 0, echo: 0, id: uid++ };
  group(hasSection() && t >= SEC[0] && t < SEC[1] ? 's:' + S.section : 'p:' + S.preset).push(c);
  selected = c.id; refresh(); changed(); audition(c);
};
$('addName').onchange = e => audition({ ...D.lib[e.target.value].use, n: e.target.value, db: -10, rev: 0, echo: 0 });

/* ---------- global controls ---------- */
function radios() {
  const make = (box, name, list, current, pick, play) => {
    box.textContent = '';
    for (const p of list) {
      const r = el('input', { type: 'radio', name, value: p.key, checked: p.key === current, onchange: () => { snapshot(); pick(p.key); selected = null; radios(); refresh(); changed(100); } });
      const l = el('label', {}, r, el('b', { textContent: p.label }), el('span', { textContent: p.desc }));
      const row = el('div', { className: 'row' }, l);
      if (play) row.append(el('button', { type: 'button', textContent: '▶', title: 'Choose and play this part', onclick: () => { if (S.section !== p.key) r.click(); playRange(SEC[0] - .2, SEC[1] + .2); } }));
      box.append(row);
    }
  };
  make($('presets'), 'preset', PRESETS, S.preset, k => { S.preset = k; });
  make($('sections'), 'section', D.section, S.section, k => { S.section = k; }, true);
  $('secbox').disabled = !hasSection();
  for (const k of ['fx', 'voice']) { $(k).value = S[k]; $('o_' + k).textContent = (S[k] > 0 ? '+' : '') + S[k] + ' dB'; }
}
for (const k of ['fx', 'voice']) {
  $(k).oninput = e => { $('o_' + k).textContent = (+e.target.value > 0 ? '+' : '') + e.target.value + ' dB'; };
  $(k).onchange = e => { snapshot(); S[k] = +e.target.value; changed(); };
}
const reload = () => { selected = null; uid = 1 + Math.max(uid, ...Object.values(S.groups).flat().map(c => c.id || 0)); radios(); refresh(); changed(100); };
function undo() { if (!history.length) return; S = JSON.parse(history.pop()); reload(); }
$('undo').onclick = undo;
$('reset').onclick = () => { snapshot(); S = { preset: S.preset, section: S.section, fx: 0, voice: 0, groups: {} }; reload(); };
$('save').onclick = () => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' })), download: 'sound-timeline.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
$('load').onclick = () => $('file').click();
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const s = JSON.parse(await f.text()); if (!valid(s)) throw 0; snapshot(); S = s; reload(); } catch { status('That file is not a timeline saved from this page.', true); }
};
$('zoom').onchange = e => { zoom = +e.target.value; refresh(); };
addEventListener('resize', () => { layout(); draw(); });
addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); }
  else if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); }
  else if (e.key === ' ') { e.preventDefault(); v.paused ? v.play() : v.pause(); }
});
function tick() {
  if (stopAt !== null && v.currentTime >= stopAt) { v.pause(); stopAt = null; }
  if (!v.paused || v.seeking) {
    draw();
    const x = xOf(v.currentTime);
    if (!drag && (x < scroll.scrollLeft || x > scroll.scrollLeft + scroll.clientWidth - 40)) scroll.scrollLeft = x - 60;
  }
  requestAnimationFrame(tick);
}
v.addEventListener('seeked', draw); v.addEventListener('pause', () => { draw(); });

(async () => {
  status('Loading the sounds…');
  try {
    await Promise.all(Object.entries(D.lib).map(async ([n, x]) => { RAW[n] = await decode(x.data); }));
    prepareVoice(await decode(D.voice));
    radios(); refresh(); changed(0); tick();
  } catch (e) { console.error(e); status('Could not load the sounds: ' + e.message, true); }
})();
