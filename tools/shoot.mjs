// Plays races by themselves in a hidden, muted browser of their own and saves pictures, frame times and any errors.
//   node tools/shoot.mjs <folder> <race,race,...|all> [pictures per lap=8, or @300,450 for those places] [width=1280] [height=720] [quality=2] [extra query]
// Builds the game, serves it only to itself, and stops when done.
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, normalize } from 'node:path';

const [out, which = 'all', shots = 8, W = 1280, H = 720, Q = 2, extra = ''] = process.argv.slice(2);
const ALL = ['dining', 'living', 'bedroom', 'kitchen', 'sewing', 'attic', 'stairs', 'garden', 'pool', 'balcony', 'games', 'final'], races = which === 'all' ? ALL : which.split(',');
const work = mkdtempSync(join(tmpdir(), 'shoot-')), site = join(work, 'site'); mkdirSync(out, { recursive: true });
const built = spawnSync('npx', ['vite', 'build', '--mode', 'development', '--outDir', site, '--logLevel', 'error'], { env: { ...process.env, NODE_ENV: 'development' }, encoding: 'utf8' }); if (built.status) { console.error(built.stderr); process.exit(1); }
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', glb: 'model/gltf-binary', woff2: 'font/woff2', mp3: 'audio/mpeg', m4a: 'audio/mp4', svg: 'image/svg+xml' };
const server = createServer((q, a) => { const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); try { const f = readFileSync(join(site, p === '/' ? 'index.html' : p)); a.writeHead(200, { 'content-type': TYPES[p === '/' ? 'html' : p.split('.').pop()] ?? 'application/octet-stream' }); a.end(f); } catch { a.writeHead(404); a.end(); } });
await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}/`;
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', '--disable-breakpad', '--disable-crash-reporter', `--crash-dumps-dir=${join(work, 'crash')}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--remote-debugging-pipe', `--user-data-dir=${join(work, 'profile')}`, `--window-size=${W},${H}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
let said = ''; chrome.stderr.on('data', d => { said += d; });
const end = code => { chrome.kill(); server.close(); setTimeout(() => { try { rmSync(work, { recursive: true, force: true }); } catch {} process.exit(code); }, 800); };
chrome.on('exit', c => { if (c) { console.error('Chrome stopped:', said.slice(-1500)); end(1); } });
setTimeout(() => { console.error('Out of time'); end(1); }, 540000).unref();
let id = 0, buf = Buffer.alloc(0); const wait = new Map(), errors = [];
chrome.stdio[4].on('data', d => {
  buf = Buffer.concat([buf, d]); let i;
  while ((i = buf.indexOf(0)) >= 0) { const m = JSON.parse(buf.subarray(0, i)); buf = buf.subarray(i + 1);
    if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.yes(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errors.push(m.params.type + ': ' + m.params.args.map(a => a.value ?? a.description).join(' '));
    else if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) errors.push(m.params.response.status + ' ' + m.params.response.url.replace(base, '')); } });
const send = (method, params = {}, sessionId) => new Promise((yes, no) => { wait.set(++id, { yes, no }); chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
const nap = ms => new Promise(r => setTimeout(r, ms));
try {
  for (const race of races) {
    errors.length = 0; const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
    const js = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
    const snap = async name => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }, s); writeFileSync(join(out, name + '.jpg'), Buffer.from(r.data, 'base64')); };
    await send('Runtime.enable', {}, s); await send('Network.enable', {}, s); await send('Page.enable', {}, s); await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 1, mobile: W < 600 }, s);
    await send('Page.navigate', { url: `${base}?race=${race}&auto&mute&all&q=${Q}${extra}` }, s); const t0 = Date.now();
    while (!await js('!!(window.__game && __game.race)').catch(() => false)) { if (Date.now() - t0 > 40000) { await snap(race + '_stuck'); throw new Error(race + ' never started: ' + errors.join(' | ')); } await nap(200); }
    const load = Date.now() - t0; await nap(700); await snap(`${race}_00`);
    // Real time first, for honest frame times; then skip from picture to picture.
    await nap(4500); const fps = await js(`new Promise(d => { const t = []; let n = 0, l = 0; const f = m => { if (l) t.push(m - l); l = m; ++n < 150 ? requestAnimationFrame(f) : d(t.sort((a, b) => a - b)); }; requestAnimationFrame(f); })`);
    const info = await js('({ calls: __game.renderer.info.render.calls, tris: __game.renderer.info.render.triangles, lap: __game.race.world.path.length })');
    let from = await js('__game.race.player.progress');
    const spots = String(shots).startsWith('@') ? shots.slice(1).split(',').map(Number) : Array.from({ length: +shots }, (_, k) => from + info.lap * (k + 1) / shots);
    for (let k = 1; k <= spots.length; k++) {
      const p = await js(`(() => { const goal = ${spots[k - 1]}; let n = 0; while (__game.race && __game.race.player.progress < goal && n++ < 900) __game.step(2); return Math.round(__game.race.player.progress); })()`); await nap(60); if (process.env.ASK) console.log(race, p, JSON.stringify(await js(process.env.ASK))); await snap(`${race}_${String(k).padStart(2, '0')}_${p}`);
    }
    console.log(`${race}: loaded ${(load / 1000).toFixed(1)} s, frame ${fps[75].toFixed(1)} ms typical, ${fps[140].toFixed(1)} slow, ${info.calls} draws, ${info.tris} triangles${errors.length ? '\n   ' + [...new Set(errors)].slice(0, 8).join('\n   ') : ''}`);
    await send('Target.closeTarget', { targetId });
  }
  end(0);
} catch (e) { console.error(e.message, said.slice(-800)); end(1); }
