/** Everything for making vehicles your own, taken together: is each file there and light enough for a phone, does each thing go somewhere, and is saving up for it worth a child's while. */
// @ts-expect-error Node's own types are not installed; this file only runs in Vitest.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ITEMS, type Item, fits, item, itemsFor, lookOf, slotsOf, wear, wearing } from '../src/custom/catalog';
import { Bench, fetchLook, ready } from '../src/custom/index';
import { mountOf } from '../src/custom/mounts';
import { TRACK_STARS, earn, prize, purse } from '../src/purse';
import { KINDS, SPECS, spec } from '../src/specs';
import { store } from '../src/store';
import { blank } from '../src/ui/workshop';

vi.mock('../src/thumb', () => ({})); vi.mock('../src/audio', () => ({})); // these two draw and play as soon as they are loaded, and so need a page
const dir = 'public/custom', parts = ITEMS.filter(i => i.sort === 'part'), stickers = ITEMS.filter(i => i.sort === 'sticker');
/** Parts there used to be. Somebody may still have one in a saved look. */
const GONE = ['cone', 'cupcake', 'dino', 'balloon'];
const size = (f: string) => existsSync(f) ? statSync(f).size : 0;
/** What is not there, or over `most` bytes. */
const wrong = (files: string[], most: number) => files.map(f => [f, size(f)] as const).filter(([, n]) => !n || n > most).map(([f, n]) => `${f.slice(dir.length + 1)} ${n ? `${(n / 1024).toFixed(1)} KB` : 'is missing'}`);
const webp = (f: string) => { const b = readFileSync(f); return b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'; };
interface Gltf { meshes?: { name?: string; primitives: { indices?: number; mode?: number; attributes: Record<string, number>; material?: number }[] }[]; nodes?: { name?: string; mesh?: number }[]; accessors?: { count: number; min?: number[]; max?: number[] }[]; materials?: unknown[]; images?: unknown[] }
function gltf(f: string): Gltf { const b = readFileSync(f); expect(b.toString('latin1', 0, 4), f).toBe('glTF'); expect(b.readUInt32LE(8), `${f} is cut short`).toBe(b.length); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))); }
const triangles = (g: Gltf) => (g.meshes ?? []).flatMap(m => m.primitives).reduce((n, p) => n + (g.accessors![p.indices ?? p.attributes.POSITION].count / 3), 0);

describe('files', () => {
  it('has a light picture of the zones of every vehicle', () => { expect(wrong(SPECS.map(s => `${dir}/zones/${s.id}.webp`), 48 * 1024)).toEqual([]); });
  it('has a light model for every part', () => { expect(wrong(parts.map(i => `${dir}/parts/${i.id}.glb`), 150 * 1024)).toEqual([]); });
  it('has a light picture for every sticker', () => { expect(wrong(stickers.map(i => `${dir}/stickers/${i.id}.webp`), 25 * 1024)).toEqual([]); });
  it('has a small picture of every paint and part; a sticker is its own', () => { expect(wrong(ITEMS.filter(i => i.sort !== 'sticker').map(i => `${dir}/thumbs/${i.id}.webp`), 20 * 1024)).toEqual([]); });
  it('has a small picture for every empty place of every kind, and no other: parts and stickers', () => {
    const asked = [...new Set(SPECS.flatMap(k => slotsOf(k.kind).filter(s => s !== 'body' && s !== 'trim').map(s => blank(k, s).split('/').pop()!)))]; expect(wrong(asked.map(f => `${dir}/empty/${f}`), 20 * 1024)).toEqual([]); expect(readdirSync(`${dir}/empty`).filter((f: string) => !asked.includes(f))).toEqual([]);
    for (const k of SPECS) { const l = slotsOf(k.kind).slice(2).map(s => blank(k, s)); expect(new Set(l).size, `${k.id} has two places that look alike`).toBe(l.length); }
  });
  it('has pictures that are what they say', () => { for (const d of ['zones', 'stickers', 'thumbs', 'empty']) for (const f of existsSync(`${dir}/${d}`) ? readdirSync(`${dir}/${d}`) : []) expect(webp(`${dir}/${d}/${f}`), `${d}/${f}`).toBe(true); });
  it('has nothing lying about that nobody asks for', () => {
    const want: Record<string, string[]> = { zones: SPECS.map(s => `${s.id}.webp`), parts: parts.map(i => `${i.id}.glb`), stickers: stickers.map(i => `${i.id}.webp`), thumbs: ITEMS.filter(i => i.sort !== 'sticker').map(i => `${i.id}.webp`) };
    for (const [d, l] of Object.entries(want)) expect(readdirSync(`${dir}/${d}`).filter((f: string) => !l.includes(f)), d).toEqual([]);
  });
  it('is not much to load in all: a full look under half a megabyte', () => {
    const top = (l: string[]) => Math.max(...l.map(size)), full = top(SPECS.map(s => `${dir}/zones/${s.id}.webp`)) + ['top', 'tail', 'wheels'].reduce((n, s) => n + top(parts.filter(i => i.slots[0] === s).map(i => `${dir}/parts/${i.id}.glb`)), 0) + 2 * top(stickers.map(i => `${dir}/stickers/${i.id}.webp`));
    expect(full).toBeLessThan(512 * 1024);
  });
});
describe('models of the parts', () => {
  const there = () => parts.filter(i => size(`${dir}/parts/${i.id}.glb`));
  it('are light: few triangles, one material, at most two pieces', () => {
    const bad: string[] = [];
    for (const i of there()) { const g = gltf(`${dir}/parts/${i.id}.glb`), n = triangles(g), pieces = (g.meshes ?? []).reduce((a, m) => a + m.primitives.length, 0); if (n > (i.slots[0] === 'wheels' ? 1700 : 2200)) bad.push(`${i.id} ${n} triangles`); if (!n) bad.push(`${i.id} is empty`); if (pieces > 2) bad.push(`${i.id} ${pieces} pieces`); if ((g.materials?.length ?? 0) > 2) bad.push(`${i.id} ${g.materials?.length} materials`); }
    expect(bad).toEqual([]);
  });
  it('name their pieces as the game looks for them', () => { for (const i of there()) { const g = gltf(`${dir}/parts/${i.id}.glb`), names = (g.nodes ?? []).filter(n => n.mesh !== undefined).map(n => n.name ?? ''); expect(names.length, i.id).toBeGreaterThan(0); for (const n of names) expect(n, i.id).toMatch(/^(body|spin_[xyz]|swing)$/); } });
  it('lie on the axle as wheels one across, so that they can be made to fit', () => {
    for (const i of there().filter(x => x.slots[0] === 'wheels')) { const g = gltf(`${dir}/parts/${i.id}.glb`), lo = [9, 9, 9], hi = [-9, -9, -9]; for (const m of g.meshes!) for (const p of m.primitives) { const a = g.accessors![p.attributes.POSITION]; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a.min![k]); hi[k] = Math.max(hi[k], a.max![k]); } } expect(Math.max(hi[1], hi[2], -lo[1], -lo[2]), i.id).toBeGreaterThan(.94); expect(Math.max(hi[1], hi[2], -lo[1], -lo[2]), i.id).toBeLessThan(1.06); expect(hi[0] - lo[0], i.id).toBeLessThan(1.1); }
  });
});
describe('parts and vehicles', () => {
  it('has a place for every part on every vehicle it is made for', () => {
    const bad: string[] = [];
    for (const v of SPECS) for (const p of ['top', 'tail'] as const) for (const i of itemsFor(v, p)) { const at = mountOf(v.id, i.id); if (!at || at.length < 3 || !at.every(Number.isFinite)) bad.push(`${v.id} ${i.id} has none`); else if (p === 'tail' && at === mountOf(v.id, 'top')) bad.push(`${v.id} ${i.id} lands on top`); }
    expect(bad).toEqual([]);
  });
  it('hangs what goes under a helicopter below its blades', () => { for (const v of SPECS) if (v.kind === 'copter') for (const i of itemsFor(v, 'top')) expect(mountOf(v.id, i.id)![1], `${v.id} ${i.id}`).toBeLessThan(.4); });
  it('offers nothing that belongs on another kind', () => {
    const not = (k: 'car' | 'bike' | 'plane' | 'copter', l: string) => { for (const id of l.split(' ')) expect(['top', 'tail'].some(s => itemsFor(k, s as 'top').some(i => i.id === id)), `${id} on a ${k}`).toBe(false); };
    not('plane', 'duck partyhat crown propcap siren mohawk flag cans foxtail teddy saddlebags spoiler bucket'); not('copter', 'duck partyhat crown propcap siren mohawk flag cans foxtail teddy saddlebags spoiler fin jetpod'); not('car', 'partyhat crown propcap mohawk ears teddy saddlebags fin banner bucket'); not('bike', 'duck siren lamps scoop cases blower spoiler spare fin banner bucket');
  });
});
describe('Night Owl, a car on two wheels', () => {
  const owl = spec('nightowl'), CAR_ONLY = ['lamps', 'scoop', 'sign', 'spare'], names = (s: 'top' | 'tail') => itemsFor(owl, s).map(i => i.id);
  afterEach(() => { store.set('looks', '{}'); store.set('gear', '[]'); });
  it('is offered nothing that needs a roof, a bonnet or a boot, and still has enough', () => { for (const i of CAR_ONLY) { expect(names('top')).not.toContain(i); expect(names('tail')).not.toContain(i); expect([...itemsFor(spec('mudpup'), 'top'), ...itemsFor(spec('mudpup'), 'tail')].map(x => x.id)).toContain(i); } expect(names('top')).toEqual(expect.arrayContaining(['duck', 'siren', 'cases', 'blower'])); expect(names('tail')).toEqual(expect.arrayContaining(['flag', 'spoiler', 'cans', 'pipes'])); expect(itemsFor(owl, 'top')[0].price).toBe(0); expect(itemsFor(owl, 'tail')[0].price).toBe(0); });
  it('leaves them out of a saved look and off the bench', () => { store.set('gear', JSON.stringify(CAR_ONLY)); store.set('looks', JSON.stringify({ nightowl: { top: 'sign', tail: 'spare', body: 'cherry' }, mudpup: { top: 'sign', tail: 'spare' } })); expect(lookOf(owl)).toEqual({ body: 'cherry' }); expect(lookOf(spec('mudpup'))).toEqual({ top: 'sign', tail: 'spare' }); const b = new Bench(owl, 'top'); for (const i of CAR_ONLY) expect(b.put(i)).toBeUndefined(); expect(b.put('duck')).toBe('on'); });
});
describe('parts that are gone', () => {
  afterEach(() => { store.set('looks', '{}'); store.set('gear', '[]'); store.set('purse', '0'); });
  it('are nowhere: not in the list, not among the files, not in the code', () => {
    for (const g of GONE) { expect(item(g), g).toBeUndefined(); for (const f of [`parts/${g}.glb`, `thumbs/${g}.webp`]) expect(existsSync(`${dir}/${f}`), f).toBe(false); }
    const files = ['src/custom', 'src/ui', 'src', 'tools', 'tools/blender/parts'].flatMap(d => readdirSync(d).filter((f: string) => /\.(ts|mjs|css)$/.test(f)).map((f: string) => `${d}/${f}`)), bad: string[] = [];
    for (const f of files) for (const g of GONE) if (new RegExp(`['"\`{,;=] ?${g}['"\`]|[{,] ?${g}:`).test(readFileSync(f, 'utf8'))) bad.push(`${f} ${g}`);
    expect(bad).toEqual([]);
  });
  it('leave an empty place in an old look, and all the rest as it was', () => {
    store.set('gear', JSON.stringify([...GONE, 'gold'])); store.set('looks', JSON.stringify({ tigertail: { body: 'gold', top: 'cone', tail: 'balloon', side: 'star' }, pinkbolt: { top: 'dino' }, wasp: { top: 'cupcake', deck: 'n5' } }));
    expect(lookOf(spec('tigertail'))).toEqual({ body: 'gold', side: 'star' }); expect(lookOf(spec('pinkbolt'))).toEqual({}); expect(wearing(spec('pinkbolt'))).toBe(false); expect(lookOf(spec('wasp'))).toEqual({ deck: 'n5' });
  });
  it('do the same for parts that now belong on another kind', () => {
    store.set('gear', JSON.stringify(['siren', 'crown', 'foxtail', 'cans'])); store.set('looks', JSON.stringify({ wasp: { top: 'crown', tail: 'cans' }, bumble: { top: 'duck', tail: 'flag' }, mudpup: { top: 'partyhat', tail: 'foxtail' }, starroller: { top: 'siren', tail: 'foxtail' } }));
    expect(['wasp', 'bumble', 'mudpup', 'starroller'].map(v => lookOf(spec(v)))).toEqual([{}, {}, {}, { tail: 'foxtail' }]);
  });
  it('are not in the way in the workshop: something new goes in their place, and is kept', () => {
    store.set('looks', JSON.stringify({ tigertail: { top: 'cone', side: 'star' } })); const b = new Bench(spec('tigertail'), 'top'); expect(b.look).toEqual({ side: 'star' }); expect(b.tried).toBeUndefined(); expect(b.put('cone')).toBeUndefined(); expect(b.put()).toBeUndefined();
    expect(b.put('lamps')).toBe('on'); expect(lookOf(spec('tigertail'))).toEqual({ top: 'lamps', side: 'star' }); expect(b.put()).toBe('off'); expect(lookOf(spec('tigertail'))).toEqual({ side: 'star' }); expect(JSON.parse(store.get('looks')!)).toEqual({ tigertail: { side: 'star' } });
  });
  it('are not waited for or paid for', async () => { earn(30); const l = { top: 'cone', tail: 'balloon' }; await fetchLook('tigertail', l); expect(ready('tigertail', l)).toBe(true); wear(spec('tigertail'), l); expect(lookOf(spec('tigertail'))).toEqual({}); expect(purse()).toBe(30); });
});
describe('the shop as a whole', () => {
  it('has a home for every item', () => { for (const i of ITEMS) expect(KINDS.some(k => slotsOf(k).some(s => fits(i, k, s))), i.id).toBe(true); });
  it('has every vehicle able to wear something in each of its places', () => { for (const s of SPECS) for (const p of slotsOf(s.kind)) expect(itemsFor(s, p).length, `${s.id} ${p}`).toBeGreaterThan(2); });
  // A race pays about 5 to 25 stars: some of the 15 lying about, and up to 10 for the place.
  const good = TRACK_STARS + prize(1), poor = 5;
  it('has something for the stars of one poor race, and the dearest thing after a few good ones', () => {
    const cost = ITEMS.filter(i => i.price); for (const k of KINDS) { const l = cost.filter(i => !i.kinds || i.kinds.includes(k)); for (const sort of ['paint', 'part', 'sticker'] as Item['sort'][]) expect(Math.min(...l.filter(i => i.sort === sort).map(i => i.price)), `${k} ${sort}`).toBeLessThanOrEqual(poor + 1); }
    expect(Math.max(...cost.map(i => i.price))).toBeLessThanOrEqual(good * 2);
  });
  it('goes up in small steps, so there is always a next thing within a race or so', () => { for (const k of KINDS) { const p = [...new Set(ITEMS.filter(i => i.price && (!i.kinds || i.kinds.includes(k))).map(i => i.price))].sort((a, b) => a - b); for (let i = 1; i < p.length; i++) expect(p[i] - p[i - 1], `${k} ${p[i]}`).toBeLessThanOrEqual(6); } });
});
