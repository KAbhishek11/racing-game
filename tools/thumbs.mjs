// Takes the small pictures of the vehicles for the garage: public/thumbs/<id>.webp, 320 by 200, see-through; and public/stands/<id>.webp, three times as large, which stands in the garage until the model is there. What flies looks the other way there, so it also gets a small one of that: public/stands/small/<id>.webp, 240 by 150.
//   npm run thumbs [-- id id ...]   (every vehicle with a model without a name). Starts a server and a hidden browser of its own.
// Take them again after changing a model or its paint.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';

const all = [...readFileSync('src/specs.ts', 'utf8').matchAll(/\{ id: '(\w+)'/g)].map(m => m[1]), asked = process.argv.slice(2), odd = asked.filter(id => !all.includes(id)); if (odd.length) { console.error('No such vehicle:', odd.join(', ')); process.exit(1); }
const have = id => existsSync(`public/models/${id}.glb`), ids = (asked.length ? asked : all).filter(have), none = (asked.length ? asked : all).filter(id => !have(id)); if (none.length) console.log('No model yet for', none.join(', ')); if (!ids.length) process.exit(asked.length ? 1 : 0);
const work = mkdtempSync(join(tmpdir(), 'thumbs-')), port = Number(process.env.PORT) || 5243; for (const d of ['thumbs', 'stands', 'stands/small']) mkdirSync('public/' + d, { recursive: true }); const only = process.env.ONLY;
const flying = new Set([...readFileSync('src/specs.ts', 'utf8').matchAll(/\{ id: '(\w+)'.*?kind: '(\w+)'/g)].filter(m => /plane|copter|paper/.test(m[2])).map(m => m[1])), jobs = ids.flatMap(id => [['thumbs', 1], ['stands', 3], ['stands/small', .75]].filter(([d]) => (!only || d === only) && (d !== 'stands/small' || flying.has(id))).map(([d, k]) => [id, d, k]));
const server = await createServer({ logLevel: 'error', cacheDir: join(work, 'vite'), server: { port, hmr: false, watch: null } }); await server.listen();
const p = spawn('node', ['tools/screen.mjs', join(work, 'page.jpg'), 'screen=street&q=2', 640, 640, 'until:!!window.__photograph', ...jobs.map(([id, d, k]) => `js:__photograph(__game.renderer, '${id}', ${k}).then(d => ['${d}/${id}', d])`)], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, BASE: server.resolvedUrls.local[0] } });
let said = ''; p.stdout.on('data', d => { said += d; }); const code = await new Promise(r => p.on('close', r)); let n = 0;
for (const line of said.split('\n')) {
  if (!line.startsWith('["')) { if (line) console.log(line); continue; }
  const [id, url] = JSON.parse(line), data = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(`public/${id}.webp`, data); console.log(`public/${id}.webp`, (data.length / 1024).toFixed(1), 'KB'); n++;
}
await server.close(); rmSync(work, { recursive: true, force: true }); const due = jobs.length; if (n < due) console.error(`Only ${n} of ${due} pictures were taken`); process.exit(code || (n < due ? 1 : 0));
