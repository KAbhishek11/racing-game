/** Ten vehicles of each kind: a real choice, and no matter who else turns up. `FAIR=1 npx vitest run test/vehicles.test.ts` prints every vehicle's time in every race. */
import { describe, expect, it } from 'vitest';
import { drive, fly } from '../src/bot';
import { makeField, makePlayer, makeRival, rivalsFor, unlike } from '../src/field';
import { PlayerPlane } from '../src/plane';
import { type Controls, type World, noControls } from '../src/racers';
import { RACES } from '../src/races';
import { type Kind, SPECS, flies, starters, vehiclesFor } from '../src/specs';
import { dice, driver } from './people';

declare const process: { env: Record<string, string | undefined> };
const DT = 1 / 60, KINDS: Kind[] = ['car', 'plane', 'paper'];
/** Time alone round a race: a rival, the test driver, or for cars an ordinary person. */
function solo(w: World, i: number, who: 'rival' | 'bot' | 'person', seed = 1) {
  const s = vehiclesFor(w.kind)[i], r = who === 'rival' ? makeRival(s, w, .94, 0) : makePlayer(s, w), p = driver(seed, .5); if (r instanceof PlayerPlane) r.place(-10, 0);
  const hands = who === 'rival' ? () => noControls() : who === 'person' ? p : flies(w.kind) ? fly : drive; let t = 0;
  while (!r.finish && t < 260) { t += DT; r.update(DT, t, (hands as (r: unknown, t: number) => Controls)(r, t), r.progress); } return t;
}
describe('the ten vehicles of a kind', () => {
  const models = Object.keys(import.meta.glob('/public/models/*.glb')), thumbs = Object.keys(import.meta.glob('/public/thumbs/*.webp'));
  it('each have a model, and a picture for the garage (npm run thumbs)', () => { expect(SPECS.filter(s => !models.includes(`/public/models/${s.id}.glb`)).map(s => s.id), 'no model').toEqual([]); expect(SPECS.filter(s => !thumbs.includes(`/public/thumbs/${s.id}.webp`)).map(s => s.id), 'no picture').toEqual([]); });
  it.each(KINDS)('meet three others that can be told apart: %s', kind => {
    expect(vehiclesFor(kind).slice(0, 4)).toEqual(starters(kind)); // the pictures of the races count on it
    for (const s of vehiclesFor(kind)) { const met = new Set<string>(); for (let i = 0; i < 80; i++) { const all = [s, ...rivalsFor(s, dice(i))]; expect(new Set(all).size).toBe(4); all.forEach((a, k) => { expect(a.kind).toBe(kind); if (k) met.add(a.id); for (const b of all.slice(k + 1)) expect(unlike(a, b), a.id + ' ' + b.id).toBeGreaterThan(.12); }); } expect(met.size, s.id).toBeGreaterThan(5); }
  });
  it.each(RACES.map(r => [r.id, r] as const))('are all a real choice, and none is a must: %s', async (_, r) => {
    const l = (await r.load()).layout(); for (const w of [l.world, l.next]) if (w) {
      const list = vehiclesFor(w.kind), t = list.map((_, i) => solo(w, i, 'bot')); expect(Math.max(...t) / Math.min(...t)).toBeLessThan(1.05); expect(Math.min(...t.slice(4)) / Math.min(...t.slice(0, 4)), 'a dear one against the best starter').toBeGreaterThan(.98);
      const even = list.map(s => { const a = makeField(list[0], [s], w).racers[1]; let t = 0; while (!a.finish && t < 260) a.update(DT, t += DT, noControls(), a.progress); return t; }); expect(Math.max(...even) / Math.min(...even), 'as rivals').toBeLessThan(1.012);
    }
  }, 60000);
});
describe.runIf(process.env.FAIR)('times', () => {
  it('prints them', async () => {
    const sum: Record<string, number[][]> = {};
    for (const r of RACES.filter(r => !process.env.ONLY || process.env.ONLY.includes(r.id))) { const l = (await r.load()).layout(); for (const w of [l.world, l.next]) if (w) {
      const n = vehiclesFor(w.kind).length, at = (who: 'rival' | 'bot' | 'person') => { const t = Array.from({ length: n }, (_, i) => who !== 'person' ? solo(w, i, who) : [1, 2, 3].reduce((a, s) => a + solo(w, i, who, s), 0) / 3), m = t.slice(0, 4).reduce((a, b) => a + b, 0) / 4; return t.map(x => (x / m - 1) * 100); };
      for (const who of flies(w.kind) ? ['bot', 'rival'] as const : ['person', 'bot', 'rival'] as const) { const t = at(who); (sum[`${w.kind} ${who}`] ??= []).push(t); console.log((r.id + ' ' + who).padEnd(18), t.map(x => x.toFixed(1).padStart(6)).join('')); }
    } }
    for (const [k, l] of Object.entries(sum)) console.log(k.padEnd(18), l[0].map((_, i) => (l.reduce((a, t) => a + t[i], 0) / l.length).toFixed(1).padStart(6)).join(''));
  }, 240000);
});
