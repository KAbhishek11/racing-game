/**
 * New paint on a vehicle. Its paint is baked into one picture together with dirt, shadow, print, tyres and metal, so it is not painted over but changed in the shader:
 * a second small picture says which texels are body paint and which trim, and each of those is taken apart into how much of the old paint, how much white and what else is in it. The old paint is then swapped for the new one.
 * So shadow, dirt, scratches and the soft edges of the print stay as they are.
 */
import * as THREE from 'three';
import type { Bands } from '../rotors';
import { type Finish, type Item, type Look, item } from './catalog';
import { ZONES } from './zones';

/** The baked paint: plain, and with a layer of clear lacquer. */
export type Paint = [THREE.MeshStandardMaterial, THREE.MeshPhysicalMaterial];
type Four = [number, number, number, number];
/** base: roughness, metalness, lacquer, and how much of the old, worn surface stays. extra: flakes, mother of pearl, glow, change of colour with the angle. */
const FINISH: Record<Finish, { base: Four; extra: Four }> = {
  gloss: { base: [.48, 0, .7, 1], extra: [0, 0, 0, 0] }, matt: { base: [.92, 0, 0, .1], extra: [0, 0, 0, 0] },
  candy: { base: [.36, .8, 1, .12], extra: [0, 0, 0, 0] }, metal: { base: [.08, .97, 0, .1], extra: [0, 0, 0, 0] },
  glitter: { base: [.4, .6, 1, .1], extra: [1, 0, 0, 0] }, pearl: { base: [.3, .3, 1, .1], extra: [0, 1, 0, 0] },
  glow: { base: [.55, 0, .35, .4], extra: [0, 0, 1, 0] }, shift: { base: [.3, .85, 1, .1], extra: [0, 0, 0, 1] },
};
/** What a paint that changes turns to at a flat angle, and the light of one that glows. */
const TURNS: Record<string, string> = { beetle: '#6a2bb8', nightlight: '#74ff4a' };
/** What glows in the dark is a pale, milky plastic by day; its colour in the list is that of its light. */
const MILKY: Record<string, string> = { nightlight: '#dcf0c4' };

/** What metals mirror with: lighter than they look, as most of a room is darker than a lamp. */
const METALS: Record<string, string> = { gold: '#ffcf52', copper: '#f3a07c', chrome: '#f3f5f8' };

const lum = (c: THREE.Color) => c.r * .2126 + c.g * .7152 + c.b * .0722, smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Everything the shader wants to know to change one paint into another. Colours are linear. `pick` · texel is how much old paint is in it; with `hue` 0 the old paint is white, grey or black, and white cannot be told from it. */
export function recipe(from: string, i: Item, paper = false) {
  const o = new THREE.Color(from), to = new THREE.Color(MILKY[i.id] ?? i.color), bright = lum(to) / Math.max(.02, lum(o)), oo = Math.max(1e-5, o.r * o.r + o.g * o.g + o.b * o.b), sum = o.r + o.g + o.b, det = 3 * oo - sum * sum, hue = smooth(.04, .15, det / (3 * oo));
  const f = FINISH[i.finish ?? 'gloss'], base = [...f.base] as Four; if (paper && base[1] === 0 && !f.extra[1]) { base[0] = Math.max(base[0], .8); base[2] = 0; }
  const pick = new THREE.Vector3(...([o.r, o.g, o.b] as const).map(x => (1 - hue) * x / oo + hue * (3 * x - sum) / Math.max(1e-5, det)) as [number, number, number]);
  // From dark to light every grain in the old paint would be blown up, so the steps between light and dark are made smaller.
  const soft = 1 / (1 + .35 * Math.log2(Math.max(1, (lum(to) + .01) / (lum(o) + .01)))); if (METALS[i.id]) to.set(METALS[i.id]);
  const ink = paper && lum(o) > .1 && lum(to) < .1 ? 1 : 0; // dark print would be lost on a dark sheet
  return { ink, from: new THREE.Vector4(o.r, o.g, o.b, hue), keep: .3 * hue * Math.min(1, bright), lift: .5 * (1 - smooth(.008, .05, lum(o))) * (1 - soft),  pick: new THREE.Vector4(pick.x, pick.y, pick.z, Math.max(.35, soft * (METALS[i.id] ? .7 : 1))), to, turn: new THREE.Color(TURNS[i.id] ?? i.color), base: new THREE.Vector4(...base), extra: new THREE.Vector4(...f.extra) };
}
type Recipe = ReturnType<typeof recipe>;
const NONE: Recipe = { ink: 0, keep: 0, lift: 0, from: new THREE.Vector4(1, 1, 1, 0), pick: new THREE.Vector4(0, 0, 0, 1), to: new THREE.Color(), turn: new THREE.Color(), base: new THREE.Vector4(), extra: new THREE.Vector4() };

const HEAD = /* glsl */`
uniform sampler2D uZones; uniform vec2 uOn, uInk; uniform vec4 uKeep, uFrom[2], uPick[2], uBase[2], uExtra[2]; uniform vec3 uTo[2], uTurn[2]; varying vec3 vPaintAt;
/** The texel in the new paint; in w how much of it is paint at all. */
vec4 repaint(vec3 c, vec3 round_, vec4 from, vec4 pick, vec3 to, float keep, float soft, float ink, float small) {
  float a = max(dot(c, pick.xyz), 0.), b = (c.r + c.g + c.b - a * (from.r + from.g + from.b)) / 3. * from.w;
  if (b < 0.) { a = dot(c, from.rgb) / dot(from.rgb, from.rgb); b = 0.; }
  float sheet = min(dot(round_, from.rgb) / dot(from.rgb, from.rgb), 1.), old = dot(c, from.rgb) / dot(from.rgb, from.rgb); ink *= max(smoothstep(.09 + .04 * small, .045 - .04 * small, old), smoothstep(.62 + .3 * small, .4 - .25 * small, old / max(sheet, .02))); // print is darker than the sheet round it; a sheet in shadow is not. Print seen small has softer steps, or its edges would be jagged
  vec3 rest = c - a * from.rgb - b;
  float other = from.w * smoothstep(.3, .6, length(rest) / (length(c) + .03)); // a colour of its own, such as red print on yellow
  b *= smoothstep(.015, .12, b);
  a = a > 1. ? 1. + min(.5 * (a - 1.), .3) : mix(pow(a, pick.w), 1., soft);
  vec4 new_ = vec4(mix(max(min(a * to, 1.) + b + keep * rest, 0.), c, other), (1. - other) * (1. - smoothstep(.12, .5, b)));
  return mix(new_, vec4(vec3(.8, .77, .7) * clamp(1.6 * sheet, .55, 1.), 0.), ink * (1. - other)); // black on white becomes white on black
}
vec3 hash(vec3 p) { p = fract((p + 71.) * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
/** Round flakes strewn through space, so they sit still on the paint: which way each leans, and whether there is one here. */
vec4 flake(vec3 p) { p = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6) * p; vec3 h = hash(floor(p)); return vec4(h * 2. - 1., 1. - smoothstep(.24, .34, length(fract(p) - .5 - (h.yzx - .5) * .5))); } // turned, so no rows show on a flat side`;
const BODY = /* glsl */`
vec4 fin = vec4(0.), ext = vec4(0.); float painted = 0.;
{
  vec2 zone = texture2D(uZones, vMapUv).rg * uOn; float all_ = zone.r + zone.g; zone /= max(1., all_);
  if (all_ > .004) {
    vec3 c = diffuseColor.rgb, round_ = c; float size_ = float(textureSize(map, 0).x), small = saturate(length(fwidth(vMapUv)) * size_ / 5. - .2); if (uInk.x + uInk.y > 0.) round_ = textureLod(map, vMapUv, log2(size_) - 5.5).rgb;
    vec4 one = repaint(c, round_, uFrom[0], uPick[0], uTo[0], uKeep.x, uKeep.z, uInk.x, small), two = repaint(c, round_, uFrom[1], uPick[1], uTo[1], uKeep.y, uKeep.w, uInk.y, small);
    vec2 part = zone * vec2(one.w, two.w); painted = part.x + part.y; vec2 share = part / max(painted, 1e-4);
    fin = uBase[0] * share.x + uBase[1] * share.y; ext = uExtra[0] * share.x + uExtra[1] * share.y;
    vec3 to = uTo[0] * share.x + uTo[1] * share.y, turn = uTurn[0] * share.x + uTurn[1] * share.y; float nv = saturate(dot(normal, normalize(vViewPosition)));
    c = c * (1. - zone.r - zone.g) + one.rgb * zone.r + two.rgb * zone.g; vec3 was = c; float shade = saturate(dot(c, vec3(1.)) / max(dot(to, vec3(1.)), .02));
    float deep = fin.y * fin.z * (1. - ext.w) * (1. - ext.x); c *= mix(vec3(1.), pow(max(to, .02), vec3(.55 * (1. - nv))), deep); // more lacquer to look through at a flat angle
    c = mix(c, shade * mix(turn, to, smoothstep(.25, .85, nv)), ext.w);
    c = mix(c, shade * mix(turn, to, smoothstep(.0, .75, nv)), ext.z * .4); // thin, milky plastic: its colour gathers at the rim
    c = mix(c, c * (.9 + .15 * cos(6.283 * (nv * .9 + vec3(.02, .36, .7)))), ext.y);
    float worn = fin.w * (1. - metalnessFactor), rough = mix(fin.x, roughnessFactor, worn);
    #ifndef USE_CLEARCOAT
      rough *= 1. - .35 * fin.z * (1. - fin.w); // no lacquer here, so the paint itself has to shine
    #endif
    if (ext.x > .01) {
      float fine = max(length(dFdx(vPaintAt)), length(dFdy(vPaintAt))) / .019 * 2.6, step_ = clamp(log2(max(fine, 1.)), 0., 1.99), calm = 1. - smoothstep(.7, 3.2, fine), at = floor(step_), size = .019 * exp2(at); // bigger flakes from far away, never under about 2 pixels, and calmer ones, or they would flicker like noise
      vec4 near = flake(vPaintAt / size), far = flake(vPaintAt / size * .5 + 9.); vec4 f = mix(near, far, smoothstep(.35, .9, step_ - at)); f.w *= ext.x * painted * (.4 + .6 * calm) * (1. - smoothstep(4., 9., fine));
      normal = normalize(normal + f.xyz * .34 * f.w * calm); c = mix(c, min(c * (1.6 + .6 * f.y) + .1 * max(f.zxy, 0.) + .04, 1.), f.w); rough = mix(rough, .34, f.w); fin.y = mix(fin.y, .8, f.w);
    }
    float up = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix).y; // polished metal: a room is too soft and even to make it shine, so it is mirrored with a dark line all round at eye level
    if (fin.x < .15) c *= mix(.4, up > 0. ? 1.5 : 1.05, smoothstep(.0, .42, abs(up - .03)));
    diffuseColor.rgb = mix(was, c, painted); roughnessFactor = mix(roughnessFactor, rough, painted); metalnessFactor = mix(metalnessFactor, fin.y, painted);
    #ifdef USE_EMISSIVEMAP
      totalEmissiveRadiance = emissive * diffuseColor.rgb;
    #endif
  }
}
#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
  material.clearcoat = mix(material.clearcoat, mix(fin.z, material.clearcoat, fin.w * (1. - metalnessFactor)), painted);
  material.clearcoatRoughness = mix(material.clearcoatRoughness, mix(.07, material.clearcoatRoughness, fin.w), painted);
#endif`;
/** What glows does so where little light falls on it, most at its rim, as light gathers in the edge of clear plastic. In the sun it is just a pale paint. */
const GLOW = /* glsl */`#include <lights_fragment_end>
if (ext.z > 0.) {
  float lit = dot(reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3(.33)) / max(dot(diffuseColor.rgb, vec3(.33)), .05), edge = 1. - saturate(dot(normal, geometryViewDir));
  totalEmissiveRadiance += mix(uTurn[1], uTurn[0], step(uExtra[1].z, uExtra[0].z)) * ext.z * painted * (.2 + .5 * edge * edge) * (.12 * edge + 1. - smoothstep(.12, .8, lit));
}`;
const KEY = () => 'skin';
/** Makes a material wear these paints. All that do share one program; only the numbers differ. */
function wearing(m: THREE.MeshStandardMaterial, zones: THREE.Texture, body?: Recipe, trim?: Recipe) {
  const two = [body ?? NONE, trim ?? NONE], own = { uZones: { value: zones }, uOn: { value: new THREE.Vector2(body ? 1 : 0, trim ? 1 : 0) }, uInk: { value: new THREE.Vector2(two[0].ink, two[1].ink) }, uKeep: { value: new THREE.Vector4(two[0].keep, two[1].keep, two[0].lift, two[1].lift) }, uFrom: { value: two.map(r => r.from) }, uPick: { value: two.map(r => r.pick) }, uBase: { value: two.map(r => r.base) }, uExtra: { value: two.map(r => r.extra) }, uTo: { value: two.map(r => r.to) }, uTurn: { value: two.map(r => r.turn) } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPaintAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaintAt = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));'); // the models are stored in small whole numbers, each part to its own scale
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <lights_physical_fragment>', BODY).replace('#include <lights_fragment_end>', GLOW);
  };
  m.customProgramCacheKey = KEY; return m;
}

// ---------------------------------------------------------------- zones pictures
/** The pictures that are here, the longest unused first; how many materials wear each; and how many may stay that nobody wears any more, and that nobody wears yet. */
const here = new Map<string, THREE.Texture>(), asked = new Map<string, Promise<void>>(), worn = new Map<string, number>(), SPARE = 4, AHEAD = 12;
const loader = new THREE.TextureLoader();
/** Loads what is needed to repaint this vehicle. Never fails; without it the vehicle keeps its own paint. */
export function loadSkin(id: string): Promise<void> {
  const t = here.get(id); if (t) { here.delete(id); here.set(id, t); return Promise.resolve(); } if (!ZONES[id]) return Promise.resolve();
  let p = asked.get(id); if (!p) asked.set(id, p = loader.loadAsync(`${import.meta.env.BASE_URL}custom/zones/${id}.webp`).then(t => { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; here.set(id, t); tidy(); }, () => {}).then(() => { asked.delete(id); }));
  return p;
}
/** Whether this vehicle can be repainted at once, without waiting for a picture. */
export const skinHere = (id: string) => here.has(id) || !ZONES[id];
function tidy() {
  for (const [idle, most] of [[[...here.keys()].filter(id => worn.get(id) === 0), SPARE], [[...here.keys()].filter(id => !worn.has(id)), AHEAD]] as const)
    for (const id of idle.slice(0, Math.max(0, idle.length - most))) { here.get(id)!.dispose(); here.delete(id); worn.delete(id); }
}

/** The two versions of the baked paint, plain and clearcoated, in new colours. Undefined when there is nothing to change. The caller disposes of them; the textures are shared. */
export function skinned(id: string, base: Paint, look: Look): Paint | undefined {
  const z = ZONES[id], t = here.get(id), b = item(look.body), c = item(look.trim); if (!z || !t || !b?.color && !c?.color) return undefined;
  const paper = !!base[0].emissiveMap, body = b?.color ? recipe(z.body, b, paper) : undefined, trim = c?.color ? recipe(z.trim, c, paper) : undefined;
  return base.map(m => {
    const n = wearing(m.clone(), t, body, trim); worn.set(id, (worn.get(id) ?? 0) + 1);
    const off = () => { n.removeEventListener('dispose', off); worn.set(id, worn.get(id)! - 1); setTimeout(tidy); }; n.addEventListener('dispose', off); return n;
  }) as Paint;
}
const srgb = (c: string) => { const { r, g, b } = new THREE.Color(c).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace); return new THREE.Vector3(r, g, b); };
/** What a flat colour that belongs to this vehicle, but is not in its picture, turns to with this look: the new paint, if it is nearly that of a zone, or as dark a shade of it, if it is a dark shade of a coloured zone. */
export function recolor(id: string, look: Look, color: string): string {
  const z = ZONES[id]; if (!z) return color; const c = srgb(color), [slot, far] = (['body', 'trim'] as const).map(s => [s, c.distanceTo(srgb(z[s]))] as const).sort((a, b) => a[1] - b[1])[0], paint = (s: 'body' | 'trim') => { const i = item(look[s]); return i?.color && (MILKY[i.id] ?? i.color); };
  if (far < .22) return paint(slot) ?? color;
  const l = new THREE.Color(color), v = new THREE.Vector3(l.r, l.g, l.b);
  for (const s of ['body', 'trim'] as const) {
    const o = new THREE.Color(z[s]), from = new THREE.Vector3(o.r, o.g, o.b), k = v.dot(from) / Math.max(1e-5, from.lengthSq()); if (Math.min(o.r, o.g, o.b) > .3 * Math.max(o.r, o.g, o.b) || k >= 1) continue; // greys are shades of nothing
    if (v.distanceTo(from.multiplyScalar(k)) < .25 * v.length()) { const to = paint(s); return to ? '#' + new THREE.Color(to).multiplyScalar(k).getHexString() : color; }
  }
  return color;
}
/** The colours along the blades of a rotor, in the new paints. */
export const rebands = (id: string, look: Look, bands: Bands): Bands => bands.map(([end, color]) => [end, recolor(id, look, color)]);

/** A thick dollop of a paint, about 1 wide, for its picture in the tray. Only for the tool that makes those. */
export function dab(id: string): { mesh: THREE.Mesh; free: () => void } {
  const i = item(id)!, dot = (...c: number[]) => { const t = new THREE.DataTexture(new Uint8Array([...c, 255]), 1, 1); t.needsUpdate = true; return t; }, white = dot(255, 255, 255), all = dot(255, 0, 0), pack = dot(178, 122, 0); white.colorSpace = THREE.SRGBColorSpace;
  const m = wearing(new THREE.MeshPhysicalMaterial({ map: white, roughnessMap: pack, metalnessMap: pack, roughness: 1, metalness: 1, clearcoat: 1, clearcoatMap: pack, clearcoatRoughness: .3, clearcoatRoughnessMap: pack }), all, recipe('#ffffff', i));
  const g = new THREE.SphereGeometry(.5, 96, 64), p = g.attributes.position, v = new THREE.Vector3();
  for (let k = 0; k < p.count; k++) { // poured from a stick: an uneven rim, a round back, and a soft curl on top where it broke off
    v.fromBufferAttribute(p, k); const a = Math.atan2(v.z, v.x), r = Math.hypot(v.x, v.z) * 2, h = v.y * 2, rim = 1 + .05 * Math.sin(a * 2 + .6) + .035 * Math.sin(a * 3 + 2) + .02 * Math.sin(a * 5);
    const lean = Math.max(0, h) ** 6 * .14; p.setXYZ(k, v.x * rim + lean, h > 0 ? .3 * h + .13 * Math.exp(-r * r * 9) * (h > 0 ? 1 : 0) + .012 * Math.sin(r * 9 - a) * r * (1 - r) * 4 : .06 * h, v.z * rim - lean * .5);
  }
  g.computeVertexNormals(); return { mesh: new THREE.Mesh(g, m), free: () => { g.dispose(); m.dispose(); white.dispose(); all.dispose(); pack.dispose(); } };
}
