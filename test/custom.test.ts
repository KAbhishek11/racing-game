/** Paint, parts and stickers: the list, what they cost, and what is unlocked and worn. */
import { beforeEach, describe, expect, it } from 'vitest';
import { ITEMS, canGet, colorOf, get, has, item, itemsFor, lookOf, slotsOf, wear } from '../src/custom/catalog';
import { earn, purse, spend } from '../src/purse';
import { KINDS, SPECS, spec } from '../src/specs';
import { store } from '../src/store';

const fresh = () => { for (const k of ['gear', 'looks', 'own']) store.set(k, k === 'looks' ? '{}' : '[]'); store.set('purse', '0'); };
beforeEach(fresh);
describe('the list', () => {
  it('has no two things alike', () => { expect(new Set(ITEMS.map(i => i.id)).size).toBe(ITEMS.length); expect(new Set(ITEMS.map(i => i.name)).size).toBe(ITEMS.length); });
  it('gives every place on every kind something free, something to save up for, and shows the free ones first', () => {
    for (const k of KINDS) for (const s of slotsOf(k)) { const l = itemsFor(k, s), p = l.map(i => i.price); expect(l.length, `${k} ${s}`).toBeGreaterThan(2); expect(p[0], `${k} ${s}`).toBe(0); expect(Math.max(...p), `${k} ${s}`).toBeGreaterThan(0); expect(p, `${k} ${s}`).toEqual([...p].sort((a, b) => a - b)); }
  });
  it('costs whole stars, less than the dearest vehicle', () => { for (const i of ITEMS) { expect(Number.isInteger(i.price), i.id).toBe(true); expect(i.price, i.id).toBeLessThanOrEqual(40); if (i.sort === 'paint') expect(i.color).toMatch(/^#[0-9a-f]{6}$/); } });
});
describe('unlocking', () => {
  it('costs stars once, and never more than there are', () => {
    const g = item('gold')!; expect(has(g)).toBe(false); expect(get(g)).toBe(false); earn(g.price - 1); expect(canGet(g)).toBe(false); expect(get(g)).toBe(false); expect(purse()).toBe(g.price - 1);
    earn(3); expect(get(g)).toBe(true); expect(purse()).toBe(2); expect(has(g)).toBe(true); expect(get(g)).toBe(false); expect(purse()).toBe(2);
  });
  it('never spends odd amounts', () => { earn(5); for (const n of [-1, .5, NaN, 6]) expect(spend(n)).toBe(false); expect(purse()).toBe(5); expect(spend(5)).toBe(true); expect(purse()).toBe(0); });
});
describe('wearing', () => {
  const s = spec('tigertail');
  it('is kept for each vehicle by itself', () => { wear(s, { body: 'cherry', top: 'duck' }); expect(lookOf(s)).toEqual({ body: 'cherry', top: 'duck' }); expect(lookOf(spec('gumbrick'))).toEqual({}); expect(colorOf(s)).toBe(item('cherry')!.color); wear(s, {}); expect(lookOf(s)).toEqual({}); expect(colorOf(s)).toBe(s.color); });
  it('leaves out what is locked, does not fit or does not exist', () => { wear(s, { body: 'gold', top: 'paperclip', tail: 'nonsense', side: 'star', deck: 'duck' }); expect(lookOf(s)).toEqual({ side: 'star' }); wear(spec('dart'), { wheels: 'buttons', top: 'paperclip' }); expect(lookOf(spec('dart'))).toEqual({ top: 'paperclip' }); });
  it('survives rubbish in the memory', () => { for (const v of ['[]', '3', 'null', '{"tigertail":5}', '{"tigertail":{"body":7}}', '{{']) { store.set('looks', v); expect(lookOf(s)).toEqual({}); } store.set('gear', '{"a":1}'); expect(has(item('gold')!)).toBe(false); });
  it('starts with every vehicle as it came', () => { for (const v of SPECS) expect(lookOf(v)).toEqual({}); });
});
