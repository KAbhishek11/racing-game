import { daylight, roomHead, roomLight, shaft, shaftHead, windowBeams } from './daylight';
import { addBouquet } from './bouquets';
import { bindBooks } from './bindings';
import { type Climate, climate } from './climate';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { addArt, artwork } from './art';
import { BREEZE, type Breeze, FRAGMENT, VERTEX, airs, drafts, flicker, loosen, outside, petals, plumes, steam, wind, wisps as warmth } from './breeze';
import { Works } from './launch';
import type { Layout, Window } from './layout';
import { Mover, World, moverPose } from './racers';
import { RACES, loadLayout } from './races';
import { flies } from './specs';

export interface Room {
  id: string; group: THREE.Group; /** Everything in it that stands still. */ solid: THREE.Mesh[]; world: World; /** Second leg, if there is one. */ next?: World;
  /** Launchers, jump lips and spring pads of its roads, see launch.ts. */ works: Works[];
  /** Direction towards the sun, and its irradiance. */ sun: THREE.Vector3; sunColor: THREE.Color; windows: Window[];
  env: THREE.Texture; exposure: number;
  /** Out of doors, see Layout. */ open?: Layout['open'];
  /** Average brightness of the room, in the same units as the light maps. */ level: number;
  /** t: seconds, for things that only glow. clock: race time, for everything that moves. */ tick(t: number, clock: number, raceMotion?: boolean): void;
  /** The wind in it, see breeze.ts. t: seconds, k: from 0, where all is exactly as modelled, to 1. */ air(t: number, k: number): void;
  /** Frees GPU memory. Everything uploads again if the room is used later. */ release(): void;
}
interface Finish { surf?: string; rough?: number; metal?: number; normal?: number }
interface Meta { pages: Record<string, { scale: number }>; sun: { dir: [number, number, number]; color: [number, number, number]; strength: number }; windows: Window[]; materials: Record<string, Finish>; exposure?: number; /** Picture of the sky, in surfaces/, for a place out of doors. */ sky?: string }

/** Rooms that stand in the open air, yet have walls: their baked light is shown as it is, warm sun against blue shade, without the window light of daylight.ts. The sky has the colours it is painted in. exposure: set so that a white wall in the sun stays just under white. adapt: how much bright light is held back. soft: where the race goes soft. */
const AIRY: Record<string, { exposure: number; adapt: number; soft: [number, number] }> = { balcony: { exposure: 1, adapt: .16, soft: [330, 1700] } };

const BASE = import.meta.env.BASE_URL;
const images = new THREE.ImageLoader(), surfaces = new Map<string, Promise<THREE.Texture | undefined>>();
async function texture(url: string, srgb: boolean, max = 4096) {
  const im = await images.loadAsync(url); let src: TexImageSource = im;
  if (im.width > max) { const c = document.createElement('canvas'); c.width = c.height = max; const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, max, max); src = c; }
  const t = new THREE.Texture(src as HTMLImageElement); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t;
}
/** Tiling surface shared by every room. Missing files are simply left out. */
const surface = (name: string, srgb: boolean) => surfaces.get(name) ?? surfaces.set(name, texture(`${BASE}surfaces/${name}.jpg`, srgb).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }, () => undefined)).get(name)!;

/**
 * Baked light holds everything except the vehicles. This patch lets vehicles cast shadows on it (only
 * the sun's share is removed), keeps bumps visible, and dims reflections wherever the room is dark.
 */
function baked(m: THREE.MeshStandardMaterial, u: Record<string, THREE.IUniform>, detail: boolean, scuffed: boolean, sea: boolean, scatter: boolean, own?: Climate['shade'], id = '') {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u, own?.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERTEX.head}`).replace('#include <begin_vertex>', `#include <begin_vertex>${VERTEX.body}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uSun; uniform vec4 uDaylight; uniform float uLevel, uTide, uAdapt; ${FRAGMENT.head} ${roomHead} ${scatter ? shaftHead : ''} ${own?.head ?? ''}`)
      .replace('#include <map_fragment>', `
        ${sea ? 'diffuseColor *= .5 * (texture2D(map, vMapUv + uTide * vec2(.011, .006)) + texture2D(map, vMapUv.yx * .43 - uTide * vec2(.005, .007)));' : '#include <map_fragment>'}
        ${detail ? `{ vec3 W = vec3(.3, .5, .2); float a = dot(textureLod(map, vMapUv, 9.).rgb, W);
          float d = dot(texture2D(map, vMapUv * 7.3 + .37).rgb, W) / max(a, .01);
          diffuseColor.rgb *= mix(1., d, .55 * smoothstep(60., 6., vViewPosition.z)); }` : ''}
        ${own ? `vec3 climateAt = cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz, climateUp = normalize((vec4(normalize(vNormal), 0.) * viewMatrix).xyz) * (gl_FrontFacing ? 1. : -1.);\n${own.cover ?? ''}` : ''}`)
      .replace('#include <roughnessmap_fragment>', scuffed ? 'float roughnessFactor = clamp(roughness * (.7 + .6 * texture2D(roughnessMap, vRoughnessMapUv).g), .06, 1.);' : '#include <roughnessmap_fragment>')
      .replace('#include <normal_fragment_maps>', sea ? `vec3 mapN = texture2D(normalMap, vNormalMapUv + uTide * vec2(.011, .006)).xyz + texture2D(normalMap, vNormalMapUv.yx * .43 - uTide * vec2(.005, .007)).xyz - 1.;
        mapN.xy *= normalScale * mix(1., .3, smoothstep(300., 2600., vViewPosition.z)); normal = normalize(tbn * mapN);` : '#include <normal_fragment_maps>') // two swells crossing
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
        reflectedLight.directDiffuse = vec3(0.); reflectedLight.directSpecular = vec3(0.);
        vec3 bakedE = texture2D(lightMap, vLightMapUv).rgb * lightMapIntensity;
        #if NUM_DIR_LIGHTS > 0
          vec3 L = directionalLights[0].direction; float nl = saturate(dot(nonPerturbedNormal, L)), shade = 1.; vec3 sunE = uSun * nl;
          float sunlit = smoothstep(.4, .95, dot(bakedE, vec3(.333)) / max(dot(sunE, vec3(.333)), 1e-4)) * step(.03, nl);
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            DirectionalLightShadow dls = directionalLightShadows[0];
            if (receiveShadow) shade = getShadow(directionalShadowMap[0], dls.shadowMapSize, dls.shadowIntensity, dls.shadowBias, dls.shadowRadius, vDirectionalShadowCoord[0]);
          #endif
          bakedE -= min(bakedE * .94, sunE) * sunlit * (1. - shade);
          bakedE /= 1. + max(0., dot(bakedE, vec3(.333)) / uLevel - 1.4) * uAdapt; // like eyes adapting: sun patches keep their colour and texture
          ${FRAGMENT.dapple}
          ${roomLight}
          bakedE *= max(.35, 1. + dot(geometryNormal - nonPerturbedNormal, L) * 1.1);
          IncidentLight sun; sun.color = uSun * sunlit * shade; sun.direction = L; sun.visible = true; ReflectedLight sunOut = ReflectedLight(vec3(0.), vec3(0.), vec3(0.), vec3(0.));
          RE_Direct(sun, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, sunOut); reflectedLight.directSpecular = min(sunOut.directSpecular * ${sea ? '.8, vec3(uLevel * 5.)' : '.22, vec3(uLevel * .9)'});
        #endif`)
      .replace('#include <opaque_fragment>', `${scatter ? shaft : ''}\n${own?.haze ?? ''}\n#include <opaque_fragment>`)
      .replace('#include <lights_fragment_maps>', `irradiance += bakedE;
        #ifdef USE_ENVMAP
          radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * mix(clamp(dot(bakedE, vec3(.333)) / uLevel, .04, 1.) * .55, .6, metalnessFactor); // metal has no diffuse light to bake, so its own light map is black
        #endif`);
  };
  m.customProgramCacheKey = () => `baked${+detail}${+scuffed}${+sea}${+scatter}${own ? id : ''}`;
}

/** Boost arrows. The model is already arrow-shaped, so this only makes them glow and pulse. */
const pads = (level: number) => new THREE.ShaderMaterial({
  uniforms: { t: { value: 0 }, k: { value: level } }, polygonOffset: true, polygonOffsetFactor: -1,
  vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float t, k;
    void main(){ gl_FragColor = vec4(vec3(.04, .62, 1.) * k * (3.2 + 1.4 * sin(t * 9.)), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** A ray of lamplight in the air: v runs from the lamp outwards, where it fades. */
const ray = (level: number) => new THREE.ShaderMaterial({
  uniforms: { k: { value: level } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: 'varying float v; void main(){ v = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float k; varying float v;
    void main(){ gl_FragColor = vec4(vec3(1., .82, .5) * k * .9 * pow(clamp(1. - v, 0., 1.), 1.6), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

const GRAINED = new Set(['oak', 'walnut', 'floor', 'marble']), SCUFFED = new Set(['track', 'gloss', 'satin']), DOUBLE = new Set(['linen', 'leaf']);

async function build(i: number, renderer: THREE.WebGLRenderer, lite: boolean, progress: (f: number) => void): Promise<Room> {
  const layout: Layout = await loadLayout(RACES[i], addArt), dir = `${BASE}rooms/${layout.id}`; let done = 0, total = 3;
  const step = <T>(p: Promise<T>) => p.then(v => { progress(++done / total); return v; });
  const res = await fetch(`${dir}.json`); if (!res.ok) throw new Error(`${dir}.json ${res.status}`); const meta = await res.json() as Meta;
  const names = Object.keys(meta.materials), surfs = [...new Set(names.map(n => meta.materials[n].surf).filter(Boolean) as string[])], sheets = [...surfs.flatMap(s => names.some(n => meta.materials[n].surf === s && meta.materials[n].normal) ? [s, s + '_n'] : [s]), 'scuff', ...meta.sky ? [meta.sky] : []]; total += Object.keys(meta.pages).length + sheets.length;
  const light: Record<string, THREE.Texture> = {}, surf = new Map<string, THREE.Texture | undefined>();
  const [gltf, hdr] = await Promise.all([
    step(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${dir}.glb`)), step(new HDRLoader().loadAsync(`${dir}.hdr`)),
    ...Object.keys(meta.pages).map(p => step(texture(`${dir}_${p}.jpg`, true, lite ? 1024 : 2048)).then(t => { t.channel = 1; t.anisotropy = 4; light[p] = t; })),
    ...sheets.map(s => step(surface(s, !/_n$|^scuff$/.test(s))).then(t => { surf.set(s, t); })),
  ] as const) as [Awaited<ReturnType<GLTFLoader['loadAsync']>>, THREE.DataTexture];

  // Mean brightness of the panorama drives exposure and every glowing thing.
  let sum = 0, wt = 0; const { width: w, height: h } = hdr.image, d = hdr.image.data as unknown as Uint16Array | Float32Array, half = d instanceof Uint16Array, val = (k: number) => half ? THREE.DataUtils.fromHalfFloat(d[k]) : d[k];
  for (let y = 0; y < h; y += 4) { const s = Math.sin((y + .5) / h * Math.PI); for (let x = 0; x < w; x += 4) { const k = (y * w + x) * 4; sum += Math.min(20, val(k) * .3 + val(k + 1) * .5 + val(k + 2) * .2) * s; wt += s; } }
  const level = Math.max(1e-3, sum / wt);
  hdr.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(renderer), target = pm.fromEquirectangular(hdr); pm.dispose(); hdr.dispose();

  const sunColor = new THREE.Color(...meta.sun.color).multiplyScalar(meta.sun.strength), sun = new THREE.Vector3(...meta.sun.dir).normalize(), breeze: Breeze = BREEZE[layout.id] ?? (layout.open ? { leaves: [0, 0] } : {}), air = wind(breeze, sun), uniforms = {
    uWindows: { value: windowBeams(meta.windows ?? layout.windows, sun) },
    uSlope: { value: Math.abs(sun.x) < .01 ? new THREE.Vector2() : new THREE.Vector2(sun.y / sun.x, sun.z / sun.x) },
    uDaylight: { value: new THREE.Vector4() }, uSun: { value: sunColor }, uLevel: { value: level * Math.PI }, uTide: { value: 0 }, uAdapt: { value: AIRY[layout.id]?.adapt ?? .34 }, ...air };
  const exposure = meta.exposure ?? AIRY[layout.id]?.exposure ?? .93 / Math.sqrt(level), own = climate({ layout, level, exposure, sun, sunColor, lite }); let breath = 0;
  const pad = pads(level), made = new Map<string, THREE.Material>(), lamps: { m: THREE.MeshStandardMaterial; full: number }[] = [];
  const material = (name: string, page: string, moves = false): THREE.Material => {
    const key = page + '/' + name + (moves ? '~' : ''), old = made.get(key); if (old) return old;
    const f = meta.materials[name] ?? {}, art = name.startsWith('art_') ? artwork(name) : undefined, lm = light[page]; let m: THREE.Material;
    if (name === 'pad') m = pad;
    else if (name === 'sky') { const s = m = new THREE.MeshBasicMaterial({ map: (meta.sky ? surf.get(meta.sky) : undefined) ?? artwork('sky_' + layout.id) ?? artwork('sky'), color: new THREE.Color().setScalar(meta.sky || AIRY[layout.id] ? 1 / exposure : level * 5), fog: false }); if (breeze.sky) outside(s, breeze.sky, air); }
    else if (name === 'beam') m = ray(level);
    else {
      const map = art ?? (f.surf ? surf.get(f.surf) : undefined), normalMap = f.surf ? surf.get(f.surf + '_n') : undefined, scuff = SCUFFED.has(name) ? surf.get('scuff') : undefined, n = f.normal ?? 1;
      const s = new THREE.MeshStandardMaterial({ vertexColors: true, map: map ?? null, normalMap: normalMap ?? null, normalScale: new THREE.Vector2(n, -n), roughness: f.rough ?? .6, metalness: f.metal ?? 0, side: DOUBLE.has(name) ? THREE.DoubleSide : THREE.FrontSide });
      if (scuff) s.roughnessMap = scuff;
      if (name === 'glow') { s.emissive.set('#ffd9a0'); s.emissiveIntensity = level * 9; }
      const lit = name.startsWith('art_neon') ? 5 : name.startsWith('art_tv') ? 1.6 : 0; if (lit && art) { s.emissive.set('#ffffff'); s.emissiveMap = art; s.emissiveIntensity = level * lit; s.color.set('#111'); } // screens and neon
      if (name === 'linen') { s.emissive.set('#fff3e0'); if (map) s.emissiveMap = map; s.emissiveIntensity = level * .7; }
      if (name === 'lit') { s.emissive.set('#ffffff'); s.emissiveMap = map ?? null; s.emissiveIntensity = level * 2.4; }
      if (name === 'bulb') { s.emissive.set('#ffd08a'); s.emissiveIntensity = level * (layout.sun[1] < .3 ? 7 : .5); } // street lamps are lit at dusk
      if (name === 'clear') { s.transparent = true; s.opacity = .2; s.depthWrite = false; }
      if (name === 'dash') { s.polygonOffset = true; s.polygonOffsetFactor = -1; s.color.setScalar(1.35); }
      if (lm) { s.lightMap = lm; s.lightMapIntensity = Math.PI * meta.pages[page].scale; baked(s, uniforms, GRAINED.has(name) && !lite, !!scuff, name === 'sea' && !!map && !!normalMap, !lite && !layout.open, own?.shade, layout.id); if (moves) s.defines = { ...s.defines, AIR: '' }; }
      if (name === 'glow' || lit && art) lamps.push({ m: s, full: s.emissiveIntensity });
      m = s;
    }
    m.name = name; made.set(key, m); return m;
  };
  const group = gltf.scene, meshes: THREE.Mesh[] = [], nodes = new Map<string, THREE.Object3D>();
  // A page exported with several materials arrives as a group of meshes under the page's node.
  for (const node of group.children) { const page = node.name.replace(/[._]\d+$/, ''); nodes.set(page, node); node.traverse(o => { const mesh = o as THREE.Mesh; if (!mesh.isMesh) return; meshes.push(mesh); mesh.userData.page = page; const name = (mesh.material as THREE.Material).name.replace(/\.\d+$/, ''); mesh.material = material(name, page); if (!mesh.geometry.attributes.color && (mesh.material as THREE.MeshStandardMaterial).vertexColors) mesh.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(mesh.geometry.attributes.position.count * 3).fill(1), 3)); mesh.receiveShadow = !!light[page]; if (name === 'sky') mesh.receiveShadow = false; }); }
  // Moving things are modelled round their own origin and placed by the race clock.
  const movers = [...new Set([...layout.world.movers, ...layout.next?.movers ?? []])], moving: { o: THREE.Object3D; m: Mover }[] = [], loose = new Set<THREE.Object3D>(), patches: { s: THREE.Mesh; o: THREE.Object3D; ball: number; y: number }[] = []; let under: THREE.Material | undefined;
  for (const m of movers) {
    const src = nodes.get(m.id); if (!src) { console.warn('No model for', m.id); continue; } let o: THREE.Object3D = src;
    if (loose.has(src)) { o = src.clone(); group.add(o); } loose.add(o); o.traverse(x => { const q = x as THREE.Mesh; if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; loose.add(q); } }); moving.push({ o, m });
    if (m.floor === undefined && !(m.move.k === 'slide' && m.move.by === 'roll')) continue;
    const size = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()), ball = m.move.k === 'slide' && m.move.by === 'roll' ? m.move.ball ?? m.r : 0;
    under ??= contactShadow(); const s = new THREE.Mesh(new THREE.PlaneGeometry(ball ? ball * 2.3 : size.x * 1.25, ball ? ball * 2.3 : size.z * 1.25).rotateX(-Math.PI / 2), under); group.add(s); patches.push({ s, o, ball, y: m.floor ?? 0 });
  }
  /** Keeps the dark patch under whatever stands, drives or rolls on the ground, level and right where it touches. */
  const lay = () => { for (const { s, o, ball, y } of patches) { FWD.set(0, 0, -1).applyQuaternion(o.quaternion); s.rotation.y = ball ? 0 : Math.atan2(-FWD.x, -FWD.z); s.position.copy(o.position); if (ball) s.position.add(FWD.set(0, ball, 0).applyQuaternion(o.quaternion)).y -= ball; else s.position.y = y; s.position.y += ball ? .07 : .03; } };
  group.updateMatrixWorld(true); for (const [page, node] of nodes) for (const m of meshes.filter(m => !loose.has(m) && (m === node || m.parent === node))) { const name = (m.material as THREE.Material).name, o = loosen(breeze, `${page}/${name}`, m, () => material(name, page, true)); if (o) { o.userData.page = page; meshes.push(o); } }
  addBouquet(layout.id, group, meshes, lite, air.uAir);
  bindBooks(layout.id, meshes, material);
  const mug = breeze.steam && steam(breeze.steam, level, air); if (mug) group.add(mug);
  const wisps = breeze.plumes && plumes(breeze.plumes, 1 / exposure, sun, air, lite); if (wisps) group.add(wisps);
  const paper = [layout.world, layout.next].find(w => w?.kind === 'paper'), dusty = paper && (breeze.petals ? petals(paper.winds, breeze.petals, 1 / exposure, lite) : breeze.wisps ? warmth(paper.winds, breeze.wisps, 1 / exposure, lite) : drafts(paper.winds, level, layout.open ? 3 : 1)); if (dusty) group.add(dusty.mesh); // dust or wisps in the warm air that lifts paper planes
  const airy = layout.airs?.length ? airs(layout.airs, level, lite) : undefined; if (airy) group.add(airy.mesh); // smoke and petals out of doors
  if (own?.add?.length) group.add(...own.add);
  const still = () => meshes.filter(m => !loose.has(m) && (m.material as THREE.Material).name !== 'sky'), works = [layout.world, layout.next].filter(w => w && !flies(w.kind)).map(w => new Works(w!, still(), material)); for (const w of works) group.add(w.group);
  for (const m of meshes) if (!loose.has(m)) m.matrixAutoUpdate = false;
  const owned = [...Object.values(light), ...[...surf.values()].filter(Boolean) as THREE.Texture[]];
  progress(1);
  return {
    id: layout.id, group, open: layout.open, solid: [...still(), ...works.flatMap(w => w.solid)], works, world: layout.world, next: layout.next, sun, sunColor, windows: meta.windows ?? layout.windows, env: target.texture, level, exposure,
    tick(t, clock, raceMotion) {
      // The title and garage already animate the room through air(). Keep those
      // scenes separate from the race, even when the cached room is reused.
      if (raceMotion !== undefined && !layout.open && !AIRY[layout.id]) daylight(uniforms.uDaylight.value, t, raceMotion, layout.id);
      else uniforms.uDaylight.value.set(0, 0, 0, 0);
      pad.uniforms.t.value = t; uniforms.uTide.value = t; if (dusty) { dusty.mesh.visible = raceMotion !== undefined; /* only in a race */ dusty.tick(clock, raceMotion); } if (raceMotion !== undefined && breeze.race) air.uAir.value.set(raceMotion ? t : 20, +raceMotion); airy?.tick(clock); own?.tick?.(t, raceMotion ?? breath > 0, raceMotion !== undefined); for (const { o, m } of moving) moverPose(m, m.parks && raceMotion === undefined ? 0 : clock, o.position, o.quaternion); lay(); },
    air(t, k) { breath = k; air.uAir.value.set(t, k); if (mug) mug.visible = k > 0; lamps.forEach(({ m, full }, i) => { m.emissiveIntensity = full * (1 + .05 * k * flicker(t, i)); }); },
    release() { dusty?.mesh.geometry.dispose(); wisps?.geometry.dispose(); airy?.mesh.geometry.dispose(); own?.release?.(); for (const { s } of patches) s.geometry.dispose(); under?.dispose(); for (const w of works) w.release(); for (const m of meshes) m.geometry.dispose(); for (const t of owned) t.dispose(); },
  };
}

const rooms: (Promise<Room> | undefined)[] = [], ready: (Room | undefined)[] = [], status = RACES.map(() => 0);
/** Loads a room once. A failed load can be tried again. */
export function loadRoom(i: number, renderer: THREE.WebGLRenderer, tier: number) {
  return rooms[i] ??= build(i, renderer, tier === 0, f => { status[i] = Math.max(status[i], f); }).then(r => ready[i] = r).catch(e => { rooms[i] = undefined; status[i] = 0; throw e; });
}
/** Brings the files of a room into the browser's own store, one after the other and behind everything else, so that it opens quickly later. Nothing is made of them yet. */
export async function fetchAhead(i: number, signal: AbortSignal) {
  if (rooms[i]) return; const layout = await loadLayout(RACES[i], addArt), dir = `${BASE}rooms/${layout.id}`, get = (url: string) => fetch(url, { signal, priority: 'low' });
  const meta = await (await get(`${dir}.json`)).json() as Meta, all = Object.values(meta.materials), surfs = new Set(all.flatMap(m => m.surf ? m.normal ? [m.surf, m.surf + '_n'] : [m.surf] : []));
  for (const url of [`${dir}.glb`, `${dir}.hdr`, ...Object.keys(meta.pages).map(p => `${dir}_${p}.jpg`), ...[...surfs, ...meta.sky ? [meta.sky] : []].map(s => `${BASE}surfaces/${s}.jpg`)]) { if (signal.aborted || rooms[i]) return; await (await get(url)).blob(); }
}
export const roomProgress = (i: number) => status[i];
/** On small devices only the room being raced stays on the GPU. */
export function keepOnly(i: number) { ready.forEach((r, j) => { if (j !== i) r?.release(); }); }

/** Air out of doors: how far one sees, and the haze that far things go into. Indoors there is none. Its colour is given as it looks on screen in the picture of the room, so it goes with how bright that is. */
export function air(room: Room, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const far = room.open ? 9000 : 2400; if (camera.far !== far) { camera.far = far; camera.updateProjectionMatrix(); }
  scene.fog = room.open ? new THREE.Fog(new THREE.Color(room.open.haze).multiplyScalar(1 / room.exposure), room.open.clear, room.open.far) : null;
}
/** Where the race goes soft: far off, and out of doors much further. */
export const softens = (room: Room, flying: boolean): [number, number] => room.open ? [room.open.clear * .8, room.open.far] : AIRY[room.id] ? AIRY[room.id].soft : flying ? [90, 685] : [85, 650];

/** How much direct sun reaches a point: 0 in shade, 1 in a sun patch. */
export function sunAt(p: THREE.Vector3, sun: THREE.Vector3, windows: Window[], world: World) {
  let best = 0;
  for (const w of windows) {
    const t = (w.wall - p.x) / sun.x; if (t <= 0) continue; const y = p.y + sun.y * t, z = p.z + sun.z * t;
    best = Math.max(best, THREE.MathUtils.clamp(Math.min(y - w.y0, w.y1 - y, z - w.z0, w.z1 - z) / 3 + .5, 0, 1));
  }
  if (best) for (const c of world.colliders) {
    if (c.t !== 'box') continue; let a = .8, b = 400;
    for (const k of ['x', 'y', 'z'] as const) { const u = (c.min[k] - p[k]) / sun[k], v = (c.max[k] - p[k]) / sun[k]; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
    if (a < b) return 0;
  }
  return best;
}

/** The specks are the same everywhere, so every room shares them. */ const specks = new Map<number, THREE.BufferGeometry>();
/** Indoors, but with no sunbeam to be seen in the air: there the lit specks would only look like stray white dots on dark wood and carpet. */ const BEAMLESS = new Set(['stairs']);
/** Dust drifting through the sunbeams. Each speck checks for itself whether window light reaches it. */
export class Dust {
  mesh: THREE.Points; private m: THREE.ShaderMaterial;
  /** The dust of a room, or none where it has no place. */ static in(room: Room, n: number) { return n && !room.open && !BEAMLESS.has(room.id) ? new Dust(room, n) : undefined; }
  private constructor(room: Room, n: number) {
    let g = specks.get(n); if (!g) { const a = new Float32Array(n * 3); for (let i = 0; i < a.length; i++) a[i] = Math.random(); specks.set(n, g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3))); }
    const w = [0, 1].map(i => room.windows[i] ?? { wall: 1, y0: 1, y1: 0, z0: 1, z1: 0 });
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3() }, px: { value: 900 }, sun: { value: room.sun }, col: { value: room.sunColor.clone().multiplyScalar(.16) }, wall: { value: w.map(x => x.wall) }, win: { value: w.map(x => new THREE.Vector4(x.y0, x.y1, x.z0, x.z1)) } },
      vertexShader: `uniform float t, px, wall[2]; uniform vec3 eye, sun; uniform vec4 win[2]; varying float v;
        void main(){ vec3 S = vec3(64., 40., 64.), q = position * S + vec3(sin(t * .21 + position.y * 40.) * 2. + t * .5, sin(t * .3 + position.x * 60.) * 1.2 - t * .25, cos(t * .17 + position.z * 50.) * 2.);
          vec3 p = eye + mod(q - eye, S) - S * .5; float lit = 0.;
          for (int i = 0; i < 2; i++) { float k = (wall[i] - p.x) / sun.x; vec3 h = p + sun * k; vec4 w = win[i]; if (k > 0.) lit = max(lit, step(w.x, h.y) * step(h.y, w.y) * step(w.z, h.z) * step(h.z, w.w)); }
          vec4 c = modelViewMatrix * vec4(p, 1.); float d = -c.z; v = lit * smoothstep(2., 7., d) * smoothstep(34., 18., d) * (.45 + .55 * sin(t * (1. + position.x * 2.) + position.z * 30.));
          gl_Position = projectionMatrix * c; gl_PointSize = v > 0. ? clamp(px * (.035 + .05 * fract(position.x * 91.)) / d, 1., 14.) : 0.; }`,
      fragmentShader: `uniform vec3 col; varying float v; void main(){ float a = smoothstep(.5, .1, length(gl_PointCoord - .5)) * v; gl_FragColor = vec4(col * a, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    this.mesh = new THREE.Points(g, this.m); this.mesh.frustumCulled = false;
  }
  tick(t: number, eye: THREE.Vector3, height: number) { const u = this.m.uniforms; u.t.value = t; u.eye.value.copy(eye); u.px.value = height; }
}

const FWD = new THREE.Vector3(); let patch: THREE.Texture | undefined;
/** Soft patch of darkness where a vehicle meets the surface. */
export function contactShadow() {
  if (!patch) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d')!, im = x.createImageData(64, 128);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) { const u = Math.max(0, Math.abs(i - 31.5) / 32 - .42) / .58, v = Math.max(0, Math.abs(j - 63.5) / 64 - .55) / .45, k = Math.max(0, 1 - Math.hypot(u, v)); im.data[(j * 64 + i) * 4 + 3] = 255 * k * k * (3 - 2 * k); }
    x.putImageData(im, 0, 0); patch = new THREE.CanvasTexture(c);
  }
  return new THREE.MeshBasicMaterial({ map: patch, color: '#000', transparent: true, opacity: .62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}
