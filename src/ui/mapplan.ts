/** Where the rooms of each house stand on the map, and the way between them. One set of numbers for wide screens, one for upright ones. */
export type Pt = [number, number];
export interface Plan {
  w: number; h: number; /** Centre and width of each room, in race order. */ rooms: [number, number, number][];
  /** The way into the first room. */ start: Pt[]; /** Points passed on the way, by room numbers: '13' is from room 1 to room 3. */ via: Record<string, Pt[]>;
}
const PLANS: { wide: Plan; tall: Plan }[] = [
  { // Family Home
    wide: { w: 1000, h: 760, rooms: [[205, 556, 338], [618, 560, 356], [378, 215, 358], [805, 224, 356]], start: [[-60, 860], [-52, 660]], via: { 12: [[405, 715]], 13: [[70, 350], [110, 250]], 24: [[900, 545], [975, 420]], 34: [[582, 50]] } },
    tall: { w: 700, h: 960, rooms: [[200, 800, 340], [515, 610, 340], [200, 420, 335], [500, 225, 365]], start: [[-160, 990], [30, 940]], via: { 12: [[430, 860], [560, 800]], 13: [[40, 610]], 24: [[660, 400]], 34: [[280, 215]] } } },
  { // Grandma’s House
    wide: { w: 1000, h: 760, rooms: [[195, 562, 325], [415, 215, 415], [560, 574, 320], [845, 425, 312]], start: [[-60, 860], [-52, 660]], via: { 12: [[70, 370], [110, 270]], 13: [[360, 745]], 24: [[700, 130], [850, 190]], 34: [[760, 720], [900, 640]] } },
    tall: { w: 700, h: 960, rooms: [[195, 480, 330], [470, 215, 370], [200, 800, 330], [520, 660, 330]], start: [[-160, 330], [0, 400]], via: { 12: [[130, 260], [220, 200]], 13: [[30, 640]], 24: [[655, 420]], 34: [[420, 905], [540, 860]] } } },
  { // Beach House
    wide: { w: 1000, h: 760, rooms: [[225, 412, 326], [520, 585, 325], [500, 200, 345], [822, 362, 350]], start: [[60, 860], [70, 620]], via: { 12: [[250, 660]], 13: [[210, 200]], 24: [[740, 660], [820, 600]], 34: [[760, 110]] } },
    tall: { w: 700, h: 960, rooms: [[195, 650, 340], [505, 775, 320], [190, 290, 340], [505, 440, 355]], start: [[-160, 900], [40, 850]], via: { 12: [[260, 850]], 13: [[40, 460]], 24: [[670, 610]], 34: [[370, 180], [470, 190]] } } },
];
export const planOf = (house: number, tall: boolean): Plan => PLANS[house][tall ? 'tall' : 'wide'];
