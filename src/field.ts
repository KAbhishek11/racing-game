import { Color, SRGBColorSpace } from 'three';
import { AiCar, CAR_GRID, PlayerCar, bumpCars, nudge } from './car';
import { AiBike, PlayerBike } from './bike';
import { AiCopter, PlayerCopter } from './copter';
import { AiPlane, PLANE_GRID, PlayerPlane, bumpPlanes, nudgePlanes } from './plane';
import { clamp } from './path';
import { Racer, World, noControls } from './racers';
import { type Kind, Spec, equal, flies, vehiclesFor } from './specs';
import { colorOf } from './custom/catalog';
import type { Rivalry } from './races';
import { makeRemote } from './net/remote';

export type Player = PlayerCar | PlayerPlane;
/** A bike is a kind of car and a helicopter a kind of plane, so `instanceof` still tells road from air. */
const DRIVERS = { car: PlayerCar, bike: PlayerBike, plane: PlayerPlane, copter: PlayerCopter, paper: PlayerPlane }, RIVALS = { car: AiCar, bike: AiBike, plane: AiPlane, copter: AiCopter, paper: AiPlane };
export const makePlayer = (s: Spec, w: World): Player => new DRIVERS[w.kind](s, w, true);
export const makeRival = (s: Spec, w: World, skill: number, lane: number, waits = false): Racer => new RIVALS[w.kind](s, w, skill, lane, waits);
export const bumpRacers = (racers: Racer[], onBump: (strength: number) => void) => (flies(racers[0].world.kind) ? bumpPlanes : bumpCars)(racers, onBump);

/** How much a rival's lap time changes, in percent, for each point of speed, acceleration and handling above 5. Measured with `FAIR=1 npx vitest run test/vehicles.test.ts`. */
const PACE: Record<Kind, [number, number, number]> = { car: [-.5, -.1, 0], bike: [-.5, -.03, 0], copter: [-.33, -.01, 0], plane: [-.36, -.03, 0], paper: [-.36, 0, -.24] };
/** Evens rivals out, so that a race is as hard whoever turns up. */
const even = (s: Spec) => { const [a, b, c] = PACE[s.kind]; return 1 + (a * (s.speed - 5) + b * (s.accel - 5) + c * (s.handling - 5)) / 100; };

/** Player first, lined up at the back of the grid. When a race carries on in a new vehicle, each starts `behind` units back at speed v. `how`: how strong the rivals are, or only what is added to their skill. */
export function makeField(mine: Spec, rivals: Spec[], w: World, behind?: number[], v = 24, how: Rivalry | number = 0) {
  const { skill, keen } = typeof how === 'number' ? { skill: how, keen: 0 } : how;
  const g = flies(w.kind) ? PLANE_GRID : CAR_GRID, best = g.skills[0], player = makePlayer(mine, w), racers: Racer[] = [player, ...rivals.map((s, i) => { const r = makeRival(s, w, (best + (g.skills[i] - best) * (1 - g.closer * keen) + skill) * even(s), g.lanes[i], i === 2); (r as AiCar | AiPlane).keen = keen; return r; })];
  // Whoever was far ahead starts a second leg the same distance ahead as the others who were. They need a place each, or they would sit inside one another and never get away.
  const back = behind?.slice(); if (back) back.map((_, i) => i).sort((a, b) => behind![a] - behind![b] || a - b).forEach((i, k, all) => { if (k) back[i] = Math.max(back[i], back[all[k - 1]] + g.slot); });
  racers.forEach((r, i) => {
    const slot = i ? i - 1 : 3; r.progress = back ? -2 - back[i] : -5 - slot * g.slot; r.lateral = (slot % 2 ? 1 : -1) * g.side;
    if (r instanceof PlayerCar) r.safe = r.progress; if (r instanceof PlayerPlane) r.place(r.progress, r.lateral); else r.update(1e-5, 0, noControls(), r.progress);
    r.v = behind ? clamp(v, 24, 44) : g.v0;
  });
  return { player, racers };
}

/** The same for a race with friends: two to a row, side by side, so that nobody starts behind the other for being slower to join. `grid`: the place of each, the player's first. `carry`: a race that goes on in a new vehicle, at that speed. There everybody comes in at the line, each in a lane of their own, and the others show up as soon as they have got there too. */
export function makeFriends(chosen: Spec[], grid: number[], w: World, carry?: { v: number }) {
  const specs = chosen.map(equal);
  const air = flies(w.kind), g = air ? PLANE_GRID : CAR_GRID, player = makePlayer(specs[0], w), friends = specs.slice(1).map(s => makeRemote(s, w)), v = carry ? clamp(carry.v, 24, 44) : g.v0;
  const at = (i: number): [number, number] => carry ? [-2, (grid[i] - 1.5) * (air ? 3.4 : 2.9)] : [-5 - Math.floor(grid[i] / 2) * 2 * g.slot, (grid[i] % 2 ? 1 : -1) * g.side], [s, d] = at(0);
  if (player instanceof PlayerPlane) { player.v = v; player.place(s, d); } else { player.progress = player.safe = s; player.lateral = d; player.update(1e-5, 0, noControls()); player.v = v; }
  friends.forEach((r, i) => { r.place(...at(i + 1)); if (carry) { r.here = 1; r.left = 0; } }); return { player, racers: [player, ...friends] as Racer[] };
}
/** Keeps the player's own vehicle out of those of friends, and lets an armed one knock them away. */
export const nudgeRacers = (me: Player, racers: Racer[], onBump: (strength: number) => void) => me instanceof PlayerPlane ? nudgePlanes(me, racers, onBump) : nudge(me, racers, onBump);

/** How different two paints look; under .12 or so they are hard to tell apart from behind. Oklab, with less weight on light and dark. */
export function unlike(a: Spec, b: Spec) {
  const [p, q] = [a, b].map(s => { const { r, g, b } = new Color(s.color), l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), n = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [.6 * (.2105 * l + .7936 * m - .0041 * n), 1.978 * l - 2.4286 * m + .4506 * n, .0259 * l + .7828 * m - .8087 * n]; });
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
/** The player's vehicle as it goes by in a race: in the colour it wears now. It stays the same object when it wears its own. */
export const painted = (s: Spec): Spec => { const color = colorOf(s); return color === s.color ? s : { ...s, color }; };
/** Black paint would leave no trail and no dot on the dark map, so there it goes by a grey that can be seen. */
export function visible(s: Spec): Spec {
  const c = new Color(s.color), { h, s: sat, l } = c.getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace); return .2126 * c.r + .7152 * c.g + .0722 * c.b > .04 ? s : { ...s, color: `#${c.setHSL(h, sat, Math.max(l, .5), SRGBColorSpace).getHexString()}` };
}
/** Three others of the same kind to race against, any of them, locked ones too: a look at what there is to save up for. No two in the race wear nearly the same colour. */
export function rivalsFor(mine: Spec, random = Math.random): Spec[] {
  const left = vehiclesFor(mine.kind).filter(s => s.id !== mine.id), all = [mine];
  while (all.length < 4) { const ok = left.filter(s => all.every(o => unlike(s, o) > .12)), from = ok.length ? ok : left, s = from[Math.floor(random() * from.length)]; all.push(s); left.splice(left.indexOf(s), 1); }
  return all.slice(1);
}
