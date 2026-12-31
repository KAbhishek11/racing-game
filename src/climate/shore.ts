import type * as THREE from 'three';
import type { World } from '../racers';
import type { Climate, Make, Setting } from './index';
import { type Bird, FLUTTER, type Flake, HALO, NOISE, type Splash, type V3, confetti, flock, gulls, mistedGlass, seeded, spray, tone, wedge } from './shore_air';
import { baySea } from './bay_sea';

/** The greenhouse, the Beach House and the open air: one or two true things to each. */
/** Sizes of the races these belong to. Their files load one by one, so nothing is imported from them here; test/climate_shore.test.ts keeps the two in step. */
export const SIZES = { glass: { x: 138, z: 110 }, table: { x: 152, z: 50, y: 40 }, party: { x: 200, z: 135 }, cabs: [[-70, -76, 1], [-28, -76, 1], [14, -76, 1], [-46, -16, -1], [-8, -16, -1]], rock: { x: 1330, z: -240, sea: -7 } };
const { glass: { x: X, z: Z }, table: TABLE, party: ROOM, cabs: CABS, rock: ROCK } = SIZES, T = TABLE.y;
/** Seconds that stand still for people who asked for less motion. */
const clock = () => { const t = { value: 20 }; return { t, tick: (now: number, moving: boolean) => { t.value = moving ? now : 20; } }; };
const free = (add: THREE.Mesh[]): Pick<Climate, 'add' | 'release'> => ({ add, release: () => add.forEach(m => m.geometry.dispose()) });
/** Out of doors a colour is as it looks on screen, like the haze in rooms.ts. */
const seen = (s: Setting) => 1 / s.exposure;

// ---------------------------------------------------------------- Grandma's greenhouse
/** Breath on the panes, dew on the leaves, and air so damp that the far end is a little pale. */
const garden: Make = s => {
  const c = clock(), g = Z - .4, x = X - .4;
  return { ...free([mistedGlass([[-X, g, X, g], [-X, -g, X, -g], [x, -Z, x, Z]], [14, 95], 23 / 3, s.level * 3.6, '#e9f4e4')]), tick: c.tick,
    shade: { uniforms: { uDewT: c.t }, head: `uniform float uDewT; ${NOISE}`, haze: `
      { float far = length(vViewPosition), leaf = smoothstep(.02, .09, diffuseColor.g - 1.35 * diffuseColor.b) * smoothstep(.0, .05, diffuseColor.g - diffuseColor.r);
        if (leaf > 0. && far < 90.) { vec2 q = (climateAt.xz + climateAt.y * vec2(.71, .53)) * 1.7; vec2 k = floor(q); float h = airDot(k); vec2 f = q - k - .3 - .4 * vec2(h, fract(h * 57.));
          float wink = .35 + .65 * pow(.5 + .5 * sin(uDewT * (.8 + h) + h * 60. + dot(cameraPosition, vec3(.13, .21, .17))), 3.); outgoingLight += vec3(.95, 1., .9) * uLevel * 1.1 * leaf * step(.62, h) * smoothstep(.17, .04, length(f)) * wink * smoothstep(70., 25., far); }
        outgoingLight = mix(outgoingLight, vec3(.86, .96, .74) * uLevel * .34, .17 * (1. - exp(-far * .006))); }` } };
};

// ---------------------------------------------------------------- Beach House
/** The shades over the table. */
export const LAMPS: V3[] = [[-66, 52, 0], [0, 52, 0], [66, 52, 0]];
/** Pool table: the air lit up under the three shades, a little uneven with dust. The room has its own chalk. */
const pool: Make = s => { const c = clock(); return { tick: c.tick, shade: { uniforms: { uSmoke: c.t, uLamp: tone('#ffce8c', s.level) }, head: `uniform float uSmoke; uniform vec3 uLamp; ${HALO}`,
  haze: `{ float k = 0.; for (int i = -1; i < 2; i++) k += airHalo(climateAt, vec3(float(i) * ${LAMPS[2][0]}., ${LAMPS[0][1]}., 0.), 11.); outgoingLight += uLamp * k * (.85 + .13 * sin(uSmoke * .23 + climateAt.x * .02)); }` } }; };

/** The gulls of the bay, out over the water. */
export const BAY: Bird[] = [{ at: [430, 112, 60], r: 120, time: 15, phase: .4, wide: 36 }, { at: [450, 146, -40], r: 150, time: -19, phase: 2.1, wide: 35 }, { at: [400, 84, -150], r: 96, time: 12.5, phase: 4, wide: 34 }, { at: [470, 168, 190], r: 135, time: 17, phase: 5.2, wide: 36 }];
/** Warm water in the tub of the balcony: clear and green, in slow ripples, with the sky and the sun on it and a thin film of fine bubbles that drifts about. It takes the baked light of the water it covers, without the bumps of that. */
export const TUB = { x: 32, z: 58, r: 16.95, y: 23.4 };
const TUB_WATER = `{ vec3 q = climateAt - vec3(${TUB.x}., ${TUB.y}, ${TUB.z}.); float r = length(q.xz);
  #if NUM_DIR_LIGHTS > 0
    if (r < ${TUB.r} && abs(q.y) < .7 && climateUp.y > .5 && diffuseColor.r < diffuseColor.b * .85) {
      vec2 p = q.xz * .3, a = vec2(uTubT * .42, uTubT * .23), b = vec2(-uTubT * .31, uTubT * .37); float h = airNoise(p + a) + .5 * airNoise(p * 2.3 + b), e = .12;
      vec2 g = vec2(airNoise(p + a + vec2(e, 0.)) + .5 * airNoise((p + vec2(e, 0.)) * 2.3 + b), airNoise(p + a + vec2(0., e)) + .5 * airNoise((p + vec2(0., e)) * 2.3 + b)) - h;
      vec3 n = normalize(vec3(-g.x * 1.1, 1., -g.y * 1.1)), v = normalize(cameraPosition - climateAt), light = bakedE / max(.35, 1. + dot(geometryNormal - nonPerturbedNormal, L) * 1.1) * RECIPROCAL_PI;
      float net = 1. - abs(airNoise(p * 1.7 + n.xz * 2. - a * .8) * 2. - 1.); vec3 water = mix(vec3(.035, .27, .30), vec3(.13, .47, .45), smoothstep(4., 16.8, r)) * (.86 + .3 * net * net * net);
      float film = smoothstep(.5, .82, airNoise(q.xz * .19 + a * .35 + 3.) * .75 + .3 * smoothstep(9., 16.8, r)), fine = .45 + .55 * airNoise(q.xz * 3.1 + a); water = mix(water, vec3(.72, .8, .78), .5 * film * fine);
      outgoingLight = water * light + uTubSky * (.03 + .75 * pow(1. - max(0., dot(v, n)), 4.)) * (1. - .6 * film) + uSun * sunlit * shade * .12 * pow(max(0., dot(n, normalize(v + uTubSun))), 260.); } 
  #endif
}`;
/** Balcony: glints on the painted sea below the sun, salt haze over the coast, gulls. */
const balcony: Make = s => { const c = clock(), by = seen(s); return { ...free([baySea([0, 62, 0], 634, s.sun, 125, 36, c.t, by), gulls(BAY, c.t, by, s.sun)]), tick: c.tick,
  shade: { uniforms: { uSalt: tone('#b9d3e4', by), uTubT: c.t, uTubSun: { value: s.sun }, uTubSky: tone('#9cc0dc', by) }, head: `uniform vec3 uSalt, uTubSun, uTubSky; uniform float uTubT; ${NOISE}`, haze: TUB_WATER + 'outgoingLight = mix(outgoingLight, uSalt, .30 * smoothstep(260., 540., length(vViewPosition)));' } }; };

/** What shines in the games room: where, its colour, how far it reaches, which way it faces along z (0: x). */
const row = (i: number, colour: string): [V3, string, number] => [[CABS[i][0], 46, CABS[i][1] + CABS[i][2] * 19], colour, 25];
export const NEONS: [V3, string, number][] = [[[-46, 84, -86], '#ff3d7f', 40], [[22, 84, -86], '#35e0d0', 26], [[-140, 84, 28], '#ff7a3a', 30], [[-116, 38, 60], '#ff8a4a', 34], row(0, '#5f7dff'), row(1, '#2fd0e8'), row(2, '#ff7ab0'), row(3, '#ffb84a'), row(4, '#8a6bff'), [[118, 52, 78], '#e052c8', 26]];
/** Games room: neon and screens colour what is near them, and the mirror ball sends its spots round the walls. */
const games: Make = s => { const c = clock(), n = NEONS.length; return { tick: c.tick, shade: {
  uniforms: { uNeonAt: { value: NEONS.map(([p]) => p).flat() }, uNeon: { value: NEONS.flatMap(([, k]) => tone(k, 1).value.toArray()) }, uNeonFar: { value: NEONS.map(q => q[2]) }, uBall: c.t },
  head: `uniform vec3 uNeonAt[${n}], uNeon[${n}]; uniform float uNeonFar[${n}], uBall; ${NOISE}`,
  haze: `{ vec3 glow = vec3(0.); for (int i = 0; i < ${n}; i++) { vec3 d = uNeonAt[i] - climateAt; float r = dot(d, d) / (uNeonFar[i] * uNeonFar[i]); glow += uNeon[i] * exp(-1.6 * r) * (.35 + .65 * max(0., dot(d, climateUp) / (length(d) + 1.))); }
      outgoingLight += (diffuseColor.rgb + .045) * glow * uLevel * .85;
      vec3 b = climateAt - vec3(44., 83., 24.); float far = length(b); b /= far; float row = asin(clamp(b.y, -1., 1.)) * 5.4, k = floor(row), wide = max(3., floor(34. * cos((k + .5) / 5.4))), a = (atan(b.z, b.x) + uBall * .698) * wide / 6.2832, h = airDot(vec2(mod(floor(a), wide), k));
      vec2 f = vec2(fract(a), fract(row)) - .35 - .3 * vec2(h, fract(h * 31.)); float spot = smoothstep(.2, .1, length(f)) * step(.5, h) * max(0., dot(-b, climateUp)) * smoothstep(12., 40., far) * smoothstep(230., 70., far);
      outgoingLight += (diffuseColor.rgb + .06) * mix(vec3(1., .86, .66), vec3(1., .55, .8), fract(h * 13.)) * uLevel * .5 * spot; }` } }; };

const CANDLES: V3[] = [[112, T + 25, 0], [-146, T + 13, 44], [-147, T + 14, -45], [-148, T + 8, 3]];
/** Flakes with a clear way down: never over the road or on the way of the planes, nor into the cake. */
export function flakes(worlds: World[], n: number): Flake[] {
  const r = seeded(23), out: Flake[] = [], lines = worlds.map(w => w.path.pos.filter((_, i) => i % 3 === 0)), stand = worlds[0].colliders.flatMap(q => q.t === 'cyl' && q.y1 > T ? [q] : []);
  for (let i = 0; i < n * 30 && out.length < n; i++) { const x = (r() * 2 - 1) * (ROOM.x - 26), z = (r() * 2 - 1) * (ROOM.z - 14), table = Math.abs(x) < TABLE.x && Math.abs(z) < TABLE.z;
    if (lines.some(l => l.some(p => Math.hypot(p.x - x, p.z - z) < 9 + FLUTTER)) || stand.some(q => Math.hypot(q.x - x, q.z - z) < q.r + FLUTTER)) continue; out.push({ x, z, top: 104 + r() * 30, low: table ? T : 0 }); }
  return out;
}
/** The party: confetti still coming down, and a warm glow round the candles. */
const final: Make = s => { const c = clock(), l = s.layout; return { ...free([confetti(flakes([l.world, l.next].flatMap(w => w ? [w] : []), 190), c.t, s.level * 3.4, ['#e8432e', '#f6b32a', '#2f9c95', '#ffe08a', '#e87fa6', '#3f7fc4'])]), tick: c.tick,
  shade: { uniforms: { uCandle: { value: CANDLES.flat() }, uFlame: tone('#ffb45a', s.level), uWaver: c.t }, head: `uniform vec3 uCandle[${CANDLES.length}], uFlame; uniform float uWaver; ${HALO}`,
    haze: `{ float k = 0.; for (int i = 0; i < ${CANDLES.length}; i++) k += airHalo(climateAt, uCandle[i], 6.) * (.9 + .1 * sin(uWaver * (5.3 + float(i)) + float(i) * 2.)); outgoingLight += uFlame * k * 1.2; }` } }; };

// ---------------------------------------------------------------- the open air
/** Mist that lies on the ground: seen from afar, thickest at the foot of things, in slow banks. `low` to `high`: where it thins out; `much` at most. */
const lying = (s: Setting, t: THREE.IUniform, colour: string, low: number, high: number, near: number, far: number, much: number, where = '1.') => ({ uniforms: { uMist: tone(colour, seen(s)), uMistT: t }, head: `uniform vec3 uMist; uniform float uMistT; ${NOISE}`,
  haze: `{ float far = length(vViewPosition), k = smoothstep(${high.toFixed(1)}, ${low.toFixed(1)}, climateAt.y) * smoothstep(${near.toFixed(1)}, ${far.toFixed(1)}, far);
    if (k > 0.) { vec2 p = climateAt.xz + vec2(uMistT * 3., uMistT * 1.2); float bank = airNoise(p * .006) * .6 + airNoise(p * .017 + 5.) * .4; outgoingLight = mix(outgoingLight, uMist, ${much.toFixed(2)} * k * smoothstep(.28, .68, bank) * (${where})); } }` });

/** Geese in the evening, on their way home in two wedges, clear of the course and the roofs. */
export const HOMING: Bird[] = [...wedge([150, 370, -250], 560, 95, 2.2, 11, 29, 25), ...wedge([350, 310, -500], 330, -64, .2, 7, 26, 23)];
const rooftops: Make = s => { const c = clock(), o = s.layout.open!; return { ...free([flock(HOMING, c.t, seen(s), ['#3b3340', '#5a4a50', '#2c2632'], o)]), tick: c.tick, shade: lying(s, c.t, '#ffdcb0', 4, 60, 220, 700, .5) }; };

/** Early in the morning: mist on the lawns, and dew in the grass close by. */
const airmail: Make = s => { const c = clock(), mist = lying(s, c.t, '#eef4f4', 3, 52, 130, 460, .62); return { tick: c.tick, shade: { ...mist, haze: `${mist.haze}
    if (climateAt.y < 3. && climateUp.y > .7 && diffuseColor.g > diffuseColor.b * 1.7 && diffuseColor.g > diffuseColor.r) { float far = length(vViewPosition); if (far < 260.) { vec2 q = climateAt.xz * .42, k = floor(q); float h = airDot(k); vec2 f = q - k - .3 - .4 * vec2(h, fract(h * 57.)); 
      outgoingLight += uMist * 1.5 * step(.6, h) * smoothstep(.16, .05, length(f)) * pow(.5 + .5 * sin(uMistT * (.7 + h) + h * 60. + dot(cameraPosition.xz, vec2(.06, .09))), 5.) * smoothstep(260., 90., far) * smoothstep(12., 40., far); } }` } }; };

/** Where the swell meets the rocks of the lighthouse. */
export const SPLASHES: Splash[] = Array.from({ length: 13 }, (_, i) => { const a = i * 2.4 + .5, r = 86 + (i * 7 % 5) * 2.5; return { at: [ROCK.x + Math.cos(a) * r, ROCK.sea + 1, ROCK.z + Math.sin(a) * r], out: [Math.cos(a), Math.sin(a)], high: 13 + (i * 5 % 4) * 4 }; });
/** Dusk at sea: waves breaking on the rocks, and mist on the water round them. */
const lighthouse: Make = s => { const c = clock(); return { ...free([spray(SPLASHES, c.t, seen(s), '#f3d3d2')]), tick: c.tick,
  shade: lying(s, c.t, '#d9b3bd', -6, 34, 160, 520, .3, `smoothstep(700., 180., length(climateAt.xz - vec2(${ROCK.x}., ${ROCK.z}.)))`) }; };

const unlessLite = (make: Make): Make => s => s.lite ? undefined : make(s);
export const SHORE: Record<string, Make> = Object.fromEntries(Object.entries({ garden, pool, balcony, games, final, rooftops, airmail, lighthouse }).map(([id, m]) => [id, unlessLite(m)]));
