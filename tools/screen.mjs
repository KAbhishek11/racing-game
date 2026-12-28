// Looks at any screen of the running game in a hidden, muted browser of its own, plays through steps, and saves pictures. Needs `npx vite --port 5188 --strictPort` running.
//   node tools/screen.mjs <picture.jpg> "<address query>" [width=1280] [height=720] [step] [step] ...
// Steps run in order: click:<selector>  tap:<selector>  hover:<selector>  key:<code>  hold:<code>  up:<code>  drag:<x,y,x,y> (a finger, stays down)  lift  size:<w,h> (turns the phone)  wait:<ms>  until:<javascript>  js:<javascript> (prints the result)  shot:<name> (saves <picture>_<name>.jpg)
// A last picture is always saved. Sizes with a short side under 600 act as a phone with touch: the game then runs in the turned frame of index.html, and every step looks inside it. Add dpr=2 as a step for a sharp screen.
// Query: screen=title|street|house:<0-2>|garage:<race>  save=dining:1,living:2 (made-up results, race:place)  all (everything open)  race=<race>  auto (drives itself)  q=0|1|2
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const [out, query = '', W = 1280, H = 720, ...steps] = process.argv.slice(2), mobile = Math.min(W, H) < 600, base = process.env.BASE ?? 'http://localhost:5188/', dpr = Number(steps.find(x => x.startsWith('dpr='))?.slice(4) ?? (mobile ? 2 : 1));
const work = mkdtempSync(join(tmpdir(), 'screen-')); mkdirSync(dirname(out) || '.', { recursive: true });
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', '--disable-breakpad', '--disable-crash-reporter', `--crash-dumps-dir=${join(work, 'crash')}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--remote-debugging-pipe', `--user-data-dir=${join(work, 'profile')}`, `--window-size=${W},${H}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
let said = ''; chrome.stderr.on('data', d => { said += d; });
const end = code => { chrome.kill(); setTimeout(() => { try { rmSync(work, { recursive: true, force: true }); } catch {} process.exit(code); }, 800); };
chrome.on('exit', c => { if (c) { console.error('Chrome stopped:', said.slice(-1500)); end(1); } });
setTimeout(() => { console.error('Out of time'); end(1); }, Number(process.env.MAX ?? 100) * 1000).unref();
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
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true });
  const outer = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  const js = e => outer(`(document.getElementById('sideways')?.contentWindow ?? window).eval(${JSON.stringify(e)})`);
  const snap = async name => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 }, s); writeFileSync(name, Buffer.from(r.data, 'base64')); };
  const until = async e => { const t0 = Date.now(); while (!await js(e).catch(() => false)) { if (Date.now() - t0 > Number(process.env.MAX ?? 80) * 500) { await snap(out); throw new Error('waited in vain for ' + e + '\n' + errors.join('\n')); } await nap(100); } };
  let width = +W; const upright = () => outer("!!document.getElementById('sideways') && matchMedia('(orientation: portrait)').matches"), glass = async (x, y) => await upright() ? [width - y, x] : [x, y];
  const centre = async sel => { const b = await js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, t = document.elementFromPoint(x, y); return [x, y, !!t && (e === t || e.contains(t))]; })()`); if (!b || !b[2]) console.log('NOT REACHABLE', sel, b); if (b) [b[0], b[1]] = await glass(b[0], b[1]); return b; };
  const CODE = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Space: 32, ShiftLeft: 16, Escape: 27, Enter: 13, KeyR: 82, KeyM: 77, KeyP: 80 }, NAME = { Space: ' ', ShiftLeft: 'Shift' };
  const key = (type, code) => send('Input.dispatchKeyEvent', { type, code, key: NAME[code] ?? code.replace(/^Key/, '').toLowerCase().replace(/^(arrow)(.)/, (_, a, b) => 'Arrow' + b.toUpperCase()).replace('escape', 'Escape').replace('enter', 'Enter'), windowsVirtualKeyCode: CODE[code], ...(code === 'Enter' && type === 'keyDown' && { text: '\r' }) }, s);
  await send('Runtime.enable', {}, s); await send('Network.enable', {}, s); await send('Page.enable', {}, s); if (steps.includes('calm')) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }, s); await send('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: dpr, mobile }, s); if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }, s);
  await send('Page.navigate', { url: `${base}?mute&${query}` }, s); await until(query.includes('race=') ? '!!(window.__game && __game.race)' : "!!document.querySelector('#ui .screen')"); await nap(1200);
  for (const step of steps) {
    const [, what, arg] = /^(\w+)[:=]?([\s\S]*)$/.exec(step);
    if (what === 'click' || what === 'hover') { const b = await centre(arg); if (b) for (const type of what === 'click' ? ['mouseMoved', 'mousePressed', 'mouseReleased'] : ['mouseMoved']) await send('Input.dispatchMouseEvent', { type, x: b[0], y: b[1], button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 }, s); await nap(120); }
    else if (what === 'tap') { const b = await centre(arg); if (b) { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b[0], y: b[1] }] }, s); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }, s); } await nap(120); }
    else if (what === 'drag') { const [x, y, u, v] = arg.split(',').map(Number); for (let i = 0; i <= 10; i++) { const [a, b] = await glass(x + (u - x) * i / 10, y + (v - y) * i / 10); await send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x: a, y: b }] }, s); await nap(16); } }
    else if (what === 'lift') { await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }, s); await nap(120); } else if (what === 'size') { const [w, h] = arg.split(',').map(Number); width = w; await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile }, s); await nap(400); }
    else if (what === 'key') { await key('keyDown', arg); await nap(40); await key('keyUp', arg); await nap(120); } else if (what === 'hold') await key('keyDown', arg); else if (what === 'up') await key('keyUp', arg);
    else if (what === 'wait') await nap(+arg); else if (what === 'until') await until(arg); else if (what === 'js') console.log(JSON.stringify(await js(arg))); else if (what === 'shot') await snap(out.replace(/\.jpg$/, `_${arg}.jpg`));
  }
  const off = await js(`(() => { const o = []; for (const e of document.querySelectorAll('#ui *')) { const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (!r.width || c.visibility === 'hidden' || +c.opacity === 0 || e.closest('svg') || e.closest('[data-bleed]')) continue; if ((r.right > innerWidth + 2 || r.left < -2 || r.bottom > innerHeight + 2 || r.top < -2) && !e.children.length) o.push(e.tagName + '.' + e.className + ' ' + (e.textContent || '').slice(0, 24) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round)); } return o.slice(0, 8); })()`);
  if (off.length) console.log('Outside the screen (mark decoration with data-bleed):', off.join(' | ')); if (errors.length) console.log('Page errors:', [...new Set(errors)].slice(0, 8).join('\n   ')); await snap(out); end(0);
} catch (e) { console.error(e.message, said.slice(-400)); end(1); }
