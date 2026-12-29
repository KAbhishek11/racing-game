// Draws the stickers of art.mjs large in a hidden, muted Chrome and hands them to finish.py, which cuts, prints and shrinks them into public/custom/stickers/<id>.webp.
//   node tools/stickers/make.mjs [id ...]        all of them if none is named. SCRATCH=<folder> keeps the large drawings there.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ART } from './art.mjs';

const here = dirname(fileURLToPath(import.meta.url)), ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ART), work = process.env.SCRATCH ?? mkdtempSync(join(tmpdir(), 'stickers-')); mkdirSync(work, { recursive: true });
let up = here; while (!existsSync(join(up, 'node_modules/@fontsource'))) up = dirname(up);
const face = (name, file, weight) => `@font-face{font-family:${name};font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(join(up, 'node_modules/@fontsource', file)).toString('base64')})}`;
const css = face('Tektur', 'tektur/files/tektur-latin-900-normal.woff2', 900) + face('Chakra', 'chakra-petch/files/chakra-petch-latin-700-normal.woff2', 700);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', '--disable-breakpad', '--disable-crash-reporter', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--remote-debugging-pipe', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'stickers-chrome-'))}`, '--window-size=1536,1536', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
setTimeout(() => { console.error('Out of time'); chrome.kill(); process.exit(1); }, 90000).unref();
let id = 0, buf = Buffer.alloc(0); const wait = new Map();
chrome.stdio[4].on('data', d => { buf = Buffer.concat([buf, d]); let i; while ((i = buf.indexOf(0)) >= 0) { const m = JSON.parse(buf.subarray(0, i)); buf = buf.subarray(i + 1); const w = wait.get(m.id); if (w) { wait.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.yes(m.result); } } });
const send = (method, params = {}, sessionId) => new Promise((yes, no) => { wait.set(++id, { yes, no }); chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
await send('Emulation.setDeviceMetricsOverride', { width: 1536, height: 1536, deviceScaleFactor: 1, mobile: false }, s); await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }, s);
const js = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); };
await js(`document.head.innerHTML = ${JSON.stringify(`<style>${css}body{margin:0;background:none}</style>`)}; Promise.all([document.fonts.load('900 20px Tektur'), document.fonts.load('700 20px Chakra')])`);
for (const n of ids) { await js(`document.body.innerHTML = ${JSON.stringify(`<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1536" viewBox="-250 -250 1500 1500" style="display:block"><g transform="rotate(${ART[n].tilt ?? 0} 500 500)">${ART[n].art}</g></svg>`)}; new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`); const r = await send('Page.captureScreenshot', { format: 'png' }, s); writeFileSync(join(work, n + '.png'), Buffer.from(r.data, 'base64')); }
chrome.kill(); writeFileSync(join(work, 'jobs.json'), JSON.stringify(ids.map(n => ({ id: n, edge: ART[n].edge, w: ART[n].w ?? 0 }))));
console.log(execFileSync('python3', [join(here, 'finish.py'), work, join(here, '../../public/custom/stickers')]).toString()); process.exit(0);
