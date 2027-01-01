import * as THREE from 'three';
import type { Make, Setting } from './index';
import { type Loose, type Pulse, type Shade, type V3, adrift, cobwebs, pulse, shades, steaming, weather } from './house_air';

/** One room: gets the setting and the clock. Nothing at all on the weakest devices. */
const room = (make: (s: Setting, u: Pulse) => ReturnType<typeof weather>): Make => s => s.lite ? undefined : make(s, pulse());
const spots = (list: V3[]) => ({ value: list.map(p => new THREE.Vector3(...p)) });

/** How near a place is to the nearest of `uSpots` (x, z, reach): 1 in its middle, 0 or less outside. */
const NEAR = (n: number) => `uniform vec3 uSpots[${n}]; float near(vec2 p) { float k = 0.; for (int i = 0; i < ${n}; i++) k = max(k, 1. - length(p - uSpots[i].xy) / uSpots[i].z); return k; }`;

/** Where water stands round the sink: beads on the steel and the stone, and a wet film that takes the light of the window at a low angle. */
const WET: Pick<Shade, 'head' | 'haze'> = {
  head: `float bead(vec2 p, float cell, float share, out vec2 q) { vec4 g = strewn(p, cell); float r = .12 + .2 * g.z; q = g.xy / r; return g.w > share ? 0. : 1. - smoothstep(.85, 1. + fwidth(p.x + p.y) / cell / r, length(q)); }`,
  haze: `if (climateUp.y > .8 && climateAt.y > -.6 && climateAt.y < 1.4 && climateAt.x > 127.) { vec2 p = climateAt.xz, out_ = max(vec2(0.), abs(p - vec2(170., -30.)) - vec2(25., 27.)); float wet = 1. - smoothstep(4., 26., length(out_) + 9. * (texture2D(uClouds, p * .021).r - .5));
      if (wet > 0.) { vec3 eye = normalize(cameraPosition - climateAt); float film = smoothstep(.42, .62, texture2D(uClouds, p * .017 + .3).g) * wet; outgoingLight += vec3(.9, .97, 1.) * uLevel * .1 * film * (.15 + pow(1. - max(0., eye.y), 3.));
        for (int i = 0; i < 2; i++) { vec2 q; float b = bead(p + float(i) * 7.7, i == 0 ? 1.3 : 2.3, .42 * wet, q); outgoingLight = mix(outgoingLight, outgoingLight * (.78 - .3 * q.x), b) + vec3(1., .98, .92) * uLevel * .5 * b * smoothstep(.42, .1, length(q - vec2(.42, -.2))); } } }`,
};

/** Ends of thread on the bare table, never on the felt of the road: a curl in one cell out of four, in the colours of the reels. */
const THREADS = `if (climateUp.y > .9 && climateAt.y > -.5 && climateAt.y < .04) for (int i = 0; i < 2; i++) { vec4 g = strewn(climateAt.xz + float(i) * 5.3, 9.); if (g.w > .3) continue;
    float a = g.z * 40., soft = fwidth(climateAt.x + climateAt.z) / 9.; vec2 q = mat2(cos(a), -sin(a), sin(a), cos(a)) * g.xy; float y = q.y - (g.z - .5) * 2.4 * q.x * q.x - .035 * sin(q.x * 24. + a), d = abs(y);
    vec3 dye = g.w < .06 ? vec3(.72, .09, .07) : g.w < .12 ? vec3(.1, .4, .52) : g.w < .18 ? vec3(.72, .36, .04) : g.w < .24 ? vec3(.66, .22, .38) : vec3(.86, .78, .62);
    float on = smoothstep(.24, .22, abs(q.x)); diffuseColor.rgb *= 1. - .3 * on * min(1., .012 / (soft + .004)) * (1. - smoothstep(.012, .034 + soft, abs(y + .012))); diffuseColor.rgb = mix(diffuseColor.rgb, dye, on * (1. - smoothstep(.009, .014 + soft, d)) * min(1., .012 / (soft + .004))); }`;

/** Dust of years on everything that faces up, thin on the boards where people walk and thick under the eaves. */
const DUSTY = `{ float lies = smoothstep(.5, .95, climateUp.y); if (lies > 0.) { vec2 p = climateAt.xz; float n = texture2D(uClouds, p * .011).r * .6 + texture2D(uClouds, p * .05).b * .5, floor_ = 1. - smoothstep(.3, 1.5, climateAt.y);
    lies *= mix(.72, .1 + .55 * smoothstep(38., 84., abs(p.y)), floor_) * smoothstep(.2, .75, n); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .53, .43), lies); } }`;

/** Stars to fall asleep under: those stuck to the ceiling glow, and the night light on the chest of drawers throws a few more on the walls round it, turning slowly. */
const STARRY = `if (climateAt.y > 115.6 && climateAt.y < 115.97 && climateUp.y < -.5) outgoingLight = mix(outgoingLight, vec3(.55, 1., .42) * uLevel * .62, .8);
  { vec3 to = climateAt - vec3(-124., 52., -98.); float far = length(to); to /= far; float k = smoothstep(88., 22., far) * smoothstep(.04, .3, -dot(climateUp, to));
    if (k > 0. && far > 14.) { float turn = atan(to.z, to.x) + uClock * .035, up = asin(clamp(to.y, -1., 1.)); vec2 p = vec2(fract(turn / 6.2831853) * 22., up * 3.5 + 40.); vec4 g = strewn(p, 1.); vec2 q = g.xy * vec2(cos(up), 1.); float r = length(q), a = atan(q.y, q.x) + g.z * 6., w = (.075 + .07 * g.z) * (1. + .32 * cos(a * 5.));
      outgoingLight += vec3(1., .8, .48) * uLevel * .24 * k * step(g.w, .55) * (1. - smoothstep(w * .75, w * 1.25, r)); } }`;

/** Sun through the leaded window, seen in the air: the colours of the pane each ray came through. The middle of what the lens sees of the beam gives the colour. */
const STAINED = `if (uWindows[0].z > 0.) { vec3 way = climateAt - cameraPosition; vec2 p = (cameraPosition.yz - cameraPosition.x * uSlope - uWindows[0].xy) * uWindows[0].zw, d = (way.yz - way.x * uSlope) * uWindows[0].zw; float inv = 1. / max(dot(d, d), 1e-5), mid = -dot(p, d) * inv; vec2 q = p + d * clamp(mid, 0., 1.);
    float in_ = max(0., 1. - dot(q, q)), half_ = sqrt(in_ * inv), run = max(0., min(1., mid + half_) - max(0., mid - half_)) * length(way), z = q.y;
    vec3 dye = mix(vec3(.25, .42, 1.), vec3(1., .3, .16), smoothstep(-.62, -.2, z)); dye = mix(dye, vec3(1., .78, .2), smoothstep(-.05, .3, z)); dye = mix(dye, vec3(.3, .9, .42), smoothstep(.4, .7, z)); outgoingLight += dye * uLevel * .038 * in_ * min(1., run * .014); }`;

/** Oil that has soaked into the concrete (x, z, reach): a film with the colours of a rainbow, seen at a low angle. */
const OILY = `if (climateAt.y < .04 && climateUp.y > .9) { vec2 p = climateAt.xz; float k = near(p); if (k > 0.) { vec3 eye = normalize(cameraPosition - climateAt); float n = texture2D(uClouds, p * .013).r + .4 * texture2D(uClouds, p * .031).g, film = smoothstep(0., .35, k) * smoothstep(.35, .7, n);
    outgoingLight += (.5 + .5 * cos(6.2831853 * (k * 1.6 + n * 1.7 + eye.y * .8 + vec3(0., .33, .67)))) * uLevel * .032 * film * (.2 + pow(1. - max(0., eye.y), 2.)); } }`;

const specks = (min: V3, max: V3, n: number, much = .5): Loose => ({ min, max, n, colors: ['#fff0cf', '#ffe2ae'], size: .2, much });
const STAINS: V3[] = [[-60, 52, 22], [-4, -1, 21], [110, -40, 13], [150, 100, 26], [-150, -60, 17], [22, 56, 18], [-100, 14, 13]];

/** Indoors at the Family Home and at Grandma's. */
export const HOUSE: Record<string, Make> = {
  /** Breakfast is on the table: the tea, the cocoa and the pancakes steam. */
  dining: room((s, u) => weather(u, undefined,
    steaming([{ at: [150, 10.5, 31], size: [8, 30], much: 1 }, { at: [-8, 9.5, -41], size: [7, 28], much: 1.1 }, { at: [30, 3.6, 69.6], size: [6, 17], much: .7 }], s, u))),
  /** The reading lamp and the lights in the den glow. The room was right as it was. */
  living: room((s, u) => weather(u, shades(u, s, [{ at: [-97, 68, -62], color: '#ffb469', much: 2.6, r: 11 }, { at: [-98, 23, 12], color: '#ffb469', much: 1, r: 9 }]))),
  bedroom: room((s, u) => weather(u, shades(u, s, [{ at: [-124, 52, -98], color: '#ffb071', much: 1.6 }, { at: [-34, 45, -99], color: '#ffbb74', much: 1 }, { at: [92, 65, 71], color: '#ffbb74', much: 1.3 }], { haze: STARRY }))),
  garage: room((s, u) => weather(u, shades(u, s, [{ at: [-60, 116, 6], color: '#ffe0b4', much: 1.6 }, { at: [78, 116, 6], color: '#ffe0b4', much: 1.6 }, { at: [-55, 118, -128], color: '#dfeaff', much: 2, r: 12 }, { at: [-104, 57, -128], color: '#ffb877', much: 1.1 }], {
    uniforms: { uSpots: spots(STAINS) }, head: NEAR(STAINS.length),
    cover: `if (climateUp.y > .85 && climateAt.y > 39.5 && climateAt.y < 41.) { vec2 p = climateAt.xz; float k = 1. - length((p - vec2(-36., -110.)) * vec2(.6, 1.)) / 30.; if (k > 0.) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .54, .28), .6 * smoothstep(.25, .9, k * .8 + texture2D(uClouds, p * .03).g * .5 - .1)); } }`, haze: OILY }))),
  /** Sauce, stock, kettle and coffee steam; the sink is full and all round it is wet. */
  kitchen: room((s, u) => weather(u, shades(u, s, [], WET),
    steaming([{ at: [22, 7.5, -139], size: [11, 40], much: 1.6 }, { at: [-7, 14.5, -139], size: [10, 34], much: 1.4 }, { at: [132.5, 14.5, -149], size: [8, 32], much: 1.1 }, { at: [196, 8.5, -110], size: [6, 24], much: 1, race: true }], s, u))),
  sewing: room((s, u) => weather(u, shades(u, s, [{ at: [112, 27, -30], color: '#ffbf7c', much: 1 }], { cover: THREADS }),
    adrift([{ min: [-122, 6, -90], max: [122, 62, 90], n: 110, colors: ['#fff6e2', '#f7d9d2', '#d9e6ea', '#f3dc9c'], size: .8, thread: true, much: .75 }], s, u))),
  attic: room((s, u) => { const slope = (130 - 24) / 90, long = Math.hypot(1, slope), webs = [-135, -80, -25, 30, 85, 140].flatMap((x, i) => [-1, 1].filter(q => ![3, 8, 9].includes(i * 2 + (q + 1) / 2)).map(q => ({ at: [x, 61, q * 53.5] as V3, a: [0, .4, -q * 25] as V3, b: [0, 25 * slope / long, -q * 25 / long] as V3 })));
    return weather(u, shades(u, s, [{ at: [-6, 48, 6], color: '#ffb469', much: 1.5 }, { at: [-150, 48, 36], color: '#ffb469', much: 1.7 }, { at: [111, 61, -23], color: '#ffb469', much: .8 }], { cover: DUSTY }), adrift([specks([-190, 4, -62], [190, 92, 62], 260)], s, u), cobwebs(webs, s, u)); }),
  stairs: room((s, u) => weather(u, shades(u, s, [{ at: [0, 91, 34], color: '#ffb469', much: 1 }, { at: [-123, 54, -33], color: '#ffb469', much: .7 }, { at: [-84, 63, -94], color: '#ffb469', much: .6 }, { at: [-20, 63, -94], color: '#ffb469', much: .6 }], { haze: STAINED }))),
  /** Fire in the stove below, and above it the works, with specks in the air and gold from the face of the clock. */
  tower: room((s, u) => weather(u, shades(u, s, [{ at: [24.8, 13.4, 66], color: '#ff6a22', much: 1.5, r: 5, fire: true }, { at: [84, 160, 0], color: '#ffc05a', much: 2, r: 24 }, { at: [27, 30, 30], color: '#ffb469', much: 1.2 }]), adrift([specks([-70, 138, -70], [70, 174, 70], 90, .6)], s, u))),
};
