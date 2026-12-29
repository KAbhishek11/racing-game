import type { Window } from '../layout';

/**
 * The ice cream van, shared by its three races and by tools/blender/van.py. One unit is about a centimetre, and as everywhere the counters are built a little roomier than life.
 * y 0 is the top of the counters. The van stands along z: its nose at -z, its rear doors at +z. The serving hatch is in the wall on the sunny side, +x.
 */
export const VAN = { x: 115, nose: -255, bulkhead: -120, back: 200, floor: -90, ceiling: 122 };
/** The opening in the +x wall over the counter; the awning hangs outside it. */
export const HATCH = { y0: 5, y1: 88, z0: -75, z1: 140 };
/** Windows of the cab doors, in both side walls (their front edge slants with the windscreen, this is the part the sun uses), and the windscreen, which slopes from its foot back to its head. */
export const DOORS = { y0: 0, y1: 72, z0: -210, z1: -142 }, SCREEN = { foot: [-6, -252] as const, head: [84, -205] as const, x: 104 };
/** The opening between shop and cab, in a wall 4 thick (z -124 to -120). It has no sill above y 0: the counter runs right up to it on +x. */
export const DOORWAY = { x: 82, y0: -90, y1: 84 };
/** Tops at y 0, as x0, x1, z0, z1. counter: under the hatch. bench: across the rear doors. worktop: soft-serve machine and sink. */
export const TOPS = { counter: { x0: 48, x1: 115, z0: -118, z1: 200 }, bench: { x0: -115, x1: 48, z0: 158, z1: 200 }, worktop: { x0: -115, x1: -48, z0: -118, z1: -22 } };
/** The sink let into the worktop, 17 deep, taps on the wall behind it; `sink=False` in van.py leaves it out. */
export const SINK = { x0: -112, x1: -80, z0: -116, z1: -82 };
/** The chest freezer between worktop and bench: outside, and the box inside with its lid off. Its rim is at `rim`. */
export const CHEST = { x0: -115, x1: -26, z0: -20, z1: 156, rim: 3, inner: { x0: -108, x1: -33, z0: -13, z1: 149, floor: -72 } };
/** The dashboard, with a low brow over the instruments, which sit in its face, and the wheel itself, tipped 41 degrees towards the driver: its rim is at y 14, z -200 in front and y -10, z -172 near the seat. Seats: middle x, z, half width, top of the back, top of the cushion. */
export const DASH = { x0: -106, x1: 106, z0: -246, z1: -196, y: -12 }, HOOD = { x0: 38, x1: 60, z0: -218, z1: -195, y: -8 }, WHEEL = { x: 52, y: 2, z: -186, r: 19 }, SEATS = [{ x: 52, z: -148, w: 26, top: 42, y: -44 }, { x: -52, z: -148, w: 26, top: 42, y: -44 }];
/** The box over the engine between the seats. The gear lever comes out of the dashboard, x 15, z -197 to -182, below y -34. */
export const ENGINE = { x0: -22, x1: 22, z0: -186, z1: -122, y: -56 };

/** The low evening sun comes in through the hatch and the door window: over the whole counter, half of the worktop and the dashboard. */
export const SUN: [number, number, number] = [1, .36, .28];
export const WINDOWS: Window[] = [{ wall: VAN.x, y0: HATCH.y0, y1: HATCH.y1 - 14, z0: HATCH.z0, z1: HATCH.z1 }, { wall: VAN.x, ...DOORS }];
