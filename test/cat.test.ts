import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { Cat, DROWSY, Ease, Habits, NECK, TIMES, early, forget, gaze, source } from '../src/cat/cat';
import type { Room } from '../src/rooms';
import type { CatMood, Nap } from '../src/cat/types';

const DT = 1 / 60, dice = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647, rad = Math.PI / 180;
/** What she did, as [mood, from, to], and the largest step anything of her made in a frame. */
function life(seconds: number, seed = 5, still = false, each?: (h: Habits, t: number) => void) {
  const h = new Habits(dice(seed)), did: [CatMood, number, number][] = []; let jump = 0, was = [h.lids, h.up, h.breath], mood = h.mood, from = 0;
  for (let t = DT; t < seconds; t += DT) { each?.(h, t); h.tick(DT, still); const now = [h.lids, h.up, h.breath]; now.forEach((v, i) => { jump = Math.max(jump, Math.abs(v - was[i])); }); was = now; if (h.mood !== mood) { did.push([mood, from, t]); mood = h.mood; from = t; } }
  return { h, did, jump };
}
const gaps = (l: number[]) => l.slice(1).map((v, i) => v - l[i]);

describe('her habits', () => {
  it('sleeps nearly always, wakes first after about 12 s and then every 35 to 70 s', () => {
    for (let seed = 1; seed < 9; seed++) {
      const { did } = life(1200, seed), woke = did.filter(d => d[0] === 'wake'); expect(woke[0][1]).toBeGreaterThan(11.5); expect(woke[0][1]).toBeLessThan(15.5);
      for (const g of gaps(woke.map(d => d[1]))) { expect(g).toBeGreaterThan(34.9); expect(g).toBeLessThan(72.5); } for (const [, a, b] of woke) expect(b - a).toBeLessThan(11);
      expect(did.filter(d => d[0] === 'sleep').reduce((s, d) => s + d[2] - d[1], 0) / 1200).toBeGreaterThan(.7);
    }
  });
  it('does one small thing every 9 to 20 s, tail and ear both', () => {
    const { did } = life(3000), small = did.filter(d => d[0] === 'tail' || d[0] === 'ear'), g = gaps(small.map(d => d[1])); expect(Math.min(...g)).toBeGreaterThan(8.9); expect(Math.max(...g)).toBeLessThan(20 + 17); // one that falls while she is awake waits until she sleeps
    expect(g.filter(x => x > 20.1).length / g.length).toBeLessThan(.35); for (const m of ['tail', 'ear']) expect(small.filter(d => d[0] === m).length).toBeGreaterThan(30);
  });
  it('looks for 3 to 5 s with one slow blink, and goes back to sleep with her eyes shut and chin down', () => {
    for (let seed = 1; seed < 9; seed++) {
      let up = 0, shuts = 0, open = false; const { h, did } = life(27, seed, false, h => { if (h.up > .9) up += DT; const now = h.lids > .5; if (open && !now) shuts++; open = now; }); expect(did.some(d => d[0] === 'wake')).toBe(true);
      expect(up).toBeGreaterThan(2.7); expect(up).toBeLessThan(6); expect(shuts).toBe(2); expect(h.lids).toBeLessThan(.01); expect(h.up).toBeLessThan(.01);
    }
  });
  it('wakes drowsily: lids up a crack, down again, then slowly, and never wide', () => {
    for (let seed = 1; seed < 9; seed++) {
      const h = new Habits(dice(seed), 'wake'), l: number[] = []; for (let i = 0; i < 420; i++) { h.tick(DT); if (h.mood === 'wake') l.push(h.lids); } const crack = Math.max(...l.slice(0, 60)), dip = Math.min(...l.slice(50, 110));
      expect(crack).toBeGreaterThan(.08); expect(crack).toBeLessThan(.3); expect(dip).toBeLessThan(crack - .02); expect(Math.max(...l)).toBeLessThanOrEqual(DROWSY + .001); expect(Math.max(...l)).toBeGreaterThan(DROWSY * .93); expect(l.findIndex(v => v > DROWSY * .8)).toBeGreaterThan(80);
    }
  });
  it('never jumps, also when stirred at any moment', () => {
    expect(life(400).jump).toBeLessThan(.1); for (let s = 1; s < 5; s++) { const d = dice(s * 77); expect(life(300, s, false, h => { if (d() < .02) h.stir(); }).jump).toBeLessThan(.12); }
  });
  it('breathes about once in 3.5 s', () => { let n = 0, was = 0, rising = false; life(350, 3, false, h => { const up = h.breath > was + 1e-6; if (up && !rising && was < .02) n++; rising = up; was = h.breath; }); expect(n).toBeGreaterThan(94); expect(n).toBeLessThan(106); });
  it('opens her eyes within half a second when stirred, at most once in 15 s', () => {
    const h = new Habits(dice(4)); for (let i = 0; i < 60; i++) h.tick(DT); expect(h.stir()).toBe(true); for (let i = 0; i < 30; i++) h.tick(DT); expect(h.lids).toBeGreaterThan(DROWSY * .85); expect(h.mood).toBe('wake');
    let again = 0; for (let t = .5; t < 40; t += DT) { h.tick(DT); if (!h.looking && !again && h.stir()) again = t; } expect(again).toBeGreaterThanOrEqual(TIMES.rest - .1); expect(again).toBeLessThan(TIMES.rest + 9);
  });
  it('only breathes when less movement is asked for, also if that comes while she is awake', () => {
    const { h, did } = life(300, 2, true); expect(did).toEqual([]); expect(h.lids + h.up).toBe(0); let b = 0; for (let i = 0; i < 200; i++) { h.tick(DT, true); b = Math.max(b, h.breath); } expect(b).toBeGreaterThan(.95); expect(h.stir()).toBe(false); expect(h.mood).toBe('sleep');
    const w = new Habits(dice(2)); w.stir(); for (let i = 0; i < 90; i++) w.tick(DT); expect(w.up).toBeGreaterThan(.3); for (let i = 0; i < 300; i++) w.tick(DT, true); expect(w.mood).toBe('sleep'); expect(w.lids).toBeLessThan(.01);
  });
  it('can be told what to do at once, for looking at her', () => {
    for (const m of ['tail', 'ear', 'wake'] as const) { const h = new Habits(dice(1), m); for (let i = 0; i < 24; i++) h.tick(DT); expect(h.mood).toBe(m); }
    const h = new Habits(dice(1), 'awake'); for (let i = 0; i < 6000; i++) h.tick(DT); expect(h.looking).toBe(true); expect(h.up).toBeGreaterThan(.99);
  });
});

describe('where she looks', () => {
  const eye = new THREE.Vector3(0, .5, .3), at = (side: number, up: number, d = 9) => eye.clone().add(new THREE.Vector3(Math.sin(side * rad) * Math.cos(up * rad), Math.sin(up * rad), Math.cos(side * rad) * Math.cos(up * rad)).multiplyScalar(d)), deg = (g: number[]) => g.map(v => Math.round(v / rad));
  it('follows a point within what a neck can do', () => { expect(deg(gaze(eye, at(30, 10)))).toEqual([30, 10]); expect(deg(gaze(eye, at(-80, 60)))).toEqual([-NECK.side, NECK.up]); expect(deg(gaze(eye, at(0, -70)))).toEqual([0, -NECK.up]); for (let a = -180; a <= 180; a += 7) for (let b = -85; b <= 85; b += 9) { const [s, u] = deg(gaze(eye, at(a, b))); expect(Math.abs(s)).toBeLessThanOrEqual(50); expect(Math.abs(u)).toBeLessThanOrEqual(25); } });
  it('does not whip round for something passing behind her', () => { const was = gaze(eye, at(170, 0))[0]; expect(was).toBeGreaterThan(.8); expect(gaze(eye, at(-170, 0), was)[0]).toBeGreaterThan(.8); expect(gaze(eye, at(-90, 0), was)[0]).toBeLessThan(-.8); });
  it('eases there without going past', () => { const e = new Ease(); let top = 0, last = 0, step = 0; for (let i = 0; i < 240; i++) { e.to(1, .34, DT, 1.9); step = Math.max(step, Math.abs(e.x - last)); last = e.x; top = Math.max(top, e.x); } expect(top).toBeLessThan(1.001); expect(e.x).toBeGreaterThan(.99); expect(step / DT).toBeLessThan(1.95); });
});

/** A small cat built to the contract of public/cat/cat.glb: a ball, a head and a tail on the right bones. */
function doll() {
  const bone = (name: string, at: [number, number, number], p?: THREE.Object3D) => { const b = new THREE.Bone(); b.name = name; b.position.set(...at); p?.add(b); return b; };
  const spine = bone('spine', [0, .1, 0]), neck = bone('neck', [.1, .1, .1], spine), head = bone('head', [0, .05, .1], neck), bones = [spine, neck, head, bone('ear_l', [.05, .1, 0], head), bone('ear_r', [-.05, .1, 0], head)]; let last: THREE.Object3D = spine; for (let i = 1; i < 8; i++) { last = bone('tail_' + i, [i === 1 ? -.3 : .06, 0, i === 1 ? 0 : .03], last); bones.push(last as THREE.Bone); }
  const skin = (g: THREE.BufferGeometry, b: number, name: string) => { const n = g.attributes.position.count; g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array.from({ length: n * 4 }, (_, i) => i % 4 ? 0 : b), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: n * 4 }, (_, i) => i % 4 ? 0 : 1), 4)); const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ name })); m.name = name; return m; };
  const body = new THREE.SphereGeometry(.5, 24, 16).scale(1, .4, .8).translate(0, .2, 0), zero = body.attributes.position.clone(); (zero.array as Float32Array).fill(0); body.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(zero.count * 3).fill(1), 3)); body.morphAttributes.position = [zero, zero.clone()]; body.morphTargetsRelative = true;
  const cat = skin(body, 0, 'cat'), eyes = skin(new THREE.SphereGeometry(.03, 8, 6).translate(.1, .27, .3), 2, 'eyes'), scene = new THREE.Group(); (cat.material as THREE.Material).name = 'coat'; cat.morphTargetDictionary = { breathe: 0, lids: 1 }; cat.morphTargetInfluences = [0, 0]; scene.add(spine, cat, eyes); scene.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(bones); cat.bind(skeleton, new THREE.Matrix4()); eyes.bind(skeleton, new THREE.Matrix4());
  const turn = (name: string, x: number, t: number, back: boolean) => new THREE.QuaternionKeyframeTrack(name + '.quaternion', back ? [0, t / 2, t] : [0, t], [0, 0, 0, 1, ...new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, 0)).toArray(), ...back ? [0, 0, 0, 1] : []]);
  return { scene, animations: [new THREE.AnimationClip('tail', 1.8, [turn('tail_5', .8, 1.8, true)]), new THREE.AnimationClip('ear', .5, [turn('ear_l', .4, .5, true)]), new THREE.AnimationClip('wake', 1.6, [turn('neck', -.5, 1.6, false)])] };
}
const room = () => ({ id: 'x', group: new THREE.Group(), world: { colliders: [] }, sun: new THREE.Vector3(1, 1, 0).normalize(), sunColor: new THREE.Color(9, 8, 6), windows: [], env: new THREE.Texture(), exposure: 1, level: .2, tick() {}, release() {} }) as unknown as Room, NAP: Nap = { at: [10, 2, -5], ry: 90, size: 40 }, settle = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); await new Promise(r => setTimeout(r)); };
type Inside = { habits: Habits; body?: THREE.Object3D; made: THREE.Material[]; skeletons: Set<THREE.Skeleton> }; const inside = (c: Cat) => c as unknown as Inside;

describe('the cat in a room', () => {
  beforeEach(() => { forget(); source.load = async () => doll(); source.warm = undefined; });
  const meets = (c: Cat, x: number, y: number, z: number) => c.hit(new THREE.Raycaster(new THREE.Vector3(x, y, z + 200), new THREE.Vector3(0, 0, -1))), away = new THREE.Vector3(400, 10, -5);
  it('lies where she was put, comes in softly, and is met only by rays through her', async () => {
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000), c = new Cat(room(), NAP, 2); expect(c.root.children.length).toBe(0); expect(meets(c, 10, 10, -5)).toBe(false); clock.mockReturnValue(3000); await settle(); clock.mockRestore(); expect(inside(c).body).toBeDefined(); c.tick(DT, away); c.root.updateMatrixWorld(true); expect(meets(c, 10, 10, -5)).toBe(false); for (let i = 0; i < 60; i++) c.tick(DT, away);
    expect(meets(c, 10, 10, -5)).toBe(true); expect(meets(c, 10, 60, -5)).toBe(false); expect(meets(c, 60, 10, -5)).toBe(false); c.place({ ...NAP, at: [100, 2, 0] }); c.root.updateMatrixWorld(true); expect(meets(c, 100, 10, 0)).toBe(true); expect(meets(c, 10, 10, -5)).toBe(false); c.dispose();
  });
  it('is there at once if her file was fetched in good time, which loads it only once', async () => {
    const load = vi.fn(async () => doll()); source.load = load; early(); early(); await settle(); const c = new Cat(room(), NAP, 2); await settle(); expect(load).toHaveBeenCalledTimes(1); c.tick(DT, away); c.root.updateMatrixWorld(true); expect(meets(c, 10, 10, -5)).toBe(true); c.dispose();
  });
  it('draws no more shells of fur than the device can take, all in one go', async () => {
    for (const [tier, n] of [[0, 3], [1, 8], [2, 16]]) { const c = new Cat(room(), NAP, tier); await settle(); const all: number[] = []; c.root.traverse(o => { const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry | undefined; if (g?.isInstancedBufferGeometry) all.push(g.instanceCount); }); expect(all).toEqual([n]); c.dispose(); }
  });
  it('turns her face to what she watches, from wherever she lies', async () => {
    const c = new Cat(room(), NAP, 1), at = new THREE.Vector3(200, 60, 60); await settle(); const head = () => { c.root.updateMatrixWorld(true); return new THREE.Vector3(0, 0, 1).transformDirection(c.root.getObjectByName('head')!.matrixWorld); }, asleep = head(); let step = 0, was = asleep;
    c.tick(DT, at); c.stir(); for (let i = 0; i < 180; i++) { c.tick(DT, at); const now = head(); step = Math.max(step, now.angleTo(was)); was = now; }
    const flat = (v: THREE.Vector3) => Math.atan2(v.x, v.z), want = at.clone().sub(new THREE.Vector3().setFromMatrixPosition(c.root.getObjectByName('head')!.matrixWorld)); expect(c.mood).toBe('wake'); expect(Math.abs(flat(was) - flat(want))).toBeLessThan(9 * rad); expect(step).toBeLessThan(4 * rad);
    for (let i = 0; i < 900; i++) c.tick(DT, at, true); expect(head().angleTo(asleep)).toBeLessThan(.01); c.dispose();
  });
  it('looks up when the player first comes close in a lap', async () => {
    const c = new Cat(room(), NAP, 0), near = new THREE.Vector3(30, 5, 20); await settle(); c.tick(DT, away); c.pass(away, 0); expect(c.mood).toBe('sleep'); c.pass(near, 0); expect(c.mood).toBe('wake'); let woken = 0; const h = inside(c).habits, stir = h.stir.bind(h); h.stir = () => { woken++; return stir(); };
    for (let i = 0; i < 100; i++) { c.tick(DT, near); c.pass(near, 0); } expect(woken).toBe(0); c.pass(near, 1); expect(woken).toBe(1); c.dispose();
  });
  it('hears the player coming, so she is awake as it goes by, also if the whole lap is far from her', async () => {
    const c = new Cat(room(), { ...NAP, size: 10 }, 0), way = Array.from({ length: 100 }, (_, i) => new THREE.Vector3(10 + 200 * Math.sin(i / 50 * Math.PI), 2, 295 - 200 * Math.cos(i / 50 * Math.PI))); await settle(); c.tick(DT, away); let i = 50; for (; c.mood === 'sleep' && i < 150; i++) c.pass(way[i % 100], 0, way);
    expect(i).toBeGreaterThan(86); expect(i).toBeLessThan(94); c.dispose(); // she is nearest to point 100, which is 0 again
  });
  it('is simply not there if her file does not load, and is asked for again the next time', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {}), load = vi.fn(async () => { throw new Error('404'); }); source.load = load as never; const c = new Cat(room(), NAP, 2); await settle(); for (let i = 0; i < 99; i++) c.tick(DT, away); c.pass(c.root.position, 0); c.stir();
    expect(c.root.children.length).toBe(0); expect(c.hit(new THREE.Raycaster(new THREE.Vector3(10, 100, -5), new THREE.Vector3(0, -1, 0)))).toBe(false); c.dispose(); expect(warn).toHaveBeenCalledTimes(1); warn.mockRestore(); source.load = async () => doll(); const d = new Cat(room(), NAP, 2); await settle(); expect(inside(d).body).toBeDefined(); d.dispose();
  });
  it('loads once, and leaves nothing behind when she goes, also while still loading', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] }); const load = vi.fn(async () => file), file = doll(), freed = new Set<string>(); source.load = load; file.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.addEventListener('dispose', () => { freed.add(m.name); }); });
    const scene = new THREE.Scene(), a = new Cat(room(), NAP, 2), b = new Cat(room(), NAP, 2), quick = new Cat(room(), NAP, 2); quick.dispose(); scene.add(a.root, b.root); for (let i = 0; i < 40; i++) await Promise.resolve(); expect(load).toHaveBeenCalledTimes(1); expect(inside(quick).body).toBeUndefined();
    const mats = inside(a).made, gone = vi.fn(); expect(mats.length).toBe(4); mats.forEach(m => m.addEventListener('dispose', gone)); const bones = [...inside(a).skeletons]; expect(bones.length).toBe(1); expect([...inside(b).skeletons][0]).not.toBe(bones[0]);
    a.dispose(); a.dispose(); expect(gone).toHaveBeenCalledTimes(4); vi.runAllTimers(); expect(freed.size).toBe(0); b.dispose(); vi.runAllTimers(); expect(freed.size).toBe(2); expect(scene.children.length).toBe(0); vi.useRealTimers();
  });
});
