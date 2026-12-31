import type * as THREE from 'three';
import type { Layout } from '../layout';
import { VAN } from './van';
import { HOUSE } from './house';
import { SHORE } from './shore';

/** What a climate is made from. Brightness goes by `level`, the average of the room in the units of its light maps. */
export interface Setting { layout: Layout; level: number; exposure: number; sun: THREE.Vector3; sunColor: THREE.Color; /** The weakest devices: as good as nothing extra. */ lite: boolean }
/**
 * What tells a place from any other apart from its models: cold mist, chalk in the air, spray, damp glass. Seen in the menus and in the race, only for show, and never in the way of the road or the gates.
 * One is made for each room when it is loaded (rooms.ts).
 */
export interface Climate {
  /** Things added to the room. They cast no shadow and nothing collides with them. */ add?: THREE.Object3D[];
  /**
   * Worked into the shader of everything with baked light. `uniforms` and `head` go to the start of the fragment shader; `cover` runs once `diffuseColor` is known, `haze` last, on `outgoingLight`.
   * Both can use vec3 `climateAt`, the place in the room, and `climateUp`, the direction the surface faces there (as modelled, without bumps), and `uLevel`, a white surface in average light.
   */
  shade?: { uniforms: Record<string, THREE.IUniform>; head: string; cover?: string; haze?: string };
  /** t: seconds. moving: false for people who asked for less motion, and for still pictures: everything is there but stands. race: false on the title and in the garage. */
  tick?(t: number, moving: boolean, race: boolean): void;
  /** Frees GPU memory of what is in `add`. It uploads again if the room is used later. */ release?(): void;
}
export type Make = (s: Setting) => Climate | undefined;

const CLIMATES: Record<string, Make> = { ...VAN, ...HOUSE, ...SHORE };
export const climate = (s: Setting) => CLIMATES[s.layout.id]?.(s);
