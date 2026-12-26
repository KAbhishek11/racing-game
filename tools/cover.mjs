// Takes the still pictures behind the first page, the loading pages and the slowest devices: every race wide, upright, and as an empty room.
//   node tools/cover.mjs [race] [race] ...   (all of them without a name). Needs `npx vite --port 5188 --strictPort` running, and Python with Pillow.
// Take them again after changing a shot in src/hero.ts or a room.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ALL = ['dining', 'living', 'bedroom', 'kitchen', 'sewing', 'attic', 'stairs', 'garden', 'pool', 'balcony', 'games', 'final'], ids = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const work = mkdtempSync(join(tmpdir(), 'cover-')); mkdirSync('public/cover', { recursive: true });
const jobs = ids.flatMap(id => [[id, '', 1600, 900, 1600, 76], [id, '_tall', 720, 1400, 720, 74], [id, '_room', 1280, 720, 960, 62]]);
const one = ([id, kind, w, h, width, quality]) => new Promise((yes, no) => {
  const jpg = join(work, id + kind + '.jpg'), out = `public/cover/${id}${kind}.webp`;
  const p = spawn('node', ['tools/screen.mjs', jpg, `screen=title&q=2&cover=${id}${kind === '_room' ? '&empty' : ''}`, w, h, 'dpr=1', 'until:__game.show&&__game.show.place', 'js:document.getElementById("ui").style.opacity=0', 'wait:1500'], { stdio: ['ignore', 'ignore', 'inherit'] });
  p.on('exit', c => { if (c) return no(new Error(`${id}${kind} failed`)); const r = spawnSync('python3', ['-c', 'import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert("RGB");w=int(sys.argv[3]);i.resize((w,round(i.height*w/i.width)),Image.LANCZOS).save(sys.argv[2],quality=int(sys.argv[4]),method=6)', jpg, out, width, quality], { stdio: 'inherit' }); r.status ? no(new Error(out)) : yes(console.log(out)); });
});
try { await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) await one(j); })); } finally { rmSync(work, { recursive: true, force: true }); }
