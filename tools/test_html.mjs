// Opens dist/explainer.html from disk, downloads every style and warning-part option, edits the timeline and checks each MP4.
import { chromium } from 'playwright'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const b = await chromium.launch({ channel: 'chromium' }).catch(() => chromium.launch());
const pg = await b.newPage({ viewport: { width: 1100, height: 1000 }, acceptDownloads: true });
const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && errs.push(m.text()));
await pg.goto('file://' + process.cwd() + '/dist/explainer.html', { timeout: 300000 });
const ready = () => pg.waitForFunction(() => !document.getElementById('d').hasAttribute('aria-disabled'), null, { timeout: 300000 });
const probe = f => {
  execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-i', f, '-f', 'null', '-']);
  const s = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,width,height,r_frame_rate,duration', '-of', 'json', f])).streams;
  const vol = s.length > 1 ? execFileSync('sh', ['-c', `ffmpeg -i "${f}" -vn -af volumedetect -f null - 2>&1 | grep -E 'mean_volume|max_volume' | awk -F': ' '{print $2}' | tr '\\n' ' '`]).toString() : 'no audio';
  return s.map(x => `${x.codec_name} ${x.width || ''} ${(+x.duration).toFixed(2)}s`).join(' + ') + ' | ' + vol;
};
const get = async name => {
  await ready(); const t = Date.now();
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#d')]);
  const f = `build/test_${name}.mp4`; await dl.saveAs(f);
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-map', '0:a?', '-f', 'md5', '-'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  console.log(name, dl.suggestedFilename(), probe(f)); return pcm;
};
let t = Date.now(); await ready(); console.log('first build', Date.now() - t, 'ms');
for (const k of ['comedy', 'thriller', 'voice', 'silent', 'hype']) { await pg.check(`input[name=preset][value=${k}]`); await get(k); }
const seen = new Set();
for (const k of ['heart', 'clock', 'inside', 'short', 'knock', 'body']) { await pg.check(`input[name=section][value=${k}]`); seen.add(await get('sec_' + k)); }
console.log('distinct warning-part soundtracks', seen.size);
const count = () => pg.evaluate(() => cues().length);
const base = await get('base'), n0 = await count();
await pg.evaluate(() => { document.getElementById('v').currentTime = 10; });
await pg.selectOption('#addName', { index: 1 }); await pg.click('#add'); const added = await get('added'); console.log('add', n0, '->', await count(), added !== base);
await pg.$eval('#e_db', e => { e.value = -2; e.dispatchEvent(new Event('change')); }); console.log('volume changes audio', await get('louder') !== added);
await pg.fill('#e_t', '15'); await pg.press('#e_t', 'Tab'); console.log('moved to', await pg.evaluate(() => find().t));
await pg.click('#e_del'); console.log('delete ->', await count()); 
await pg.$eval('#fx', e => { e.value = -12; e.dispatchEvent(new Event('change')); }); console.log('all-effects volume changes audio', await get('quiet') !== base);
for (let i = 0; i < 5; i++) await pg.click('#undo');
console.log('after undo', await count(), await pg.evaluate(() => S.fx));
// drag a block on the canvas
const box = await pg.evaluate(() => { const b = boxes[3]; document.getElementById('scroll').scrollLeft = 0; document.getElementById('tl').scrollIntoView({ block: 'center' }); const r = document.getElementById('tl').getBoundingClientRect(); return { id: b.c.id, t: b.c.t, x: r.left + b.x + Math.min(4, b.w / 2), y: r.top + TOP + b.l * LANE + 8 }; });
await pg.mouse.move(box.x, box.y); await pg.mouse.down(); await pg.mouse.move(box.x + 60, box.y, { steps: 5 }); await pg.mouse.up();
console.log('drag', box.t, '->', await pg.evaluate(id => cues().find(c => c.id === id).t, box.id));
await ready();
await pg.screenshot({ path: 'build/ui.png', fullPage: true });
await pg.setViewportSize({ width: 390, height: 800 }); await pg.waitForTimeout(500);
console.log('phone overflow px', await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth));
await pg.screenshot({ path: 'build/ui_phone.png', fullPage: true });
console.log('errors', errs); await b.close();
