/**
 * What a vehicle can wear: paint, parts and stickers, what each costs, and what the player has unlocked and put on.
 * It is all for looks. Nothing here changes how a vehicle drives, so no race is ever won by a hat.
 * An item is unlocked once, with stars, and then fits every vehicle of the kinds it is made for. Vehicles keep their own looks.
 */
import { purse, spend } from '../purse';
import { type Kind, type Spec, spec } from '../specs';
import { everything, read, store } from '../store';

/** Places on a vehicle. body, trim: its two paints. top, tail, wheels: parts; top is the roof of a car, the helmet of a rider, the back of a plane, the belly of a helicopter. side, deck: stickers, on both flanks and on what is seen from above. */
export type Slot = 'body' | 'trim' | 'top' | 'tail' | 'wheels' | 'side' | 'deck';
export type Sort = 'paint' | 'part' | 'sticker';
/** How a paint looks: gloss toy enamel, dull rubber, metallic lacquer, polished metal, flakes of glitter, mother of pearl, one that glows, one that changes with the angle. */
export type Finish = 'gloss' | 'matt' | 'candy' | 'metal' | 'glitter' | 'pearl' | 'glow' | 'shift';
export interface Item { id: string; name: string; sort: Sort; /** Where it can go. */ slots: Slot[]; /** Kinds it is made for; all of them if left out. */ kinds?: Kind[]; /** Vehicles of these kinds that have no place for it. */ not?: string[]; /** Stars; 0 is there from the start. */ price: number; /** Paints only. */ color?: string; finish?: Finish }

const paint = (id: string, name: string, color: string, price: number, finish: Finish = 'gloss'): Item => ({ id, name, sort: 'paint', slots: ['body', 'trim'], price, color, finish });
const part = (id: string, name: string, slot: Slot, kinds: Kind[], price: number, not?: string[]): Item => ({ id, name, sort: 'part', slots: [slot], kinds, price, not });
const sticker = (id: string, name: string, price: number): Item => ({ id, name, sort: 'sticker', slots: ['side', 'deck'], price });
const SOLID: Kind[] = ['car', 'bike', 'plane', 'copter'], ROLL: Kind[] = ['car', 'bike'], AIR: Kind[] = ['plane', 'copter'], CAR: Kind[] = ['car'], BIKE: Kind[] = ['bike'], PLANE: Kind[] = ['plane'], COPTER: Kind[] = ['copter'], PAPER: Kind[] = ['paper'];
/** Races with the cars, but is a motorbike: no roof, no bonnet, no boot. */ const NO_CAR = ['nightowl'];

/** Free ones first, then by price: the order in which the workshop shows those of one place. What a vehicle can wear suits its kind: no party hat on a plane. */
export const ITEMS: Item[] = [
  paint('cherry', 'Cherry', '#d3121f', 0), paint('tangerine', 'Tangerine', '#f26a0c', 0), paint('lemon', 'Lemon', '#f7c400', 0), paint('lime', 'Lime', '#5fbf1f', 0), paint('blueberry', 'Blueberry', '#1560d8', 0), paint('bubblegum', 'Bubblegum', '#ef3c8f', 0),
  paint('sky', 'Sky', '#58b9f2', 5), paint('mint', 'Mint', '#7fdcb4', 5), paint('milk', 'Milk', '#f1efe8', 5), paint('grape', 'Grape', '#6d2fb0', 6), paint('lagoon', 'Lagoon', '#0f9f98', 6), paint('liquorice', 'Liquorice', '#17171b', 8),
  paint('rubber', 'Tyre Black', '#26272b', 12, 'matt'), paint('candy', 'Candy Apple', '#c00a24', 15, 'candy'), paint('copper', 'Copper Pan', '#c8713f', 20, 'metal'), paint('pearl', 'Pearl Button', '#efe6ee', 25, 'pearl'), paint('glitter', 'Glitter Glue', '#b02ad0', 25, 'glitter'),
  paint('chrome', 'Silver Spoon', '#dfe3e8', 30, 'metal'), paint('nightlight', 'Night Light', '#8dff5a', 30, 'glow'), paint('gold', 'Gold Coin', '#f0b02c', 35, 'metal'), paint('beetle', 'Beetle', '#12806a', 40, 'shift'),

  // cars: things that go on a roof, a bonnet or a boot
  part('duck', 'Rubber Duck', 'top', CAR, 0), part('lamps', 'Rally Lamps', 'top', CAR, 0, NO_CAR), part('scoop', 'Air Scoop', 'top', CAR, 10, NO_CAR), part('sign', 'Taxi Sign', 'top', CAR, 14, NO_CAR), part('siren', 'Blue Light', 'top', CAR, 18), part('cases', 'Roof Rack', 'top', CAR, 24), part('blower', 'Big Engine', 'top', CAR, 35),
  part('flag', 'Flag', 'tail', ROLL, 0), part('spoiler', 'Spoiler', 'tail', CAR, 5), part('spare', 'Spare Wheel', 'tail', CAR, 8, NO_CAR), part('saddlebags', 'Saddlebags', 'tail', BIKE, 8), part('cans', 'Tin Cans', 'tail', ROLL, 12), part('pipes', 'Big Pipes', 'tail', CAR, 22, /* its own big key hides them */ ['tinrocket']), part('foxtail', 'Fox Tail', 'tail', BIKE, 24), part('teddy', 'Teddy Bear', 'tail', BIKE, 28),
  // bikes: on the helmet of the rider
  part('mohawk', 'Mohawk', 'top', BIKE, 0), part('partyhat', 'Party Hat', 'top', BIKE, 0), part('ears', 'Cat Ears', 'top', BIKE, 5), part('propcap', 'Propeller Cap', 'top', BIKE, 15), part('spikes', 'Dinosaur Spikes', 'top', BIKE, 20), part('horns', 'Horns', 'top', BIKE, 25), part('crown', 'Crown', 'top', BIKE, 35),
  // planes: on the spine; helicopters: under the belly, clear of the blades
  part('fin', 'Shark Fin', 'top', PLANE, 0), part('aerial', 'Aerial', 'top', PLANE, 5), part('beacon', 'Red Beacon', 'top', PLANE, 10), part('radar', 'Radar Dish', 'top', PLANE, 20), part('jetpod', 'Jet Engine', 'top', PLANE, 30),
  part('searchlight', 'Searchlight', 'top', COPTER, 0), part('bucket', 'Water Bucket', 'top', COPTER, 5), part('ladder', 'Rope Ladder', 'top', COPTER, 10), part('crate', 'Cargo Crate', 'top', COPTER, 16), part('magnet', 'Magnet', 'top', COPTER, 24),
  part('banner', 'Banner', 'tail', AIR, 0), part('streamers', 'Streamers', 'tail', AIR, 5), part('windsock', 'Windsock', 'tail', AIR, 10), part('kitetail', 'Kite Tail', 'tail', PLANE, 14), part('windkey', 'Wind-up Key', 'tail', SOLID, 18), part('bottlerocket', 'Bottle Rocket', 'tail', ['car', 'plane'], 32),
  part('buttons', 'Coat Buttons', 'wheels', ROLL, 0), part('caps', 'Bottle Caps', 'wheels', ROLL, 8), part('reels', 'Cotton Reels', 'wheels', ROLL, 12), part('biscuits', 'Biscuits', 'wheels', ROLL, 16), part('records', 'Records', 'wheels', ROLL, 20), part('doughnuts', 'Doughnuts', 'wheels', ROLL, 25), part('goldspokes', 'Gold Spokes', 'wheels', ROLL, 35),
  part('paperclip', 'Paper Clip', 'top', PAPER, 0), part('peg', 'Clothes Peg', 'top', PAPER, 6), part('bow', 'Gift Bow', 'top', PAPER, 12), part('crane', 'Paper Crane', 'top', PAPER, 24),
  part('ribbon', 'Ribbon', 'tail', PAPER, 0), part('paperchain', 'Paper Chain', 'tail', PAPER, 8), part('buttonstring', 'Button String', 'tail', PAPER, 18),

  sticker('star', 'Star', 0), sticker('bolt', 'Lightning', 0), sticker('stripes', 'Racing Stripes', 0),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => sticker(`n${n}`, `Number ${n}`, 0)),
  sticker('paw', 'Paw Print', 4), sticker('plaster', 'Plaster', 4), sticker('fruit', 'Fruit Label', 5), sticker('checks', 'Chequers', 5), sticker('splat', 'Paint Splat', 6), sticker('fishbone', 'Fish Bone', 6), sticker('flames', 'Flames', 8), sticker('fragile', 'Fragile', 8), sticker('ladybird', 'Ladybird', 10), sticker('eyes', 'Googly Eyes', 12), sticker('shark', 'Shark Teeth', 14), sticker('pirate', 'Pirate', 16), sticker('rainbow', 'Rainbow', 18), sticker('rosette', 'First Prize', 24),
];
export const item = (id: string | undefined) => ITEMS.find(i => i.id === id);
/** The places each kind of vehicle has. */
export const slotsOf = (k: Kind): Slot[] => ['body', 'trim', 'top', 'tail', ...k === 'car' || k === 'bike' ? ['wheels' as const] : [], 'side', 'deck'];
/** Asked for a vehicle, or for a kind in general. */ type For = Kind | Spec;
const kindFor = (k: For) => typeof k === 'string' ? k : k.kind;
export const fits = (i: Item, k: For, slot: Slot) => i.slots.includes(slot) && (!i.kinds || i.kinds.includes(kindFor(k))) && !(typeof k !== 'string' && i.not?.includes(k.id));
export const itemsFor = (k: For, slot: Slot) => ITEMS.filter(i => fits(i, k, slot)).sort((a, b) => a.sort === 'part' && b.sort === 'part' ? a.price - b.price : 0);

// ---------------------------------------------------------------- unlocked
const mine = () => { const l = read<unknown>('gear', []); return new Set(Array.isArray(l) ? l : []); };
export const has = (i: Item) => !i.price || everything || mine().has(i.id);
export const canGet = (i: Item) => !has(i) && purse() >= i.price;
/** Unlocks an item if there are enough stars, and says whether it did. */
export function get(i: Item) { if (!canGet(i) || !spend(i.price)) return false; store.set('gear', JSON.stringify([...mine().add(i.id)])); return true; }

// ---------------------------------------------------------------- worn
/** What is in each place. A place left out is as the vehicle came. */
export type Look = Partial<Record<Slot, string>>;
const looks = (): Record<string, unknown> => { const l = read<unknown>('looks', {}); return l && typeof l === 'object' && !Array.isArray(l) ? l as Record<string, unknown> : {}; };
/** Drops whatever does not exist, does not fit or, unless it is only tried on, is not unlocked. */
export function tidyLook(k: For, look: unknown, trying = false): Look {
  const out: Look = {}; if (!look || typeof look !== 'object') return out;
  for (const s of slotsOf(kindFor(k))) { const i = item((look as Record<string, string>)[s]); if (i && fits(i, k, s) && (trying || has(i))) out[s] = i.id; } return out;
}
export const lookOf = (s: Spec): Look => tidyLook(s, looks()[s.id]);
export const wearing = (s: Spec) => Object.keys(lookOf(s)).length > 0;
/** Saves the look of a vehicle. Things that are only being tried on are left out. */
export function wear(s: Spec, look: Look) { const all = looks(), l = tidyLook(s, look); if (Object.keys(l).length) all[s.id] = l; else delete all[s.id]; store.set('looks', JSON.stringify(all)); }
export const sameLook = (a: Look = {}, b: Look = {}) => [...new Set([...Object.keys(a), ...Object.keys(b)] as Slot[])].every(s => a[s] === b[s]);
/** The colour a vehicle goes by on the results and in its trail: that of its body paint. */
export const colorOf = (s: Spec, look: Look = lookOf(s)) => item(look.body)?.color ?? s.color;
export const kindOf = (id: string) => spec(id).kind;
