import { afterAll, describe, expect, it, vi } from 'vitest';
import { HOUSES, RACES, SKY } from '../src/races';
import { about, PLACES } from '../src/ui/places';
import { street } from '../src/ui/places/street';
import { empty } from '../src/ui/places/van_drive';

describe('the pictures of the places', () => {
  it('have a spot for every race, inside the picture, wide and upright', () => {
    expect(PLACES.length).toBe(HOUSES.length);
    PLACES.forEach((p, h) => { for (const v of [p.wide, p.tall]) { expect(v.spots.length, p.id).toBe(RACES.filter(r => r.house === h).length); for (const s of v.spots) for (const [x, y] of [...s.area, s.label]) { expect(x >= 0 && x <= 100 && y >= 0 && y <= 100, `${p.id} ${x} ${y}`).toBe(true); } } });
    for (const v of [street.wide, street.tall, empty.wide, empty.tall]) expect(v.spots.length).toBe(HOUSES.length);
  });
  it('are spoken of as what they are: only houses have rooms', () => { HOUSES.forEach((_, h) => { expect(about(h).one).toBe(h < 3 ? 'room' : 'race'); expect(JSON.stringify(about(h)).includes('house') && h > 2).toBe(false); }); });
});

describe('a race of one lap', () => {
  afterAll(() => { vi.unstubAllGlobals(); });
  it('goes out and back, and turns for home somewhere in the middle', async () => {
    for (const [k, v] of Object.entries({ location: { search: '' }, matchMedia: () => ({ matches: false }), addEventListener() {} })) vi.stubGlobal(k, v); const { turning } = await import('../src/ui/hud');
    for (const r of RACES.filter(r => r.house === SKY)) { const L = (await r.load()).layout().world, at = turning(L.path) / L.path.length; expect(L.laps, r.id).toBe(1); expect(at, r.id).toBeGreaterThan(.3); expect(at, r.id).toBeLessThan(.7); }
  });
});
