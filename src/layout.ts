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
  /** Out of doors: no walls, so sun everywhere (give `windows` OUTSIDE), and things fade into the haze from `clear` to `far` units away. */ open?: { haze: string; clear: number; far: number };
  /** Smoke, steam and what drifts on the wind out of doors, seen in the race too. Only for show: put it where `winds` really carry. */ airs?: Air[];
}
/**
 * smoke: a column up from `at`, size [across at its top, tall]. petals: specks all through a box with its middle at `at`, size [x, y, z].
 * drift: units a second on x, y and z. Smoke rises with its y and is carried off by the other two; petals fall with a negative y and go up with the warm air with a positive one. much: how dense, 0..1.
 */
export interface Air { kind: 'smoke' | 'petals'; at: [number, number, number]; size: [number, number, number?]; drift: [number, number, number]; color: string; much: number }
/** An opening in the wall at x = wall that lets sunlight in. The wall must be on the sun's side. */
export interface Window { wall: number; y0: number; y1: number; z0: number; z1: number }

/** The one window of a place out of doors: all of the sky on the sun's side. */
export const OUTSIDE: Window = { wall: 1e5, y0: -1e9, y1: 1e9, z0: -1e9, z1: 1e9 };

export const cyl = (x: number, z: number, r: number, y0: number, y1: number, support = false): Collider => ({ t: 'cyl', x, z, r, y0, y1, support });
/** Block given by its centre-bottom. */
export const box = (x: number, y: number, z: number, w: number, h: number, d: number): Collider => ({ t: 'box', min: V(x - w / 2, y, z - d / 2), max: V(x + w / 2, y + h, z + d / 2) });
/**
 * Hoop at the point of the course nearest x, y, z, facing along it. All pairs are [right, up]: right is the course's own right there, up is straight up.
 * gold: a golden one, moved this far off the line. off: an ordinary one moved off it, to open up a bend; the road in the air follows. face: degrees turned from the way the course runs, towards its right and upwards.
 */
export function gate(path: Path, x: number, y: number, z: number, r: number, more: { gold?: [number, number]; off?: [number, number]; face?: [number, number]; sway?: Gate['sway'] } = {}): Gate {
  const i = path.nearest(V(x, y, z)).i, pos = path.pos[i].clone(), dir = path.tan[i].clone(), move = more.gold ?? more.off, up = V(0, 1, 0), RAD = Math.PI / 180;
  if (move) pos.addScaledVector(path.right[i], move[0]).add(V(0, move[1])); if (more.face) dir.applyAxisAngle(up, -more.face[0] * RAD).applyAxisAngle(dir.clone().cross(up).normalize(), more.face[1] * RAD).normalize();
  return { pos, dir, r, s: i * path.ds, open: true, gold: !!more.gold, sway: more.sway };
}
/**
 * All the ordinary hoops of a lap in racing order, each at x, y, z itself: up to about 8 off the course line, swaying ones 3, or the rivals come too late.
 * Each faces halfway between the way from the hoop before and the way to the one after, first and last too since every course is a closed lap; but at most 50 degrees from the way in, as people fly straight at it, and never more than `most` from the way the course runs, which is how the road in the air goes through.
 */
export function hoops(path: Path, list: [x: number, y: number, z: number, r: number, sway?: Gate['sway']][], most = 25): Gate[] {
  const at = list.map(h => V(h[0], h[1], h[2])), n = at.length; let last = -1;
  return at.map((pos, k) => {
    const { i } = path.nearest(pos), s = i * path.ds, tan = path.tan[i], from = pos.clone().sub(at[(k + n - 1) % n]).normalize(), dir = from.clone().add(at[(k + 1) % n].clone().sub(pos).normalize());
    if (s <= last) throw new Error(`hoop ${k} at ${list[k].slice(0, 3)} lies nearest to a stretch of the course before the hoop it follows`); last = s;
    if (dir.length() < .3) from.copy(dir.copy(tan)); else dir.normalize(); // there and straight back: no halfway, so along the course
    for (const [to, far] of [[from, 50], [tan, most]] as const) { const off = to.angleTo(dir) - far * Math.PI / 180; if (off > 0) dir.applyAxisAngle(dir.clone().cross(to).normalize(), off); }
    return { pos: pos.clone(), dir, r: list[k][3], s, open: true, gold: false, sway: list[k][4] };
  });
}
