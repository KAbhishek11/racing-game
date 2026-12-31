/**
 * Every state of the results screen, for a look at it: ?screen=results:gold, or any other key of CASES. Fetched only for that.
 * The race is really driven, by the autopilot and in no time, and then ended the way the case says; the game itself works out what to show from that. So the background, the cup and what has opened are what a player would get.
 * It always runs on a made-up save (see store.ts), so nothing real is touched.
 */
import type { WebGLRenderer } from 'three';
import { drive, fly } from '../bot';
import { PlayerCar } from '../car';
import type { Player } from '../field';
import { best } from '../progress';
import { type Racer, noControls } from '../racers';
import { RACES } from '../races';
import { develop } from '../thumb';

export interface Case {
  race: string; /** Vehicle ids in the order they come home. */ order: string[]; /** Which of them is the player's. */ me: string; /** Seconds each is behind the first. */ gaps: number[];
  /** The player's time: seconds faster than the best so far (less than 0 is slower), or the time itself where there is no best yet. */ faster?: number; time?: number;
  stars: number; /** Everybody else was home and the player stood still. */ out?: boolean;
  /** The made-up save before the race, as in the address (store.ts). */ save: Record<string, string>;
}
const wins = (ids: string, at = 1) => ids.split(' ').map(id => `${id}:${at}`).join(), HOME = 'dining living bedroom garage kitchen', GRAN = 'sewing attic stairs tower garden';
const BIKES = ['starroller', 'doubleshot', 'pinkbolt', 'mudhopper'], TOY = 'starroller:body=chrome;top=propcap;tail=foxtail;wheels=doughnuts;side=rainbow';
export const CASES: Record<string, Case> = {
  /** As in the picture the redesign began with: the last gold cup of the house, on a bike the player has made their own. */
  gold: { race: 'garage', order: BIKES, me: 'starroller', gaps: [0, 2.02, 3.05, 5.5], faster: 3.64, stars: 12, save: { save: `${wins('dining living bedroom kitchen')},garage:2`, purse: '154', look: TOY, all: '' } },
  silver: { race: 'garage', order: ['pinkbolt', 'mudhopper', 'milkround', 'doubleshot'], me: 'mudhopper', gaps: [0, .84, 1.97, 4.4], time: 95.21, stars: 9, save: { save: 'dining:1,living:2', purse: '4', own: 'mudpup' } },
  bronze: { race: 'dining', order: ['gumbrick', 'bluezipper', 'tigertail', 'mudpup'], me: 'tigertail', gaps: [0, 1.13, 1.6, 6.02], faster: .42, stars: 7, save: { save: 'dining:4', purse: '5' } },
  norecord: { race: 'living', order: ['wasp', 'redkite', 'longnose', 'twinfang'], me: 'wasp', gaps: [0, .31, 2.2, 7.45], faster: -2.38, stars: 11, save: { save: wins(HOME), purse: '61', own: 'puddle,biscuit,mudpup' } },
  lost: { race: 'dining', order: ['bluezipper', 'plumcrunch', 'gumbrick', 'tigertail'], me: 'tigertail', gaps: [0, .72, 1.44, 4.13], time: 91.4, stars: 6, save: { save: '', purse: '0' } },
  out: { race: 'garden', order: ['redkite', 'kingfisher', 'longnose', 'wasp'], me: 'wasp', gaps: [0, 1.9, 3.3, 40], time: 150, stars: 3, out: true, save: { save: `${wins(HOME)},${wins('sewing attic stairs', 2)}`, purse: '31', own: 'puddle' } },
  /** The first cup of all opens three rooms. */
  opened: { race: 'dining', order: ['plumcrunch', 'tigertail', 'bluezipper', 'gumbrick'], me: 'plumcrunch', gaps: [0, .9, 2.61, 3.3], time: 84.37, stars: 13, save: { save: '', purse: '0' } },
  final: { race: 'living', order: ['longnose', 'twinfang', 'puddle', 'wasp'], me: 'twinfang', gaps: [0, .55, 3.18, 5.07], time: 99.08, stars: 8, save: { save: 'dining:1,bedroom:3', purse: '12' } },
  house: { race: 'kitchen', order: ['gumbrick', 'mudpup', 'tigertail', 'noodle'], me: 'gumbrick', gaps: [0, 1.35, 1.88, 2.94], time: 102.76, stars: 14, save: { save: `${wins('dining living')},bedroom:2,garage:3`, purse: '40', own: 'mudpup' } },
  secret: { race: 'games', order: ['kingfisher', 'hotpepper', 'ringwing', 'wasp'], me: 'kingfisher', gaps: [0, .48, 1.2, 4.9], time: 93.5, stars: 15, save: { save: `${wins(HOME)},${wins(GRAN)},${wins('pool balcony final', 2)}`, purse: '88', own: 'puddle,biscuit,ringwing,kingfisher' } },
  unlock: { race: 'garage', order: ['milkround', 'doubleshot', 'pinkbolt', 'longweekend'], me: 'doubleshot', gaps: [0, .66, 2.75, 3.4], faster: -1.02, stars: 8, save: { save: 'dining:1,living:3,garage:1', purse: '10' } },
  nostars: { race: 'living', order: ['redkite', 'wasp', 'twinfang', 'longnose'], me: 'longnose', gaps: [0, 2.4, 5.12, 11.86], faster: -9.7, stars: 0, save: { save: 'dining:2,living:3,bedroom:4', purse: '9' } },
  car: { race: 'sewing', order: ['nightowl', 'tinrocket', 'sundae', 'starhopper'], me: 'nightowl', gaps: [0, .27, 1.02, 1.95], faster: 1.18, stars: 10, save: { save: `${wins(HOME)},sewing:2`, purse: '33', own: 'mudpup,tinrocket,noodle,nightowl', look: 'nightowl:top=duck;side=n7' } },
  plane: { race: 'attic', order: ['ringwing', 'moonliner', 'redkite', 'twinfang'], me: 'moonliner', gaps: [0, .09, 3.44, 4.1], time: 88.8, stars: 12, save: { save: `${wins(HOME)},sewing:1`, purse: '20', own: 'moonliner' } },
  paper: { race: 'stairs', order: ['goldfoil', 'dart', 'glider', 'swallow'], me: 'dart', gaps: [0, 1.07, 1.71, 2.3], faster: .06, stars: 5, save: { save: `${wins(HOME)},sewing:1,stairs:3`, purse: '18' } },
  copter: { race: 'tower', order: ['clockwork', 'doublewhisk', 'redladder', 'nightshift'], me: 'redladder', gaps: [0, 1.41, 2.09, 3.87], time: 118.94, stars: 9, save: { save: `${wins(HOME)},sewing:1,attic:2`, purse: '52', own: 'doublewhisk' } },
  /** The widest names, times and gaps there are. */
  long: { race: 'attic', order: ['puddle', 'kingfisher', 'moonliner', 'biscuit'], me: 'biscuit', gaps: [0, 10.44, 12.08, 28.88], time: 148.88, stars: 14, save: { save: `${wins(HOME)},sewing:1`, purse: '488', own: 'biscuit,mudpup' } },
};

interface Stage { player: Player; racers: Racer[]; time: number; count: number; done: number; out?: boolean; got: number; intro?: object; home: number; fresh: boolean }
/** What main.ts lends: a way to start this race with these vehicles, the player's first, and to see it once it is there. */
export interface Game { start(race: number, ids: string[]): Promise<void>; race(): Stage | undefined; /** The camera goes to its place at once. */ cut(): void; renderer: WebGLRenderer }

export async function stage(name: string, g: Game) {
  const c = CASES[name]; if (!c) { console.error(`No such case: ${name}. There are ${Object.keys(CASES).join(', ')}.`); return; }
  // The save is read when the page loads, so a visit without one comes back with it.
  const url = new URL(location.href); if (!url.searchParams.has('save')) { for (const [k, v] of Object.entries(c.save)) if (!url.searchParams.has(k)) url.searchParams.set(k, v); location.replace(url); return; }
  const i = RACES.findIndex(r => r.id === c.race), ids = [c.me, ...c.order.filter(id => id !== c.me)]; await g.start(i, ids);
  let r = g.race(); while (!r) { await new Promise(f => setTimeout(f, 30)); r = g.race(); }
  end(r, c, (best(RACES[i]) ?? 0) - (c.faster ?? 0)); g.cut(); develop(g.renderer); // a player comes by a menu, after which pictures can be taken
}
/** Drives the race to where it ends, keeping the rivals as far from the player as the case has them. */
function end(r: Stage, c: Case, time: number) {
  const p = r.player, h = 1 / 60, say = p.onEvent, L = p.world.path.length * p.world.laps, late = (x: Racer) => c.gaps[c.order.indexOf(x.spec.id)] - c.gaps[c.order.indexOf(c.me)]; p.onEvent = () => {};
  document.querySelector('#ui .intro')?.remove(); r.intro = undefined; r.count = 0; r.home = 0;
  const stop = c.out ? L * .3 : Infinity; let t = 0, still = 0;
  while (!p.finish && still < 3 && t < 400) {
    t += h; const halt = p.progress > stop; if (halt) still += h;
    (p as Racer).update(h, t, halt ? noControls() : p instanceof PlayerCar ? drive(p) : fly(p), p.progress);
    for (const x of r.racers) if (x !== p) { const ahead = x.progress - (p.progress - Math.max(-6, Math.min(6, late(x))) * 30); for (let n = c.out ? 1 : ahead > 4 ? 0 : ahead < -8 ? 2 : 1; n--;) x.update(h, t, noControls(), p.progress); }
  }
  if (!p.finish && !c.out) console.error('The autopilot never got home in', c.race);
  const mine = c.time ?? time; for (const x of r.racers) { x.finish = x === p && c.out ? 0 : mine + late(x); (x as unknown as { now: number }).now = mine; }
  p.onEvent = say; r.time = mine; r.got = c.stars; r.out = c.out; r.fresh = true; r.done = 1; // the camera has the rest of the pause before the results to come round
}
