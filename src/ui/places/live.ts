import './live.css';
import { calm } from '../dom';
import { beachLive } from './beach_live';
import { familyLive } from './family_live';
import { grandmaLive } from './grandma_live';
import { skyLive } from './sky_live';
import { streetLive } from './street_live';
import { vanLive } from './van_live';

/** One moment of a movement. `at` 0..1 is when; x and y how far from its place, in hundredths of the picture; turn in degrees; the rest as in CSS. What is left out stays as it is at rest. */
export interface Step { at: number; x?: number; y?: number; turn?: number; size?: number; sx?: number; sy?: number; skew?: number; op?: number; /** how it goes on from here, a CSS easing; 'ease-in-out' if nothing is said */ ease?: string }
/** A movement that never ends. `s` seconds for one round; `back`: there and back again; `late`: seconds it is ahead at the start, so that two of a kind do not move as one. */
export interface Move { s: number; steps: Step[]; back?: boolean; late?: number }
/** A piece cut out of the picture that moves on its own: a boat, a swing, a pendulum. */
export interface Bit {
  /** Where it lies on public/map/live_<id>_bits.webp, in pixels: left, top, width, height. */ src: [number, number, number, number];
  /** Where it belongs in the picture, in hundredths of it: left, top, width, height. */ at: [number, number, number, number];
  /** The point it turns about, in hundredths of its own box; its middle if left out. */ pivot?: [number, number];
  /** Up to three movements, the first one outermost: a boat sails (1) while it rolls (2). None: it only lies there, as the ground behind a boat that has been taken out of the picture does. */ moves?: Move[];
  /** Only seen inside this outline, in hundredths of the picture: what it goes behind is left out. */ inside?: [number, number][];
  /** Laid under the water and the trees that move, not over them. */ under?: boolean;
}
/** A soft light over a lamp, a candle or a screen. x, y and its radius r in hundredths of the picture's width (y: of its height). */
export interface Glow { x: number; y: number; r: number; color: string; /** candle: restless; bulb: breathes slowly; blink: on and off, as a sign or the lamp of a lighthouse */ kind: 'candle' | 'bulb' | 'blink'; s?: number; late?: number }
/**
 * What moves in the picture of a place. public/map/live_<id>.webp says where the picture itself is bent, on a sheet of any size:
 *   red    in the wind. 0 where it is held fast (the foot of a trunk, behind a wall), 1 where it goes furthest (the top of a high tree). Must run out softly, a little past the edge of the leaves; nothing that stands still in front may lie in it.
 *   green  water. How strongly it ripples.
 *   blue   clouds. How fast the sky drifts to the right.
 * Black stays exactly the still picture.
 */
export interface Live { /** how far the wind moves what is wholly red, in hundredths of the picture's height */ wind?: number; /** height of the horizon, hundredths from the top: ripples grow smaller towards it */ horizon?: number; /** size of the ripples nearest to us, 1 as standard */ ripple?: number; /** there is a sheet live_<id>.webp */ sheet?: boolean; bits?: Bit[]; glows?: Glow[]; /** chimneys: x, y in hundredths, and the size of a puff in hundredths of the width */ smoke?: [number, number, number][] }

const LIVES: Record<string, Live> = { street: streetLive, family: familyLive, grandma: grandmaLive, beach: beachLive, van: vanLive, sky: skyLive };
const file = (id: string, what = '') => `${import.meta.env.BASE_URL}map/live_${id}${what}.webp`;

const VERT = `#version 300 es
out vec2 uv; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; uv = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
/** Every pixel of the picture asks a point close by for its colour. The wind is one gust after another crossing the picture from the left; the leaves shiver by themselves on top of it. */
const FRAG = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D pic, sheet; uniform float t, wind, horizon, ripple, aspect, up;
float n(vec2 p) { return sin(p.x) * sin(p.y + sin(p.x * .7) * 1.3); }
void main() {
  vec2 gx = dFdx(uv), gy = dFdy(uv); // taken before anything branches: past an early return they are undefined, and dark specks appear along the edge of the sheet
  vec3 m = texture(sheet, uv).rgb; m = max(m - .012, 0.) / .988; float most = max(m.r, max(m.g, m.b)); if (most <= 0.) { o = vec4(0.); return; }
  vec2 p = vec2(uv.x * aspect, uv.y), d = vec2(0.); float light = 0.;
  if (m.r > 0.) {
    float gust = .5 + .5 * sin(p.x * 2.4 - t * .62 + 1.7 * sin(t * .19)), lean = sin(t * 1.15 - p.x * 5.) * .6 + sin(t * 1.9 - p.x * 9. + p.y * 3.) * .28 + .3;
    vec2 leaf = vec2(n(vec2(p.x * 62. - t * 2.6, p.y * 55. + t * 1.3)), n(vec2(p.y * 66. + t * 2.1, p.x * 58. - t * 2.9))) * (.35 + .65 * gust);
    d += m.r * wind * (vec2(lean * (.45 + .75 * gust), lean * lean * .16) + leaf * .2);
  }
  if (m.g > 0.) {
    float far = max(uv.y - horizon, .004), k = 5.5 / (far + .035) / ripple; vec2 q = vec2(p.x * k * .32, log(far + .02) * 26. / ripple);
    float a = n(q + vec2(t * .7, t * 1.1)), b = n(q * vec2(1.7, 1.6) + vec2(-t * .9, t * 1.5) + 2.), size = m.g * ripple * (far * .012 + .0009);
    d += size * vec2(a + b * .6, (b + a * .5) * .55); light = m.g * (smoothstep(.55, 1., a * b) * .16 * smoothstep(0., .14, far) + (a + b) * .022);
  }
  vec2 s = 1. / vec2(aspect, 1.); vec3 c = textureGrad(pic, uv - d * s * up, gx, gy).rgb;
  if (m.b > 0.) { // the same sky twice, each time carried on a little and then faded out while the other one takes over
    float u = t / 26., f = fract(u), g = fract(u + .5); vec2 go = vec2(.05, 0.) * m.b * up; c = mix(textureGrad(pic, uv - go * (f - .5), gx, gy).rgb, textureGrad(pic, uv - go * (g - .5), gx, gy).rgb, abs(f * 2. - 1.));
  }
  c *= 1. + light * up; float seen = smoothstep(0., .03, most); o = vec4(min(c, 1.) * seen, seen);
}`;

/** One canvas and one painter for every place, so that going from house to house never adds another. */
let painter: { gl: WebGL2RenderingContext; canvas: HTMLCanvasElement; at: Record<string, WebGLUniformLocation | null>; pic: WebGLTexture; sheet: WebGLTexture } | undefined | null;
function paint() {
  if (painter && !painter.gl.isContextLost()) return painter; if (painter === null) return null;
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' }); if (!gl) return painter = null;
  const p = gl.createProgram()!; for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('live picture:', gl.getProgramInfoLog(p)); return painter = null; }
  gl.useProgram(p); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const tex = (unit: number) => { const x = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MIN_FILTER, unit ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
  const at = Object.fromEntries(['pic', 'sheet', 't', 'wind', 'horizon', 'ripple', 'aspect', 'up'].map(n => [n, gl.getUniformLocation(p, n)])), pic = tex(0), sheet = tex(1); gl.uniform1i(at.pic, 0); gl.uniform1i(at.sheet, 1);
  return painter = { gl, canvas, at, pic, sheet };
}
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** The CSS of one moment. Hundredths of the picture become container units: the layer is a container as big as the picture. */
const frame = (s: Step): Keyframe => ({ offset: s.at, easing: s.ease ?? 'ease-in-out', transform: `translate(${s.x ?? 0}cqw, ${s.y ?? 0}cqh) rotate(${s.turn ?? 0}deg) skewX(${s.skew ?? 0}deg) scale(${(s.size ?? 1) * (s.sx ?? 1)}, ${(s.size ?? 1) * (s.sy ?? 1)})`, opacity: s.op ?? 1 });
function piece(b: Bit, sheet: HTMLImageElement, url: string, still: boolean) {
  const [x, y, w, h] = b.at, [sx, sy, sw, sh] = b.src, out = document.createElement('div'), look = document.createElement('i'); out.className = 'lv-bit'; let e: HTMLElement = out;
  Object.assign(out.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` });
  for (const m of b.moves ?? []) { const i = document.createElement('div'); i.style.transformOrigin = b.pivot ? `${b.pivot[0]}% ${b.pivot[1]}%` : '50% 50%'; e.append(i); e = i; const a = i.animate(m.steps.map(frame), { duration: m.s * 1000, iterations: Infinity, direction: m.back ? 'alternate' : 'normal', delay: -(m.late ?? 0) * 1000 }); if (still) a.pause(); } // one moment of it, not the place it was cut from: of two pictures of a boat that take turns, only one may show
  Object.assign(look.style, { backgroundImage: `url("${url}")`, backgroundSize: `${sheet.naturalWidth / sw * 100}% ${sheet.naturalHeight / sh * 100}%`, backgroundPosition: `${sheet.naturalWidth > sw ? sx / (sheet.naturalWidth - sw) * 100 : 0}% ${sheet.naturalHeight > sh ? sy / (sheet.naturalHeight - sh) * 100 : 0}%` }); e.append(look);
  if (!b.inside) return out; const c = document.createElement('div'); c.className = 'lv-in'; c.style.clipPath = `polygon(${b.inside.map(([a, d]) => `${a}% ${d}%`).join(',')})`; c.append(out); return c;
}

/** The original sky mask predates the new silhouettes. Suppress cloud drift
 * over them and within its sampling reach, keeping wind and water intact.
 * Computed once per view at load, with no additional shader samples. */
function shelter(sheet: HTMLImageElement, trees: HTMLImageElement[]) {
  if (!trees.length) return sheet;
  const mask = document.createElement('canvas'), w = mask.width = 320, h = mask.height = 180;
  const c = mask.getContext('2d')!;
  for (const layer of trees) c.drawImage(layer, 0, 0, w, h);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#ff0'; c.fillRect(0, 0, w, h);
  // The largest cloud offset is 2.5% of the frame. Expand the silhouettes
  // by that much horizontally, with two rows of clearance for filtering.
  const margin = document.createElement('canvas'); margin.width = w; margin.height = h;
  const m = margin.getContext('2d')!;
  m.globalCompositeOperation = 'lighter';
  for (let x = -9; x <= 9; x++) m.drawImage(mask, x, 0);
  c.globalCompositeOperation = 'lighter';
  for (let y = -2; y <= 2; y++) c.drawImage(margin, 0, y);
  const result = document.createElement('canvas'), width = result.width = sheet.naturalWidth, height = result.height = sheet.naturalHeight;
  const g = result.getContext('2d')!;
  g.drawImage(sheet, 0, 0);
  // Yellow multiplied into the RGB sheet attenuates only its blue channel.
  g.globalCompositeOperation = 'multiply';
  g.drawImage(mask, 0, 0, width, height);
  return result;
}

/** Brings the picture of a place to life. It lies between the picture and the cat, so everything locked, chosen or written stays over it. Only the wide picture moves: upright windows are rare and keep the still one. Without WebGL, or before anything is loaded, the still picture is simply what one sees. */
export function living(picture: HTMLImageElement) {
  let el: HTMLElement | undefined, run = 0;
  const stop = () => { run++; el?.remove(); el = undefined; };
  async function start(id: string, tall: boolean) {
    stop();
    const live = LIVES[id], me = ++run;
    const layers = id === 'street' ? ['hills', 'leaves'] : id === 'grandma' ? ['leaves'] : [];
    if (!live || (tall && !layers.length)) return;
    const still = calm(), gone = () => me !== run || !picture.isConnected;
    try {
      // Keep the same scenery beneath the wind pass, for calm areas and reduced motion.
      const url = file(id, '_bits');
      const [bits, sheet, scenery] = await Promise.all([
        !tall && live.bits?.length ? load(url) : undefined,
        !tall && live.sheet && !still ? load(file(id)) : undefined,
        Promise.all(layers.map(layer => load(`${import.meta.env.BASE_URL}map/${id}_${layer}${tall ? '_tall' : ''}.webp`).catch(() => undefined))),
        picture.decode(),
      ]);
      if (gone()) return;
      const trees = scenery.filter((layer): layer is HTMLImageElement => !!layer);
      el = document.createElement('div'); el.className = 'pv-live'; el.setAttribute('aria-hidden', 'true'); const over: HTMLElement[] = [], under: HTMLElement[] = [];
      if (bits) for (const b of live.bits!) (b.under ? under : over).push(piece(b, bits, url, still));
      for (const layer of trees) {
        layer.className = 'lv-in'; layer.draggable = false; layer.alt = '';
        layer.style.width = layer.style.height = '100%';
        under.push(layer);
      }
      if (tall) { el.append(...under); picture.after(el); return; }
      if (!still) {
        for (const g of live.glows ?? []) { const i = document.createElement('i'); i.className = `lv-glow is-${g.kind}`; Object.assign(i.style, { left: `${g.x}%`, top: `${g.y}%`, width: `${g.r * 2}%`, animationDuration: g.s ? `${g.s}s` : '', animationDelay: `${-(g.late ?? 0)}s` }); i.style.setProperty('--c', g.color); over.push(i); }
        for (const [x, y, r] of live.smoke ?? []) for (let k = 0; k < 14; k++) /* no two chimneys in step */ { const i = document.createElement('i'); i.className = 'lv-puff'; Object.assign(i.style, { left: `${x}%`, top: `${y}%`, width: `${r * 2}%`, animationDelay: `${-k * .65 - x % 1 * 3}s` }); i.style.setProperty('--n', String((k * 37 % 10) / 10)); over.push(i); }
      }
      el.append(...under, ...over); picture.after(el); const p = sheet && paint(); if (!p) return;
      // Handing over a big picture takes a moment: not while the signs are still popping up.
      await new Promise(ok => setTimeout(ok, 420)); if (gone()) return;
      const { gl, canvas, at } = p, W = Math.min(picture.naturalWidth, matchMedia('(pointer: coarse)').matches ? 1600 : 2560); canvas.width = W; canvas.height = Math.round(W * picture.naturalHeight / picture.naturalWidth); gl.viewport(0, 0, W, canvas.height);
      // The ground behind a boat that was taken out is filled in first, or the water would bring the boat back.
      let whole: HTMLImageElement | HTMLCanvasElement = picture; const ground = bits ? live.bits!.filter(b => b.under && !b.moves?.length) : [];
      if (ground.length || trees.length) {
        const c = whole = document.createElement('canvas'), w = c.width = picture.naturalWidth, h = c.height = picture.naturalHeight, g = c.getContext('2d')!;
        g.drawImage(picture, 0, 0);
        for (const { src, at: [x, y, bw, bh] } of ground) g.drawImage(bits!, ...src, x * w / 100, y * h / 100, bw * w / 100, bh * h / 100);
        for (const layer of trees) g.drawImage(layer, 0, 0, w, h);
      }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, p.pic); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, whole); gl.generateMipmap(gl.TEXTURE_2D); if (whole !== picture) whole.width = 0;
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, p.sheet); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, shelter(sheet!, trees));
      gl.uniform1f(at.wind, (live.wind ?? .5) / 100); gl.uniform1f(at.horizon, (live.horizon ?? 0) / 100); gl.uniform1f(at.ripple, live.ripple ?? 1); gl.uniform1f(at.aspect, picture.naturalWidth / picture.naturalHeight);
      under.length ? under.at(-1)!.after(canvas) : el!.prepend(canvas); const from = performance.now();
      const draw = (now: number) => { if (gone() || gl.isContextLost()) return; requestAnimationFrame(draw); const t = (now - from) / 1000, up = Math.min(1, t / 1.6); gl.uniform1f(at.t, t + 20); gl.uniform1f(at.up, up * up * (3 - 2 * up)); gl.drawArrays(gl.TRIANGLES, 0, 3); }; requestAnimationFrame(draw);
    } catch { /* one of its files is missing: the still picture stays */ }
  }
  return { start, stop };
}
