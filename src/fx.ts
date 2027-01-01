import * as THREE from 'three';
import { INK, canvasTexture, lettering } from './kit';
import { Gate, gatePos } from './racers';
import { Path, V, clamp, damp } from './path';
import { GRAVITY } from './physics';
import { airway, passes } from './airway';
import { HAND, type PlayerPlane } from './plane';

const OUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';

/** Soft light streak that follows a point: bright core, feathered edges, fading tail. */
export class Ribbon {
  mesh: THREE.Mesh; private pts: THREE.Vector3[] = []; private side: THREE.Vector3[] = []; private fade = 0;
  constructor(color: string, private width: number, private n = 20, opts: { glow?: number; opacity?: number } = {}) {
    // Thin ribbons are wing-tip vapour; wide ones are boost streaks and add light.
    const { glow = width > .2 ? 1 : 0, opacity = glow ? .5 : .3 } = opts;
    const g = new THREE.BufferGeometry(), uv = new Float32Array(n * 4), idx: number[] = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < n; i++) { uv.set([0, i / (n - 1), 1, i / (n - 1)], i * 4); if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { c: { value: new THREE.Color(color) }, g: { value: glow }, a: { value: opacity } },
      vertexShader: 'varying vec2 u; varying float n; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.); n = smoothstep(1.5, 7.5, -p.z); gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying vec2 u; varying float n; uniform vec3 c; uniform float g, a;
        void main(){ float x = min(1., abs(u.x * 2. - 1.)), t = clamp(1. - u.y, 0., 1.), /* where it is thinner than a pixel these can lie outside it, and gave black and white dots */ e = (1. - x * x); e *= e * t * t * a * n;
          gl_FragColor = vec4(mix(c, vec3(1.), g * .55 * pow(1. - x, 3.) * t) * (1. + g * .9), 1.);
          ${OUT}
          gl_FragColor.rgb *= e; gl_FragColor.a = e * (1. - g * .85); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  /** What it follows was put somewhere else: starts again there. */
  cut() { this.pts.length = 0; }
  tick(dt: number, at: THREE.Vector3, right: THREE.Vector3, on: boolean) {
    this.fade += ((on ? 1 : 0) - this.fade) * Math.min(1, dt * 8);
    if (!this.pts.length || this.pts[0].distanceToSquared(at) > 900) { this.pts = Array.from({ length: this.n }, () => at.clone()); this.side = Array.from({ length: this.n }, () => right.clone()); }
    if (this.pts[1].distanceToSquared(at) > .8) { this.pts.unshift(this.pts.pop()!); this.side.unshift(this.side.pop()!); }
    this.pts[0].copy(at); this.side[0].copy(right);
    this.mesh.visible = this.fade > .02; if (!this.mesh.visible) return;
    const p = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.n; i++) {
      const w = this.width * (1 - i / this.n * .6) * this.fade, a = this.pts[i], s = this.side[i];
      p.setXYZ(i * 2, a.x - s.x * w, a.y - s.y * w, a.z - s.z * w); p.setXYZ(i * 2 + 1, a.x + s.x * w, a.y + s.y * w, a.z + s.z * w);
    }
    p.needsUpdate = true;
  }
}

export type Mote = 'spark' | 'dust';
/** One draw call of camera-facing particles: stretched bright sparks and soft, slowly spreading dust. */
export class Sparks {
  mesh: THREE.Mesh; private next = 0; private live = 0;
  private life: Float32Array; private span: Float32Array; private size: Float32Array; private pos: Float32Array; private vel: Float32Array; private col: Float32Array;
  private aPos: THREE.InstancedBufferAttribute; private aVel: THREE.InstancedBufferAttribute; private aCol: THREE.InstancedBufferAttribute; private c = new THREE.Color();
  constructor(private n = 180) {
    this.life = new Float32Array(n); this.span = new Float32Array(n).fill(1); this.size = new Float32Array(n); this.pos = new Float32Array(n * 4); this.vel = new Float32Array(n * 4); this.col = new Float32Array(n * 4);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (a: Float32Array) => new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPos', this.aPos = at(this.pos)); g.setAttribute('aVel', this.aVel = at(this.vel)); g.setAttribute('aCol', this.aCol = at(this.col)); g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      // aPos.w = size, aVel.w = 1 for dust, 0 for sparks
      vertexShader: `attribute vec4 aPos, aVel, aCol; varying vec2 u; varying vec4 c; varying float k;
        void main(){ u = position.xy; c = aCol; k = aVel.w; vec4 p = viewMatrix * vec4(aPos.xyz, 1.);
          vec3 v = (viewMatrix * vec4(aVel.xyz, 0.)).xyz; float s = length(v.xy); vec2 d = s > .01 && k < .5 ? v.xy / s : vec2(1., 0.);
          float len = aPos.w * (k < .5 ? 1. + min(s * .22, 7.) : 1.);
          p.xy += d * position.x * len + vec2(-d.y, d.x) * position.y * aPos.w; gl_Position = projectionMatrix * p; c.a *= smoothstep(.6, 3.5, -p.z); if (k > .5) { vec4 q = projectionMatrix * vec4(p.xyz * max(.2, 1. - aPos.w * 2.2 / -p.z), 1.); gl_Position.z = q.z / q.w * gl_Position.w; } /* a cloud lies on the road and is not cut off by it */ if (aCol.a <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `varying vec2 u; varying vec4 c; varying float k;
        void main(){ float r = max(0., 1. - dot(u, u)), a = (k < .5 ? r * r : r * r * .8) * c.a; vec3 col = k < .5 ? mix(c.rgb, vec3(1.), .6 * r * r) * 3. : c.rgb;
          gl_FragColor = vec4(col, 1.);
          ${OUT}
          gl_FragColor.rgb *= a; gl_FragColor.a = a * mix(.1, 1., k); }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 5;
  }
  /** size and life default to a sensible value for the kind. */
  emit(at: THREE.Vector3, dir: THREE.Vector3, spread: number, color: string, count: number, size?: number, life?: number, kind: Mote = 'spark') {
    const dust = kind === 'dust' ? 1 : 0, sz = (size ?? (dust ? .5 : .16)) * (dust ? 1 : .22), lf = life ?? (dust ? .9 : .45); this.c.set(color);
    for (let j = 0; j < count; j++) {
      const i = this.next = (this.next + 1) % this.n, r = Math.random;
      this.life[i] = this.span[i] = lf * (.6 + r() * .6); this.size[i] = sz * (.6 + r() * .8);
      this.pos.set([at.x, at.y, at.z, 0], i * 4); this.vel.set([(r() - .5) * spread * 2 + dir.x, (r() - .3) * spread * 2 + dir.y, (r() - .5) * spread * 2 + dir.z, dust], i * 4);
      this.col.set([this.c.r, this.c.g, this.c.b, 1], i * 4);
    }
    this.live = Math.max(this.live, lf * 1.3);
  }
  tick(dt: number) {
    this.live -= dt; this.mesh.visible = this.live > 0; if (!this.mesh.visible) return;
    const { pos, vel, col } = this;
    for (let i = 0; i < this.n; i++) {
      const o = i * 4; if (this.life[i] <= 0) { col[o + 3] = 0; continue; }
      const l = this.life[i] = Math.max(0, this.life[i] - dt), k = l / this.span[i], dust = vel[o + 3] > .5, drag = Math.exp(-dt * (dust ? 3.2 : .8));
      vel[o + 1] -= (dust ? 1.2 : GRAVITY) * dt; for (let a = 0; a < 3; a++) { vel[o + a] *= drag; pos[o + a] += vel[o + a] * dt; }
      pos[o + 3] = this.size[i] * (dust ? 1 + (1 - k) * 2.4 : .4 + k * .6); col[o + 3] = dust ? k * Math.min(1, (1 - k) * 9) * .38 : Math.min(1, k * 2.5);
    }
    this.aPos.needsUpdate = this.aVel.needsUpdate = this.aCol.needsUpdate = true;
  }
}

/** Speed streaks: a short accent as the boost kicks in, not a constant overlay. */
export class SpeedLines {
  mesh: THREE.Mesh; private m: THREE.ShaderMaterial; private a = 0; private was = false;
  constructor() {
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { a: { value: 0 }, t: { value: 0 }, r: { value: 1.7 } },
      vertexShader: 'varying vec2 u; void main(){ u = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 u; uniform float a, t, r; float h(float x){ return fract(sin(x * 91.7) * 4375.5); }
        void main(){ vec2 p = vec2(u.x * r, u.y); float ang = atan(p.y, p.x) * 24.; float i = floor(ang), f = abs(fract(ang) - .5);
          float k = h(i + floor(t * 14.) * 7.), len = .95 + k * .75, d = length(p);
          float w = .30 * smoothstep(len, len + 1.1, d); float s = step(.62, k) * smoothstep(w, w * .55, f);
          gl_FragColor = vec4(1., 1., 1., s * a * .6); }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 999; this.mesh.visible = false;
  }
  /** `hold`: how much of them stays, 0 to 1, for as long as a turbo burns. */
  tick(dt: number, t: number, on: boolean, aspect: number, hold = 0) {
    if (on && !this.was) this.a = 1; this.was = on; this.a = Math.max(hold * .5, this.a - dt * 2.2);
    this.m.uniforms.a.value = Math.min(1, this.a * 1.6); this.m.uniforms.t.value = t; this.m.uniforms.r.value = aspect; this.mesh.visible = this.a > .02;
  }
}

/** The road in the air: rows of the strip, how far apart, how wide each side of the middle, and how far below the line of flight it hangs. */
const ROWS = 76, STEP = 2, WIDE = 2.3, UNDER = 2.1, BACK = 2;
/** Striped plastic hoops, solid gold ones for the optional extras, and arrows of light in the air that run through the hoops still to come. Five calls at most however many hoops there are. The next hoop glows green with a bright film across it, the one after is pale green, and the rest are plain and grey. */
export class Rings {
  group = new THREE.Group(); private road = new THREE.BufferGeometry(); private lane = { s: { value: 0 }, gate: { value: 0 }, t: { value: 0 }, kept: { value: V(-1e4, -1e4, -1e4) } }; /** Where in the race something hangs right on the way: the arrows fade there, so that they do not cut through it. */ clear: number[] = []; private hoops: THREE.InstancedMesh; private tint: THREE.InstancedBufferAttribute; private turn: number[]; private pops: number[]; private film: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private wave: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** How far the next hoop has opened up to let the plane through, how well the plane is lined up with it, and the plane the wave belongs to. */ private wide = 1; /** The same for the one just flown through, which stays open until the tail is out. */ private kept = 1; private lined = 0; private of?: { pos: THREE.Vector3 }; private lit = 0;
  private o = new THREE.Object3D(); private c = new THREE.Color(); private lap: number; private a = V(); private b = V(); private r = V();
  constructor(private gates: Gate[], private path: Path) {
    this.lap = path.length;
    const R = 6, geo = new THREE.TorusGeometry(R, .4, 10, 56);
    geo.setAttribute('aTint', this.tint = new THREE.InstancedBufferAttribute(new Float32Array(gates.length * 4), 4)); this.tint.setUsage(THREE.DynamicDrawUsage);
    const mat = new THREE.MeshStandardMaterial({ roughness: .28, metalness: 0, envMapIntensity: 1 });
    mat.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTint; varying vec4 vTint; varying float vRound;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = aTint; vRound = uv.x;');
      // Each hoop is moulded in one colour with a wrapped white tape stripe.
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint; varying float vRound;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat tape = vTint.a < 0. ? 0. : step(.56, fract(vRound * 14.)) * step(.05, vTint.a); diffuseColor.rgb = mix(vTint.rgb, vec3(.86, .85, .82), tape);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += mix(vTint.rgb, vec3(1., .96, .86), tape) * abs(vTint.a);');
    };
    this.hoops = new THREE.InstancedMesh(geo, mat, gates.length); this.hoops.castShadow = true; this.hoops.frustumCulled = false; this.group.add(this.hoops);
    this.film = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, a: { value: 0 } },
      vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 p; uniform float t, a; void main(){ float d = length(p), w = smoothstep(.12, 0., abs(fract(d - t * .55) - .5)) * d; gl_FragColor = vec4(vec3(.16, 1., .42) * (pow(d, 3.) * .5 + w * .35) * a, 1.);
        ${OUT} }`,
    })); this.film.frustumCulled = false; this.group.add(this.film);
    // A wave of light that goes along with the plane for a moment after a hoop.
    this.wave = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 } }, vertexShader: this.film.material.vertexShader,
      fragmentShader: `varying vec2 p; uniform float a; void main(){ float d = length(p); gl_FragColor = vec4(vec3(.55, 1., .7) * smoothstep(.84, .96, d) * smoothstep(1., .96, d) * a, 1.);
        ${OUT} }`,
    })); this.wave.frustumCulled = this.wave.visible = false; this.group.add(this.wave);
    this.turn = gates.map(() => 0); this.pops = gates.map(() => 0);
    this.pave(); this.tick(0, 0, 0, 0);
  }
  /** The way to go: a row of soft arrows, over a faint veil that keeps them readable against a bright window. Drawn once where it is in plain sight, and once more, very faintly, where something is in the way. */
  private pave() {
    const g = this.road, uv = new Float32Array(ROWS * 4), idx: number[] = [];
    for (let i = 0; i < ROWS; i++) { uv.set([-1, 0, 1, 0], i * 4); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ROWS * 6), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
    for (const seen of [true, false]) {
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, depthFunc: seen ? THREE.LessEqualDepth : THREE.GreaterDepth, uniforms: { ...this.lane, a: { value: seen ? 1 : .22 } },
        // uv.y: how far along the course. s and gate: where the player and the next hoop are, on the same scale.
        vertexShader: 'varying vec2 u; varying float z; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.); z = -p.z; gl_Position = projectionMatrix * p; }',
        fragmentShader: `varying vec2 u; varying float z; uniform float s, gate, t, a; uniform vec3 kept;
        void main(){
          float x = min(1., abs(u.x)), d = u.y - s, next = 1. - smoothstep(-2., 2., u.y - gate);
          float fade = smoothstep(2., 13., d) * mix(smoothstep(12., 34., d), 1., step(.5, a)) * (1. - smoothstep(95., 140., d)) * smoothstep(5., 13., z) * mix(.42, 1., next); vec3 k = abs(u.y - kept); fade *= .1 + .9 * smoothstep(1.5, 7., min(k.x, min(k.y, k.z)));
          float q = (u.y + x * 2.3 - t * 8.) / 8., f = fwidth(q), c = abs(fract(q) - .5) * 8., side = 1. - smoothstep(.62, .8, x);
          float arrow = mix(smoothstep(1.05 + f * 8., 1.05 - f * 4., c) * side, .24 * side, smoothstep(.12, .4, f)), veil = pow(1. - x * x, 2.);
          vec3 lit = mix(vec3(1., .97, .9), vec3(.13, .9, .34), next);
          float body = veil * .34, ink = arrow * .82;
          gl_FragColor = vec4(mix(mix(vec3(.05, .16, .12), lit, .35), lit * 1.1, ink / max(1e-3, max(ink, body))), 1.);
          ${OUT}
          gl_FragColor.a = max(ink, body) * fade * a; }`,
      }));
      m.frustumCulled = false; m.renderOrder = seen ? 1 : 2; this.group.add(m);
    }
  }
  /** Lays the strip along the next stretch. Rows stay put on the course, so nothing swims as the plane goes by. */
  private lay(s: number, time: number) {
    const p = this.road.attributes.position as THREE.BufferAttribute, uv = this.road.attributes.uv as THREE.BufferAttribute, from = Math.floor((s - BACK) / STEP) * STEP, zero = Math.floor(from / 70) * 70, { a, b, r, path } = this;
    airway(path, this.gates, from - STEP, time, a); airway(path, this.gates, from, time, b);
    for (let i = 0; i < ROWS; i++) {
      const at = from + i * STEP; airway(path, this.gates, at + STEP, time, r); a.subVectors(r, a); // a: which way the lane runs here
      const l = Math.hypot(a.x, a.z) || 1, x = -a.z / l * WIDE, z = a.x / l * WIDE, lean = Math.max(-.45, Math.min(.45, path.k[path.index(at)] * 7)) * WIDE; // tipped into the bend, like a race track
      p.setXYZ(i * 2, b.x - x, b.y - UNDER + lean, b.z - z); p.setXYZ(i * 2 + 1, b.x + x, b.y - UNDER - lean, b.z + z); uv.setY(i * 2, at - zero); uv.setY(i * 2 + 1, at - zero); a.copy(b); b.copy(r);
    }
    p.needsUpdate = uv.needsUpdate = true; return zero;
  }
  /** A pass outside the ring still counts if it is close, and then the hoop opens up to let the plane through: what is seen is what is counted. */
  private meet(dt: number, g: Gate, time: number, p: PlayerPlane) {
    const at = gatePos(g, time, this.a), miss = passes(p, g, time), deep = this.b.copy(at).sub(p.pos).dot(g.dir), off = Math.sqrt(Math.max(0, this.b.lengthSq() - deep * deep)); if (Math.abs(deep) < 6) this.off = off;
    const most = g.r + HAND.room, out = Math.min(miss, off + 3), want = deep > 0 && deep < 16 && out < most ? clamp((out + 1.3) / g.r, 1, (most + 1.3) / g.r) : 1;
    this.wide += (want - this.wide) * damp(want > this.wide ? 14 : 6, dt); this.lined += ((miss < g.r ? 1 : 0) - this.lined) * damp(9, dt);
  }
  /** The plane `by` has gone through hoop i. A clean pass, near the middle, sends a bright wave along with it; a lucky one only a faint one. */
  hit(i: number, by?: { pos: THREE.Vector3 }) {
    const k = ((i % this.pops.length) + this.pops.length) % this.pops.length, g = this.gates[k]; this.pops[k] = 1; if (!by) return; this.kept = this.wide;
    this.of = by; this.lit = this.off < g.r * .6 ? 1 : .4; this.wave.position.copy(by.pos); this.wave.lookAt(this.a.copy(by.pos).add(g.dir)); this.wave.scale.setScalar(g.r * .7);
  }
  /** How far from its middle the plane last was from the hoop in front of it. */ private off = 0;
  /** next: the hoop to fly through now. s: how far along the player is. time: race clock, which moves the swaying hoops. plane: whoever is flying. */
  tick(dt: number, t: number, next: number, s: number, time = 0, plane?: PlayerPlane) {
    const n = this.gates.length, now = next % n; let then = (now + 1) % n; while (this.gates[then].gold && then !== now) then = (then + 1) % n;
    const zero = this.lay(s, time), g = this.gates[now]; this.lane.s.value = s - zero; this.lane.kept.value.set((this.clear[0] ?? -1e4) - zero, (this.clear[1] ?? -1e4) - zero, (this.clear[2] ?? -1e4) - zero); this.lane.gate.value = s + (g ? this.path.delta(this.path.wrap(s), g.s) : 0) - zero; this.lane.t.value = t;
    this.film.visible = false; if (plane) this.meet(dt, g, time, plane);
    const w = this.wave, wm = w.material.uniforms.a; w.visible = this.lit > .02; if (w.visible && this.of) { this.lit = Math.max(0, this.lit - dt * 3); wm.value = this.lit * this.lit * .26; w.position.copy(this.of.pos); w.scale.multiplyScalar(1 + dt * 1.6); }
    for (let i = 0; i < n; i++) {
      const g = this.gates[i], live = i === now && !g.gold, pop = this.pops[i] = Math.max(0, this.pops[i] - dt * 2.4); this.turn[i] += dt * (g.gold ? 1.6 : live ? .9 : .12);
      this.c.set(g.gold ? '#ffb514' : pop > 0 ? '#63e6a4' : live ? '#12d94e' : i === then ? '#a8e6b8' : '#8f9599');
      this.tint.setXYZW(i, this.c.r, this.c.g, this.c.b, g.gold ? -(.45 + Math.sin(t * 7) * .15 + pop * 2.5) : pop > 0 ? pop * 1.3 : live ? .85 + Math.sin(t * 5) * .3 : i === then ? .16 : 0);
      gatePos(g, time, this.o.position); this.o.lookAt(this.o.position.x + g.dir.x, this.o.position.y + g.dir.y, this.o.position.z + g.dir.z);
      if (live) { // fades out as you reach it, so it never blinds you
        const f = this.film, m = f.material.uniforms, gap = Math.abs(s - Math.floor(s / this.lap) * this.lap - g.s), left = Math.min(gap, this.lap - gap);
        f.visible = left > 5; f.position.copy(this.o.position); f.quaternion.copy(this.o.quaternion); f.scale.setScalar(g.r * .95 * this.wide); m.t.value = t; m.a.value = Math.min(1, (left - 5) / 25) * (.4 + .3 * this.lined);
      }
      this.o.rotateZ(this.turn[i]); this.o.scale.setScalar(g.r / 6 * (1 + Math.sin(pop * Math.PI) * .12 + (live ? Math.sin(t * 5) * .02 : 0)) * (live ? this.wide : 1 + (this.kept - 1) * Math.min(1, pop * 2))); if (!live && !next && !pop && i !== then && plane && this.a.copy(this.o.position).sub(plane.pos).dot(this.b.set(-Math.sin(plane.yaw), 0, -Math.cos(plane.yaw))) < 4 && this.a.lengthSq() < 1600) this.o.scale.setScalar(0); /* the camera starts behind the line: nothing in front of its nose */ this.o.updateMatrix(); this.hoops.setMatrixAt(i, this.o.matrix);
    }
    this.hoops.instanceMatrix.needsUpdate = this.tint.needsUpdate = true;
  }
}

/** Faint rubber marks laid down while sliding. One draw call; old marks fade and are reused. */
export class TyreMarks {
  mesh: THREE.Mesh; private g = new THREE.BufferGeometry(); private next = 0; private time = 0; private last = new Map<number, { l: THREE.Vector3; r: THREE.Vector3; at: THREE.Vector3; t: number }>(); private m: THREE.ShaderMaterial;
  constructor(private n = 420, private width = .2) {
    const idx: number[] = []; for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 12), 3).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('aInfo', new THREE.BufferAttribute(new Float32Array(n * 12).fill(-99), 3).setUsage(THREE.DynamicDrawUsage)); this.g.setIndex(idx);
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { t: { value: 0 } },
      vertexShader: 'attribute vec3 aInfo; uniform float t; varying vec2 u; void main(){ u = vec2(aInfo.x, aInfo.z * clamp(1. - (t - aInfo.y) / 9., 0., 1.)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 u; void main(){ float e = 1. - u.x * u.x; if (u.y <= .003) discard; gl_FragColor = vec4(.03, .025, .022, 1.);
        ${OUT}
        gl_FragColor.a = u.y * e; }`,
    });
    this.mesh = new THREE.Mesh(this.g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  /** Call every frame a wheel is sliding. id separates wheels; a break in calls starts a new mark. */
  add(id: number, at: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3, strength = 1) {
    const l = at.clone().addScaledVector(right, -this.width / 2).addScaledVector(up, .035), r = at.clone().addScaledVector(right, this.width / 2).addScaledVector(up, .035), was = this.last.get(id), now = { l, r, at: at.clone(), t: this.time };
    if (!was || this.time - was.t > .12 || was.at.distanceToSquared(at) > 60) { this.last.set(id, now); return; }
    if (was.at.distanceToSquared(at) < .5) { was.t = this.time; return; }
    const i = this.next = (this.next + 1) % this.n, p = this.g.attributes.position as THREE.BufferAttribute, a = this.g.attributes.aInfo as THREE.BufferAttribute;
    [was.l, was.r, l, r].forEach((v, k) => { p.setXYZ(i * 4 + k, v.x, v.y, v.z); a.setXYZ(i * 4 + k, k % 2 ? 1 : -1, this.time, strength * .26); });
    p.needsUpdate = a.needsUpdate = true; this.last.set(id, now);
  }
  tick(dt: number) { this.m.uniforms.t.value = this.time += dt; }
}

/** Crumbs knocked up from the road or the table: they fall, bounce, roll out and lie there for a while. */
export class Debris {
  mesh: THREE.InstancedMesh; private pos: THREE.Vector3[]; private vel: THREE.Vector3[]; private spin: Float32Array; private size: Float32Array; private life: Float32Array; private next = 0; private o = new THREE.Object3D(); private c = new THREE.Color(); private live = 0; private floor: Float32Array;
  constructor(private n = 48) {
    this.floor = new Float32Array(n);
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .95 }), n); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.visible = false;
    this.pos = Array.from({ length: n }, () => V()); this.vel = Array.from({ length: n }, () => V()); this.spin = new Float32Array(n); this.size = new Float32Array(n); this.life = new Float32Array(n);
    for (let i = 0; i < n; i++) this.mesh.setColorAt(i, this.c.set('#c99a5b'));
  }
  /** `ground`: the height they fall back to. The callers point a little above what the wheels stand on. */
  kick(at: THREE.Vector3, dir: THREE.Vector3, count: number, colors = ['#c99a5b', '#e6cf9c', '#8a5a2c'], ground = at.y - .4) {
    for (let k = 0; k < count; k++) {
      const i = this.next = (this.next + 1) % this.n, r = Math.random; this.pos[i].copy(at); this.pos[i].x += r() - .5; this.pos[i].z += r() - .5;
      this.vel[i].set((r() - .5) * 7, 3 + r() * 6, (r() - .5) * 7).add(dir); this.size[i] = .018 + r() ** 2 * .06; this.life[i] = 2.2 + r(); this.floor[i] = ground; this.spin[i] = 0; this.mesh.setColorAt(i, this.c.set(colors[Math.floor(r() * colors.length)]));
    }
    this.live = 3.4; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  tick(dt: number) {
    this.live -= dt; this.mesh.visible = this.live > 0; if (!this.mesh.visible) return;
    for (let i = 0; i < this.n; i++) {
      const p = this.pos[i], v = this.vel[i], l = this.life[i] = Math.max(0, this.life[i] - dt), y = this.floor[i] + this.size[i] * .7;
      if (l > 0) {
        v.y -= GRAVITY * dt; p.addScaledVector(v, dt);
        if (p.y < y) { p.y = y; if (v.y < -1.2) { v.y *= -.35; v.x *= .6; v.z *= .6; } else { v.y = 0; const rub = Math.exp(-7 * dt); v.x *= rub; v.z *= rub; } } // the last bounce is too small to see: it lies down and rolls out
        this.spin[i] += (Math.abs(v.x) + Math.abs(v.z)) * dt * 2;
      }
      this.o.position.copy(p); this.o.rotation.set(this.spin[i] * 2 + i, i, this.spin[i]); this.o.scale.set(1.3, .7, 1).multiplyScalar(this.size[i] * Math.min(1, l * 3)); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Jagged, hard-cut burst outline around the middle of a w by h card. */
function burst(c: CanvasRenderingContext2D, w: number, h: number, k: number, seed: number) {
  c.beginPath();
  for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2 + .12, r = (i % 2 ? .66 : .86 + ((i * seed * 37) % 11) / 78) * k; c.lineTo(w / 2 + Math.cos(a) * w / 2 * r, h / 2 + Math.sin(a) * h / 2 * r); }
  c.closePath();
}
const WORDS: [string, string, string][] = [['ゴン！', '#ffd21f', '#ef2b3d'], ['CLACK!', '#fffdf5', '#ff2f8e'], ['ズン！', '#fffdf5', '#1f7bf2'], ['BONK!', '#ffd21f', '#6a2bb8'], ['CRUNCH!', '#fffdf5', '#ff7a1a']];

/** Drawn once, for all races. */ const cards: THREE.Texture[] = [];
/** The comic moment: a cut-paper burst with a sound word that snaps in at the point of impact. */
export class ComicHit {
  group = new THREE.Group(); private cards: { m: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; ring: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; t: number; at: THREE.Vector3; from?: THREE.Vector3; tilt: number; size: number; side: number }[] = []; private word = 0; private slot = 0; private wait = 0; private p = V(); private q = V();
  constructor() {
    const quad = new THREE.PlaneGeometry(2, 1.4), square = new THREE.PlaneGeometry(2, 2);
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(quad, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false })), ring = new THREE.Mesh(square, new THREE.ShaderMaterial({
        transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 u; uniform float k; void main(){ vec2 g = mat2(.7071, -.7071, .7071, .7071) * u * 13.; float d = length(fract(g) - .5), r = length(u), b = smoothstep(.34, 0., abs(r - .25 - k * .7)) * (1. - k * .7);
          if (d > b * .62) discard; gl_FragColor = vec4(1., .99, .96, 1.); }`,
      }));
      m.renderOrder = 901; ring.renderOrder = 900; m.visible = ring.visible = false; m.frustumCulled = ring.frustumCulled = false; this.group.add(ring, m); this.cards.push({ m, ring, t: 9, at: V(), tilt: 0, size: 1, side: 1 });
    }
  }
  /** Draws the word cards ahead of time so the first crash does not hitch. Call once the fonts are ready. */
  warm() { WORDS.forEach((_, i) => this.art(i)); for (const s of this.cards) s.m.material.map = this.art(0); return this; }
  get pictures(): readonly THREE.Texture[] { return cards; }
  private art(i: number) {
    const [word, fill, back] = WORDS[i];
    return cards[i] ??= canvasTexture(512, 360, c => {
      c.lineJoin = 'miter'; c.save(); c.translate(9, 10); burst(c, 512, 360, .95, i + 3); c.fillStyle = INK; c.fill(); c.restore();
      burst(c, 512, 360, .95, i + 3); c.fillStyle = INK; c.fill(); burst(c, 512, 360, .87, i + 3); c.fillStyle = '#fffdf5'; c.fill(); burst(c, 512, 360, .77, i + 3); c.fillStyle = back; c.fill();
      lettering(c, word, 256, 184, word.length > 6 ? 82 : word.length > 4 ? 96 : 108, fill, 20);
    });
  }
  /** power 0..1 sets the size. Pass the car's live position as follow to keep the card beside it. Calls closer together than 1.3 s are ignored. */
  hit(at: THREE.Vector3, power = 1, follow?: THREE.Vector3) {
    if (this.wait > 0) return false; this.wait = 1.3;
    const s = this.cards[this.slot = 1 - this.slot], i = this.word = (this.word + 1 + Math.floor(Math.random() * (WORDS.length - 1))) % WORDS.length;
    s.m.material.map = this.art(i); s.m.material.needsUpdate = true; s.t = 0; s.at.copy(at); s.from = follow; if (follow) s.at.sub(follow); s.tilt = (Math.random() - .5) * .4; s.size = .065 + power * .045; s.side = Math.random() < .5 ? -1 : 1; return true;
  }
  tick(dt: number, camera: THREE.PerspectiveCamera) {
    this.wait -= dt;
    for (const s of this.cards) {
      s.t += dt; s.m.visible = s.t < .35; s.ring.visible = s.t < .22; if (!s.m.visible) continue;
      // Stepped like drawings on twos, and sized against the view so it reads the same near or far.
      const at = this.p.copy(s.at); if (s.from) at.add(s.from);
      const f = Math.floor(s.t * 24), d = Math.max(3, camera.position.distanceTo(at)) * Math.tan(camera.fov * Math.PI / 360) * 2 * Math.min(1, camera.aspect), k = [.7, 1.22, 1.06, 1, 1, 1, .97, .9, .8][Math.min(f, 8)] * s.size * d;
      s.m.position.copy(at).addScaledVector(camera.up, d * .15).addScaledVector(this.q.set(1, 0, 0).applyQuaternion(camera.quaternion), s.side * d * .17); s.m.quaternion.copy(camera.quaternion); s.m.rotateZ(s.tilt + (f % 2 ? .035 : 0)); s.m.scale.setScalar(k);
      s.ring.position.copy(at); s.ring.quaternion.copy(camera.quaternion); s.ring.scale.setScalar(s.size * d * (1.15 + s.t * 2)); s.ring.material.uniforms.k.value = s.t / .22;
    }
  }
}

/** Small cut-paper slashes off the back wheels once a drift is properly held. */
export class DriftStreak {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private frame = -1; private held = 0;
  constructor() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 9), 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffd21f', side: THREE.DoubleSide, toneMapped: false })); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  /** drift is the signed Racer.drifting value; the mesh sits in the car's own space. */
  tick(dt: number, now: number, drift: number, pos: THREE.Vector3, quat: THREE.Quaternion) {
    this.held = drift ? this.held + dt : 0; this.mesh.visible = this.held > .35; if (!this.mesh.visible) return;
    this.mesh.position.copy(pos); this.mesh.quaternion.copy(quat); this.mesh.material.color.set(this.held > .9 ? '#ff2f8e' : '#ffd21f');
    const f = Math.floor(now * 14); if (f === this.frame) return; this.frame = f;
    const p = this.mesh.geometry.attributes.position as THREE.BufferAttribute, side = Math.sign(drift);
    for (let i = 0; i < 10; i++) {
      const s = i % 2 ? 1 : -1, r = (n: number) => Math.abs(Math.sin((f * 7 + i * 13 + n * 5) * 12.9898) * 43758.5) % 1, on = r(1) > .35 ? 1 : 0, x = s * (.75 + r(2) * .45), y = .12 + r(3) * .5, z = 1.05 + r(4) * .5, len = (.6 + r(5) * 1.2) * on, w = (.05 + r(6) * .07) * on;
      p.setXYZ(i * 3, x, y - w, z); p.setXYZ(i * 3 + 1, x, y + w, z + .1); p.setXYZ(i * 3 + 2, x - side * len * .45, y + len * .16, z + len);
    }
    p.needsUpdate = true;
  }
}
