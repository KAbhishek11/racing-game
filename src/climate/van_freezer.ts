import type { Layout } from '../layout';
import { CHEST, TOPS, VAN } from '../races/_van';
import type { Climate, Setting } from './index';
import { type Cold, FROST, HOLE, OPENING, type Puff, clear, coldNear, dice, free, outside, pattern, puffs } from './van_air';

/** Snow at the bottom of the chest, as in races/freezer.ts, which is not loaded before it is played. */
const SNOW = CHEST.inner.floor + 14, IN = CHEST.inner;
/** Two tubs just out of the chest stand on the counter beside the road. The frost creeps out from under them. */
const TUBS: Cold[] = [[103, -12, 11, 22], [98, 13, 12, 22]];

/** Every puff of mist and crystal of ice, always the same ones. Mist lies in the chest where no road runs, thickest in the corners; it wells over the rim and runs down outside; and it creeps from the aisle over the edge of the counter. */
export function mist(l: Layout): Puff[] {
  const out: Puff[] = [], r = dice(77), w = l.world, path = w.path, solid = w.colliders;
  const offer = (p: Puff) => { if ((p.kind !== 'mist' || outside(p.at[0], p.at[2]) < -2) && clear(p, path)) out.push(p); };
  for (let i = 0; i < 900 && out.length < 62; i++) {
    const x = IN.x0 + r() * (IN.x1 - IN.x0), z = IN.z0 + r() * (IN.z1 - IN.z0), size = 6 + r() * 7, y = SNOW + 1.5 + r() * r() * 15, wall = -outside(x, z);
    if (r() < 1.15 - wall / 34 && free(x, y, z, size * .3, solid)) offer({ kind: 'mist', at: [x, y, z], r: size, tall: .42 + r() * .16, much: .75 + r() * .25 });
  }
  // Just under the rim, all the way round: the chest is brim-full of cold air
  for (let i = 0; i < 46; i++) { const u = i / 46 * 2 * (HOLE.w + HOLE.d) * 2, s = ring(u), size = 7 + r() * 5; offer({ kind: 'mist', at: [s.x - s.nx * (4 + r() * 9), -4 + r() * 7, s.z - s.nz * (4 + r() * 9)], r: size, tall: .36 + r() * .12, much: .65 + r() * .25 }); }
  for (let i = 0; i < 40; i++) { const s = ring((i + r()) / 40 * 4 * (HOLE.w + HOLE.d)), size = 8 + r() * 6; offer({ kind: 'mist', at: [s.x - s.nx * (6 + r() * 16), 4 + r() * 6, s.z - s.nz * (6 + r() * 16)], r: size, tall: .38, much: .6 + r() * .3 }); }
  // Over the rim. On to worktop and bench it spreads flat, down the front of the chest it falls to the floor of the van
  for (let i = 0; i < 74; i++) {
    const s = ring((i + r() * .6) / 74 * 4 * (HOLE.w + HOLE.d)); if (s.nx < 0) continue; /* the wall of the van */ const front = s.nx > 0, far = front ? 13 + r() * 9 : (s.nz < 0 ? 30 : 20) + r() * 24, size = front ? 7 + r() * 4 : 6.5 + r() * 4.5;
    offer({ kind: 'spill', at: [s.x - s.nx * 3, front ? 5.5 : 5, s.z - s.nz * 3], go: [s.nx * far, front ? -46 - r() * 34 : -3.4, s.nz * far], r: size, tall: front ? .8 : .42, time: 11 + r() * 7, low: front ? VAN.floor : 0, much: 1 });
  }
  // From the aisle over the edge of the counter, and off the lids of the two tubs
  for (let i = 0; i < 26; i++) offer({ kind: 'spill', at: [TOPS.counter.x0 - 5, 2.2, -112 + i * 11 + r() * 6], go: [10 + r() * 7, -.6, -4 + r() * 8], r: 6.5 + r() * 4, tall: .5, time: 12 + r() * 6, low: 0, much: 1 });
  for (const [x, z, q] of TUBS) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + r() * .4, far = q * .55 + r() * 5; offer({ kind: 'spill', at: [x + Math.cos(a) * q * .75, 15.5, z + Math.sin(a) * q * .75], go: [Math.cos(a) * far, -13, Math.sin(a) * far], r: 5 + r() * 2, tall: .75, time: 7 + r() * 4, low: 0, much: .8 }); }
  for (let i = 0; i < 110; i++) out.push({ kind: 'glint', at: [IN.x0 + 4 + r() * (IN.x1 - IN.x0 - 8), SNOW + 3 + r() * 62, IN.z0 + 4 + r() * (IN.z1 - IN.z0 - 8)], r: .1 + r() * .16, much: .95 });
  return out;
}
/** A place on the edge of the opening, u along it, and which way is out. */
const ring = (u: number) => { const { x, z, w, d } = HOLE; u %= 4 * (w + d); if (u < 2 * w) return { x: x - w + u, z: z - d, nx: 0, nz: -1 }; u -= 2 * w; if (u < 2 * d) return { x: x + w, z: z - d + u, nx: 1, nz: 0 }; u -= 2 * d; if (u < 2 * w) return { x: x + w - u, z: z + d, nx: 0, nz: 1 }; u -= 2 * w; return { x: x - w, z: z + d - u, nx: -1, nz: 0 }; };

const vec = (...n: number[]) => `vec3(${n.map(v => v.toFixed(2)).join(', ')})`, TOP = CHEST.rim + 5;
/**
 * Deep Freeze. How much cold air a ray goes through between the lens and what it meets: the stretch of it inside the chest, denser the deeper it runs. So the far wall is pale and the bend ahead is clear, from inside and from over the rim alike,
 * and nothing has to be drawn for it.
 */
const HAZE = `{ vec3 eye = cameraPosition, ray = climateAt - eye; ray += step(abs(ray), vec3(1e-4)) * 1e-4; vec3 a = (${vec(IN.x0 - 1, IN.floor, IN.z0 - 1)} - eye) / ray, b = (${vec(IN.x1 + 1, TOP, IN.z1 + 1)} - eye) / ray, i = min(a, b), o = max(a, b);
  float from = max(0., max(i.x, max(i.y, i.z))), to = min(1., min(o.x, min(o.y, o.z)));
  if (to > from) { vec2 deep = clamp((${TOP.toFixed(2)} - eye.y - ray.y * vec2(from, to)) / ${(TOP - SNOW).toFixed(2)}, 0., 1.); float way = (to - from) * length(ray), cold = 1. - exp(-.0046 * max(0., way - 12.) * (.35 + deep.x + deep.y));
    float low = POOL * exp(-max(0., climateAt.y - ${SNOW.toFixed(2)}) * .16) * smoothstep(14., 60., length(ray));
    outgoingLight = mix(outgoingLight, vec3(.8, .93, 1.07) * uLevel, min(.5, 1. - (1. - cold) * (1. - low))); } }`;

export function freezer({ layout, level, lite }: Setting): Climate {
  if (lite) return { shade: { uniforms: {}, head: '', haze: HAZE.replace('POOL', '.3') } };
  const drift = { value: 20 }, cold = puffs(mist(layout), level, '#e6f3ff', SNOW, CHEST.rim); let last = 20;
  const near = coldNear(TUBS, `float o = opening(p); c = max(c, 1. - max(0., o - 6.) / (p.z < 0. ? 72. : 44.)); c = max(c, mix(.38, .9, smoothstep(15., 0., p.x - ${TOPS.counter.x0}.)) - step(p.x, ${TOPS.counter.x0 - 3}.) - step(158., p.z));`);
  return {
    add: [cold.mesh],
    shade: {
      uniforms: { uTile: { value: pattern() }, uDrift: drift }, head: `${FROST.head} uniform float uDrift; ${OPENING} ${near}`,
      // In the chest it lies on top of things and creeps down the walls from the rim. Outside only on what stands low and close by.
      cover: FROST.on(`opening(p) < 1. && p.y < 4. ? mix(smoothstep(-9., -1., opening(p)) * (.5 * smoothstep(-26., 2., p.y) + .22), .62, smoothstep(.45, .9, climateUp.y)) : coldNear(p) * smoothstep(26., 3., p.y) * smoothstep(-30., -2., p.y) * max(smoothstep(.3, .8, climateUp.y), .72 * smoothstep(3.6, 2.8, p.y))`, .88),
      haze: FROST.shine + HAZE.replace('POOL', `(.5 * smoothstep(.3, .75, texture2D(uTile, climateAt.xz * .011 + uDrift * vec2(.0016, .0009)).r))`),
    },
    tick(t, moving) { if (moving) last = t; cold.tick(last); drift.value = last; },
    release: cold.release,
  };
}
