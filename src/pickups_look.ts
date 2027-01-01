import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EYES, type Outline, SIGNS } from './pickups_art';
import { POWERS, type PowerId } from './power';
import { clamp } from './path';
import { calm } from './starlook';
import type { Star } from './stars';

const OUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>', CREAM = '#fff3dc', INK = '#3a2418';
/** One colour for a whole part, ready to be merged with the others. */
function tint(g: THREE.BufferGeometry, color: string) {
  if (g.index) g = g.toNonIndexed(); const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
}
/** A ring or a disc turned on a lathe, its axis along z. The profile runs from the middle outwards: radius and height. */
const turned = (l: [number, number][], n: number) => new THREE.LatheGeometry(l.map(([x, y]) => new THREE.Vector2(x, y)), n).rotateX(Math.PI / 2);
/** Outlines on the 24 grid cut out of a slab: `size` half as wide as the grid, standing on `z`. */
const cut = (l: Outline[], size: number, z: number, deep: number, round: number, fine: boolean) => new THREE.ExtrudeGeometry(l.map(o => new THREE.Shape(o.map(([x, y]) => new THREE.Vector2((x - 12) / 12 * size, (12 - y) / 12 * size)))), { depth: deep, bevelEnabled: true, bevelThickness: round, bevelSize: round * .8, bevelOffset: -round * .4, bevelSegments: fine ? 3 : 1, curveSegments: 1 }).translate(0, 0, z);

/** A toy token as thick as a pastry: a cream rim, a coloured middle, and the sign raised on both sides. Radius 1. */
export function token(id: PowerId, fine: boolean) {
  const n = fine ? 48 : 24, deep = new THREE.Color(POWERS[id].color).multiplyScalar(.82).getStyle(), rim: [number, number][] = []; for (let i = 0; i <= (fine ? 14 : 7); i++) { const a = i / (fine ? 14 : 7) * Math.PI - Math.PI / 2; rim.push([.86 + Math.cos(a) * .14, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .8 * .3]); }
  const parts = [tint(turned([[.79, -.2], ...rim, [.79, .2]], n), CREAM), /* a dark edge, for a bright room and a road of its own colour */ tint(turned([[.96, -.24], [1.09, -.13], [1.09, .13], [.96, .24]], n), INK)], face = () => tint(turned([[.81, .17], [.5, .215], [.0001, .23]], n), id === 'gale' ? POWERS[id].color : deep), sign = SIGNS[id];
  for (const back of [false, true]) { const l = [face(), tint(cut(sign, .6, .19, .1, .05, fine), CREAM), ...(id === 'ram' ? [tint(cut(EYES, .6, .32, .02, .01, false), INK)] : [])]; for (const g of l) parts.push(back ? g.rotateY(Math.PI) : g); }
  const g = mergeGeometries(parts); parts.forEach(p => p.dispose()); return g;
}

/** Draws the power-ups in sight: one mesh for each kind and, on the road, one for the shadows. They are painted wood like the rest of the toys: seen by their shape and colour, not by a light of their own. */
export class PickupLook {
  group = new THREE.Group(); private kinds: PowerId[]; private body: Partial<Record<PowerId, THREE.InstancedMesh>> = {}; private n: Partial<Record<PowerId, number>> = {}; private shade?: THREE.InstancedMesh; private soft = 0; private now = 0; private full = 0; private still = calm();
  private o = new THREE.Object3D(); private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private back = new THREE.Vector3(); private side = new THREE.Vector3();
  constructor(private ids: PowerId[], private air: boolean, private size: number, tier: number, /** How much further apart two are drawn until they are near, so that a rider in the middle does not cover both. */ private wide = 0) {
    this.kinds = [...new Set(ids)]; const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: 0 });
    // Only as much light of its own as keeps the sign readable in a dark corner.
    mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .12;'); };
    for (const id of this.kinds) { const x = this.sheet(token(id, tier > 0), mat, ids.filter(q => q === id).length); x.castShadow = tier > 0; this.body[id] = x; }
    const n = Math.max(1, ids.length);
    if (!air) this.shade = this.sheet(new THREE.CircleGeometry(1, 24), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 p; void main(){ float d = max(0., 1. - length(p)); gl_FragColor = vec4(.003, .0015, .0024, .62 * d * d);\n${OUT}\n}`,
    }), n);
  }
  private sheet(g: THREE.BufferGeometry, m: THREE.Material, n: number) { const x = new THREE.InstancedMesh(g, m, n); x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.frustumCulled = false; x.count = 0; this.group.add(x); return x; }
  /** full: 0 to 1, how full the slot is. What cannot be taken now stands back a little. */
  begin(now: number, full: number) { for (const k of this.kinds) this.n[k] = 0; this.soft = 0; this.now = this.still ? 0 : now; this.full = full; }
  /** One of them: how much of it is there, 0 to 1, and how far on its way to the vehicle at `to`. */
  add(s: Star & { aside: number }, i: number, here: number, gone: number, to?: THREE.Vector3) {
    const { o, q, back } = this, id = this.ids[i], far = to && !gone ? to.distanceTo(s.pos) : 0, grow = 1 + clamp((far - 34) / 86, 0, 1) * (this.air ? 0 : .5), apart = s.aside * (grow - 1 + this.wide * clamp((far - 10) / 18, 0, 1)), k = here * here * (3 - 2 * here) * (gone ? 1 - gone ** .6 * .85 : (1 - this.full * .14) * grow), t = this.now + i * 2.3; if (k < .02) return;
    // In the air it stands across the way, leaning with it, and keeps still on the line; from far off, round a bend, it is turned halfway towards whoever is coming, or only its edge would be seen. On the road it looks at whoever is coming, also round a bend, and turns a little to and fro.
    back.copy(s.tan).negate(); if (far > 5) { back.copy(to!).sub(s.pos).addScaledVector(s.up, -back.dot(s.up)).normalize(); if (back.dot(s.tan) > -.2) back.copy(s.tan).negate(); if (this.air) back.multiplyScalar(clamp((far - 12) / 20, 0, 1)).sub(s.tan).normalize(); } this.side.crossVectors(s.up, back).normalize(); this.m.makeBasis(this.side, s.up, back); o.quaternion.setFromRotationMatrix(this.m).multiply(q.setFromAxisAngle(UP, this.still ? 0 : (this.air ? 0 : Math.sin(t * 1.5) * .16) + gone * 6));
    o.position.copy(s.pos).addScaledVector(s.right, apart); /* bigger from far off, and two of them further apart, so that each stays clear of the other */ if (to && gone && !this.still) o.position.lerp(back.copy(to).addScaledVector(s.up, .8), 1 - (1 - gone) ** 4); /* at once, or at speed it would be left hanging before the lens */
    o.scale.setScalar(this.size * k); o.updateMatrix(); this.body[id]!.setMatrixAt(this.n[id]!++, o.matrix);
    if (this.shade) { o.quaternion.setFromRotationMatrix(this.m).multiply(FLAT); o.position.copy(s.foot).addScaledVector(s.up, .05); o.scale.set(this.size * 1.1 * k * (1 - gone), this.size * .7 * k * (1 - gone), 1); o.updateMatrix(); this.shade.setMatrixAt(this.soft, o.matrix); }
    this.soft++;
  }
  end() {
    const done = (x: THREE.InstancedMesh, n: number) => { x.count = n; x.visible = n > 0; x.instanceMatrix.needsUpdate = true; };
    for (const k of this.kinds) done(this.body[k]!, this.n[k]!); if (this.shade) done(this.shade, this.soft);
  }
  dispose() { for (const x of this.group.children as THREE.InstancedMesh[]) { x.geometry.dispose(); (x.material as THREE.Material).dispose(); x.dispose(); } }
}
const UP = new THREE.Vector3(0, 1, 0), FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
