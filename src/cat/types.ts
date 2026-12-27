/** One place where the calico sleeps, in the units of its room. */
export interface Nap {
  /** The point of the cushion, floor or shelf right under the middle of her. */ at: [x: number, y: number, z: number];
  /** Degrees about y. At 0 her sleeping face is on the +z side of her and she looks towards +z when she wakes. */ ry: number;
  /** Length of the curled-up cat from back to paws, in room units. Judge it by the furniture beside her: a curled cat is about 42 cm. */ size: number;
  /** Corrections to the light worked out from the room: 1 leaves it alone. */ light?: number; /** How much direct sun is on her, 0 to 1. Worked out from the windows if left out. */ sun?: number;
  /** Degrees she leans to follow a slope, about x and z. */ lean?: [number, number];
}
/** Where the lens stands for the picture she is in, in degrees as in src/hero.ts. What is left out stays as the shot has it. */
export interface View { az?: number; el?: number; /** How far off things are fully soft, in place of the shot's own second focus distance. */ focus?: number }
/** Where she sleeps on the home screen; `tall` changes part of it on an upright page. */
export interface HomeNap extends Nap { view?: View; tall?: Partial<Nap> & { view?: View } }
/** What she may do. She is asleep nearly all the time. */
export type CatMood = 'sleep' | 'tail' | 'ear' | 'wake';
