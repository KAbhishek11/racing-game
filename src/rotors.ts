import * as THREE from 'three';

/** Colours along a blade: where each ends as a share of its length, and what it is. */
export type Bands = [end: number, color: string][];
const TURN = Math.PI * 2, clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x)), AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0) };

/** What the eye makes of a turning rotor: a thin sheet, thicker close behind each blade. One for all vehicles of a kind and colour, made once from the blades. */
interface Blur { sheet: THREE.BufferGeometry; r: number; rise: number }
const blurs = new Map<THREE.BufferGeometry, Map<string, Blur>>();
function blurOf(blades: THREE.BufferGeometry, axis: 'x' | 'y', n: number, way: number, bands: Bands): Blur {
  let all = blurs.get(blades); if (!all) blurs.set(blades, all = new Map()); const key = bands.join(); let b = all.get(key); if (b) return b;
  const p = blades.attributes.position, get = (i: number) => axis === 'y' ? [p.getX(i), p.getZ(i), p.getY(i)] : [p.getY(i), p.getZ(i), p.getX(i)]; let r = 0, tip = 0, at = 0;
  for (let i = 0; i < p.count; i++) { const [a, c, h] = get(i), l = Math.hypot(a, c); if (l > r) { r = l; tip = h; at = axis === 'y' ? Math.atan2(-c, a) : Math.atan2(c, a); } } // `at`: where one blade's tip stands
  // Rows out along the blade; the colour bands get an edge each, and the rim fades out.
  const rows = [...new Set([.12, .24, .42, .62, ...bands.flatMap(([e]) => e < .97 ? [e - .012, e + .012] : []), .965, 1])].sort((a, b) => a - b), segs = Math.max(5, Math.ceil(44 / n)) * n, pos: number[] = [], col: number[] = [], nor: number[] = [], ix: number[] = [], c = new THREE.Color();
  for (const k of rows) for (let j = 0; j <= segs; j++) {
    const back = j / segs * n % 1, q = at - way * j / segs * TURN, x = Math.cos(q) * r * k, z = Math.sin(q) * r * k, h = tip * k ** 1.8 * (axis === 'y' ? .35 : 1); // when it turns, the blades hang less
    axis === 'y' ? pos.push(x, h, -z) : pos.push(h, x, z); nor.push(...AXES[axis].toArray());
    c.set((bands.find(([e]) => k <= e) ?? bands[bands.length - 1])[1]); const thin = j === segs ? 0 : back;
    col.push(c.r, c.g, c.b, (k === 1 ? 0 : k < .2 ? .1 : .72 + .28 * k) * (.38 + .62 * (1 - thin) ** 2.2));
  }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, d = a + segs + 1; ix.push(a, d, a + 1, a + 1, d, d + 1); }
  const sheet = new THREE.BufferGeometry(); sheet.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sheet.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); sheet.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); sheet.setIndex(ix);
  all.set(key, b = { sheet, r, rise: axis === 'y' ? -tip * .65 : 0 }); return b;
}
/** Frees what was made for these blades. */
export function forget(blades: THREE.BufferGeometry) { blurs.get(blades)?.forEach(b => b.sheet.dispose()); blurs.delete(blades); }

/** A rotor called rotor_main_4, rotor_main_back_3 or rotor_tail_2 in the model: which way it goes, and its number of blades. */
export class Rotor {
  private sheet: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; private mat?: THREE.Material; private rate = 0; private blur: Blur; private fast = { value: 0 }; private seen = 1;
  readonly level: boolean; private axis: 'x' | 'y'; private way: number; private n: number;
  static is = (name: string) => /^rotor_(main|tail)(_back)?(?:_(\d+))?/.exec(name);
  constructor(public mesh: THREE.Mesh, bands: Bands, m = Rotor.is(mesh.name)!) {
    this.level = m[1] === 'main'; this.axis = this.level ? 'y' : 'x'; this.way = m[2] ? -1 : 1; this.n = Number(m[3] ?? 4);
    this.blur = this.blurIn(bands);
    this.sheet = new THREE.Mesh(this.blur.sheet, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, roughness: .55, opacity: 0 }));
    this.sheet.name = 'blur'; this.sheet.userData.own = mesh.userData.own = true; this.sheet.renderOrder = 3; this.sheet.visible = false; this.sheet.receiveShadow = true; mesh.renderOrder = 2; mesh.add(this.sheet);
  }
  private blurIn(bands: Bands) { const { mesh, way } = this; return blurOf(mesh.geometry, this.axis, this.n, mesh.scale.x < 0 ? -way : way, bands); }
  /** Its blades have new colours. */
  band(bands: Bands) { this.blur = this.blurIn(bands); this.sheet.geometry = this.blur.sheet; }
  get r() { return this.blur.r; }
  /** Wears a copy of the vehicle's paint in which the blades, but not the hub, grow thin with speed. */
  wear(paint: THREE.Material) {
    this.mat?.dispose(); const m = this.mat = paint.clone(), own = { uFast: this.fast, uArm: { value: this.blur.r }, uRise: { value: this.blur.rise }, uAxis: { value: AXES[this.axis] } };
    m.transparent = m.forceSinglePass = true; m.opacity = this.seen; m.customProgramCacheKey = () => 'rotor' + paint.customProgramCacheKey();
    m.onBeforeCompile = (s, r) => { paint.onBeforeCompile(s, r); // new paint is a shader of its own
      Object.assign(s.uniforms, own);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uAxis; uniform float uFast, uArm, uRise; varying float vArm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvArm = length(transformed - uAxis * dot(transformed, uAxis)) / uArm; transformed += uAxis * uFast * uRise * pow(vArm, 1.8);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFast; varying float vArm;').replace('#include <opaque_fragment>', 'diffuseColor.a *= 1. - .62 * uFast * smoothstep(.16, .34, vArm);\n#include <opaque_fragment>');
    };
    this.mesh.material = m;
  }
  /** `to`: how fast it should go, in radians a second; `soon`: how quickly it gets there. */
  tick(dt: number, to: number, soon: number, tail = this.level ? 1 : 1.8) {
    this.rate += (to - this.rate) * (1 - Math.exp(-soon * dt)); const k = clamp((this.rate - 6) / 11, 0, 1), f = this.fast.value = k * k * (3 - 2 * k);
    // Never so far in one picture that the next blade seems to be the last one: that looks as if it stood still or ran backwards.
    this.mesh.rotation[this.axis] = (this.mesh.rotation[this.axis] + this.way * Math.min(this.rate * tail * dt, .34 * TURN / this.n)) % TURN;
    this.sheet.visible = f > .02 && this.seen > .02; this.sheet.material.opacity = f * .46 * this.seen;
  }
  /** Starts at this speed. */
  at(rate: number) { this.rate = rate; }
  fade(k: number) { this.seen = k; if (this.mat) this.mat.opacity = k; this.sheet.material.opacity = this.fast.value * .46 * k; }
  dispose() { this.mat?.dispose(); this.sheet.material.dispose(); }
}
