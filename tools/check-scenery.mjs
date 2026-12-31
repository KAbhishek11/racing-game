// With Vite running locally, run node tools/check-scenery.mjs. BASE overrides localhost:5188.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const runner = fileURLToPath(new URL('./screen.mjs', import.meta.url));
const scratch = mkdtempSync(join(tmpdir(), 'scenery-'));

// Run in the game frame. Resizing must replace the old layers, including the wind canvas.
function ready(files, wind) {
  const live = document.querySelector('.pv-live'), base = document.querySelector('.pv-lit');
  if (!live || !base || document.querySelectorAll('.pv-live').length !== 1) return false;
  const layers = [...live.querySelectorAll(':scope > img.lv-in')];
  const canvas = live.querySelector(':scope > canvas');
  if (!!canvas !== wind || layers.length !== files.length) return false;
  if (canvas && canvas.getContext('webgl2')?.isContextLost() !== false) return false;
  const r = base.getBoundingClientRect();
  return layers.every((img, i) => {
    const b = img.getBoundingClientRect();
    return img.src.endsWith('/map/' + files[i]) && img.complete && img.naturalWidth > 0 &&
      b.width > 0 && b.height > 0 && ['left', 'top', 'width', 'height'].every(k => Math.abs(b[k] - r[k]) < 1);
  });
}

try {
  for (const [screen, layers] of [['street', ['street_hills', 'street_leaves']], ['house:1', ['grandma_leaves']]]) {
    for (const calm of [false, true]) {
      const check = tall => {
        const files = layers.map(layer => layer + (tall ? '_tall' : '') + '.webp');
        return `until:(${ready})(${JSON.stringify(files)}, ${!tall && !calm})`;
      };
      const args = [runner, join(scratch, 'view.jpg'), 'all&screen=' + screen, '1280', '720',
        ...calm ? ['calm'] : [], check(false), 'size:768,1024', check(true), 'size:1280,720', check(false)];
      const log = execFileSync(process.execPath, args, { encoding: 'utf8', env: { MAX: '30', ...process.env } });
      if (log.includes('Page errors:')) throw new Error(log);
      console.log(screen, calm ? 'reduced motion' : 'wind', 'wide → tall → wide passed');
    }
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
