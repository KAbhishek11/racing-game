import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { type Room, sunAt } from '../rooms';
import { type Ground, type Light, blot, comb, ground, lightOf, material, shapeOf } from './fur';
import type { CatMood, Nap } from './types';

const { clamp, degToRad: rad } = THREE.MathUtils;
/** For tests: ?cat=wake, tail or ear makes her do that at once and again and again, ?cat=awake keeps her awake, ?cat=off leaves her out. */
export const ASKED = import.meta.env.DEV && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cat') ?? '' : '';

// ---------------------------------------------------------------- what she does, and when
/** Follows a goal without ever jumping: it speeds up and slows down gently. `time`: about a third of what a whole move takes. */
export class Ease {
  v = 0; constructor(public x = 0) {}
  to(goal: number, time: number, dt: number, top = Infinity) {
    const w = 2 / time, e = w * dt, k = 1 / (1 + e + .48 * e * e + .235 * e ** 3), d = clamp(this.x - goal, -top * time, top * time), s = (this.v + w * d) * dt;
    this.v = (this.v - w * s) * k; this.x = this.x - d + (d + s) * k; return this.x;
  }
}
/** Seconds. */
export const TIMES = { breath: 3.5, small: [9, 20], first: 12, wake: [35, 70], look: [3, 5], rest: 15, tail: 1.8, ear: .5, rise: 1.7 } as const;
/** How far her lids open when she wakes: drowsy, as only half of her is up. At 1 she stares. */
export const DROWSY = .8;
/** Her habits, with no body: tested in test/cat.test.ts. */
export class Habits {
  /** 0 breathed out, 1 breathed in. */ breath = 0; /** 0 shut, 1 wide open. */ private lid = new Ease(); /** 0 chin on her paws, 1 head up. */ private neck = new Ease();
  /** The small thing she is doing in her sleep, how far through it she is, and how strongly. */ small?: 'tail' | 'ear'; part = 0; force = 1;
  private t = 0; private wind: number; private slow = 1; private nextSmall: number; private nextWake: number; private pace = 1; private woke = -1; private quick = false; private until = 0; private blink = 0; private hang = 0; private stirred = -99; private still = false;
  constructor(private dice: () => number = Math.random, private asked = '') { this.wind = dice(); this.nextSmall = /tail|ear/.test(asked) ? .3 : this.pick(TIMES.small) * .6; this.nextWake = /wake/.test(asked) ? .3 : TIMES.first + dice() * 1.5; }
  private pick([a, b]: readonly [number, number]) { return a + (b - a) * this.dice(); }
  get lids() { return clamp(this.lid.x, 0, 1); } get up() { return clamp(this.neck.x, 0, 1); }
  get mood(): CatMood { return this.woke >= 0 ? 'wake' : this.small ?? 'sleep'; }
  /** Whether she means to look at something now. */ get looking() { return this.woke >= 0 && this.t < this.until; }
  tick(dt: number, still = false) {
    this.t += dt; this.still = still; const t = this.t; this.wind += dt / TIMES.breath * this.slow; if (this.wind >= 1) { this.wind %= 1; this.slow = .94 + .12 * this.dice(); }
    const w = this.wind; this.breath = w < .42 ? .5 - .5 * Math.cos(w / .42 * Math.PI) : .5 + .5 * Math.cos(Math.min(1, (w - .42) / .5) * Math.PI); // in, slower out, and a little pause
    if (still) { this.small = undefined; if (this.woke >= 0) this.until = Math.min(this.until, t); this.nextWake = Math.max(this.nextWake, t + 5); this.nextSmall = Math.max(this.nextSmall, t + 3); }
    if (this.small) { this.part += dt / TIMES[this.small] * this.pace; if (this.part >= 1) this.small = undefined; }
    else if (this.woke < 0 && t >= this.nextWake) this.wake(false);
    else if (this.woke < 0 && t >= this.nextSmall) { this.small = this.asked === 'ear' || this.asked !== 'tail' && this.dice() < .4 ? 'ear' : 'tail'; this.part = 0; this.pace = .86 + .26 * this.dice(); this.force = .65 + .35 * this.dice(); this.nextSmall = t + (/tail|ear/.test(this.asked) ? 2.6 : this.pick(TIMES.small)); }
    const s = t - this.woke, on = this.looking, blinking = Math.abs(t - this.blink) < .3, opening = t > this.blink && t < this.blink + 1.3, a = .55 + this.hang * .4, b = a + .5 + this.hang * .35;
    // Her lids come up a crack, sink again, and then rise in two goes; awake they are never quite still.
    const rise = this.quick ? 1 : s < a ? .34 : s < b ? .12 : s < b + .6 ? .66 : 1, sway = s > 2 ? .93 + .07 * Math.sin(s * 1.9 + this.hang * 6) : 1;
    this.lid.to(DROWSY * (on ? blinking ? 0 : rise * sway : this.woke >= 0 && t < this.until + .5 ? .5 : 0), on ? blinking ? .17 : this.quick && s < 1 ? .13 : opening ? .26 : .24 : .36, dt);
    this.neck.to(on && s > (this.quick ? .3 : .6) ? 1 : 0, on ? .44 : .62, dt);
    if (this.woke >= 0 && !on && t > this.until + .5 && this.lid.x < .004 && this.neck.x < .004) { this.woke = -1; this.nextSmall = Math.max(this.nextSmall, t + 3 + 3 * this.dice()); }
  }
  private wake(quick: boolean) {
    const t = this.woke = this.t, look = this.pick(TIMES.look); this.quick = quick; this.hang = this.dice(); this.until = this.asked === 'awake' ? Infinity : t + TIMES.rise + look; this.blink = t + TIMES.rise + look * (.55 + .2 * this.dice());
    this.nextWake = this.asked === 'wake' ? t + 11 : t + this.pick(TIMES.wake);
  }
  /** Opens her eyes, unless that happened a moment ago, she is looking already, or less movement is asked for. */
  stir() { if (this.still || this.t - this.stirred < TIMES.rest || this.looking) return false; this.stirred = this.t; this.wake(true); return true; }
}
/** How far she can turn her head, in degrees from straight ahead. */
export const NECK = { side: 50, up: 25 };
/** Turns towards a point in her own space, `at` seen from `eye`, as far as a neck allows. `was`: where she looked before; something passing behind her does not make her whip round. */
export function gaze(eye: THREE.Vector3, at: THREE.Vector3, was = 0): [side: number, up: number] {
  const x = at.x - eye.x, y = at.y - eye.y, z = at.z - eye.z; let side = Math.atan2(x, z); if (Math.abs(side) > 2.2 && was) side = Math.abs(side) * Math.sign(was);
  return [clamp(side, -rad(NECK.side), rad(NECK.side)), clamp(Math.atan2(y, Math.hypot(x, z)), -rad(NECK.up), rad(NECK.up))];
}

// ---------------------------------------------------------------- her body, loaded once
interface File3D { scene: THREE.Group; animations: THREE.AnimationClip[] }
interface Kit { scene: THREE.Group; clips: Record<string, THREE.AnimationClip>; dense: number; blot: THREE.Texture; middle: THREE.Vector3; half: THREE.Vector3; shells: THREE.InstancedBufferGeometry[] }
/** `load` is replaced in tests; `warm` is set by main.ts and has the graphics card ready before she is shown. */
export const source = { load: (): Promise<File3D> => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${import.meta.env.BASE_URL}cat/cat.glb`), warm: undefined as ((o: THREE.Object3D) => Promise<unknown>) | undefined };
let kit: Promise<Kit> | undefined, ready: Kit | undefined, users = 0;
/** Forgets the file, for tests. */
export const forget = () => { kit = ready = undefined; };
const partOf = (m: THREE.Mesh) => { const n = `${m.name} ${(m.material as THREE.Material).name}`; return /whisk/i.test(n) ? 'whiskers' : /eye/i.test(n) ? 'eyes' : 'skin'; };
const fetchKit = () => kit ??= source.load().then(f => ready = prepare(f)).catch(e => { kit = undefined; throw e; });
/** Fetches her in good time, so that she is there from the start. */
export const early = () => { if (ASKED !== 'off') void fetchKit().catch(() => {}); };
function prepare({ scene, animations }: File3D): Kit {
  scene.updateMatrixWorld(true); let coat: THREE.SkinnedMesh | undefined; scene.traverse(o => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh && partOf(m) === 'skin') coat = m; }); if (!coat) throw new Error('cat.glb has no skinned mesh for her coat');
  const shape = shapeOf(coat), dense = comb(coat, shape), size = shape.box.getSize(new THREE.Vector3());
  return { scene, clips: Object.fromEntries(animations.map(a => [a.name.split('|').pop()!.replace(/[._]\d+$/, ''), a])), dense, blot: blot(shape, coat.geometry.index!), middle: shape.box.getCenter(new THREE.Vector3()), half: size.multiplyScalar(.5).addScalar(.02), shells: [] };
}
/** The skin once for each shell of fur, in one go. */
function shells(k: Kit, coat: THREE.SkinnedMesh, n: number) {
  if (k.shells[n]) return k.shells[n]; const g = coat.geometry, s = new THREE.InstancedBufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) s.setAttribute(name, a);
  s.setIndex(g.index); s.morphAttributes = g.morphAttributes; s.morphTargetsRelative = g.morphTargetsRelative; s.instanceCount = n; return k.shells[n] = s;
}
/** Off the graphics card; it all goes up again if she is needed later. */
function release() { if (users || !ready) return; ready.blot.dispose(); for (const s of ready.shells) s?.dispose(); ready.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.MeshStandardMaterial).map?.dispose(); } }); }

// ---------------------------------------------------------------- the calico
interface Joint { o: THREE.Object3D; q: THREE.Quaternion; p: THREE.Vector3; wake: Curve[]; tail: Curve[]; ear: Curve[] }
interface Curve { kind: string; run: THREE.Interpolant; first: number[] }
const Q = new THREE.Quaternion(), R = new THREE.Quaternion(), P = new THREE.Vector3(), E = new THREE.Vector3(), T = new THREE.Euler(0, 0, 0, 'YXZ'), M = new THREE.Matrix4(), B = new THREE.Sphere(), X = new THREE.Vector3(), RAY = new THREE.Ray();
/** Shells of fur by quality. */
const SHELLS = [3, 8, 16];

/** The calico, asleep somewhere in a room. She turns up when her file is here; without it she is simply not there. */
export class Cat {
  root = new THREE.Group(); habits = new Habits(Math.random, ASKED); private body?: THREE.Object3D; private joints: Joint[] = []; private skin?: THREE.SkinnedMesh; private morphs: { lids?: number; breathe?: number } = {}; private skeletons = new Set<THREE.Skeleton>();
  private made: THREE.Material[] = []; private look: Light; private floor?: Ground; private kit?: Kit; private gone = false; private shown = 0; private seen = 0; private lit = false; /** Her outline, drawn into the depth only: while she fades in, no part of her shows through another. */ private veil?: THREE.SkinnedMesh; private asks = 0; private lap = -1; private way?: THREE.Vector3[]; private early = P;
  private side = new Ease(); private lift = new Ease(); private glance = [new Ease(), new Ease()];
  get mood() { return this.habits.mood; }
  constructor(private room: Room, public nap: Nap, /** Quality, 0 to 2. */ private tier: number) {
    users++; this.root.name = 'cat'; this.look = lightOf(room); this.place(nap); if (ASKED === 'off') return; const born = performance.now();
    fetchKit().then(async k => {
      if (this.gone) return; const body = this.build(k); this.kit = k; await Promise.all([this.shade(), source.warm?.(body)]).catch(() => {}); if (this.gone) return;
      this.body = body; this.root.add(body); if (performance.now() - born < 300) this.shown = 1; // she fades in only if she comes late
    }).catch(e => { if (!this.gone) console.warn('No cat:', e?.message ?? e); });
  }
  private build(k: Kit) {
    const body = clone(k.scene) as THREE.Group, n = SHELLS[this.tier] ?? 16, more: [THREE.SkinnedMesh, THREE.SkinnedMesh][] = []; body.updateMatrixWorld(true);
    body.traverse(o => {
      const m = o as THREE.SkinnedMesh; if (!m.isMesh) return; const part = partOf(m), src = m.material as THREE.MeshStandardMaterial; m.material = this.own(material(part, src, this.look, n, k.dense)); m.renderOrder = -2; m.castShadow = m.receiveShadow = false;
      m.raycast = () => {}; if (!m.isSkinnedMesh) return; m.boundingSphere = new THREE.Sphere(k.middle, k.half.length() + .25).applyMatrix4(M.copy(m.matrixWorld).invert()); for (const s of this.skeletons) if (s.bones.length === m.skeleton.bones.length && s.bones.every((b, i) => b === m.skeleton.bones[i] && s.boneInverses[i].equals(m.skeleton.boneInverses[i]))) m.skeleton = s; // one set of bones to work out for all her parts
      this.skeletons.add(m.skeleton); if (part !== 'skin') return;
      this.skin = m; const d = m.morphTargetDictionary ?? {}; this.morphs = { lids: d.lids, breathe: d.breathe };
      const fur = new THREE.SkinnedMesh(shells(k, m, n), this.own(material('fur', src, this.look, n, k.dense))); fur.bind(m.skeleton, m.bindMatrix); fur.morphTargetInfluences = m.morphTargetInfluences; fur.morphTargetDictionary = m.morphTargetDictionary; fur.renderOrder = -1; fur.boundingSphere = m.boundingSphere; fur.raycast = () => {}; more.push([m, fur]);
      const mask = this.own(material(part, src, this.look, n, k.dense)), veil = this.veil = new THREE.SkinnedMesh(m.geometry, mask); mask.colorWrite = false; veil.bind(m.skeleton, m.bindMatrix); veil.morphTargetInfluences = m.morphTargetInfluences; veil.morphTargetDictionary = m.morphTargetDictionary; veil.renderOrder = -2.5; veil.boundingSphere = m.boundingSphere; veil.raycast = () => {}; more.push([m, veil]);
    });
    for (const [m, fur] of more) m.add(fur); // same place, same bones
    const clip = (name: string, node: string): Curve[] => (k.clips[name]?.tracks ?? []).filter(t => t.name.startsWith(node + '.') && /quaternion|position$/.test(t.name)).map(t => { const run = (t as THREE.KeyframeTrack & { createInterpolant(): THREE.Interpolant }).createInterpolant(); return { kind: t.name.split('.').pop()!, run, first: Array.from(run.evaluate(0) as ArrayLike<number>) }; });
    this.joints = []; body.traverse(o => { if (!(o as THREE.Bone).isBone) return; const j = { o, q: o.quaternion.clone(), p: o.position.clone(), wake: clip('wake', o.name), tail: clip('tail', o.name), ear: clip('ear', o.name) }; if (j.wake.length || j.tail.length || j.ear.length || /^(neck|head|eye_[lr])$/.test(o.name)) this.joints.push(j); });
    return body;
  }
  private own<T extends THREE.Material>(m: T) { this.made.push(m); return m; }
  /** Works out the light where she lies, and lays her shadow on what is under her. */
  private async shade() {
    const ask = ++this.asks, { room, nap, look, root } = this; this.floor?.dispose(); this.floor = undefined; if (!this.kit) return;
    root.updateMatrixWorld(true); look.uInv.value.copy(root.matrixWorld).invert(); look.uSize.value = nap.size; look.uBlot.value = this.kit.blot; look.uGain.value = nap.light ?? 1;
    const at = (x: number) => nap.sun ?? sunAt(P.set(x, .22, 0).applyMatrix4(root.matrixWorld), room.sun, room.windows, room.world); look.uLit.value.set(at(-.38), at(0), at(.38));
    const f = this.floor = ground(room, root, look); if (f.shadow.length) this.root.add(...f.shadow); const l = await f.light; if (ask !== this.asks || this.gone) return; if (l) look.uHere.value.copy(l.here); else look.uHere.value.set(-1, 0, 0); this.lit = true;
  }
  /** Moves her. Also used while looking for a good place. */
  place(n: Nap) {
    this.nap = n; this.root.position.set(...n.at); this.root.rotation.set(rad(n.lean?.[0] ?? 0), rad(n.ry), rad(n.lean?.[1] ?? 0), 'YXZ'); this.root.scale.setScalar(n.size); void this.shade();
  }
  /** `watch`: what she looks at if she wakes. `still`: the player asked for less movement. */
  tick(dt: number, watch: THREE.Vector3, still = false) {
    const h = this.habits; h.tick(dt, still); if (!this.body || !this.kit) return;
    if (this.shown < 1 && this.lit) { const now = performance.now(); this.shown = Math.min(1, this.shown + Math.max(dt, this.seen ? (now - this.seen) / 1000 : 0) / .4); this.seen = now; } // by the clock: a slow device must not show her half there for long
    this.look.uShow.value = this.shown; if (this.veil) this.veil.visible = this.shown < 1;
    const f = this.skin?.morphTargetInfluences; if (f) { if (this.morphs.lids !== undefined) f[this.morphs.lids] = h.lids; if (this.morphs.breathe !== undefined) f[this.morphs.breathe] = h.breath; }
    let head: THREE.Object3D | undefined;
    for (const j of this.joints) {
      j.o.quaternion.copy(j.q); j.o.position.copy(j.p); if (j.o.name === 'head') head = j.o;
      if (h.up > 0) for (const c of j.wake) { const v = c.run.evaluate(h.up * this.kit.clips.wake.duration) as ArrayLike<number> as number[]; if (c.kind === 'position') j.o.position.fromArray(v); else j.o.quaternion.fromArray(v); }
      if (h.small) for (const c of j[h.small]) { // added to whatever pose she is in
        const v = c.run.evaluate(h.part * this.kit.clips[h.small].duration) as ArrayLike<number> as number[]; if (c.kind === 'position') j.o.position.addScaledVector(P.fromArray(v).sub(X.fromArray(c.first)), h.force); else j.o.quaternion.multiply(Q.identity().slerp(R.fromArray(c.first).invert().multiply(P4.fromArray(v)), h.force));
      }
    }
    if (h.up <= 0 && !h.looking) { this.side.x = this.side.v = this.lift.x = this.lift.v = 0; return; }
    if (!head) return; this.root.updateWorldMatrix(true, true); M.copy(this.root.matrixWorld).invert(); E.setFromMatrixPosition(head.matrixWorld).applyMatrix4(M); const [side, lift] = gaze(E, P.copy(watch).applyMatrix4(M), this.side.x);
    this.side.to(h.looking ? side : 0, .34, dt, 1.9); this.lift.to(h.looking ? lift : 0, .34, dt, 1.4); this.glance[0].to(clamp(side - this.side.x * h.up, -.3, .3) * h.lids, .09, dt); this.glance[1].to(clamp(lift - this.lift.x * h.up, -.2, .2) * h.lids, .09, dt);
    for (const j of this.joints) { const k = j.o.name === 'neck' ? .4 : j.o.name === 'head' ? .6 : 0; if (k) this.turn(j.o, this.side.x * h.up * k, this.lift.x * h.up * k); else if (j.o.name.startsWith('eye_')) this.turn(j.o, this.glance[0].x, this.glance[1].x); }
  }
  /** Turns a bone in her own space: to her left and right, then up. */
  private turn(o: THREE.Object3D, side: number, up: number) {
    Q.identity(); for (let p = o.parent; p && p !== this.root; p = p.parent) Q.premultiply(p.quaternion); T.set(-up, side, 0); R.copy(Q).invert().multiply(P4.setFromEuler(T)).multiply(Q); o.quaternion.premultiply(R);
  }
  /** Someone touched her, or a race went by close: she may open her eyes. */
  stir() { return !!this.body && this.habits.stir(); }
  /** The player goes by in a race. Once in each lap she looks up, soon enough to be awake as it passes: `way` holds points along the lap, evenly spaced, and she hears it coming a little before the one nearest to her. */
  pass(at: THREE.Vector3, lap: number, way = NOWHERE) {
    if (lap === this.lap) return; const p = this.root.position;
    if (way !== this.way) { this.way = way; let i = 0; way.forEach((q, j) => { if (q.distanceToSquared(p) < way[i].distanceToSquared(p)) i = j; }); this.early = way.length ? way[(i - Math.round(way.length * LEAD) + way.length) % way.length] : p; }
    if (at.distanceToSquared(this.early) > (way.length ? EARLY : this.nap.size * 2) ** 2) return; this.lap = lap; this.stir();
  }
  /** Whether a ray from the lens meets her. */
  hit(ray: THREE.Raycaster) { return this.reach(ray) < Infinity; }
  /** How far along the ray she is. Her curled body is close to an egg, which is much quicker to try than her skin. */
  reach(ray: THREE.Raycaster) {
    if (!this.body || !this.kit || this.shown < .5) return Infinity; const { middle, half } = this.kit; RAY.copy(ray.ray).applyMatrix4(M.copy(this.root.matrixWorld).invert()); RAY.origin.sub(middle).divide(half); RAY.direction.divide(half).normalize(); B.set(X.set(0, 0, 0), 1);
    return RAY.intersectSphere(B, P) ? P.multiply(half).add(middle).applyMatrix4(this.root.matrixWorld).distanceTo(ray.ray.origin) : Infinity;
  }
  dispose() {
    if (this.gone) return; this.gone = true; users--; this.root.removeFromParent(); this.floor?.dispose(); for (const m of this.made) m.dispose(); for (const s of this.skeletons) s.dispose(); this.body = undefined; setTimeout(release, 4000);
  }
}
const P4 = new THREE.Quaternion(), NOWHERE: THREE.Vector3[] = [];
/** How long before she is passed she hears someone coming, as a share of the lap (about 1.7 s), and how near to that spot they have to come. */
const LEAD = .08, EARLY = 42;
