import { Path, V } from './path';
import { Collider, Gate, World } from './racers';

/**
 * Where things are, not what they look like. Each race has a file in src/races with a layout() of this shape.
 * The physics uses it directly, and tools/blender/room_<id>.py models the visible room from the same numbers.
 */
export interface Layout {
  id: string; world: World;
  /** A second leg in the same room, raced straight after the first in another kind of vehicle. */ next?: World;
  /** Direction towards the sun. */ sun: [number, number, number]; windows: Window[];
}
/** An opening in the wall at x = wall that lets sunlight in. The wall must be on the sun's side. */
export interface Window { wall: number; y0: number; y1: number; z0: number; z1: number }

export const cyl = (x: number, z: number, r: number, y0: number, y1: number, support = false): Collider => ({ t: 'cyl', x, z, r, y0, y1, support });
/** Block given by its centre-bottom. */
export const box = (x: number, y: number, z: number, w: number, h: number, d: number): Collider => ({ t: 'box', min: V(x - w / 2, y, z - d / 2), max: V(x + w / 2, y + h, z + d / 2) });
/** Hoop at the point of the course nearest x, y, z. For a gold one, give how far to move it off the line: right, up. */
export function gate(path: Path, x: number, y: number, z: number, r: number, more: { gold?: [number, number]; sway?: Gate['sway'] } = {}): Gate {
  const i = path.nearest(V(x, y, z)).i, pos = path.pos[i].clone(); if (more.gold) pos.addScaledVector(path.right[i], more.gold[0]).add(V(0, more.gold[1]));
  return { pos, dir: path.tan[i].clone(), r, s: i * path.ds, open: true, gold: !!more.gold, sway: more.sway };
}
