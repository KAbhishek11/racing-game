/** Paint, parts and stickers in the game itself: what the workshop keeps, the colour a vehicle goes by, whom it races against, and its small pictures. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Bench, ITEMS, colorOf, has, item, itemsFor, lookOf, slotsOf, wear } from '../src/custom';
import { painted, rivalsFor, unlike, visible } from '../src/field';
import { earn, purse } from '../src/purse';
import { KINDS, SPECS, spec } from '../src/specs';
import { store } from '../src/store';

vi.stubGlobal('Image', class { dataset: Record<string, string> = {}; src = ''; }); vi.stubGlobal('window', {});
const { fitting, stale, thumb } = await import('../src/thumb');
beforeEach(() => { for (const k of ['gear', 'looks', 'own']) store.set(k, k === 'looks' ? '{}' : '[]'); store.set('purse', '0'); });
const car = spec('tigertail'), paints = ITEMS.filter(i => i.sort === 'paint' && i.slots.includes('body')), dear = (slot: 'body' | 'top') => itemsFor('car', slot).filter(i => i.price).at(-1)!;
/** Every number the dice can throw, near enough. */
const throws = [0, .13, .29, .5, .71, .88, .999];

describe('the bench', () => {
  it('saves what is free or unlocked at once', () => { const b = new Bench(car); expect(b.put('cherry')).toBe('on'); expect(lookOf(car)).toEqual({ body: 'cherry' }); b.slot = 'top'; expect(b.put('duck')).toBe('on'); expect(lookOf(car)).toEqual({ body: 'cherry', top: 'duck' }); expect(b.tried).toBeUndefined(); });
  it('says nothing when nothing changes', () => { const b = new Bench(car); expect(b.put()).toBeUndefined(); b.put('cherry'); expect(b.put('cherry')).toBeUndefined(); expect(b.put()).toBe('off'); expect(lookOf(car)).toEqual({}); });
  it('puts nothing where it does not belong', () => { const b = new Bench(car); for (const x of ['duck', 'nonsense', '']) { b.put(x); expect(b.look, x).toEqual({}); } b.slot = 'top'; expect(b.put('cherry')).toBeUndefined(); expect(b.look).toEqual({}); });
  it('only lets a locked thing be tried on: what was there before stays saved', () => {
    const b = new Bench(car), g = dear('body'); b.put('cherry'); expect(b.put(g.id)).toBe('on'); expect(b.look.body).toBe(g.id); expect(b.tried).toBe(g); expect(lookOf(car)).toEqual({ body: 'cherry' });
    b.slot = 'top'; expect(b.tried).toBeUndefined(); b.put('duck'); expect(b.look).toEqual({ body: g.id, top: 'duck' }); expect(lookOf(car)).toEqual({ body: 'cherry', top: 'duck' }); expect(new Bench(car).look).toEqual({ body: 'cherry', top: 'duck' });
  });
  it('takes off for good what is taken off after trying something on', () => { const b = new Bench(car); b.put('cherry'); b.put(dear('body').id); b.put(); expect(b.look).toEqual({}); expect(lookOf(car)).toEqual({}); });
  it('unlocks once, for the right price, and then keeps it on', () => {
    const b = new Bench(car), g = dear('body'); expect(b.get()).toBeUndefined(); b.put(g.id); earn(g.price - 1); expect(b.get()).toBe('short'); expect(purse()).toBe(g.price - 1); expect(has(g)).toBe(false); expect(lookOf(car)).toEqual({});
    earn(3); expect(b.get()).toBe('bought'); expect(purse()).toBe(2); expect(lookOf(car)).toEqual({ body: g.id }); expect(b.tried).toBeUndefined(); expect(b.get()).toBeUndefined(); expect(purse()).toBe(2);
  });
  it('unlocks only what is tried on in the present place', () => { const b = new Bench(car), g = dear('body'), t = dear('top'); b.put(g.id); b.slot = 'top'; b.put(t.id); earn(200); expect(b.get()).toBe('bought'); expect(has(t)).toBe(true); expect(has(g)).toBe(false); expect(lookOf(car)).toEqual({ top: t.id }); });
  it('opens at a place the vehicle has', () => { for (const s of SPECS) for (const slot of ['wheels', 'deck'] as const) expect(slotsOf(s.kind)).toContain(new Bench(s, slot).slot); });
  it('starts from what is left of an old save when a thing has since gone', () => { store.set('looks', JSON.stringify({ tigertail: { body: 'cherry', top: 'long-gone' } })); const b = new Bench(car); expect(b.look).toEqual({ body: 'cherry' }); b.slot = 'side'; b.put('star'); expect(lookOf(car)).toEqual({ body: 'cherry', side: 'star' }); });
});

describe('the colour it goes by', () => {
  it('is its own, on the very same object, for whoever changes nothing', () => { for (const s of SPECS) { expect(painted(s)).toBe(s); expect(visible(painted(s)), s.id).toBe(s); } });
  it('stays its own when only something else is put on', () => { wear(car, { top: 'duck', side: 'star' }); expect(painted(car)).toBe(car); });
  it('is that of its paint', () => { wear(car, { body: 'cherry' }); const p = painted(car); expect(p.color).toBe(item('cherry')!.color); expect(p.color).toBe(colorOf(car)); expect({ ...p, color: car.color }).toEqual(car); });
  it('can be seen on the trail and the dark map with every paint', () => { for (const i of paints) { const v = visible({ ...car, color: i.color! }); expect(unlike(v, { ...car, color: '#0b0a10' }), i.id).toBeGreaterThan(.15); expect(visible(v).color, i.id).toBe(v.color); } });
});

describe('rivals', () => {
  const four = (mine: typeof car, d: number) => [mine, ...rivalsFor(mine, () => d)];
  it('are three others of its kind, never itself in its old colour', () => { for (const s of SPECS) for (const i of paints) for (const d of throws) { const f = four({ ...s, color: i.color! }, d); expect(new Set(f.map(x => x.id)).size, `${s.id} ${i.id}`).toBe(4); expect(f.every(x => x.kind === s.kind)).toBe(true); } });
  it('can be told from the player whatever paint that wears, and from each other', () => { // near misses are named, all of them
    const near: string[] = []; for (const k of KINDS) for (const s of SPECS.filter(x => x.kind === k)) for (const i of paints) for (const d of throws) { const f = four({ ...s, color: i.color! }, d); f.forEach((a, n) => f.slice(n + 1).forEach(b => { if (unlike(a, b) <= .12) near.push(`${k} ${i.id}: ${a.id} ${b.id}`); })); }
    expect([...new Set(near)]).toEqual([]);
  });
  it('are chosen as before for whoever changes nothing', () => { for (const s of SPECS) for (const d of throws) expect(rivalsFor(painted(s), () => d)).toEqual(rivalsFor(s, () => d)); });
});

describe('small pictures', () => {
  const pic = (n: number): [string, string] => ['1body=cherry', 'data:image/webp;'.padEnd(n, 'x')];
  it('come from the box for whoever changes nothing, and nothing is stored', () => { const was = store.get('pics'); for (const s of SPECS) { stale(s); expect(thumb(s).src).toMatch(new RegExp(`thumbs/${s.id}\\.webp$`)); } expect(store.get('pics')).toBe(was); });
  it('fall back to the one from the box until the own one is there', () => { wear(car, { body: 'cherry' }); expect(thumb(car).src).toMatch(/thumbs\/tigertail\.webp$/); });
  it('keep to their room, and the oldest go first', () => {
    const all = ['a', 'b', 'c', 'd'].map(k => [k, pic(300)] as [string, [string, string]]); expect(fitting(all)).toEqual(all); expect(fitting(all, 800).map(e => e[0])).toEqual(['c', 'd']); expect(fitting(all, 10)).toEqual([]); expect(fitting([])).toEqual([]);
    expect(JSON.stringify(Object.fromEntries(fitting(SPECS.map(s => [s.id, pic(30000)])))).length).toBeLessThan(720_000);
  });
});
