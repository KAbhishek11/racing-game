// Takes the still pictures behind the first page, the loading pages and the slowest devices: every race wide and upright, with its vehicles, and as an empty room framed like the first page (home) and the garage (room).
//   node tools/cover.mjs [race] [race] ...   (all of them without a name). ONLY=home,room takes just those kinds, WIDE=1 or TALL=1 just that shape. Needs `npx vite --port 5188 --strictPort` running, and Python with Pillow.
// Take them again after changing a shot in src/hero.ts or a room.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ALL = ['dining', 'living', 'bedroom', 'garage', 'kitchen', 'sewing', 'attic', 'stairs', 'tower', 'garden', 'pool', 'balcony', 'games', 'final', 'counter', 'freezer', 'cab', 'rooftops', 'airmail', 'lighthouse'], ids = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const work = mkdtempSync(join(tmpdir(), 'cover-')); mkdirSync('public/cover', { recursive: true });
const kinds = (process.env.ONLY ?? 'full,home,room').split(','), jobs = ids.flatMap(id => [['', 1600, 900, 1600, 76], ['_tall', 720, 1400, 720, 74], ...['home', 'room'].flatMap(k => [[`_${k}`, 1280, 720, 960, 62], [`_${k}_tall`, 720, 1400, 480, 62]])] // the empty ones are only ever seen out of focus and for a moment, so they are small
  .filter(([k]) => kinds.includes(/home|room/.exec(k)?.[0] ?? 'full') && !(process.env.WIDE && k.endsWith('_tall')) && !(process.env.TALL && !k.endsWith('_tall'))).map(j => [id, ...j]));
const one = ([id, kind, w, h, width, quality]) => new Promise((yes, no) => {
  const jpg = join(work, id + kind + '.jpg'), out = `public/cover/${id}${kind}.webp`;
  const p = spawn('node', ['tools/screen.mjs', jpg, `screen=title&q=2&cat=still&cover=${id}${/home|room/.test(kind) ? `&empty=${/home|room/.exec(kind)[0]}` : ''}`, w, h, 'dpr=1', 'until:!!(window.__game&&__game.show&&__game.show.cat&&__game.show.cat.shown===1)', 'js:document.getElementById("ui").style.opacity=0', 'wait:1500'], { stdio: ['ignore', 'ignore', 'inherit'] });
  p.on('exit', c => { if (c) return no(new Error(`${id}${kind} failed`)); const r = spawnSync('python3', ['-c', 'import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert("RGB");w=int(sys.argv[3]);i.resize((w,round(i.height*w/i.width)),Image.LANCZOS).save(sys.argv[2],quality=int(sys.argv[4]),method=6)', jpg, out, width, quality], { stdio: 'inherit' }); if (!kind && !r.status) spawnSync('python3', ['-c', 'import sys;from PIL import Image;Image.open(sys.argv[1]).convert("RGB").resize((480,270),Image.LANCZOS).save(sys.argv[2],quality=70,method=6)', jpg, `public/cover/${id}_card.webp`], { stdio: 'inherit' }); /* the small one, for choosing a race with friends */ r.status ? no(new Error(out)) : yes(console.log(out)); });
});
try { await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift());) await one(j); })); } finally { rmSync(work, { recursive: true, force: true }); }
