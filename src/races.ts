import type { Layout } from './layout';
import type { Kind } from './specs';
import type { Art } from './art';

/** What a file in src/races exports. ART adds printed things (posters, labels) used only in that room, as art_<name>. */
export interface RaceModule { layout(): Layout; ART?: Record<string, Art> }
export interface RaceInfo {
  id: string; house: number; title: string; sub: string; kind: Kind; /** Vehicle for the second leg, if there is one. */ then?: Kind;
  color: string; /** Changes when the course does, so old records do not stand against a different lap. */ rev?: number; /** Added to the rivals' skill, to even out easy and hard courses. */ harder?: number; /** The same for the second leg, where there is one. */ harderThen?: number;
  /** Which room sound suits it. The music goes with the vehicle. */ mood: 'kitchen' | 'cosy' | 'attic' | 'garden' | 'seaside' | 'games' | 'garage' | 'tower' | 'van' | 'sky';
  /** Rooms whose keys open this one; all of them are needed. The first room of a house has none. */ after?: string[];
  load(): Promise<RaceModule>;
}
/** level: how strong the rivals are in this house, 0 the easiest. The one number to turn; see rivalry(). */
export const HOUSES = [{ name: 'Family Home', color: '#ffd21f', level: 0 }, { name: 'Grandma\u2019s House', color: '#ff2f8e', level: 1 }, { name: 'Beach House', color: '#58f0ff', level: 2 }, { name: 'Ice Cream Van', color: '#ff8fb8', level: 2 }, { name: 'Over the Rooftops', color: '#7fd0ff', level: 2 }];
/** The places after the three houses: the van that stands in the street, a surprise for whoever has won every room, and the air between the houses, which opens with the last of them. */
export const VAN = 3, SKY = 4;
/** false takes these two out of the game again; then only ?all shows them. */
export const BONUS = true;
export const RACES: RaceInfo[] = [
  { id: 'dining', house: 0, title: 'Dining Table GP', sub: 'Three laps round breakfast', kind: 'car', color: '#ffd21f', rev: 6, harder: -0.034, mood: 'kitchen', load: () => import('./races/dining') },
  { id: 'living', house: 0, title: 'Living Room Air Race', sub: 'Three laps through every ring', kind: 'plane', color: '#58f0ff', rev: 5, harder: -0.069, mood: 'cosy', after: ['dining'], load: () => import('./races/living') },
  { id: 'bedroom', house: 0, title: 'Bedtime Glide', sub: 'Paper planes over the bunk beds', kind: 'paper', color: '#8f7bff', rev: 3, harder: -0.1, mood: 'cosy', after: ['dining'], load: () => import('./races/bedroom') },
  { id: 'garage', house: 0, title: 'Garage Scramble', sub: 'Bikes, ramps and a patch of oil', kind: 'bike', color: '#ff5a3c', rev: 3, harder: 0.103, mood: 'garage', after: ['dining'], load: () => import('./races/garage') },
  { id: 'kitchen', house: 0, title: 'Kitchen Final', sub: 'Worktops, sinks and a spilled bag of flour', kind: 'car', color: '#ff7a1a', rev: 3, harder: 0.115, mood: 'kitchen', after: ['living', 'bedroom'], load: () => import('./races/kitchen') },
  { id: 'sewing', house: 1, title: 'Sewing Table Sprint', sub: 'Mind the needle', kind: 'car', color: '#ff2f8e', rev: 3, harder: 0.096, mood: 'cosy', load: () => import('./races/sewing') },
  { id: 'attic', house: 1, title: 'Attic Squadron', sub: 'Planes among the rafters', kind: 'plane', color: '#ffb347', rev: 3, harder: -0.01, mood: 'attic', after: ['sewing'], load: () => import('./races/attic') },
  { id: 'stairs', house: 1, title: 'Staircase Swoop', sub: 'Down the stairs, up on warm air', kind: 'paper', color: '#35c95a', rev: 3, harder: -0.039, mood: 'attic', after: ['sewing'], load: () => import('./races/stairs') },
  { id: 'tower', house: 1, title: 'Clock Tower Climb', sub: 'Helicopters, gears and a swinging pendulum', kind: 'copter', color: '#58c8ff', rev: 1, harder: -0.072, mood: 'tower', after: ['sewing'], load: () => import('./races/tower') },
  { id: 'garden', house: 1, title: 'Garden Room Final', sub: 'Planes, palms and hanging baskets', kind: 'plane', color: '#a4e83c', rev: 3, harder: -0.085, mood: 'garden', after: ['attic', 'stairs'], load: () => import('./races/garden') },
  { id: 'pool', house: 2, title: 'Pool Table Rally', sub: 'Green felt and rolling balls', kind: 'car', color: '#19c8a0', rev: 3, harder: 0.046, mood: 'games', load: () => import('./races/pool') },
  { id: 'balcony', house: 2, title: 'Balcony Breeze', sub: 'Paper planes in a sea wind', kind: 'paper', color: '#5cc8ff', rev: 3, harder: -0.034, mood: 'seaside', after: ['pool'], load: () => import('./races/balcony') },
  { id: 'games', house: 2, title: 'Games Room Dogfight', sub: 'Planes through the arcade', kind: 'plane', color: '#d05cff', rev: 3, harder: -0.09, mood: 'games', after: ['pool'], load: () => import('./races/games') },
  { id: 'final', house: 2, title: 'The Big One', sub: 'Drive the long table, then take off', kind: 'car', then: 'plane', color: '#ffd21f', rev: 4, harder: 0.04, harderThen: -0.008, mood: 'seaside', after: ['balcony', 'games'], load: () => import('./races/final') },
  { id: 'counter', house: 3, title: 'Sundae Speedway', sub: 'Round the scoops and through the sauce', kind: 'car', color: '#ff8fb8', rev: 1, harder: 0.05, mood: 'van', load: () => import('./races/counter') },
  { id: 'freezer', house: 3, title: 'Deep Freeze', sub: 'Bikes, ice and lolly-stick ramps', kind: 'bike', color: '#8fe0ff', rev: 1, harder: 0.089, mood: 'van', after: ['counter'], load: () => import('./races/freezer') },
  { id: 'cab', house: 3, title: 'The Last Scoop', sub: 'From the counter to the dashboard and back', kind: 'car', color: '#ffd21f', rev: 1, harder: 0.056, mood: 'van', after: ['freezer'], load: () => import('./races/cab') },
  { id: 'rooftops', house: 4, title: 'Rooftop Run', sub: 'From the Family Home to the sea and back', kind: 'plane', color: '#ffb347', rev: 1, harder: 0.001, mood: 'sky', load: () => import('./races/rooftops') },
  { id: 'airmail', house: 4, title: 'Airmail', sub: 'A letter to Grandma, and her answer', kind: 'paper', color: '#a4e83c', rev: 1, harder: 0.021, mood: 'sky', load: () => import('./races/airmail') },
  { id: 'lighthouse', house: 4, title: 'Lighthouse Lift', sub: 'Helicopters from the clock tower to the lighthouse', kind: 'copter', color: '#58c8ff', rev: 1, harder: -0.003, mood: 'sky', load: () => import('./races/lighthouse') },
];
/** How strong the rivals are. skill: added to everybody's. keen: 0 to 1, how little they give away; the keener, the closer the slower ones are to the quickest, the fewer mistakes, the less the leaders ease off. */
export interface Rivalry { skill: number; keen: number }
/** What a level adds to the rivals' skill; and what each race lost in a row takes off it, up to four, so that nobody is stuck for good. */
const STEP = .02, EASE = .0075;
/** The rivals of a race: the level of its house, evened out by the race's own `harder`, and eased a little after lost races. */
export const rivalry = (r: RaceInfo, second = false, lost = 0): Rivalry => { const { level } = HOUSES[r.house]; return { skill: STEP * level + ((second ? r.harderThen : undefined) ?? r.harder ?? 0) - EASE * Math.min(4, lost), keen: Math.min(1, level * .75) }; };
const layouts = new Map<string, Promise<Layout>>();
export const loadLayout = (r: RaceInfo, art: (extra: Record<string, Art>) => void) => { let p = layouts.get(r.id); if (!p) layouts.set(r.id, p = r.load().then(m => { if (m.ART) art(m.ART); return m.layout(); }, e => { layouts.delete(r.id); throw e; })); return p; };

