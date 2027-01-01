import { chromium } from 'playwright'; import fs from 'node:fs'; import crypto from 'node:crypto';
const b = await chromium.launch({ channel: 'chromium' }).catch(() => chromium.launch());
const pg = await b.newPage({ viewport: { width: 900, height: 900 }, acceptDownloads: true });
const errs = []; pg.on('pageerror', e => errs.push(e.message));
await pg.goto('file://' + process.cwd() + '/dist/explainer.html', { timeout: 120000 });
const packs = await pg.evaluate(() => PACKS.map(p => [p.key, p.sha]));
for (const [k, sha] of packs) {
  await pg.check(`input[value=${k}]`);
  const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#d')]);
  const h = crypto.createHash('sha256').update(fs.readFileSync(await dl.path())).digest('hex');
  await pg.waitForTimeout(1500);
  console.log(k, dl.suggestedFilename(), h === sha ? 'download OK' : 'MISMATCH', await pg.evaluate(() => [document.getElementById('v').readyState, Math.round(document.getElementById('v').duration * 100) / 100]));
}
await pg.check('input[value=comedy]'); await pg.screenshot({ path: 'build/ui.png' });
console.log('errors', errs); await b.close();
