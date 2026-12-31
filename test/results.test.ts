/** The standings after a race: who is where, how far behind, and whose picture stands there. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { item } from '../src/custom';
import { RACES } from '../src/races';
import { SPECS, spec } from '../src/specs';
import { store } from '../src/store';
import thumbs from '../src/thumb?raw';

vi.stubGlobal('Image', class { dataset: Record<string, string> = {}; src = ''; }); vi.stubGlobal('window', {}); vi.stubGlobal('requestAnimationFrame', () => 0);
const files = Object.keys(import.meta.glob('../public/thumbs/*.webp')), OWN = 'data:image/webp;base64,OWN';
const { standings } = await import('../src/ui/standings'), { CASES } = await import('../src/ui/results_cases');
beforeEach(() => { store.set('looks', '{}'); });

const board = (ids: string[], me: string, times: number[]) => ids.map((id, i) => ({ id, name: spec(id).name, color: spec(id).color, time: times[i], me: id === me }));
/** Each row as a player reads it. */
const rows = (html: string) => [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map(([li, inside]) => ({ mine: /class="[^"]*\bme\b/.test(li), pic: /<img[^>]*\bsrc="([^"]*)"/.exec(inside)?.[1], words: inside.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() }));
const four = ['bluezipper', 'tigertail', 'plumcrunch', 'gumbrick'], times = [87.268, 88, 99.5, 151.004];

describe('the standings', () => {
  it('give the winner a time and everybody else the gap to the winner', () => { expect(rows(standings(board(four, 'tigertail', times))).map(r => r.words)).toEqual(['1 Blue Zipper 1:27.27', '2 Tigertail 22 +0.73', '3 Plum Crunch +12.23', '4 Gumbrick 12 +63.74']); });
  it('mark the player, and nobody else, wherever they finish', () => { for (const me of four) expect(rows(standings(board(four, me, times))).map(r => r.mine)).toEqual(four.map(id => id === me)); });
  it('give no time to a player who never got home, and still time the rivals', () => {
    const l = rows(standings(board(four, 'gumbrick', times), true)).map(r => r.words); expect(l[3]).toBe('4 Gumbrick 12 Not finished'); expect(l.slice(0, 3).join()).not.toContain('Not finished');
  });
  it('have a picture on disk of every vehicle, as the player’s and as a rival’s', () => {
    for (const s of SPECS) for (const me of [s.id, '']) { const [r] = rows(standings(board([s.id], me, [80]))); expect(r.pic, s.id).toMatch(new RegExp(`thumbs/${s.id}\\.webp$`)); expect(files, s.id).toContain(`../public/thumbs/${s.id}.webp`); }
  });
  it('show the player’s own look on the player’s row only', async () => {
    const look = { body: 'cherry' }; expect(item('cherry')).toBeDefined(); vi.resetModules(); // pictures already taken are read once
    const kept = await import('../src/store'); kept.store.set('looks', JSON.stringify({ tigertail: look }));
    const mark = /MARK = '(\w+)'/.exec(thumbs)![1]; kept.store.set('pics', JSON.stringify({ tigertail: [mark + 'body=cherry', OWN] }));
    const { standings: show } = await import('../src/ui/standings'), pic = (me: string) => rows(show(board(four, me, times)))[1].pic; expect(pic('tigertail')).toBe(OWN); expect(pic('gumbrick')).toMatch(/thumbs\/tigertail\.webp$/);
  });
});

describe('the made-up results (?screen=results:…)', () => {
  it.each(Object.entries(CASES))('%s could happen: four vehicles of the right kind, in order, and the player among them', (_, c) => {
    const race = RACES.find(r => r.id === c.race)!; expect(race.then).toBeUndefined(); expect(new Set(c.order).size).toBe(4); for (const id of c.order) expect(spec(id)?.kind, id).toBe(race.kind);
    expect(c.order).toContain(c.me); expect(c.gaps[0]).toBe(0); expect([...c.gaps].sort((a, b) => a - b)).toEqual(c.gaps); expect(c.save.save).toBeDefined(); expect((c.faster === undefined) !== (c.time === undefined)).toBe(true);
    if (c.faster !== undefined) expect(c.save.save).toMatch(new RegExp(`\\b${c.race}:`)); // slower or faster than what
  });
});
