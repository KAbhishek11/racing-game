import type { PatchKind, SurfaceKind } from './path';

export type Kind = 'car' | 'plane' | 'paper';
export const flies = (k: Kind) => k !== 'car';
/** Ratings are 1-10 and are what the menu shows; the physics numbers below derive from them. */
export interface Spec { /** Stars needed to unlock it; 0 is there from the start. */ price: number; id: string; name: string; kind: Kind; tag: string; color: string; speed: number; accel: number; handling: number; boost: number }

/** In each kind the four starters come first, then the rest in order of price. */
export const SPECS: Spec[] = [
  { id: 'tigertail', name: 'Tigertail 22', kind: 'car', tag: 'All engine. Brake early.', color: '#ffd21f', speed: 10, accel: 5, handling: 4, boost: 7, price: 0 },
  { id: 'plumcrunch', name: 'Plum Crunch', kind: 'car', tag: 'Good at everything.', color: '#ff7a1a', speed: 7, accel: 7, handling: 7, boost: 6, price: 0 },
  { id: 'gumbrick', name: 'Gumbrick 12', kind: 'car', tag: 'Glued to the corners.', color: '#ff2f8e', speed: 5, accel: 6, handling: 10, boost: 6, price: 0 },
  { id: 'bluezipper', name: 'Blue Zipper', kind: 'car', tag: 'Gone before you blink.', color: '#1f7bf2', speed: 7, accel: 10, handling: 6, boost: 4, price: 0 },
  { id: 'mudpup', name: 'Mud Pup', kind: 'car', tag: 'Climbs over anything.', color: '#7bc62d', speed: 7, accel: 8, handling: 8, boost: 5, price: 20 },
  { id: 'tinrocket', name: 'Tin Rocket', kind: 'car', tag: 'Wind it up and let go.', color: '#e8412a', speed: 9, accel: 4, handling: 6, boost: 8, price: 35 },
  { id: 'noodle', name: 'Noodle Rod', kind: 'car', tag: 'Huge back wheels. Huge noise.', color: '#18c5b5', speed: 8, accel: 9, handling: 5, boost: 6, price: 50 },
  { id: 'nightowl', name: 'Night Owl', kind: 'car', tag: 'Two wheels are plenty.', color: '#8a5cff', speed: 8, accel: 8, handling: 9, boost: 4, price: 70 },
  { id: 'sundae', name: 'Sundae Driver', kind: 'car', tag: 'Ice cream first. Always.', color: '#ffa6cf', speed: 7, accel: 6, handling: 8, boost: 9, price: 95 },
  { id: 'starhopper', name: 'Star Hopper', kind: 'car', tag: 'Six wheels and a rocket.', color: '#f2ead8', speed: 9, accel: 8, handling: 7, boost: 8, price: 130 },
  { id: 'wasp', name: 'Tiger Wasp', kind: 'plane', tag: 'Good at everything.', color: '#ffd21f', speed: 7, accel: 7, handling: 7, boost: 6, price: 0 },
  { id: 'longnose', name: 'Longnose 4', kind: 'plane', tag: 'Hates turning. Loves winning.', color: '#1f7bf2', speed: 10, accel: 5, handling: 4, boost: 7, price: 0 },
  { id: 'twinfang', name: 'Twinfang 03', kind: 'plane', tag: 'Threads any needle.', color: '#58f0ff', speed: 5, accel: 6, handling: 10, boost: 6, price: 0 },
  { id: 'redkite', name: 'Red Kite', kind: 'plane', tag: 'Saves it all for the boost.', color: '#ff2f8e', speed: 6, accel: 7, handling: 6, boost: 10, price: 0 },
  { id: 'puddle', name: 'Puddle Jumper', kind: 'plane', tag: 'Lands in the bath.', color: '#e8412a', speed: 7, accel: 9, handling: 7, boost: 6, price: 20 },
  { id: 'biscuit', name: 'Biscuit Biplane', kind: 'plane', tag: 'Two wings are better.', color: '#d9a25a', speed: 6, accel: 8, handling: 9, boost: 6, price: 35 },
  { id: 'ringwing', name: 'Ring Wing', kind: 'plane', tag: 'Round and round it goes.', color: '#ff8a1f', speed: 8, accel: 6, handling: 7, boost: 7, price: 50 },
  { id: 'kingfisher', name: 'Kingfisher', kind: 'plane', tag: 'Dives like it means it.', color: '#19c8a0', speed: 9, accel: 8, handling: 6, boost: 6, price: 70 },
  { id: 'hotpepper', name: 'Hot Pepper', kind: 'plane', tag: 'Too spicy to hold.', color: '#ff4a2b', speed: 8, accel: 7, handling: 5, boost: 9, price: 95 },
  { id: 'moonliner', name: 'Moonliner', kind: 'plane', tag: 'Next stop, the ceiling.', color: '#f2ead8', speed: 9, accel: 7, handling: 7, boost: 7, price: 130 },
  { id: 'dart', name: 'Homework Dart', kind: 'paper', tag: 'Thrown hard. Goes far.', color: '#ffd21f', speed: 10, accel: 7, handling: 4, boost: 5, price: 0 },
  { id: 'glider', name: 'Sunday Glider', kind: 'paper', tag: 'Floats on anything warm.', color: '#1f7bf2', speed: 5, accel: 5, handling: 8, boost: 8, price: 0 },
  { id: 'looper', name: 'Comic Looper', kind: 'paper', tag: 'Folded from page one.', color: '#ff2f8e', speed: 6, accel: 6, handling: 10, boost: 5, price: 0 },
  { id: 'mapwing', name: 'Map Wing', kind: 'paper', tag: 'Knows the way.', color: '#35c95a', speed: 7, accel: 7, handling: 7, boost: 6, price: 0 },
  { id: 'newsflyer', name: 'Daily Flyer', kind: 'paper', tag: 'Yesterday\u2019s news, today\u2019s winner.', color: '#b9b2a3', speed: 7, accel: 8, handling: 7, boost: 6, price: 20 },
  { id: 'giftwrap', name: 'Gift Wrap', kind: 'paper', tag: 'Saved from a birthday.', color: '#ff5a4d', speed: 6, accel: 7, handling: 8, boost: 8, price: 35 },
  { id: 'tuneglider', name: 'Paper Tune', kind: 'paper', tag: 'Hums through the bends.', color: '#c79a4b', speed: 7, accel: 6, handling: 10, boost: 6, price: 50 },
  { id: 'blueprint', name: 'Blueprint', kind: 'paper', tag: 'Measured twice. Folded once.', color: '#2f7fe0', speed: 9, accel: 7, handling: 5, boost: 6, price: 70 },
  { id: 'swallow', name: 'Paper Swallow', kind: 'paper', tag: 'Forked tail, quick turns.', color: '#8f7bff', speed: 7, accel: 9, handling: 10, boost: 6, price: 95 },
  { id: 'goldfoil', name: 'Golden Wrapper', kind: 'paper', tag: 'The chocolate was good too.', color: '#f4b82e', speed: 8, accel: 8, handling: 8, boost: 8, price: 130 },
];
export const spec = (id: string) => SPECS.find(s => s.id === id)!;

export function tuning(s: Spec) {
  const car = s.kind === 'car', paper = s.kind === 'paper';
  return {
    top: car ? 36 + s.speed * .2 : paper ? 37.6 + s.speed * .27 : 40.1 + s.speed * .28,
    accel: 13 + s.accel * 2.1,
    turn: car ? 1.35 + s.handling * .045 : paper ? 2.74 + s.handling * .015 : 2.84 + s.handling * .012,
    /** Speed lost by running wide in a bend; good handling loses less. */ scrub: 2.4 - s.handling * .1,
    boostTop: car ? 1.15 + s.boost * .009 : 1.155 + s.boost * .01,
    boostDrain: .5 - s.boost * .018,
    /** Planes: how quickly it banks. */ roll: paper ? 9 + s.handling * .15 : 11 + s.handling * .15,
    /** Paper planes: share of its spare speed lost to the air each second, speed gained from a hoop, and from a full gust. */ drag: .53 - s.speed * .008, lift: 3 + s.accel * .12, gust: 8 + s.boost * .45,
  };
}
export type Tuning = ReturnType<typeof tuning>;

/** How each surface feels under a car, as a light touch on the numbers above: top speed, and how firmly the wheels hold. */
export const SURFACES: Record<SurfaceKind, { speed: number; grip: number }> = {
  track: { speed: 1, grip: 1 }, table: { speed: .99, grip: .96 }, cloth: { speed: .97, grip: 1.1 }, wood: { speed: 1, grip: .98 },
  metal: { speed: 1.01, grip: .86 }, book: { speed: 1, grip: .95 }, card: { speed: .99, grip: 1 },
  stone: { speed: 1.01, grip: .9 }, felt: { speed: .97, grip: 1.08 },
};
/**
 * Spills. Below `safe` you roll through without a thought; the faster over it you are, the more grip goes.
 * slip: share of grip lost flat out. drag: share of top speed lost. shake: how rough it is.
 */
export const PATCHES: Record<PatchKind, { safe: number; slip: number; drag: number; shake: number; color: string }> = {
  flour: { safe: 27, slip: .7, drag: .04, shake: 0, color: '#fbf6ea' }, milk: { safe: 24, slip: .75, drag: .06, shake: 0, color: '#ffffff' },
  butter: { safe: 18, slip: .9, drag: 0, shake: 0, color: '#ffe27a' }, ice: { safe: 20, slip: .85, drag: 0, shake: 0, color: '#dff4ff' },
  honey: { safe: 0, slip: -.3, drag: .42, shake: 0, color: '#e79a1c' }, crumbs: { safe: 20, slip: .2, drag: .12, shake: 1, color: '#c98f4e' },
};
export const vehiclesFor = (k: Kind) => SPECS.filter(s => s.kind === k);
/** The four that everybody has. Pictures of the races are taken with these. */
export const starters = (k: Kind) => vehiclesFor(k).filter(s => !s.price);
