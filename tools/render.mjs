// Deterministic frame renderer.  node tools/render.mjs stills t1 t2 ...  |  node tools/render.mjs frames [from] [to]
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', types[path.extname(p)] || 'application/octet-stream');
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const [mode, ...rest] = process.argv.slice(2);
const rs = process.env.RS || '0.75';
const browser = await chromium.launch(process.env.GPU ? { channel: 'chromium', args: ['--ignore-gpu-blocklist', '--enable-gpu'] }
  : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 540, height: 960 } });
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('PAGE', m.text().slice(0, 600)); });
page.on('pageerror', e => console.log('PAGEERR', e.stack?.slice(0, 900) || e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?rs=${rs}`);
await page.waitForFunction(() => window.ready || window.failed, null, { timeout: 300000 });
const save = async (t, file) => {
  const d = await page.evaluate(t => window.frameData(t), t);
  fs.writeFileSync(file, Buffer.from(d.slice(d.indexOf(',') + 1), 'base64'));
};
if (mode === 'stills') {
  fs.mkdirSync(ROOT + '/build/stills', { recursive: true });
  for (const t of rest.map(Number)) {
    const s = Date.now(); await save(t, `${ROOT}/build/stills/${t.toFixed(2).padStart(5, '0')}.jpg`);
    console.log('still', t, Date.now() - s, 'ms');
  }
} else {
  fs.mkdirSync(ROOT + '/build/frames', { recursive: true });
  const [from = 0, to = 2120] = rest.map(Number);
  let s = Date.now();
  const step = +(process.env.STEP || 1);
  for (let i = from; i < to; i += step) {
    const f = `${ROOT}/build/frames/${String(i).padStart(5, '0')}.jpg`;
    if (fs.existsSync(f)) continue;
    await save(i / 60, f + '.tmp'); fs.renameSync(f + '.tmp', f);
    if (i % 60 === 0) console.log('frame', i, ((Date.now() - s) / 1000).toFixed(0) + 's');
  }
  console.log('DONE', from, to);
}
await browser.close(); server.close();
