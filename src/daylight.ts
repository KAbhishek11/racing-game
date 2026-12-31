import { type Vector3, Vector4 } from 'three';
import type { Window } from './layout';

/** Sun and leaf motion are evaluated once a frame. Reduced motion freezes the pattern,
 * retaining the same light on the room. The first two values offset the foliage texture. */
export function daylight(out: Vector4, time: number, motion: boolean, room: string) {
  const t = motion ? time : 0;
  const sway = .065 * Math.sin(.43 * t) + .027 * Math.sin(1.17 * t);
  const lift = .048 * Math.sin(.31 * t) + .019 * Math.sin(.87 * t);
  const sun = 1 + .045 * Math.sin(.23 * t) + .022 * Math.sin(.61 * t);
  // The closed ice well, van and seaside room have no tree canopy overhead.
  const canopy = room === 'freezer' || room === 'cab' || room === 'counter' || room === 'balcony' ? 0 : 1;
  return out.set(sway, lift, sun, canopy);
}

/** Keep the paint visible when a vehicle crosses a window beam. Blender's sun is
 * strongest in the garage, which also has the highest exposure of the road races. */
export function vehicleSun(peak: number, exposure: number) {
  return 1 / (1 + .044 * Math.max(0, peak * exposure - 10));
}

/** How near a point is to the light that comes in through the two largest windows: 1 in the middle of a
 * beam, fading out well beyond its edge, the way sun on a floor lights up what is around it. */
export const roomHead = `
  uniform vec4 uWindows[2]; uniform vec2 uSlope;
  float nearSun(vec3 p) {
    vec2 at = p.yz - p.x * uSlope, a = (at - uWindows[0].xy) * uWindows[0].zw, b = (at - uWindows[1].xy) * uWindows[1].zw;
    return min(1., step(.0001, uWindows[0].z) * exp(-.33 * dot(a, a)) + step(.0001, uWindows[1].z) * exp(-.33 * dot(b, b)));
  }
`;

/** The bake includes direct sun and diffuse bounce. Separate them before applying colour. Leaves darken only
 * the sun: on a shaded wall that looks like dirt, so there they let flecks of light through instead. Shade is
 * lifted where the bake is dark, warm where it faces the sun and cool where it turns away. Faint sun gets a
 * push and strong sun none, so that every room has clear pools of light and no track burns out. */
export const roomLight = `
  if (uDaylight.z > 0.) {
    float brightness = dot(bakedE, vec3(.299, .587, .114)) / uLevel, facing = dot(nonPerturbedNormal, L);
    float beam = sunlit * shade * smoothstep(.02, .28, nl) * smoothstep(.5, 1.5, brightness);
    float glow = uDaylight.w * nearSun(cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz) * smoothstep(-.35, .6, facing);
    vec3 fill = mix(vec3(.97, 1.09, 1.3), vec3(1.12, 1.06, .97), smoothstep(-.5, .8, facing)) * (1.62 - .58 * smoothstep(.12, 1.4, brightness));
    vec3 daylight = vec3(1.12, 1.01, .84) * (uDaylight.z * mix(1.5, .8, smoothstep(1.3, 2.8, brightness)));
    float leaf = 0.;
    if (uDaylight.w > 0. && max(beam, glow) > .01) leaf = texture2D(uLeaf, vLeaf * .69 + uDaylight.xy).r + texture2D(uLeaf, vLeaf.yx * .37 - uDaylight.yx * 1.3).r - 1.;
    vec3 fleck = vec3(1., .77, .46) * (uLevel * uDaylight.z * glow * shade * (.08 + .8 * smoothstep(.02, .6, leaf)));
    bakedE = mix(bakedE * fill + fleck, bakedE * daylight * (1. + .55 * leaf), beam);
  }
`;

/** Project the two largest windows along the sun to the x=0 plane. The same
 * projection applied to a viewing ray gives the length it travels in sunlight. */
export function windowBeams(windows: Window[], sun: Vector3) {
  const area = (w: Window) => (w.y1 - w.y0) * (w.z1 - w.z0);
  const openings = windows.filter(w => area(w) > 0).sort((a, b) => area(b) - area(a));
  return [0, 1].map(i => {
    const w = openings[i];
    if (!w || Math.abs(sun.x) < .01) return new Vector4(0, 0, 0, 0);
    const reach = w.wall / sun.x;
    return new Vector4((w.y1 + w.y0) / 2 - reach * sun.y, (w.z1 + w.z0) / 2 - reach * sun.z,
      1.9 / (w.y1 - w.y0), 1.9 / (w.z1 - w.z0));
  });
}

export const shaftHead = `
  // A soft elliptical shaft inside the window. Intersect the segment between
  // lens and visible surface, rather than drawing translucent planes in the room.
  float distanceInSun(vec2 eye, vec2 ray, vec4 windowRect) {
    vec2 p = (eye - windowRect.xy) * windowRect.zw, d = ray * windowRect.zw;
    float inv = 1. / max(dot(d,d), .00001);
    float mid = -dot(p,d) * inv;
    vec2 nearest = p + d * mid;
    float inside = max(0., 1. - dot(nearest,nearest));
    float reach = sqrt(inside * inv);
    return inside * max(0., min(1., mid + reach) - max(0., mid - reach));
  }
`;
export const shaft = `
  if (uDaylight.z > 0. && uDaylight.w > 0. && uWindows[0].z > 0.) {
    vec3 delta = -(vec4(vViewPosition, 0.) * viewMatrix).xyz;
    vec2 eye = cameraPosition.yz - cameraPosition.x * uSlope;
    vec2 ray = delta.yz - delta.x * uSlope;
    float amount = distanceInSun(eye, ray, uWindows[0]);
    if (uWindows[1].z > 0.) amount += distanceInSun(eye, ray, uWindows[1]);
    float depthInSun = min(1., amount * length(delta) * .008);
    outgoingLight += vec3(1., .7, .34) * (.032 * uLevel * depthInSun * uDaylight.z);
  }
`;
