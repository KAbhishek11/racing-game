import * as THREE from 'three';
import { type Frame, V, clamp, damp, lerp, newFrame } from './path';
import type { World } from './racers';
import { RACES } from './races';
import { Dust, type Room, contactShadow, sunAt } from './rooms';
import { type Spec, flies, starters, vehiclesFor } from './specs';
import { calm } from './ui/dom';
import { Model, ahead, here } from './vehicles';

/** One vehicle in the picture: how far ahead of the star along the lap, how far to the side, and for planes how much higher and how far it leans. */
type Extra = [ahead: number, side: number, up?: number, lean?: number, /** Which vehicle, counted from the star. */ who?: number];
/** A photograph of a race. Angles in degrees, lengths in the units of the room, where a car is 4 long. */
export interface Shot {
  /** Where on the lap, 0 to 1. */ s: number; /** Star of the picture, as its place in the garage. */ who: number; side?: number; turn?: number; lean?: number;
  /** Camera, seen from the star: 0 is straight ahead of it, 90 its right side. */ az: number; el: number; d: number; fov: number;
  /** Where the star stands on a wide page, and on an upright one. */ at: [number, number]; tall?: [number, number]; far?: number;
  rest: Extra[]; /** Distances where things begin to blur and are fully soft. */ focus: [number, number]; light?: number; /** Strength of the photographer's own lamps. */ key?: number;
}
const CAR = { az: -37, el: 6, d: 5.9, fov: 34, at: [.69, .64], tall: [.5, .6], far: 2.1, rest: [[-7, 2.2, 0, 0, 1]], focus: [18, 200], key: 2 } satisfies Partial<Shot>;
const FLY = { az: -38, el: 2, d: 8.6, fov: 36, at: [.75, .56], tall: [.5, .52], far: 1.47, lean: 14, rest: [[-13, 4, 2.5, 20, 1]], focus: [20, 260], key: 2 } satisfies Partial<Shot>;
/** One picture for each race, found by walking round the lap with the camera. */
export const SHOTS: Record<string, Shot> = {
  dining: { ...CAR, s: .365, who: 3, d: 5.7 },
  living: { ...FLY, s: .2778, who: 3, az: 38, rest: [], key: 3 },
  bedroom: { ...FLY, s: .4444, who: 2, az: 38 },
  kitchen: { ...CAR, s: .7833, who: 1 },
  sewing: { ...CAR, s: .8667, who: 2, az: 37 },
  attic: { ...FLY, s: .3667, who: 0, az: 38 },
  stairs: { ...FLY, s: .2, who: 2, az: 38, rest: [] },
  garden: { ...FLY, s: .7833, who: 1 },
  pool: { ...CAR, s: .95, who: 3 },
  balcony: { ...FLY, s: .5333, who: 2, az: 38 },
  games: { ...FLY, s: .5333, who: 2, az: 38 },
  final: { ...CAR, s: .92, who: 0, az: 37 },
  /** The second half of The Big One. */ final_air: { ...FLY, s: .3, who: 0 },
};
const RAD = Math.PI / 180;
/** In the garage every vehicle can be on show. All other pictures were composed with the four starters. */
const shotOf = (race: number, leg = 0) => { const { id } = RACES[race]; return SHOTS[leg ? `${id}_air` : id]; };
const casting = (shot: Shot, list: Spec[]) => [[0, shot.side ?? 0, 0, shot.lean ?? 0, 0] as Extra, ...shot.rest].map((e, i) => ({ e, spec: list[(shot.who + (e[4] ?? i)) % list.length] }));

/** The cover: a slow, living photograph of the race that comes next, taken in the real room. */
export class Hero {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(36, 1, .2, 2400); exposure: number; level: number; focus: [number, number]; shot: Shot;
  private cast: { m: Model; e: Extra; blob?: THREE.Mesh; at: THREE.Vector3; q: THREE.Quaternion }[] = []; private sun: THREE.DirectionalLight; private key = new THREE.DirectionalLight('#fff4e2', 1); private rim = new THREE.DirectionalLight('#ffe2c0', 1); private dust?: Dust; private t = 0; private still = calm();
  private look = new THREE.Vector2(); private to = new THREE.Vector2(); private frame: Frame = newFrame(); private air: boolean; private lit = 0;
  private aim = (e: PointerEvent) => { if (e.pointerType === 'mouse') this.to.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); };

  /** In the garage one vehicle stands here alone, and turns under the player's finger. */
  private solo: boolean; private turn = 0; private speed = 0; private held = -1; private x = 0; private came = 9; private off = new AbortController();
  /** Where the star stands, whether or not it is here yet. */ private star = { at: V(), q: new THREE.Quaternion() }; private list: Spec[]; private asks = 0; private bare = false;
  private world: World; private mat = contactShadow(); private flat = new THREE.PlaneGeometry(2.7, 4.4).rotateX(-Math.PI / 2);

  /** Ids of the vehicles in the picture, to have ready before it is made. Without them the place is shown first and they turn up later. */
  static needs(race: number, who?: number, leg = 0) {
    const r = RACES[race], kind = leg && r.then || r.kind; return who === undefined ? casting(shotOf(race, leg), starters(kind)).map(c => c.spec.id) : [vehiclesFor(kind)[who].id];
  }
  /** `who` is given in the garage: the vehicle on show, for the first or second `leg`. */
  constructor(private room: Room, race: number, shadow: number, dust: number, who?: number, leg = 0, /** On the first page it stands in the middle. */ home = false) {
    const base = shotOf(race, leg); this.world = leg ? room.next! : room.world; this.air = flies(this.world.kind); this.solo = who !== undefined; this.list = (this.solo ? vehiclesFor : starters)(this.world.kind); this.mat.opacity = .9;
    this.shot = this.solo ? { ...base, who: who!, rest: [], at: [.63, this.air ? .5 : .57], tall: [.5, .43], d: this.air ? 8.6 : 6.2, ...home ? { at: [.5, this.air ? .5 : .56], tall: [.5, this.air ? .36 : .355], far: this.air ? 1.65 : 2.4 } satisfies Partial<Shot> : {} } : base; this.focus = this.shot.focus; if (this.solo) this.grab();
    this.scene.environment = room.env; this.scene.add(room.group); this.exposure = room.exposure * (this.shot.light ?? 1); this.level = room.level;
    this.sun = new THREE.DirectionalLight(room.sunColor, 0); this.sun.castShadow = shadow > 0; const s = Math.max(1024, shadow); this.sun.shadow.mapSize.set(s, s); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .04; this.sun.shadow.radius = 2.4;
    Object.assign(this.sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 190 }); this.scene.add(this.sun, this.sun.target, this.key, this.key.target, this.rim, this.rim.target);
    if (dust) { this.dust = new Dust(room, dust); this.scene.add(this.dust.mesh); }
    this.place(); addEventListener('pointermove', this.aim);
  }
  private grab() {
    const signal = this.off.signal, canvas = document.getElementById('game')!;
    canvas.addEventListener('pointerdown', e => { if (this.held < 0) { this.held = e.pointerId; this.x = e.clientX; this.speed = 0; } }, { signal });
    addEventListener('pointermove', e => { if (e.pointerId !== this.held) return; const d = (e.clientX - this.x) / Math.min(innerWidth, 900) * 5.2; this.turn += d; this.speed = this.speed * .6 + d * 60 * .4; this.x = e.clientX; }, { signal });
    for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, e => { if (e.pointerId === this.held) this.held = -1; }, { signal });
  }
  /** Another vehicle drives up, as soon as it is here. Until then the present one stays. */
  swap(who: number) {
    if (who === this.shot.who) return; const shot = { ...this.shot, who };
    if (this.cast[0]?.m.id === this.list[who].id) { this.asks++; this.shot = shot; return; } // back to the one that never left
    this.place(shot, true);
  }
  /** Parks everyone. Also used while looking for a good shot. Only the last one asked for counts; `fresh`: it drives up, and those merely passed on the way to it are not loaded. */
  place(shot = this.shot, fresh = false) {
    const ask = ++this.asks, ids = casting(shot, this.list).map(c => c.spec.id), then = () => { if (ask === this.asks) this.park(fresh); }; this.shot = shot; this.focus = shot.focus; this.pose([0, shot.side ?? 0, 0, shot.lean ?? 0], 0, this.star);
    this.lit = sunAt(this.star.at.clone().add(V(0, .8, 0)), this.room.sun, this.room.windows, this.world);
    if (ids.every(here)) then(); else setTimeout(() => { if (ask === this.asks) void ahead(...ids).then(then); }, fresh ? 90 : 0);
  }
  private pose(e: Extra, i: number, to: { at: THREE.Vector3; q: THREE.Quaternion }) {
    const { shot, world: w } = this, f = w.path.frame(shot.s * w.path.length + e[0], this.frame); to.at.copy(f.pos).addScaledVector(f.right, e[1]).addScaledVector(f.up, e[2] ?? 0);
    to.q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.right, f.up, f.tan.clone().negate())).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i ? 0 : -(shot.turn ?? 0) * RAD, -(e[3] ?? 0) * RAD, 'YXZ'))); return f;
  }
  private park(fresh: boolean) {
    this.cast.forEach(c => { c.m.dispose(); c.blob?.removeFromParent(); }); if (fresh) { this.turn = this.speed = 0; this.came = this.still ? 9 : 0; }
    this.cast = casting(this.shot, this.list).map(({ e, spec }, i) => {
      const at = V(), q = new THREE.Quaternion(), f = this.pose(e, i, { at, q }), m = new Model(spec.id, spec.color);
      m.root.position.copy(at); m.root.quaternion.copy(q); this.scene.add(m.root); let blob: THREE.Mesh | undefined;
      if (!this.air) { blob = new THREE.Mesh(this.flat, this.mat); blob.position.copy(at).addScaledVector(f.up, .04); blob.quaternion.copy(q); this.scene.add(blob); }
      return { m, e, blob, at, q };
    });
    if (this.bare) this.empty(); if (this.solo) { const n = this.list.length, at = this.shot.who; void ahead(...[n - 1, 1].map(d => this.list[(at + d) % n].id)); } // the ones beside it are the likeliest next
  }

  /** Sends everyone away, for a photograph of the place alone. */
  empty() { this.bare = true; this.cast.forEach(c => { c.m.root.visible = false; if (c.blob) c.blob.visible = false; }); }

  tick(dt: number, aspect: number) {
    this.t += dt; const t = this.still ? 0 : this.t, { shot, camera: c, star } = this, tall = aspect < .85;
    this.room.tick(t, t); this.look.lerp(this.to, damp(3, dt));
    if (this.held < 0) { this.turn += this.speed * dt; this.speed *= Math.exp(-dt * 3.2); }
    this.came += dt; const back = (1 - clamp(this.came / .5, 0, 1)) ** 3 * 9;
    this.cast.forEach(({ m, at, q, e, blob }, i) => {
      if (this.air) { m.root.position.copy(at).y += Math.sin(t * 1.1 + i * 2) * .14; m.root.quaternion.copy(q).multiply(TILT.setFromAxisAngle(AXIS, Math.sin(t * .8 + i) * .035)); }
      if (this.solo) {
        m.root.quaternion.copy(q).multiply(TILT.setFromAxisAngle(UP, this.turn)); if (!this.air) m.root.position.copy(at); m.root.position.addScaledVector(BACK.set(0, 0, 1).applyQuaternion(q), back);
        if (blob) { blob.quaternion.copy(m.root.quaternion); blob.position.copy(m.root.position).addScaledVector(BACK.set(0, 1, 0).applyQuaternion(q), .04); }
      }
      m.tick(dt, this.air ? 26 : back * 5, i || this.air ? 0 : shot.turn ? .5 : 0, this.air && e[0] >= 0, this.air ? .5 : .1);
    });
    // The lens drifts a little by itself and leans the way the pointer goes.
    const f = V(0, 0, -1).applyQuaternion(star.q).setY(0).normalize(), swing = this.still ? 0 : Math.sin(t * .13) * 3.2, az = (shot.az + swing + this.look.x * 3) * RAD, el = (shot.el + (this.still ? 0 : Math.sin(t * .17) * .7) + this.look.y * 1.4) * RAD, d = shot.d * (tall ? shot.far ?? 1.5 : lerp(1.18, 1, clamp((aspect - 1.2) / .5, 0, 1)));
    const dir = f.applyAxisAngle(V(0, 1, 0), -az), mid = star.at.clone().add(V(0, this.air ? 0 : .75, 0));
    c.position.copy(mid).addScaledVector(dir, Math.cos(el) * d); c.position.y += Math.sin(el) * d; c.up.set(0, 1, 0); c.lookAt(mid); c.fov = shot.fov; const [x, y] = tall ? shot.tall ?? [.5, .58] : shot.at; c.setViewOffset(aspect, 1, (.5 - x) * aspect, .5 - y, aspect, 1);
    this.sun.intensity = this.lit * .58; this.sun.target.position.copy(star.at); this.sun.position.copy(star.at).addScaledVector(this.room.sun, 90);
    // The room has its light baked in, so these two reach only the vehicles: a soft lamp beside the lens and one behind that draws the edges.
    const side = V(dir.z, 0, -dir.x), k = this.level * 3.1; this.key.intensity = k * (shot.key ?? 1); this.rim.intensity = k * 1.5 * (shot.key ?? 1); this.key.target.position.copy(star.at); this.rim.target.position.copy(star.at);
    this.key.position.copy(star.at).addScaledVector(dir, 5).addScaledVector(side, -6).add(V(0, 9, 0)); this.rim.position.copy(star.at).addScaledVector(dir, -8).addScaledVector(side, 5).add(V(0, 7, 0));
    this.dust?.tick(t, c.position, innerHeight);
  }
  dispose() { this.asks = NaN; removeEventListener('pointermove', this.aim); this.off.abort(); this.flat.dispose(); this.mat.dispose(); this.cast.forEach(c => c.m.dispose()); this.sun.shadow.map?.dispose(); this.room.group.removeFromParent(); }
}
const TILT = new THREE.Quaternion(), AXIS = V(0, 0, 1), UP = V(0, 1, 0), BACK = V();
