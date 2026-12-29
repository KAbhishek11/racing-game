/** The workshop without its page: the word for each place, what the main button is for, and the colour of a vehicle's own tin. */
// @ts-expect-error Node's own types are not installed; this file only runs in Vitest.
import { existsSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { item, itemsFor, slotsOf, wear } from '../src/custom/catalog';
import { ZONES } from '../src/custom/zones';
import { earn } from '../src/purse';
import { KINDS, SPECS, spec } from '../src/specs';
import { store } from '../src/store';
import { tin } from '../src/ui/garage';
import { blank, called, deal, loose } from '../src/ui/workshop';

vi.mock('../src/thumb', () => ({})); vi.mock('../src/audio', () => ({})); // these two draw and play as soon as they are loaded, and so need a page
beforeEach(() => { store.set('gear', '[]'); store.set('looks', '{}'); store.set('own', '[]'); store.set('purse', '0'); });
describe('places', () => {
  it('have a short word each, never the same one twice within paint, parts or stickers', () => {
    for (const k of KINDS) for (const group of [['body', 'trim'], ['top', 'tail', 'wheels'], ['side', 'deck']]) { const w = slotsOf(k).filter(s => group.includes(s)).map(s => called(k, s)); expect(new Set(w).size, `${k}: ${w}`).toBe(w.length); for (const x of w) expect(x, k).toMatch(/^[A-Z][a-z ]{2,9}$/); }
  });
  it('are called what they are: wings where there are wings, wheels only where they can be changed', () => {
    expect(KINDS.map(k => called(k, 'deck'))).toEqual(KINDS.map(k => k === 'plane' || k === 'paper' ? 'Wings' : 'Top')); expect(KINDS.filter(k => slotsOf(k).some(s => called(k, s) === 'Wheels')).sort()).toEqual(['bike', 'car']);
  });
});
describe('an empty place', () => {
  it('shows what goes there, by kind, and nothing that this vehicle cannot wear', () => {
    const of = (id: string) => blank(spec(id), 'top').split('/').pop(); expect(of('tigertail')).toBe('car_top.webp'); expect(of('nightowl')).toBe('nightowl_top.webp'); expect(itemsFor(spec('nightowl'), 'top').map(i => i.id)).toContain('duck');
    for (const s of SPECS) for (const p of slotsOf(s.kind).slice(2)) expect(existsSync(`public/${blank(s, p).replace(/^\//, '')}`), `${s.id} ${p}`).toBe(true);
  });
});
describe('the main button', () => {
  it('asks nothing for what is free, unlocked, or as it came', () => { expect(deal(undefined)).toBe('done'); expect(deal(item('duck'))).toBe('done'); store.set('gear', '["crown"]'); expect(deal(item('crown'))).toBe('done'); });
  it('unlocks from the very star that makes it enough', () => { const c = item('crown')!; expect(deal(c)).toBe('short'); earn(c.price - 1); expect(deal(c)).toBe('short'); earn(1); expect(deal(c)).toBe('unlock'); });
});
describe('leaving', () => {
  it('points out once each thing that is only tried on, wherever it is', () => {
    const told = new Set<string>(), look = { body: 'sky', top: 'duck', tail: 'pipes' }; expect(loose('car', { top: 'duck' }, told)).toBeUndefined();
    expect(loose('car', look, told)).toBe('body'); told.add('bodysky'); expect(loose('car', look, told)).toBe('tail'); told.add('tailpipes'); expect(loose('car', look, told)).toBeUndefined(); expect(loose('car', { ...look, body: 'mint' }, told)).toBe('body');
  });
});
describe('the tin of paint', () => {
  it('holds the own colour of each vehicle that is as it came', () => { expect(SPECS.length).toBe(46); for (const s of SPECS) for (const z of ['body', 'trim'] as const) { expect(ZONES[s.id]?.[z], `${s.id} ${z}`).toMatch(/^#[0-9a-f]{6}$/); expect(tin(s, z), s.id).toContain(`--c:${ZONES[s.id][z]}`); } });
  it('holds the paint it wears', () => { const s = spec('plumcrunch'); wear(s, { body: 'cherry' }); expect(tin(s, 'body')).toContain('/cherry.webp'); expect(tin(s, 'body')).not.toContain('--c'); expect(tin(s, 'trim')).toContain(ZONES.plumcrunch.trim); });
});
