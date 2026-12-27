import { calm } from '../dom';
import { NAPS } from './naps';

/** Frames of public/map/cat_*.webp, as tools/blender/cat_pictures.py lays them out: six in a row. 0 is the picture itself, where she lies asleep; it is not on the sheet. */
const COLS = 6, COUNT = 17, INHALED = 1;
type Step = [frame: number, ms: number];
/** The tip of her tail lifts, sways a few times and sinks. */
const TAIL: Step[] = [[2, 130], [3, 100], [4, 120], [5, 170], [4, 150], [3, 150], [4, 150], [5, 170], [4, 160], [6, 200], [2, 170], [0, 220]];
/** An ear flicks. */
const EAR: Step[] = [[7, 70], [8, 80], [7, 70], [8, 80], [7, 90], [0, 120]];
/** Her eyes open, her head comes up, she looks at us and breathes, blinks once and slowly, and goes back to sleep. */
const WAKE: Step[] = [[9, 420], [10, 260], [11, 200], [12, 200], [13, 220], [14, 260], [14, 500], [15, 1000], [14, 1000], [16, 240], [17, 220], [17, 160], [16, 260], [14, 300], [15, 900], [14, 700], [13, 320], [12, 300], [11, 300], [10, 380], [9, 480], [0, 620]];

/**
 * The calico in the picture of a place. She is part of the picture; laid over it are a frame in which she has breathed in, which comes and goes, and now and then a few more in which she moves.
 * Her breath is the clock: whatever she does begins when she has breathed out, so nothing jumps, and no timer is left when the screen is gone.
 * The frames are drawn on canvases that lie on whole pixels. A stretched background would be moved to the nearest pixel, and she would shift a little with every breath.
 */
export function sleeper(picture: HTMLElement) {
  const el = document.createElement('div'); el.className = 'pv-cat'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<canvas></canvas><canvas></canvas><canvas class="pv-breath"></canvas>'; picture.after(el);
  const layers = [...el.querySelectorAll('canvas')], [under, over, breath] = layers, rows = Math.ceil(COUNT / COLS);
  let sheet = new Image(), at: number[] | undefined, place = [0, 0, 0, 0];
  const show = (e: HTMLCanvasElement, frame: number) => {
    const g = e.getContext('2d')!, w = sheet.width / COLS, h = sheet.height / rows, k = frame - 1; g.clearRect(0, 0, e.width, e.height); g.imageSmoothingQuality = 'medium'; g.drawImage(sheet, k % COLS * w, Math.floor(k / COLS) * h, w, h, ...place as [number, number, number, number]);
  };
  /** Finds her place. The picture lies on whole pixels (view.css), so her box does too. Measured by its style: on opening, the camera is still moving. */
  function fit() {
    if (!at || !sheet.width || !el.classList.contains('is-there')) return; stop(); const d = devicePixelRatio, c = getComputedStyle(picture.parentElement!), W = parseFloat(c.width), H = parseFloat(c.height);
    const x = at[0] / 100 * W, y = at[1] / 100 * H, w = at[2] / 100 * W, h = at[3] / 100 * H, left = Math.floor(x), top = Math.floor(y), wide = Math.ceil(x + w) - left, high = Math.ceil(y + h) - top;
    Object.assign(el.style, { left: `${left}px`, top: `${top}px`, width: `${wide}px`, height: `${high}px` }); for (const c of layers) { c.width = Math.round(wide * d); c.height = Math.round(high * d); } place = [(x - left) * d, (y - top) * d, w * d, h * d]; show(breath, INHALED);
  }
  const soon = (from: number, to: number) => performance.now() + (from + Math.random() * (to - from)) * 1000;
  let run = 0, busy = false, small = soon(6, 9), wake = soon(10, 13);

  async function act(steps: Step[]) {
    const mine = ++run; let was = 0; busy = true; el.classList.add('is-busy');
    for (const [frame, ms] of steps) {
      // The new frame comes up over the one before. The frames of one movement all cover the same spot, so nothing of the last one stays behind. Back to the picture itself: the last frame goes.
      if (was) show(under, was); under.style.opacity = was && frame ? '1' : '0'; show(over, frame || was);
      const fade = over.animate({ opacity: frame ? [0, 1] : [1, 0] }, { duration: ms, fill: 'forwards' }); was = frame;
      try { await fade.finished; } catch { return; }
      if (mine !== run || !el.isConnected) return;
    }
    stop();
  }
  function stop() { run++; busy = false; under.style.opacity = '0'; over.getAnimations().forEach(a => a.cancel()); } // the breath shows again only from its next start

  breath.addEventListener('animationiteration', () => {
    if (busy) return; el.classList.remove('is-busy'); if (calm()) return; const now = performance.now();
    if (now > wake) { wake = soon(38, 68); small = soon(15, 22); void act(WAKE); } else if (now > small) { small = soon(9, 17); void act(Math.random() < .7 ? TAIL : EAR); }
  });
  return {
    fit,
    /** Another picture: the wide or the upright one. Without its sheet she simply sleeps on. */
    lay(id: string, tall: boolean) {
      stop(); el.classList.remove('is-there'); const next = new Image(); sheet = next; at = NAPS[`${id}_${tall ? 'tall' : 'wide'}`]; if (!at) return;
      next.src = `${import.meta.env.BASE_URL}map/cat_${id}${tall ? '_tall' : ''}.webp`; next.decode().then(() => { if (sheet === next) { el.classList.add('is-there'); fit(); } }, () => {});
    },
  };
}
