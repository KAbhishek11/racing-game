import * as THREE from 'three';
import type { Star } from './stars';

export const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const OUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
/** A cushion in the shape of a star, thick in the middle and round at every edge, like a brass charm. Radius 1. */
export function cushion() {
  const N = 80, M = 7, T = .4, pos: number[] = [0, 0, T, 0, 0, -T], idx: number[] = [], K = .88, rim = (t: number) => Math.cos((2 * Math.asin(K) + Math.PI * 3) / 10) / Math.cos((2 * Math.asin(K * Math.cos(t * 5)) + Math.PI * 3) / 10) * .92 + .08; // straight sides, soft tips
  for (const side of [1, -1]) for (let m = 1; m <= M; m++) for (let n = 0; n < N; n++) {
    const t = n / N * Math.PI * 2, u = Math.sin(m / M * Math.PI / 2), r = rim(t) * u, ridge = 1 - .16 * (1 - Math.cos(t * 5)) / 2 * Math.sin(u * Math.PI); // a faint ridge along each arm
    pos.push(Math.sin(t) * r, Math.cos(t) * r, side * T * Math.pow(Math.max(0, 1 - u ** 2.4), .5) * ridge);
  }
  const at = (side: number, m: number, n: number) => m === 0 ? side : 2 + side * M * N + (m - 1) * N + n % N;
  for (const s of [0, 1]) for (let m = 0; m < M; m++) for (let n = 0; n < N; n++) { const a = at(s, m, n), b = at(s, m + 1, n), c = at(s, m + 1, n + 1), d = at(s, m, n + 1); if (s) { idx.push(a, b, c); if (m) idx.push(a, c, d); } else { idx.push(a, c, b); if (m) idx.push(a, d, c); } }
  // Both halves meet at the rim, so they share its points and the light runs round it.
  for (let i = 0; i < idx.length; i++) if (idx[i] >= 2 + M * N + (M - 1) * N) idx[i] -= M * N;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Draws the stars that are in sight: one mesh for all of them, one for their glow and, on the road, one for their shadows. */
export class StarLook {
  group = new THREE.Group(); private body: THREE.InstancedMesh; private halo: THREE.InstancedMesh; private shade?: THREE.InstancedMesh; private still = calm();
  private o = new THREE.Object3D(); private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private back = new THREE.Vector3(); private n = 0; private now = 0; private t = { value: 0 }; private size: number;
  constructor(count: number, air: boolean) {
    this.size = air ? 1.4 : 1.12; const n = Math.max(1, count);
    const mat = new THREE.MeshStandardMaterial({ color: '#ffcb12', metalness: .35, roughness: .2, envMapIntensity: 1.3, emissive: '#ffb200', emissiveIntensity: .38 });
    mat.onBeforeCompile = s => { // a glint that wanders across, and a deeper amber edge that stands out against pale and dark rooms alike
      s.uniforms.uGlint = this.t; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = vec3(position.xy, float(gl_InstanceID));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uGlint;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float g = fract(uGlint * .42 + vAt.z * .37) * 6. - 1.6, band = smoothstep(.22, 0., abs(vAt.x * .8 + vAt.y * .6 - g)), rim = 1. - abs(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += vec3(1., .86, .5) * band * .9 ; diffuseColor.rgb *= mix(vec3(1.), vec3(.62, .3, .06), rim * rim * rim);`);
    };
    this.body = this.sheet(cushion(), mat, n); this.body.castShadow = true;
    const soft = (color: string, power: number, add: boolean) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, ...(add && { blending: THREE.AdditiveBlending }), ...(!add && { polygonOffset: true, polygonOffsetFactor: -2 }), uniforms: { c: { value: new THREE.Color(color) }, a: { value: power } },
      vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 p; uniform vec3 c; uniform float a; void main(){ float d = max(0., 1. - length(p)); gl_FragColor = vec4(c, a * d * d);\n${OUT}\n}`,
    });
    const disc = () => new THREE.CircleGeometry(1, 24);
    this.halo = this.sheet(disc(), soft('#ffc24a', .34, true), n); if (!air) this.shade = this.sheet(disc(), soft('#0a0508', .6, false), n);
  }
  private sheet(g: THREE.BufferGeometry, m: THREE.Material, n: number) { const x = new THREE.InstancedMesh(g, m, n); x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); x.frustumCulled = false; x.count = 0; this.group.add(x); return x; }
  begin(now: number) { this.n = 0; this.now = this.still ? 0 : now; this.t.value = this.now; }
  /** One star: how much of it is there, 0 to 1, and how far on its way to the vehicle at `to`. */
  add(s: Star, i: number, here: number, gone: number, to?: THREE.Vector3) {
    const { o, q } = this, k = here * here * (3 - 2 * here) * (1 - gone * .75), t = this.now + i * 1.7, bob = this.still || gone ? 0 : Math.sin(t * 2.1) * .13; if (k < .02) return;
    this.m.makeBasis(s.right, s.up, this.back.copy(s.tan).negate()); o.quaternion.setFromRotationMatrix(this.m).multiply(q.setFromAxisAngle(UP, this.still ? .35 : Math.sin(t * 1.15) * .8 + gone * 7));
    o.position.copy(s.pos).addScaledVector(s.up, bob); if (to && gone && !this.still) o.position.lerp(this.back.copy(to).addScaledVector(s.up, .7), gone * gone); o.scale.setScalar(this.size * k); o.updateMatrix(); this.body.setMatrixAt(this.n, o.matrix);
    // The glow faces back along the course, which is where the player comes from.
    o.quaternion.setFromRotationMatrix(this.m); o.position.addScaledVector(s.tan, .5); o.scale.setScalar(this.size * 2.1 * k); o.updateMatrix(); this.halo.setMatrixAt(this.n, o.matrix);
    if (this.shade) { o.quaternion.multiply(FLAT); o.position.copy(s.foot).addScaledVector(s.up, .05); o.scale.set(this.size * 1.25 * k * (1 - gone), this.size * .85 * k * (1 - gone), 1); o.updateMatrix(); this.shade.setMatrixAt(this.n, o.matrix); }
    this.n++;
  }
  end() { for (const x of this.group.children as THREE.InstancedMesh[]) { x.count = this.n; x.visible = this.n > 0; x.instanceMatrix.needsUpdate = true; } }
  dispose() { for (const x of this.group.children as THREE.InstancedMesh[]) { x.geometry.dispose(); (x.material as THREE.Material).dispose(); x.dispose(); } }
}
const UP = new THREE.Vector3(0, 1, 0), FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
