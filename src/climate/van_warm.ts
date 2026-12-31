import * as THREE from 'three';
import type { Layout } from '../layout';
import { CHEST, SCREEN, VAN } from '../races/_van';
import type { Climate, Setting } from './index';
import { type Cold, FROST, HOLE, OPENING, type Puff, clear, coldNear, dice, pattern, puffs } from './van_air';

/** Height of the freezer's glass lid, and the open tubs of ice cream with how high they are: as in races/counter.ts, which is not loaded before it is played. */
export const LID = 3.4, TUBS: (readonly [x: number, z: number, r: number, h: number])[] = [[70, -73, 11.5, 12], [89, -24, 12.5, 12], [67, 24, 11, 12], [101.6, -46, 6.5, 9]];

/** The serving counter: cold runs down from the open tubs, and a little of it comes out under the lid of the freezer. */
export function wisps(l: Layout): Puff[] {
  const out: Puff[] = [], r = dice(59), path = l.world.path, offer = (p: Puff) => { if (clear(p, path)) out.push(p); };
  for (const [x, z, q, h] of TUBS) for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + r() * .5, far = q * .45 + r() * 4; offer({ kind: 'spill', at: [x + Math.cos(a) * q * .8, h + 2, z + Math.sin(a) * q * .8], go: [Math.cos(a) * far, -h, Math.sin(a) * far], r: q * .36 + r() * 2, tall: .7, time: 8 + r() * 4, low: 0, much: .42 }); }
  for (let i = 0; i < 22; i++) { const front = i < 14; offer({ kind: 'spill', at: front ? [HOLE.x + HOLE.w + 7, 1.5, -14 + i * 12 + r() * 5] : [-104 + (i - 14) * 10 + r() * 4, 3, CHEST.z0 + 1], go: front ? [9 + r() * 5, -34 - r() * 20, 0] : [0, -2, -10 - r() * 6], r: 8 + r() * 4, tall: front ? .8 : .45, time: 11 + r() * 5, low: front ? VAN.floor : 0, much: .16 }); }
  return out;
}
export function counter({ layout, level, lite }: Setting): Climate | undefined {
  if (lite) return; const cold = puffs(wisps(layout), level, '#eef6ff', LID, LID), spots = TUBS.map(([x, z, r]): Cold => [x, z, r - 1, 9]); let last = 20;
  return {
    add: [cold.mesh],
    // A ring of rime where each tub stands and along the frame of the lid, on the steel only as high as that
    shade: { uniforms: { uTile: { value: pattern() } }, head: `${FROST.head} ${OPENING} ${coldNear(spots, 'float o = opening(p); c = max(c, .86 - abs(o - 5.) / 11.);')}`, cover: FROST.on('coldNear(p) * smoothstep(8., 4., p.y) * smoothstep(-8., -1., p.y) * smoothstep(.3, .8, climateUp.y)', .5), haze: FROST.shine },
    tick(t, moving) { if (moving) last = t; cold.tick(last); }, release: cold.release,
  };
}

/** The cab: specks of dust that hang in the low sun over dashboard and worktop. */
export function dust(): Puff[] { const r = dice(31); return Array.from({ length: 120 }, (): Puff => ({ kind: 'mote', at: [-98 + r() * 196, -6 + r() * 52, -244 + r() * 200], r: .07 + r() * .1, much: .34 + r() * .3 })); }
/** Damp breath on the inside of the windscreen: in its corners and low along the dashboard, with the middle clear. */
function breath(level: number) {
  const [y0, z0] = SCREEN.foot, [y1, z1] = SCREEN.head, x = SCREEN.x, g = new THREE.BufferGeometry(), t = { value: 20 };
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-x, y0, z0 + 1, x, y0, z0 + 1, -x, y1, z1 + 1, x, y1, z1 + 1]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2)); g.setIndex([0, 1, 2, 1, 3, 2]);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t, tile: { value: pattern() }, col: { value: new THREE.Color('#fff4e6').multiplyScalar(level * 3.4) } },
    vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float t; uniform sampler2D tile; uniform vec3 col; varying vec2 q;
      void main() { /* the rubber round the glass covers a good part of the sides */ vec2 p = q * q * vec2(1.5, 1.14), u = q * vec2(1.04, .5); float edge = p.x * p.x + p.y * p.y + .22 * smoothstep(-.55, -1., q.y) + (texture2D(tile, u * .55).r - .5) * .55 + .035 * sin(t * .35);
        float fog = smoothstep(.92, 1.5, edge), drop = texture2D(tile, u * 3.1).b;
        gl_FragColor = vec4(col * (1. + .5 * drop), fog * (.5 + .16 * drop));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  m.name = 'breath'; return { mesh: m, t, release() { g.dispose(); (m.material as THREE.Material).dispose(); } };
}
export function cab({ level, lite }: Setting): Climate | undefined {
  if (lite) return; const air = puffs(dust(), level, '#fff0d2', 0, 0), pane = breath(level); let last = 20;
  return { add: [pane.mesh, air.mesh], tick(t, moving) { if (moving) last = t; air.tick(last); pane.t.value = last; }, release() { air.release(); pane.release(); } };
}
