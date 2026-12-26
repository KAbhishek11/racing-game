import * as THREE from 'three';

export const INK = '#17101f';
export const C = {
  pink: '#ff2f8e', hot: '#ff5fa8', yellow: '#ffd21f', orange: '#ff7a1a', red: '#ef2b3d', purple: '#6a2bb8', violet: '#3b1d7a',
  blue: '#1f7bf2', sky: '#5cc8ff', teal: '#19b8b0', cyan: '#58f0ff', green: '#35c95a', white: '#fffdf5', cream: '#f4ead2',
  grey: '#a9b7c9', wood: '#c9743a', dark: '#2b2338', navy: '#23346e', brown: '#7a3f22',
};

/** Canvas-drawn texture. */
export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const el = document.createElement('canvas'); el.width = w; el.height = h;
  draw(el.getContext('2d')!);
  const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

export function rays(c: CanvasRenderingContext2D, x: number, y: number, n: number, col: string, r = 4000, turn = 0) {
  c.fillStyle = col;
  for (let i = 0; i < n; i++) {
    const a = turn + i / n * Math.PI * 2, b = a + Math.PI / n;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); c.fill();
  }
}
/** Print dots that grow from r0 at the top to r1 at the bottom. */
export function dots(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, step: number, r0: number, r1: number, col: string) {
  c.fillStyle = col; c.beginPath();
  for (let j = 0; j * step * .5 <= h; j++) for (let i = 0; i * step <= w; i++) {
    const r = r0 + (r1 - r0) * j * step * .5 / h; if (r < .4) continue;
    const px = x + i * step + (j % 2 ? step / 2 : 0), py = y + j * step * .5;
    c.moveTo(px + r, py); c.arc(px, py, r, 0, 7);
  }
  c.fill();
}

/** Hard-cut katakana, drawn as slabs in a 100-unit cell. */
const DAKU = [[80, 0, 88, -2, 91, 13, 83, 15], [93, -4, 101, -6, 103, 9, 96, 11]];
const CUT: Record<string, number[][]> = {
  'ゴ': [[8, 22, 76, 12, 80, 32, 10, 40], [58, 24, 80, 22, 75, 90, 56, 90], [4, 70, 74, 66, 76, 88, 7, 93], ...DAKU],
  'ズ': [[8, 20, 76, 12, 80, 28, 12, 39], [57, 22, 80, 24, 30, 93, 5, 91], [46, 56, 62, 46, 92, 86, 68, 93], ...DAKU],
  'ビ': [[10, 8, 32, 5, 33, 76, 13, 78], [28, 36, 74, 22, 78, 41, 30, 55], [13, 66, 86, 63, 83, 88, 21, 91], ...DAKU],
  'ム': [[36, 6, 60, 3, 33, 76, 10, 80], [6, 68, 82, 60, 86, 80, 9, 93], [60, 38, 78, 31, 98, 84, 78, 90]],
  'ュ': [[20, 44, 68, 39, 68, 55, 23, 59], [51, 48, 69, 45, 63, 84, 47, 84], [6, 76, 87, 71, 86, 88, 8, 92]],
  'ン': [[8, 14, 38, 23, 33, 43, 5, 33], [74, 22, 96, 32, 62, 74, 10, 93, 8, 70, 46, 56]],
  'ー': [[3, 42, 97, 34, 92, 60, 8, 66]],
  '！': [[28, 0, 62, -5, 50, 60, 36, 62], [34, 72, 51, 70, 49, 90, 33, 92]],
};
/** Big slanted wall lettering: cut slabs for katakana, the display font for everything else. */
export function lettering(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, fill: string, edge = size * .2) {
  c.save(); c.translate(x, y); c.transform(1, -.07, -.16, 1, 0, 0); c.lineJoin = 'miter'; c.miterLimit = 3; c.lineWidth = edge; c.strokeStyle = INK; c.fillStyle = fill;
  if (text[0] in CUT) {
    const p = new Path2D(), k = size / 100, w = size * .98; let at = -text.length * w / 2;
    for (const ch of text) { for (const s of CUT[ch]) { for (let i = 0; i < s.length; i += 2) p[i ? 'lineTo' : 'moveTo'](at + s[i] * k, (s[i + 1] - 50) * k); p.closePath(); } at += w; }
    if (edge) c.stroke(p); c.fill(p);
  } else { c.font = `900 ${size}px Tektur, Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (edge) c.strokeText(text, 0, 0); c.fillText(text, 0, 0); }
  c.restore();
}
