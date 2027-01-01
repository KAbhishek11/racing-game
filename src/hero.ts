import * as THREE from 'three';
import { Ground, drape, shadowSheet, shadowWidth } from './ground';
import { Cat } from './cat/cat';
import { HOME } from './cat/home';
import type { HomeNap } from './cat/types';
import { type Frame, V, clamp, damp, lerp, newFrame } from './path';
import type { World } from './racers';
import { RACES } from './races';
import { type Look, type Slot, fetchLook, lookOf, ready } from './custom';
import { mountOf } from './custom/mounts';
import { Dust, type Room, air, contactShadow, sunAt } from './rooms';
import { type Kind, type Spec, flies, starters, vehiclesFor } from './specs';
import { calm } from './ui/dom';
import { Model, ahead, here } from './vehicles';

/** One vehicle in the picture: how far ahead of the star along the lap, how far to the side, and for planes how much higher and how far it leans. */
type Extra = [ahead: number, side: number, up?: number, lean?: number, /** Which vehicle, counted from the star. */ who?: number];
/** A photograph of a race. Angles in degrees, lengths in the units of the room, where a car is 4 long. */
export interface Shot {
  /** Where on the lap, 0 to 1, and where on an upright page if the lens, further off there, would stand in something. */ s: number; tallS?: number; /** From how far back a car drives up, where something stands or rolls on the road behind it. */ run?: number; /** Star of the picture, as its place in the garage. */ who: number; side?: number; turn?: number; lean?: number;
  /** Camera, seen from the star: 0 is straight ahead of it, 90 its right side. */ az: number; el: number; d: number; fov: number;
  /** Where the star stands on a wide page, and on an upright one. */ at: [number, number]; tall?: [number, number]; far?: number;
  /** The narrowest page, as width over height, on which the widest vehicle still has room to turn. Narrower ones get a wider lens. */ fit?: number; /** Where the star stands on a phone on its side. */ flat?: [number, number]; /** How much of the sun reaches the vehicle. */ sun?: number;
  rest: Extra[]; /** Distances where things begin to blur and are fully soft. */ focus: [number, number]; light?: number; /** Strength of the photographer's own lamps. */ key?: number;
}
const CAR = { az: -37, el: 6, d: 5.9, fov: 34, at: [.69, .64], tall: [.5, .6], far: 2.1, rest: [[-7, 2.2, 0, 0, 1]], focus: [18, 200], key: 2 } satisfies Partial<Shot>;
const FLY = { az: -38, el: 2, d: 8.6, fov: 36, at: [.75, .56], tall: [.5, .52], far: 1.47, lean: 14, rest: [[-13, 4, 2.5, 20, 1]], focus: [20, 260], key: 2 } satisfies Partial<Shot>;
/** One picture for each race, found by walking round the lap with the camera. */
export const SHOTS: Record<string, Shot> = {
  dining: { ...CAR, s: .22796, tallS: .22186, run: 3.5, side: 1.5, who: 3, d: 6.1, rest: [[-10.5, 2.2, 0, 0, 1]] },
  living: { ...FLY, s: .2476, who: 3, az: 38, rest: [], key: 3 },
  bedroom: { ...FLY, s: .5153, who: 2, az: 38 },
  kitchen: { ...CAR, s: .745, who: 1, az: -32, rest: [[-5, 4.7, 0, 0, 1]] },
  garage: { ...CAR, s: .3374, run: 5, who: 0, az: 37, key: 1.4, sun: .25 },
  tower: { ...FLY, s: .6119, who: 0, side: -11, az: 53.4, el: 18.6 },
  sewing: { ...CAR, s: .0264, who: 2 },
  attic: { ...FLY, s: .3631, who: 0, az: 38 },
  stairs: { ...FLY, s: .1780, who: 2, az: 38, rest: [] },
  garden: { ...FLY, s: .7937, who: 1, side: 17.5 },
  pool: { ...CAR, s: .9545, run: 2.5, side: -2, who: 3, rest: [] },
  balcony: { ...FLY, s: .4926, who: 2, side: 5.5, az: 38 },
  games: { ...FLY, s: .5391, who: 2, side: -13, az: 56.5 },
  final: { ...CAR, s: .9303, who: 0, az: 37 },
  counter: { ...CAR, s: .9472, who: 0, az: 37 },
  freezer: { ...CAR, s: .8442, tallS: .8575, who: 0, az: 30, el: 13, far: 1.6 },
  cab: { ...CAR, s: .879, tallS: .8663, who: 3, az: -44, el: 5 },
  rooftops: { ...FLY, s: .2294, who: 0, az: 28, el: -4 },
  airmail: { ...FLY, s: .1472, who: 0, az: 14, el: 4, focus: [60, 900] },
  lighthouse: { ...FLY, s: .5631, who: 0, side: 5.5, az: 15.5, el: 8, rest: [[-12, -5, -5, 14, 1]] },
  /** The second half of The Big One. */ final_air: { ...FLY, s: .2674, who: 0 },
};
/** The opening (ui/opening.ts), measured from home's picture: how far round the star the lens waits for the first press, how far round it starts, both in degrees, and how high it goes. Found with tools as the shots were: on these ways nothing stands between lens and star, or near the lens. */
const WAYS: Record<string, [wait: number, from: number, el: number]> = {
  dining: [56, 100, 15], living: [-28, -88, 6], bedroom: [-32, -88, 3], garage: [16, 80, 6], kitchen: [18, 84, 5], sewing: [58, 104, 4], attic: [-36, -80, 4], stairs: [40, 88, 4], tower: [-36, -76, 9], garden: [46, 100, 6], pool: [-46, -96, 5], balcony: [48, 100, 4], games: [-36, -90, 4], final: [30, 82, 10],
  counter: [36, 84, 6],
  freezer: [36, 84, 16],
  cab: [30, 80, 6],
  rooftops: [36, 84, 6],
  airmail: [-34, -88, 4],
  lighthouse: [36, 84, 6],
};
/** Seconds the lens takes to come in, and to go on to home's picture. */
const COME = 2.8, GO = .85;
const RAD = Math.PI / 180;
/** From where the workshop looks at each place on a vehicle: how far round from its nose, on whichever side is nearer, and how high. */
const BENCH: Record<Slot, [az: number, el: number]> = { body: [38, 9], trim: [52, 9], top: [34, 17], tail: [142, 13], wheels: [66, 5], side: [80, 7], deck: [142, 32] };
/** Where a kind asks for something else: a load hangs under a helicopter, so that is seen from a little below; what stands on the back of a plane or trails behind it from the side, clear of wings and flames; what a rider wears on the helmet from close by. */
const BENCH_OF: Partial<Record<Kind, Partial<Record<Slot, [az: number, el: number]>>>> = { copter: { top: [52, -9] }, bike: { top: [30, 10] }, plane: { top: [68, 20], tail: [124, 12] } };
const benchOf = (k: Kind, s: Slot) => BENCH_OF[k]?.[s] ?? BENCH[s];
/** Of a rider, close by: how far round the helmet is in the picture, and how far below its crown it ends. */ const HEAD = .8, CHEST = .75; /** Of a plane's length and span, how much has to be in the picture while one looks at its back. */ const SPINE = .86;
/** In the garage every vehicle can be on show. All other pictures were composed with the four starters. */
const shotOf = (race: number, leg = 0) => { const { id } = RACES[race]; return SHOTS[leg ? `${id}_air` : id]; };
const casting = (shot: Shot, list: Spec[]) => [[0, shot.side ?? 0, 0, shot.lean ?? 0, 0] as Extra, ...shot.rest].map((e, i) => ({ e, spec: list[(shot.who + (e[4] ?? i)) % list.length] }));

/** The cover: a slow, living photograph of the race that comes next, taken in the real room. */
export class Hero {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(36, 1, .2, 2400); exposure: number; level: number; focus: [number, number]; shot: Shot;
  private cast: { m: Model; e: Extra; blob?: THREE.Mesh; at: THREE.Vector3; q: THREE.Quaternion }[] = []; private sun: THREE.DirectionalLight; private key = new THREE.DirectionalLight('#fff4e2', 1); private rim = new THREE.DirectionalLight('#ffe2c0', 1); private dust?: Dust; private t = 0; private still = calm();
  private look = new THREE.Vector2(); private to = new THREE.Vector2(); private frame: Frame = newFrame(); private air: boolean; private lit = 0; /** It comes up slowly: the photograph before the living picture has none. */ private wind = 0;
  private aim = (e: PointerEvent) => { if (e.pointerType === 'mouse') this.to.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); };

  /** In the garage one vehicle stands here alone, and turns under the player's finger. */
  private solo: boolean; private turn = 0; private speed = 0; private held = -1; private x = 0; private when = 0; private came = 9; private off = new AbortController();
  /** Where the star stands, whether or not it is here yet. */ private star = { at: V(), q: new THREE.Quaternion() }; private list: Spec[]; private asks = 0; private bare = false;
  /** She is part of the place, so she stays when the vehicles go. */ cat?: Cat; /** Where the mouse is and where a finger came down, to tell a tap on her from a turn of the vehicle. */ private over?: PointerEvent; private down?: PointerEvent; private ray = new THREE.Raycaster(); private nap?: HomeNap; private upright = false;
  /** The way in at the opening: what it does now and for how long. */ private way?: { to: [number, number, number]; step: 'hold' | 'come' | 'home'; t: number; k: number };
  /** In the workshop: the place being changed, the part of the page that is free for the vehicle, how far the lens has gone from the garage's picture to the workshop's (0 to 1), and where it is on the way. */
  private bench?: { slot: Slot; free: HTMLElement | null }; private near = 0; private pane = { x: .5, y: .5, w: .6, h: .5 }; private el = 0; private paneAt = 0; /** Which way the vehicle is turning by itself. */ private turnTo?: number; private az = 0; /** How it stands with its wings level. */ private even = new THREE.Quaternion();
  /** What the vehicle on show wears while that is not what is saved, and the last look asked for. */ private trying?: Look; private looks = 0; /** Half its length or span, its lowest and highest point, parts and all, and how far behind its middle the lens looks: as measured, and as the lens follows. */ private size = [2, 0, 1.5, 0]; private sized = [2, 0, 1.5, 0];
  private world: World; private mat = contactShadow(); private ground?: Ground;

  /** Ids of the vehicles in the picture, to have ready before it is made. Without them the place is shown first and they turn up later. */
  static needs(race: number, who?: number, leg = 0) {
    const r = RACES[race], kind = leg && r.then || r.kind; return who === undefined ? casting(shotOf(race, leg), starters(kind)).map(c => c.spec.id) : [vehiclesFor(kind)[who].id];
  }
  /** `who` is given in the garage: the vehicle on show, for the first or second `leg`. */
  constructor(private room: Room, race: number, shadow: number, dust: number, who?: number, leg = 0, /** On the first page it stands in the middle. */ private home = false, tier = 2) {
    const base = shotOf(race, leg); this.world = leg ? room.next! : room.world; this.air = flies(this.world.kind); this.solo = who !== undefined; this.list = (this.solo ? vehiclesFor : starters)(this.world.kind); this.mat.opacity = .9;
    this.shot = this.solo ? { ...base, who: who!, rest: [], at: [.63, this.air ? .5 : .53], tall: [.5, .43], d: this.air ? 8.6 : 6.2, fit: (home ? { car: .47, bike: .47, plane: .65, copter: .65, paper: .57 } : { car: .53, bike: .53, plane: .78, copter: .78, paper: .65 })[this.world.kind], flat: home ? /* clear of the two rows of names */ [.535, this.air ? .45 : .52] : [.63, .455], sun: base.sun ?? (RACES[race].id === 'stairs' ? .05 : 1), /* coloured glass takes most of it away, and the steps round it are in shade: more turned paper white and made foil glare */ ...home ? { at: [.5, this.air ? .5 : .56], tall: [.5, this.air ? .36 : .355], far: this.air ? 1.65 : 2.4 } satisfies Partial<Shot> : {} } : base; this.focus = this.shot.focus; if (this.solo) this.grab();
    this.scene.environment = room.env; this.scene.add(room.group); air(room, this.scene, this.camera); this.exposure = room.exposure * (this.shot.light ?? 1); this.level = room.level;
    this.sun = new THREE.DirectionalLight(room.sunColor, 0); this.sun.castShadow = shadow > 0; const s = Math.max(1024, shadow); this.sun.shadow.mapSize.set(s, s); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .04; this.sun.shadow.radius = 2.4;
    Object.assign(this.sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 190 }); this.scene.add(this.sun, this.sun.target, this.key, this.key.target, this.rim, this.rim.target);
    this.dust = Dust.in(room, dust); if (this.dust) this.scene.add(this.dust.mesh);
    const nap: HomeNap | undefined = this.nap = HOME[leg ? `${RACES[race].id}_air` : RACES[race].id]; if (nap) { this.upright = innerWidth / innerHeight < .85; this.cat = new Cat(room, this.upright ? { ...nap, ...nap.tall } : nap, tier); this.scene.add(this.cat.root); }
    if (!this.air) { const { s, tallS = s } = this.shot, L = this.world.path.length; this.ground = new Ground(this.world.path, room.solid, [Math.min(s, tallS) * L - 15, Math.max(s, tallS) * L + (this.solo ? 17 : 6)], .2, .16); } // in the garage as far as the lens
    const v = { ...this.nap?.view, ...this.upright ? this.nap?.tall?.view : undefined }; this.az = v.az ?? this.shot.az; this.place(); addEventListener('pointermove', this.aim);
  }
  private grab() {
    const signal = this.off.signal, canvas = document.getElementById('game')!;
    canvas.addEventListener('pointerdown', e => { if (this.held < 0 && !e.button) { this.held = e.pointerId; this.x = e.clientX; this.when = e.timeStamp; this.speed = 0; this.turnTo = undefined; this.down = e; } }, { signal });
    addEventListener('pointermove', e => { if (e.pointerId !== this.held) return; const d = (e.clientX - this.x) / Math.min(innerWidth, 900) * 5.2; this.turn += d; this.speed = this.speed * .6 + d * 1000 / Math.max(4, e.timeStamp - this.when) * .4; this.x = e.clientX; this.when = e.timeStamp; }, { signal });
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') this.over = e; }, { signal }); signal.addEventListener('abort', () => { canvas.style.cursor = ''; });
    addEventListener('pointerup', e => { const d = this.down; if (d && d.pointerId === e.pointerId && Math.hypot(e.clientX - d.clientX, e.clientY - d.clientY) < 9 && this.onCat(e)) this.cat!.stir(); }, { signal });
    for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, e => { if (e.pointerId === this.held) { this.held = -1; this.down = undefined; if (e.timeStamp - this.when > 90) this.speed = 0; } }, { signal }); // held still first, it stays as it was put
  }
  /** Whether this spot of the page is the cat, with no button or vehicle in front of her. */
  private onCat(e: PointerEvent) {
    if (!this.cat || (e.target as HTMLElement).id !== 'game') return false; const { ray, camera } = this; ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); const d = this.cat.reach(ray);
    return d < Infinity && !this.cast.some(c => ray.intersectObject(c.m.root, true).some(h => h.distance < d && h.object.visible));
  }
  /** Another vehicle drives up, as soon as it is here. Until then the present one stays. */
  swap(who: number) {
    if (who === this.shot.who) return; this.trying = undefined; this.looks++; const shot = { ...this.shot, who };
    if (this.cast[0]?.m.id === this.list[who].id) { this.asks++; this.shot = shot; return; } // back to the one that never left
    this.place(shot, true);
  }
  /** Parks everyone. Also used while looking for a good shot. Only the last one asked for counts; `fresh`: it drives up, and those merely passed on the way to it are not loaded. */
  place(shot = this.shot, fresh = false) {
    const ask = ++this.asks, all = casting(shot, this.list).map(c => c.spec), ids = all.map(s => s.id), look = this.dress(all[0]), then = () => { if (ask === this.asks) this.park(fresh); }; this.shot = shot; this.focus = shot.focus; this.pose([0, shot.side ?? 0, 0, shot.lean ?? 0], 0, this.star);
    const on = V(0, 0, -1).applyQuaternion(this.star.q); this.even.setFromAxisAngle(UP, Math.atan2(-on.x, -on.z));
    this.lit = sunAt(this.star.at.clone().add(V(0, .8, 0)), this.room.sun, this.room.windows, this.world);
    if (ids.every(here) && ready(ids[0], look)) then(); else setTimeout(() => { if (ask === this.asks) void Promise.all([ahead(...ids), fetchLook(ids[0], look)]).then(then); }, fresh ? 90 : 0);
  }
  /** What the player's vehicle wears. In the pictures of the races everybody is as they came. */
  private dress(s: Spec): Look { return this.solo ? this.trying ?? lookOf(s) : {}; }
  /** Puts this on the vehicle on show, as soon as it is here; until then it keeps what it has. Only the last one asked for counts. */
  wear(look: Look) {
    this.trying = look; const c = this.cast[0], ask = ++this.looks; if (c?.m.id !== this.list[this.shot.who].id) return; // the one still driving up comes dressed
    void fetchLook(c.m.id, look).then(() => { if (ask === this.looks && this.cast[0] === c) { c.m.wear(look); this.measure(); } });
  }
  /** In the workshop: goes to where this place can be seen, in the middle of `free`, a part of the page. Without a place it goes back to the garage's picture. */
  work(slot?: Slot, free: HTMLElement | null = null) {
    const was = this.bench?.slot; this.bench = slot && { slot, free }; this.paneAt = 0; if (was === slot) return; const round = Math.PI * 2, near = (to: number) => to + Math.round((this.turn - to) / round) * round; this.speed = 0;
    if (!slot) { this.turnTo = near(0); return; } const [az] = benchOf(this.world.kind, slot), [a, b] = [1, -1].map(s => near((s * az - this.az) * RAD)); this.turnTo = Math.abs(a - this.turn) <= Math.abs(b - this.turn) ? a : b;
  }
  /** How big the vehicle is with all it wears. */
  private measure() {
    const { root } = this.cast[0].m, box = new THREE.Box3(), one = new THREE.Box3(), back = new THREE.Matrix4(), m = new THREE.Matrix4(); root.updateWorldMatrix(true, true); back.copy(root.matrixWorld).invert();
    root.traverseVisible(o => { const g = (o as THREE.Mesh).geometry; if (!g) return; if (!g.boundingBox) g.computeBoundingBox(); box.union(one.copy(g.boundingBox!).applyMatrix4(m.multiplyMatrices(back, o.matrixWorld))); });
    if (!box.isEmpty()) this.size = [Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z), box.min.y, box.max.y, 0];
  }
  /** How far along the lap the star stands. */
  private get s() { const { s, tallS = s } = this.shot; return (this.upright ? tallS : s) * this.world.path.length; }
  private pose(e: Extra, i: number, to: { at: THREE.Vector3; q: THREE.Quaternion }) {
    const { shot, world: w } = this, f = w.path.frame(this.s + e[0], this.frame); to.at.copy(f.pos).addScaledVector(f.right, e[1]).addScaledVector(f.up, e[2] ?? 0);
    to.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.right, f.up, f.tan.clone().negate())).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i ? 0 : -(shot.turn ?? 0) * RAD, -(e[3] ?? 0) * RAD, 'YXZ'))); return f;
  }
  private park(fresh: boolean) {
    this.cast.forEach(c => { c.m.dispose(); c.blob?.removeFromParent(); c.blob?.geometry.dispose(); }); if (fresh) { this.turn = this.speed = 0; this.came = this.still ? 9 : 0; }
    this.cast = casting(this.shot, this.list).map(({ e, spec }, i) => {
      const at = V(), q = new THREE.Quaternion(), look = this.dress(spec), m = new Model(spec.id, spec.color, look); m.calm = this.solo; if (Object.keys(look).length) { const ask = this.looks; void fetchLook(spec.id, look).then(() => { if (ask === this.looks) m.wear(look); }); } // in case something of it had gone again
      this.pose(e, i, { at, q }); m.root.position.copy(at); m.root.quaternion.copy(q); this.scene.add(m.root); let blob: THREE.Mesh | undefined;
      if (!this.air) { blob = new THREE.Mesh(shadowSheet(2.7 * shadowWidth(m.feet), 4.4), this.mat); blob.frustumCulled = false; this.scene.add(blob); }
      return { m, e, blob, at, q };
    });
    if (this.bare) this.empty(); if (this.solo) this.measure(); if (this.solo) { const n = this.list.length, at = this.shot.who; void ahead(...[n - 1, 1].map(d => this.list[(at + d) % n].id)); } // the ones beside it are the likeliest next
  }

  /** The opening. `hold` puts the lens at the far end of its way in, `come` brings it to where it waits, drifting, and `home` takes it on to the picture of the first page. */
  open(step: 'hold' | 'come' | 'home') { if (step === 'home' && (!this.way || this.still)) { this.way = undefined; return; } this.way = { to: this.way?.to ?? WAYS[this.room.id] ?? [30, 80, 6], step, t: 0, k: this.way?.k ?? (this.still ? 0 : 1) }; }
  /** How far the lens is off home's picture right now: round, up to which height, how much further, how much wider, how much lower the star stands. */
  private away(dt: number, el: number, tall: boolean) {
    const w = this.way!, [wait, from, high] = w.to; w.t += dt; if (w.step === 'come' && !this.still) w.k = (1 - clamp(w.t / COME, 0, 1)) ** 3;
    const on = w.step === 'home' ? (1 - clamp(w.t / GO, 0, 1) ** 1.5) ** 3 : 1; if (!on) { this.way = undefined; return { az: 0, el, d: 1, fov: 0, y: 0 }; }
    return { az: (lerp(wait, from, w.k) + Math.sin(this.t * .35) * (this.still ? 0 : 3.5) * (1 - w.k)) * on, el: lerp(el, high, on), d: lerp(1, lerp(tall ? 1 : this.air ? 1.05 : 1.36, tall ? 1.1 : 1.6, w.k), on), fov: (tall ? 0 : 10) * on, y: (tall ? .25 : .155) * on };
  }

  /** Sends everyone away, for a photograph of the place alone. */
  empty() { this.bare = true; this.cast.forEach(c => { c.m.root.visible = false; if (c.blob) c.blob.visible = false; }); }

  tick(dt: number, aspect: number) {
    this.t += dt; const t = this.still ? 0 : this.t, { shot, camera: c, star } = this, tall = aspect < .85;
    this.room.tick(t, t); this.wind = this.still || this.bare ? 0 : Math.min(1, this.wind + dt / 2.5); this.room.air(t, this.wind * this.wind * (3 - 2 * this.wind)); this.look.lerp(this.to, damp(3, dt));
    if (this.turnTo !== undefined) { this.turn += (this.turnTo - this.turn) * (this.still ? 1 : damp(5.5, dt)); if (Math.abs(this.turnTo - this.turn) < .002) this.turnTo = undefined; }
    if (this.held < 0) { this.turn += this.speed * dt; this.speed *= Math.exp(-dt * 3.2); }
    this.came += dt; const back = (1 - clamp(this.came / .5, 0, 1)) ** 3 * (shot.run ?? 9);
    this.cast.forEach(({ m, at, q, e, blob }, i) => {
      if (this.near && this.air) q = LEVEL.copy(q).slerp(this.even, this.near); // on the bench its wings are level
      if (this.air) { m.root.position.copy(at).y += Math.sin(t * 1.1 + i * 2) * .14; m.root.quaternion.copy(q).multiply(TILT.setFromAxisAngle(AXIS, Math.sin(t * .8 + i) * .035)); }
      if (this.solo) {
        if (!this.air) { if (back > .001) this.pose([-back, e[1]], 0, IN); else { IN.at.copy(at); IN.q.copy(q); } m.root.position.copy(IN.at); m.root.quaternion.copy(IN.q); } else { m.root.quaternion.copy(q); m.root.position.addScaledVector(BACK.set(0, 0, 1).applyQuaternion(q), back); } // a car comes along the road
        m.root.quaternion.multiply(TILT.setFromAxisAngle(UP, this.turn));
      } else if (!this.air) { m.root.position.copy(at); m.root.quaternion.copy(q); }
      if (this.ground) { const s = this.s + e[0]; blob!.position.copy(m.root.position); blob!.quaternion.copy(m.root.quaternion); m.stand(this.ground, s - (this.solo ? back : 0), 0); drape(blob!, this.ground, s - (this.solo ? back : 0)); if (this.solo) m.hum(t, this.wind); }
      m.tick(dt, this.air ? 26 : back * 5, i || this.air ? 0 : shot.turn ? .5 : 0, this.air && e[0] >= 0, this.air ? .5 : .1);
    });
    // The lens drifts a little by itself and leans the way the pointer goes. Less on the first page: there it would carry the sleeping cat behind the logo.
    const sway = this.home ? .5 : 1, f = V(0, 0, -1).applyQuaternion(star.q).setY(0).normalize(), swing = this.still ? 0 : Math.sin(t * .13) * 3.2 * sway, view = { ...this.nap?.view, ...tall ? this.nap?.tall?.view : undefined };
    let az = ((view.az ?? shot.az) + swing + this.look.x * 3 * sway) * RAD, el = ((view.el ?? shot.el) + (this.still ? 0 : Math.sin(t * .17) * .7) + this.look.y * 1.4) * RAD, d = shot.d * (tall ? shot.far ?? 1.5 : lerp(1.18, 1, clamp((aspect - 1.2) / .5, 0, 1)));
    if (this.nap?.view || this.nap?.tall?.view) this.focus = view.focus === undefined ? shot.focus : [shot.focus[0], view.focus];
    this.az = view.az ?? shot.az; const bench = this.toBench(dt); if (bench) { el = lerp(el, this.el, bench); az = lerp(az, this.az * RAD, bench * .7); }
    const way = this.way && this.away(dt, el / RAD, tall); if (way) { az += way.az * RAD; el = way.el * RAD; d *= way.d; }
    const dir = f.applyAxisAngle(V(0, 1, 0), -az), mid = star.at.clone().add(V(0, lerp(this.air ? 0 : .75, (this.sized[1] + this.sized[2]) / 2, bench), 0)); if (this.sized[3] && this.cast[0]) mid.add(V(0, 0, this.sized[3] * bench).applyQuaternion(this.cast[0].m.root.quaternion));
    c.position.copy(mid).addScaledVector(dir, Math.cos(el) * d); c.position.y += Math.sin(el) * d;
    if (this.solo && this.ground) { const y = this.ground.gap(c.position, this.s + 9, UP); if (y > -LOW) c.position.y += y + LOW; } // the road may rise towards the lens, which must not go under it
    c.up.set(0, 1, 0); c.lookAt(mid); c.fov = tall && shot.fit ? Math.atan(Math.tan(shot.fov / 2 * RAD) * Math.max(1, shot.fit / aspect)) * 2 / RAD : shot.fov; if (way) c.fov += way.fov; let [x, y] = tall ? shot.tall ?? [.5, .58] : innerHeight <= 460 && shot.flat || shot.at; if (bench) { const p = this.pane; c.fov = lerp(c.fov, this.lens(d, aspect), bench); x = lerp(x, p.x, bench); y = lerp(y, p.y, bench); } c.setViewOffset(aspect, 1, (.5 - x) * aspect, .5 - y - (way?.y ?? 0), aspect, 1);
    this.sun.intensity = this.lit * .58 * (shot.sun ?? 1); this.sun.target.position.copy(star.at); this.sun.position.copy(star.at).addScaledVector(this.room.sun, 90);
    // The room has its light baked in, so these two reach only the vehicles: a soft lamp beside the lens and one behind that draws the edges.
    const side = V(dir.z, 0, -dir.x), k = this.level * 3.1; this.key.intensity = k * (shot.key ?? 1); this.rim.intensity = k * 1.5 * (shot.key ?? 1); this.key.target.position.copy(star.at); this.rim.target.position.copy(star.at);
    this.key.position.copy(star.at).addScaledVector(dir, 5).addScaledVector(side, -6).add(V(0, 9, 0)); this.rim.position.copy(star.at).addScaledVector(dir, -8).addScaledVector(side, 5).add(V(0, 7, 0));
    if (this.nap?.tall && tall !== this.upright) { this.upright = tall; this.cat!.place(tall ? { ...this.nap, ...this.nap.tall } : this.nap); if (shot.tallS) this.place(); }
    this.cat?.tick(dt, c.position, this.still); if (this.over) { if (this.cat && this.held < 0) document.getElementById('game')!.style.cursor = this.onCat(this.over) ? 'pointer' : ''; this.over = undefined; } this.dust?.tick(t, c.position, innerHeight);
  }
  /** Brings the lens on towards the workshop's picture, or back, and says how much of the way it is. */
  private toBench(dt: number) {
    const b = this.bench, k = this.still ? 1 : damp(6, dt), to = b ? 1 : 0, fresh = !this.near; this.near += (to - this.near) * k; if (Math.abs(to - this.near) < .001) this.near = to; if (!this.near) return 0;
    if (b) {
      if (--this.paneAt < 0) { this.paneAt = 12; const r = b.free?.isConnected ? b.free.getBoundingClientRect() : undefined; if (r?.width && r.height) this.want = { x: (r.x + r.width / 2) / innerWidth, y: (r.y + r.height / 2) / innerHeight, w: r.width / innerWidth, h: r.height / innerHeight }; }
      const n = fresh ? 1 : k, p = this.pane; for (const a of ['x', 'y', 'w', 'h'] as const) p[a] += (this.want[a] - p[a]) * n; this.el += (benchOf(this.world.kind, b.slot)[1] * RAD - this.el) * n; const { id, kind } = this.list[this.shot.who], [r, low, high] = this.size, on = b.slot === 'top' ? mountOf(id, kind === 'bike' ? 'mohawk' : 'fin') : undefined, size = on && kind === 'bike' ? [HEAD, on[1] - CHEST, high, on[2]] : on && kind === 'plane' ? [r * SPINE, low, high, on[2] * .6] : kind === 'paper' ? [r * 1.16, low, high, 0] /* flat, with corners that swing nearer */ : this.size; this.sized.forEach((v, i) => { this.sized[i] = v + (size[i] - v) * n; });
    }
    return this.near;
  }
  private want = { x: .5, y: .5, w: .6, h: .5 };
  /** The lens that fits the vehicle, however it is turned, into the free part of the page. */
  private lens(d: number, aspect: number) {
    const [r, low, high] = this.sized, { w, h } = this.pane, tall = (high - low) * Math.cos(this.el) + 1.5 * r * Math.abs(Math.sin(this.el)); return 2 * Math.atan(Math.max(r / (w * aspect), tall / 2 / h) / d / .86) / RAD;
  }
  dispose() { this.asks = this.looks = NaN; this.room.air(0, 0); this.cat?.dispose(); removeEventListener('pointermove', this.aim); this.off.abort(); this.mat.dispose(); this.cast.forEach(c => { c.m.dispose(); c.blob?.geometry.dispose(); }); this.sun.shadow.map?.dispose(); this.room.group.removeFromParent(); }
}
/** Least height of the lens over the road. */ const LOW = .6;
const IN = { at: V(), q: new THREE.Quaternion() }, LEVEL = new THREE.Quaternion(), TILT = new THREE.Quaternion(), AXIS = V(0, 0, 1), UP = V(0, 1, 0), BACK = V();
