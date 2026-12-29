// Takes the small pictures of paints and parts for the workshop: public/custom/thumbs/<item>.webp, 160 by 160, see-through. Stickers show their own picture.
// Also what is shown in the empty places of the board, public/custom/empty/<name>.webp: parts pressed into the plastic, and the paper that stickers leave.
//   node tools/itemthumbs.mjs empty            (all of them)
//   node tools/itemthumbs.mjs [item item ...]   (all that have a model without a name). Needs the server that tools/screen.mjs needs.
// Take them again after changing a part's model or how a paint looks.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const text = readFileSync('src/custom/catalog.ts', 'utf8'), ids = f => [...text.matchAll(new RegExp(`${f}\\('(\\w+)'`, 'g'))].map(m => m[1]), paints = ids('paint'), parts = ids('part');
const empty = process.argv[2] === 'empty', NAMES = ['car_top', 'car_tail', 'wheels', 'bike_top', 'bike_tail', 'plane_top', 'plane_tail', 'copter_top', 'copter_tail', 'paper_top', 'paper_tail', 'nightowl_top', 'side', 'deck'], dir = `public/custom/${empty ? 'empty' : 'thumbs'}`;
const asked = empty ? [] : process.argv.slice(2), odd = asked.filter(i => !paints.includes(i) && !parts.includes(i)); if (odd.length) { console.error('No such paint or part:', odd.join(', ')); process.exit(1); }
const want = empty ? [] : asked.length ? asked : [...paints, ...parts], todo = empty ? NAMES : want.filter(i => paints.includes(i) || existsSync(`public/custom/parts/${i}.glb`)), none = want.filter(i => !todo.includes(i)); if (none.length) console.log('No model yet for', none.join(', ')); if (!todo.length) process.exit(1);

const work = mkdtempSync(join(tmpdir(), 'items-')); mkdirSync(dir, { recursive: true });
const p = spawn('node', ['tools/screen.mjs', join(work, 'page.jpg'), 'screen=street&q=0', 640, 640, ...todo.map(id => `js:import('/tools/itemstudio.ts').then(m => m.${empty ? 'blank' : 'take'}('${id}')).then(d => ['${id}', d])`)], { stdio: ['ignore', 'pipe', 'inherit'] });
let said = ''; p.stdout.on('data', d => { said += d; }); const code = await new Promise(r => p.on('close', r)); let n = 0, all = 0;
for (const line of said.split('\n')) {
  if (!line.startsWith('["')) { if (line) console.log(line); continue; }
  const [id, url] = JSON.parse(line), data = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(`${dir}/${id}.webp`, data); all += data.length; n++;
}
rmSync(work, { recursive: true, force: true }); console.log(n, 'pictures,', (all / 1024).toFixed(0), 'KB'); if (n < todo.length) console.error(`Only ${n} of ${todo.length} pictures were taken`); process.exit(code || (n < todo.length ? 1 : 0));
