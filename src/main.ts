import { vehicleSun } from './daylight';
import * as THREE from 'three';
import '@fontsource/tektur/latin-900.css';
import '@fontsource/chakra-petch/latin-700.css';
import '@fontsource/chakra-petch/latin-700-italic.css';
import './ui/kit.css';
import { clamp, damp, V } from './path';
import { noControls, RaceEvent, Racer, World } from './racers';
import { AiCar, Car, PlayerCar } from './car';
import { Link } from './net/link';
import { type Remote, RemoteCar, Teller, isRemote } from './net/remote';
import { type Friend, type Rides, type Deed, type RoomState, readCode } from './net/talk';
import { store } from './store';
import { openCloud } from './cloud';
import { PlayerPlane } from './plane';
import { PlayerCopter } from './copter';
import { Player, bumpRacers, makeField, makeFriends, nudgeRacers, painted, rivalsFor, visible } from './field';
import { HOUSES, RACES, rivalry } from './races';
import { best, finalOf, freshHouses, freshRaces, nextRace, offered, openHouses, raceNeeds, raceOpen, racesIn, record, sawHouse, sawRace, secret, toWin, cup, cupFor, won } from './progress';
import { Packed, TRACK_STARS, buy, driven, drove, earn, nextGoal, owns, prize, purse } from './purse';
import { Stars } from './stars';
import { Pickups } from './pickups';
import { PowerFx } from './pickups_fx';
import { type Blow, POWERS, Pocket, type PowerId, RAM, SUITS, TURBO } from './power';
import { settings } from './settings';
import { beside, chase, chaseState } from './camera';
import { Marker } from './ui/marker';
import { Ground, drape, shadowAt, shadowSheet, shadowWidth, tableOf } from './ground';
import { Dust, Room, air as breathe, contactShadow, fetchAhead, keepOnly, loadRoom, roomProgress, softens, sunAt } from './rooms';
import { Post } from './post';
import { Model, TIPS, ahead, need, setVehicleQuality } from './vehicles';
import { ComicHit, Debris, DriftStreak, Ribbon, Rings, Sparks, SpeedLines, TyreMarks } from './fx';
import { KINDS, Kind, PATCHES, Spec, flies, spec, vehiclesFor } from './specs';
import { Hero } from './hero';
import { Bench, type Look, type Slot, colorOf, fetchLook, item, lookOf, sameLook, tidyLook } from './custom';
import { Cat, early as fetchCat, source as catFile } from './cat/cat';
import { RACE } from './cat/race';
import * as audio from './audio';
import * as nav from './nav';
import { alive, backdrop, standIn } from './ui/backdrop';
import { calm } from './ui/dom';
import { FLEET, bare, title } from './ui/title';
import { street } from './ui/street';
import { houseMap } from './ui/map';
import { garage, wander } from './ui/garage';
import { steer, workshop } from './ui/workshop';
import { Hud, ringOf, turning } from './ui/hud';
import { Coach } from './ui/coach';
import { corners } from './ui/corners';
import { Intro } from './ui/intro';
import { paused } from './ui/pause';
import { type Choosing, afterwards, door as frontDoor, holding, lobby, walk } from './ui/friends';
import { races } from './ui/friends_races';
import { Tags } from './ui/tags';
import { settingsSheet } from './ui/options';
import { warmTrophy } from './ui/cup';
import { results } from './ui/results';
import { loading } from './ui/loading';
import { opening } from './ui/opening';
import { develop, stale, standBy, standIns, thumb } from './thumb';
import { type Way, cut } from './ui/wipe';
import { feel } from './ui/feel';
import { initInput, pollPad, readControls, setAction, touch } from './input';
import { drive, fly } from './bot';
import { GRAVITY } from './physics';
import { Governor } from './quality';

const query = new URLSearchParams(location.search);
const canvas = document.getElementById('game') as HTMLCanvasElement;
const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8, cores = navigator.hardwareConcurrency || 4;
let tier = query.has('q') ? Number(query.get('q')) : mem <= 3 || cores <= 4 ? 0 : touch || mem <= 4 ? 1 : 2, scale = 1;
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: tier === 0 || devicePixelRatio < 2, powerPreference: 'high-performance' });
// Bright toy plastic keeps its colour in the sun instead of fading to pink.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('Desaturation = 0.15', 'Desaturation = 0.025');
renderer.setClearColor(0, 0); renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.type = THREE.PCFShadowMap;
const camera = new THREE.PerspectiveCamera(60, 1, .3, 2400);
document.body.classList.toggle('is-touch', touch);

// ---------------------------------------------------------------- quality
/** px: most pixels drawn, in millions. taps: samples in the speed blur; 0 turns camera effects off. */
const TIERS = [{ dpr: 1, px: 1.1, shadow: 0, msaa: 0, taps: 0, dust: 0 }, { dpr: 1.5, px: 1.6, shadow: 1024, msaa: 2, taps: 5, dust: 90 }, { dpr: 2, px: 4.6, shadow: 2048, msaa: 4, taps: 10, dust: 220 }];
let post: Post | undefined;
function applyQuality() {
  const t = TIERS[tier], dpr = Math.min(devicePixelRatio, t.dpr, Math.sqrt(t.px * 1e6 / (innerWidth * innerHeight))) * scale;
  renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false);
  if (t.taps) { post ??= new Post(renderer); post.resize(canvas.width, canvas.height, t.msaa, t.taps); }
  const on = t.shadow > 0; if (renderer.shadowMap.enabled !== on) { renderer.shadowMap.enabled = on; race?.scene.traverse(o => { const m = (o as THREE.Mesh).material; if (m) for (const x of [m].flat()) x.needsUpdate = true; }); }
  setVehicleQuality(tier);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
/** Has everything about the cat on the graphics card before she is shown, so that no frame waits for her. It must be drawn to the same kind of picture as later. */
const small = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }); let quiet = false;
const prepare = (o: THREE.Object3D) => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(TIERS[tier].taps ? small : null); const p = renderer.compileAsync(o, camera, (race ?? show)?.scene); /* shaders depend on the lights around it */ renderer.setRenderTarget(was); return p; };
catFile.warm = o => { o.traverse(x => { const u = ((x as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms; if (u) for (const k of ['map', 'hair']) renderer.initTexture(u[k].value); }); return prepare(o); };
/** Trades resolution, then features, for smoothness while racing, and gives them back: see quality.ts. Nothing changes with ?q. */
const governor = new Governor(tier), perf = { fps: 60 }; let watched = 0;
function watch(ms: number) {
  watched = performance.now(); if (query.has('q')) return; const other = governor.frame(ms); perf.fps = 1000 / governor.ms; if (!other) return;
  ({ tier, scale } = governor.rung); if (race?.dust) race.dust.mesh.visible = TIERS[tier].dust > 0; applyQuality();
}
/** Every race starts as good-looking as this computer lets it. */
function refresh() { if (!query.has('q') && governor.fresh(watched ? performance.now() - watched : 0)) { ({ tier, scale } = governor.rung); } }

// ---------------------------------------------------------------- race
interface Race { /** Set in a race with friends. */ online?: Online; pocket: Pocket; pickups: Pickups; powers: PowerFx; /** The planes, hoops and stars of a second leg, made and drawn once before the start. */ later?: Later; cat?: Cat; ground?: Ground; ev: number; leg: number; world: World; dust?: Dust; lit: number; room: Room; scene: THREE.Scene; player: Player; racers: Racer[]; models: Model[]; trails: { r: Ribbon; of: number; at: THREE.Vector3; always: boolean }[]; blobs: THREE.Mesh[]; sparks: Sparks; comic: ComicHit; streak: DriftStreak; marks: TyreMarks; debris: Debris; lines: SpeedLines; rings?: Rings; stars: Stars; /** Stars caught so far, and how many in quick succession. */ got: number; chain: number; caught: number; sun: THREE.DirectionalLight; hud: Hud; coach: Coach; marker?: Marker; time: number; /** What is shown before the countdown, the first time. */ intro?: Intro; count: number; done: number; shake: number; /** Where a race of one lap turns for home, until it has. */ home: number; /** Seconds the player has got no further since all the others were home, and how far that was; and whether the race was ended over it. */ wait: number; far: number; out?: boolean; /** Nothing has been drawn yet, or the player was just put somewhere else: everything goes to its place at once. */ fresh: boolean }
/** What a race with friends has besides. Everybody runs it for themselves, by the clock of the room: this browser drives the player's car and tells the others where it is. */
interface Online { link: Link; round: number; /** Who is who, in the order of the racers; the player first. */ ids: number[]; names: string[]; grid: number[]; /** What each vehicle wears, for each leg. */ looks: Look[][]; /** Where the power-ups lie: the same for all. */ seed: number; teller: Teller; /** When the next word is due. */ next: number; tags?: Tags; board?: HTMLElement }
interface Later { models: Model[]; rings?: Rings; stars: Stars; pickups: Pickups; powers: PowerFx }
let race: Race | undefined, show: Hero | undefined;
type Mode = 'load' | 'title' | 'friends' | 'street' | 'house' | 'garage' | 'race' | 'pause';
let mode: Mode = 'load', evi = 0, frame = 0, leg = 0;
/** The vehicle on show in the garage for each kind, which may still be locked, as its place in the list. */
const lastOf = (k: Kind, or: number) => { const s = driven(k); return s ? vehiclesFor(k).indexOf(s) : or; };
const lastAll = (): Record<Kind, number> => ({ car: lastOf('car', 1), bike: lastOf('bike', 0), plane: lastOf('plane', 0), copter: lastOf('copter', 0), paper: lastOf('paper', 0) }), pick = lastAll();
/** Who races, for each leg: the player's vehicle first. Drawn afresh each time the garage is left, and kept for another go. */
let cast: Spec[][] = [];
const shown = (k: Kind) => vehiclesFor(k)[pick[k]];
function lineUp() { const r = RACES[evi]; cast = [r.kind, ...r.then ? [r.then] : []].map(k => { const mine = shown(k), now = painted(mine); drove(mine); return [visible(now), ...rivalsFor(now)]; }); }
const cam = chaseState();

/** Sunlight for the vehicles. Everything else in a room already has its light baked in. */
function sunlight(room: Room) {
  const sun = new THREE.DirectionalLight(room.sunColor, 0), s = Math.max(512, TIERS[tier].shadow); sun.castShadow = true;
  if (!room.open) sun.color.multiplyScalar(vehicleSun(room.sunColor.r, room.exposure));
  sun.shadow.mapSize.set(s, s); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; sun.shadow.radius = 2.2;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 190 }); return sun;
}

/** `data-screen` lets each screen's own styles choose the page behind it. */
const enter = (m: Mode) => { mode = m; document.body.dataset.screen = m; };
/** Whatever stood behind the last screen goes. */
function clear() { show?.dispose(); show = undefined; }
function endRace() { camera.clearViewOffset(); race?.coach.dispose(); audio.stopEngine(); audio.stopMusic(); race?.models.forEach(m => m.dispose()); race?.stars.dispose(); race?.pickups.dispose(); race?.powers.dispose(); race?.cat?.dispose(); if (race) scrap(race); race = undefined; document.getElementById('touch')!.hidden = true; }

/** The vehicles of a race, the player's first. Planes in front of the lens fade, for which each needs paint of its own. */
const park = (specs: Spec[], plane: boolean, looks?: Look[]) => specs.map((s, i) => { const m = looks ? new Model(s.id, spec(s.id).color, looks[i]) : i ? new Model(s.id, s.color) : new Model(s.id, spec(s.id).color, lookOf(s)); if (plane && i) m.fades(); return m; });
const hoops = (w: World) => w.gates.length ? new Rings(w.gates, w.path) : undefined;
const strew = (room: Room, w: World) => { const half = Math.ceil(TRACK_STARS / 2); return new Stars(w, !room.next ? TRACK_STARS : w === room.next ? TRACK_STARS - half : half, Math.floor(Math.random() * 1e9)); };
/** With friends everybody finds the same power-ups in the same places, and there are no stars to keep clear of. */
const toys = (w: World, stars: Stars, seed?: number) => new Pickups(w, seed ?? Math.floor(Math.random() * 1e9), seed === undefined ? stars.list : [], tier);
/** The power-up taken along from the garage. */
const packed = new Packed(); /** Progress that the browser has lost is brought back while the game loads. */ const saved = openCloud(2500);
/** Draws everything once while the screen is still dark, also what is hidden or behind the camera, and what a second leg brings. The graphics card prepares each thing when it first draws it, and that would stop the race for a moment. */
function warm(r: Race) {
  const { next } = r.room, extra = new THREE.Group(), hid: THREE.Object3D[] = [], culled: THREE.Object3D[] = [], was = renderer.getRenderTarget();
  if (next && !r.leg) { const [mine, ...rivals] = cast[1], o = r.online; if (!o) makeField(mine, rivals, next); const models = park(cast[1], flies(next.kind), o?.looks[1]), stars = strew(r.room, next), l = r.later = { models, rings: hoops(next), stars, pickups: toys(next, stars, o && o.seed + 1), powers: new PowerFx(models, !!o) }; extra.add(...l.models.map(m => m.root), l.stars.group, l.pickups.group, l.powers.group); if (l.rings) extra.add(l.rings.group); r.scene.add(extra); }
  r.scene.traverse(o => { if (!o.visible) { hid.push(o); o.visible = true; } if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
  renderer.setRenderTarget(TIERS[tier].taps ? small : null); renderer.compile(r.scene, camera); r.comic.pictures.forEach(t => renderer.initTexture(t)); renderer.render(r.scene, camera); renderer.clear(); renderer.setRenderTarget(was);
  for (const o of hid) o.visible = false; for (const o of culled) o.frustumCulled = true; extra.removeFromParent(); extra.clear();
}
/** Shapes made for one race leave the graphics card, and the room lets go of the race. Materials may stay: they take no room there, and the next race then has its shaders ready. */
function scrap(r: Race) {
  r.sun.shadow.map?.dispose(); r.room.group.removeFromParent(); r.later?.models.forEach(m => m.dispose()); r.later?.stars.dispose(); r.later?.pickups.dispose(); r.later?.powers.dispose();
  for (const o of [...r.trails.map(t => t.r.mesh), ...r.blobs, r.sparks.mesh, r.lines.mesh, r.comic.group, r.streak.mesh, r.marks.mesh, r.debris.mesh, r.rings?.group, r.later?.rings?.group]) o?.traverse(x => { (x as THREE.Mesh).geometry?.dispose(); if (x instanceof THREE.InstancedMesh) x.dispose(); });
}

/** What this player's power-ups do to friends is told to them, and happens on their own screens: each browser drives its own vehicle and nobody else's. */
function meet(o: Online, racers: Racer[], pocket: Pocket) {
  const knock = SUITS[racers[0].world.kind].includes('ram') ? 'ram' : 'gale';
  racers.forEach((x, i) => { if (isRemote(x)) x.onStruck = (kind, side) => o.link.say({ t: 'do', what: 'hit', power: kind === 'glue' ? kind : knock, to: o.ids[i], side }); });
  pocket.onFling = to => o.link.say({ t: 'do', what: 'use', power: 'glue', to: o.ids[racers.indexOf(to)] });
}
/** What a friend's power-up did, in a word. */ const DID: Partial<Record<PowerId, string>> = { glue: 'glued you!', ram: 'rammed you!', gale: 'blew you away!' };
/** A friend's power-up: let loose, or arrived at somebody. */
function deed(r: Race, id: number, d: Deed) {
  const o = r.online!, by = r.racers[o.ids.indexOf(id)], on = d.to === undefined ? undefined : r.racers[o.ids.indexOf(d.to)], power = d.power as PowerId; if (!by || !isRemote(by) || by.leg !== r.leg || !(power in POWERS) || r.count > 0) return;
  if (d.what === 'use') { audio.play.afar(power, by.pos.distanceTo(r.player.pos)); if (power === 'gale') r.powers.gale(by); if (power === 'glue' && on) r.powers.fling(by, on); return; }
  if (!on || power === 'turbo') return; const kind = power === 'glue' ? 'glue' : 'knock', at = V().copy(on.pos).add(V(0, .7, 0));
  if (on !== r.player) { if (isRemote(on) && on.leg === r.leg && camera.position.distanceTo(on.pos) < 90) r.sparks.emit(at, V(0, 3, 0), 7, POWERS[power].color, 9, .3, .5); return; }
  if (r.done || !r.player.struck(kind, by, d.side)) return; audio.play.hurt(kind); r.hud.pop(`${o.names[o.ids.indexOf(id)]} ${DID[power]}`, POWERS[power].color); r.sparks.emit(at, V(0, 3, 0), 7, POWERS[power].color, 10, .3, .5);
  if (kind === 'knock') { r.comic.hit(at, 1, on.pos); if (!quiet) r.shake = Math.max(r.shake, .3); }
}

let ticket = 0;
/** Loads the room if it is not ready yet, behind a photograph of it, then starts. */
async function startRace(online?: Online) {
  const mine = ++ticket, i = evi; audio.unlock(); offer = undefined; refresh(); let room: Room; if (!cast.length) lineUp();
  const wait = Promise.all([loadRoom(i, renderer, tier), need(...cast.flat().map(s => s.id)), ...online ? cast.flatMap((l, k) => l.map((s, i) => fetchLook(s.id, online.looks[k][i]))) : cast.map(([s]) => fetchLook(s.id, lookOf(s)))]).then(([r]) => r); if (race?.ev !== i && roomProgress(i) < 1) { enter('load'); clear(); backdrop(RACES[i].id); loading(roomProgress(i), RACES[i], cast[0]); }
  const beat = setInterval(() => { if (mine === ticket && mode === 'load') loading(roomProgress(i), RACES[i], cast[0]); }, 120);
  try { room = await wait; } catch (e) { console.error('Room failed to load', e); if (mine === ticket) openTitle(); return; } finally { clearInterval(beat); }
  if (mine === ticket) cut(() => { begin(room, undefined, online); if (online) { const { link: l, round } = online; l.say({ t: 'ready', round }); if (l.room?.round === round) news(l, l.room, l.room); /* somebody may have left while it loaded */ } }, 'race', cast[0][0]);
}
/** The ground of each road is looked at once. */
const grounds = new WeakMap<Room['world'], Ground>();
function groundOf(room: Room, w: Room['world']) { let g = grounds.get(w); if (!g) grounds.set(w, g = new Ground(w.path, room.solid)); return g; }
/** Sets the race up. `carry` is given for a second leg, which starts on the move with everyone the same distance apart. */
/** Races lost in a row since last on the podium: rivals ease off a little each time, so nobody is stuck for good. */
const tries = new Map<string, number>();
function begin(room: Room, carry?: { time: number; behind: number[]; v: number; got: number; pocket: Pocket; later?: Later }, online?: Online) {
  endRace(); clear(); backdrop(); enter('race'); if (tier < 2) keepOnly(evi);
  const ev = RACES[evi], w = carry ? room.next! : room.world, [mine, ...rivals] = cast[carry ? 1 : 0], plane = flies(w.kind);
  const scene = new THREE.Scene(); scene.environment = room.env; scene.add(room.group); renderer.toneMappingExposure = room.exposure; breathe(room, scene, camera);
  const sun = sunlight(room), { player, racers } = online ? makeFriends(cast[carry ? 1 : 0], online.grid, w, carry && { v: carry.v }) : makeField(mine, rivals, w, carry?.behind, carry?.v, rivalry(ev, !!carry, tries.get(ev.id))); scene.add(sun, sun.target);
  if (carry) for (const r of racers) r.start = carry.time;
  const models = carry?.later?.models ?? park(cast[carry ? 1 : 0], plane, online?.looks[carry ? 1 : 0]); scene.add(...models.map(m => m.root));
  const trails: Race['trails'] = [];
  racers.forEach((r, i) => { const add = (c: string, wd: number, at: THREE.Vector3, always: boolean) => { const t = new Ribbon(c, wd, always ? 14 : 20); scene.add(t.mesh); trails.push({ r: t, of: i, at, always }); }; add(r.spec.color, .5, V(0, .35, 1.5), false); const [x, y, z] = TIPS[r.spec.id] ?? [1.9, .05, .9]; if (plane && w.kind !== 'copter') for (const s of [-1, 1]) add('#fffdf5', .07, V(s * x, y, z), true); });
  const blobMat = contactShadow(); blobMat.vertexColors = true; const ground = plane ? undefined : groundOf(room, w);
  const blobs = !plane ? racers.map((_, i) => { const b = new THREE.Mesh(shadowSheet(2.5 * shadowWidth(models[i].feet), 4), blobMat); b.frustumCulled = false; scene.add(b); return b; }) : [];
  const dust = Dust.in(room, TIERS[tier].dust); if (dust) scene.add(dust.mesh);
  const sparks = new Sparks(), lines = new SpeedLines(); scene.add(sparks.mesh, lines.mesh);
  const comic = new ComicHit().warm(), streak = new DriftStreak(), marks = new TyreMarks(), debris = new Debris(); scene.add(comic.group, streak.mesh, marks.mesh, debris.mesh);
  const rings = carry?.later ? carry.later.rings : hoops(w); if (rings) scene.add(rings.group);
  const stars = carry?.later?.stars ?? strew(room, w); scene.add(stars.group);
  const pickups = carry?.later?.pickups ?? toys(w, stars, online && online.seed + (carry ? 1 : 0)), powers = carry?.later?.powers ?? new PowerFx(models, !!online), pocket = new Pocket(player, racers, carry || online ? undefined : packed.start()); if (carry) pocket.carry(carry.pocket); scene.add(pickups.group, powers.group); if (online) { stars.group.visible = false; /* stars are for the player's own purse */ pocket.leg = carry ? 1 : 0; meet(online, racers, pocket); }
  const nap = RACE[ev.id], cat = nap && new Cat(room, nap, tier); if (cat) scene.add(cat.root); quiet = calm();
  const hud = new Hud(w.path, w.laps, racers.length, { ...ev, kind: w.kind, ...online && { id: `friends-${ev.id}` } }, { pause: togglePause, reset }), coach = new Coach(w.kind, document.querySelector<HTMLElement>('#ui .hud')!, corners(w.path)), marker = rings && new Marker(document.querySelector<HTMLElement>('#ui .hud')!, touch);
  if (online) { const e = document.querySelector<HTMLElement>('#ui .hud')!; e.classList.add('online'); online.tags = new Tags(e, online.names.slice(1)); }
  race = { online, pocket, pickups, powers, cat, ground, ev: evi, leg: carry ? 1 : 0, world: w, dust, lit: 0, room, scene, player, racers, models, trails, blobs, sparks, comic, streak, marks, debris, lines, rings, stars, got: carry?.got ?? 0, chain: 0, caught: -9, sun, hud, coach, marker, time: carry?.time ?? 0, intro: !carry && !online && Intro.due(ev.id) ? new Intro(ev, w, racers) : undefined, count: carry ? 0 : 3.6, done: 0, shake: 0, home: w.laps === 1 ? turning(w.path) : 0, wait: 0, far: 0, fresh: true };
  player.onEvent = onEvent; awards = 0; hud.stars(race.got);
  const g = document.getElementById('touch')!; g.hidden = !touch; document.getElementById('t-drift')!.textContent = plane ? 'Turn' : 'Drift'; document.getElementById('t-brake')!.lastChild!.textContent = w.kind === 'copter' ? 'Hover' : 'Brake';
  cam.fwd.set(0, 0, -1).applyQuaternion(player.quat); cam.up.set(0, 1, 0); cam.cut = !plane;
  if (!carry) { applyQuality(); warm(race); } else renderer.compile(camera, camera, scene); /* only makes the lights known, or the first shadows need shaders of their own */ audio.startEngine(w.kind); audio.startMusic(ev.mood, w.kind);
}

const right = V(), up = V(), fwd = V(), tmp = V(), level = new THREE.Quaternion(), ROLL = V(0, 0, 1); let fast = 0;
function onEvent(e: RaceEvent) {
  const r = race; if (!r) return; const p = r.player, at = tmp.copy(p.pos).add(V(0, .4, 0));
  switch (e) {
    case 'boost': audio.play.boost(); break;
    case 'pad': audio.play.pad(); r.hud.pop('Boost!', '#58f0ff'); break;
    case 'drift': audio.play.drift(); r.hud.pop('Nice drift!', '#ff2f8e'); break;
    case 'hit': {
      const table = p instanceof PlayerCar && p.offRoad, power = clamp(Math.abs(p.v) / 42, .3, 1); audio.play.hit(power, table ? 'wood' : 'wall'); r.shake = .35;
      r.comic.hit(at, Math.max(.4, power), p.pos); r.sparks.emit(at, V(0, 5, 0), 7, '#ffd9a0', 14); if (table) r.debris.kick(at, V(0, 2, 0), 8); break;
    }
    case 'gate': audio.play.gate(); r.rings?.hit((p as PlayerPlane).lastGate, { pos: r.models[0].root.position }); r.sparks.emit(at, V(), 11, '#c9ffd9', 9); break;
    case 'miss': audio.play.miss(); r.hud.pop('Missed ring!', '#ef2b3d'); break;
    case 'jump': audio.play.jump(); r.hud.pop('Jump!', '#ffd21f'); break;
    case 'land': break; // seen and heard by how hard it was, see thud()
    case 'off': if (!quiet) r.shake = Math.max(r.shake, .08); r.debris.kick(at, V(0, 1.5, 0), 4); break;
    case 'back': break; // the wheels are heard on the track again, see engineTick()
    case 'bump': {
      const w = r.world.path, on = V(0, 0, -1).applyQuaternion(p.quat), power = clamp(Math.max(Math.abs(cam.vel.dot(w.right[w.index(p.progress)])), Math.abs(cam.vel.dot(on) - p.v)) / 36, .15, 1); /* how fast it went in or how much speed that took, so that a light touch at full speed stays light */ audio.play.bump(power); if (!quiet) r.shake = Math.max(r.shake, .08 + .2 * power); r.sparks.emit(at, V(0, 1.5, 0), 2.6, DUST.table, 6, .4, .5, 'dust'); if (power > .55) r.comic.hit(at, power * .7, p.pos); break;
    }
    case 'fall': { const deep = p.pos.y - tableOf(r.world).below(p.pos, p.progress); audio.play.fall(deep > 0 ? Math.sqrt(2 * deep / GRAVITY) : undefined); break; }
    case 'hop': audio.play.spring(); r.hud.pop('Boing!', '#35c95a'); r.sparks.emit(at, V(0, -4, 0), 6, '#fffdf5', 12); break;
    case 'slip': { const s = r.world.path.patches.reduce((a, b) => Math.abs(r.world.path.delta(p.progress, a.s)) < Math.abs(r.world.path.delta(p.progress, b.s)) ? a : b); audio.play.slip(s.kind); r.hud.pop(s.say ?? SPILT[s.kind], PATCHES[s.kind].color); break; }
    case 'stick': audio.play.stick(); r.hud.pop('Sticky!', '#e79a1c'); break;
    case 'ram': { const on = r.racers.filter(x => x.woe?.kind === 'knock').sort((a, b) => a.woe!.t - b.woe!.t)[0]; if (on) struck(r, { what: 'hit', id: 'ram', on }, 0); break; }
    case 'rattle': audio.play.rattle(); r.shake = .16; r.debris.kick(at, V(0, 2, 0), 6); break;
    case 'gust': audio.play.gust(); break;
    case 'respawn': r.shake = 0; r.fresh = true; for (const t of r.trails) if (!t.of) t.r.cut(); if (p instanceof PlayerCar) { cam.cut = true; audio.play.back(); r.sparks.emit(at, V(0, .5, 0), 2.6, DUST.track, 3, .3, .3, 'dust'); } break; // put there at once, never through the furniture
    case 'lap':
      if (r.done) break; if (p.finish) { if (r.leg === 0 && r.room.next) switching = 1; else finish(); } else { audio.play.lap(); const last = p.lap === r.world.laps - 1; r.hud.pop(last ? 'Final lap!' : `Lap ${p.lap + 1}`, '#fffdf5'); if (last) audio.mood.lead = true; }
  }
}
/** What the wheels throw up on each kind of ground. */
const DUST = { track: '#cbbfae', table: '#cbbfae', wood: '#cdb999', stone: '#aaa59b', card: '#c9b18c', book: '#d8d0c0', cloth: '#e2dccf', felt: '#b9c2ae', metal: '#c9ccd0' } as const;
/** A vehicle came down, `power` 0 to 1: dust from under its wheels, and for the player's the sound of it. */
function thud(r: Race, i: number, power: number) {
  const x = r.racers[i], root = r.models[i].root, side = V(1, 0, 0).applyQuaternion(x.quat), on = V(0, 0, -1).applyQuaternion(x.quat); if (i && camera.position.distanceToSquared(x.pos) > 3600) return;
  if (!i) { if (!(x as PlayerCar).lost) /* a fall has its own */ audio.play.land(x.surface, power); if (!quiet) r.shake = Math.max(r.shake, .16 * power); }
  for (const w of r.models[i].feet.wheels) { tmp.set(w.x, w.y + .1, w.z).applyQuaternion(root.quaternion).add(root.position); r.sparks.emit(tmp, V().copy(side).multiplyScalar(Math.sign(w.x) * (1 + 3 * power)).addScaledVector(on, x.v * .12).add(V(0, .4 + power, 0)), .7 + 1.6 * power, '#cbbfae', Math.ceil(power * (r.models[i].feet.wheels.length > 2 ? 4 : 7)), .32 + .3 * power, .5 + .4 * power, 'dust'); }
}
/** The power-up button. Only while the race is on. */
function usePower() {
  const r = race; if (mode !== 'race' || !r || r.count > 0 || r.done || r.player.finish) return; const l = r.pocket.use(); let n = 0;
  for (const b of l) { if (b.what === 'hit') { struck(r, b, n++); continue; } if (b.what === 'none') { r.hud.refuse(); r.hud.pop('Nobody near', '#fffdf5'); audio.play.nobody(); continue; }
    if (!r.online) packed.used(); audio.play[b.id === 'ram' ? 'armed' : b.id](); if (b.id === 'gale') r.powers.gale(r.player); if (!quiet && b.id !== 'glue') r.shake = Math.max(r.shake, .12); if (b.id === 'ram' || b.id === 'turbo') r.hud.pop(b.id === 'ram' ? 'Ram ready!' : 'Turbo!', POWERS[b.id].color); }
  if (n > 1) r.hud.pop(`${n} blown away!`, POWERS.gale.color);
}
/** One of them has hit somebody: `n` is how many the same one has hit before in this moment. */
function struck(r: Race, b: Blow, n: number) {
  const on = b.on!, at = V().copy(on.pos).add(V(0, .7, 0)); if (b.id === 'glue') { audio.play.glued(); r.hud.pop('Glued!', POWERS.glue.color); r.sparks.emit(at, V(0, 3, 0), 7, POWERS.glue.color, 9, .3, .5); return; }
  audio.play.knocked(n); if (n < 5) { r.sparks.emit(at, V(0, 4, 0), 9, '#ffd21f', 12, .24, .6); r.sparks.emit(at, V(0, 1.5, 0), 5, '#e2dccf', 7, .8, .8, 'dust'); } if (n) return;
  r.comic.hit(at, 1, on.pos); if (!quiet && b.id === 'ram') r.shake = Math.max(r.shake, .22); r.hud.pop(b.id === 'gale' ? 'Blown away!' : 'Knocked out!', POWERS[b.id].color);
}
let switching = 0;
/** From one vehicle to the next, on the move. */
function nextLeg(r: Race) {
  const behind = r.racers.map(x => clamp(r.player.progress - x.progress, -45, 90)), low = Math.min(...behind); switching = 0; const { later } = r; r.later = undefined;
  begin(r.room, { later, time: r.time, behind: behind.map(b => b - low), v: r.player.v, got: r.got, pocket: r.pocket }, r.online); race!.hud.pop('Take off!', '#58f0ff', true); audio.play.go();
}
const order = (r: Race) => [...r.racers].sort((a, b) => (a.finish || 1e9) - (b.finish || 1e9) || b.reached - a.reached);
/** With everybody else home, this many seconds without getting any further end the race for a player who has given up, or gone to make tea. */
const PATIENCE = 20;
function giveUp(r: Race, dt: number) {
  if (r.online) return; // the room says when it is over
  if (r.done || r.racers.some(x => !x.isPlayer && !x.finish)) return; if (r.player.reached > r.far + 8) { r.far = r.player.reached; r.wait = 0; } if ((r.wait += dt) < PATIENCE) return;
  r.done = 1e-3; r.out = true; r.hud.pop('Race over', '#fffdf5', true); audio.play.lose(); audio.stopMusic();
}
function finish() {
  if (race!.done) return; const r = race!, place = order(r).indexOf(r.player) + 1; r.done = 1e-3; r.online?.link.say({ t: 'home', round: r.online.round, time: r.player.finish }); warmTrophy(cupFor(place));
  r.hud.pop(place === 1 && !r.online ? 'Winner!' : 'Finish!', '#ffd21f', true); if (place < 4) { audio.play.win(); audio.play.cheer(); } else audio.play.lose(); audio.stopMusic();
}
function showResults() {
  if (race!.online) { if (mode === 'pause') hold(race!); friendsBoard(race!); nav.settle(); return; }
  packed.used(); const r = race!, L = r.world.path.length * r.world.laps, last = Math.max(...r.racers.map(x => x.finish)), t = r.player.finish || Math.max(r.time, last) + (L - r.player.progress) / 30, info = RACES[r.ev], old = best(info), before = cup(r.ev), h = info.house, wasOpen = RACES.map((_, i) => raceOpen(i)), wasIn = openHouses(), wasDone = racesIn(h).every(won);
  const board = order(r).map(x => ({ id: x.spec.id, name: x.spec.name, color: x.spec.color, me: x.isPlayer, time: x.isPlayer ? t : x.finish || r.time + (L - x.progress) / Math.max(30, x.v) })).sort((a, b) => a.time - b.time);
  document.getElementById('touch')!.hidden = true;
  const at = board.findIndex(b => b.me) + 1, isRecord = !r.out && record(info, t, at); // one who never got home sets no time
  tries.set(info.id, at < 4 ? 0 : (tries.get(info.id) ?? 0) + 1);
  const houses = openHouses().filter(x => !wasIn.includes(x)), had = purse(), pay = { track: r.got, place: prize(at), before: had, total: earn(r.got + prize(at)), goal: nextGoal(r.world.kind) ?? nextGoal() };
  results({ race: r.ev, place: at, time: t, board, cup: cupFor(at), before, pay, best: old, isRecord, opened: racesIn(h).filter(i => !wasOpen[i] && raceOpen(i)), houses, out: r.out, houseDone: !wasDone && racesIn(h).every(won) },
    { again: () => void startRace(), change: see => go(() => { if (see) pick[see.kind] = vehiclesFor(see.kind).indexOf(see); openGarage(evi); }, 'back'), map: () => go(() => houses.length || secret() ? openStreet() : openHouse(h, freshRaces(h)[0] ?? (at < 4 ? undefined : r.ev)), 'back') });
  nav.settle();
}

/** How far the player has come, for the pause: laps, or the rings of a race that has only one. */
const farOf = ({ world: w, player: p, home }: Race): [string, string] => { const ring = w.laps === 1 && ringOf(p); return ring ? ['Ring', `${ring.at} of ${ring.of}`] : w.laps === 1 ? ['Now', home ? 'On the way out' : 'On the way back'] : ['Lap', `${Math.min(w.laps, p.lap + 1)} of ${w.laps}`]; };
let sheet: HTMLElement | undefined;
function togglePause() {
  if (race?.online) { hold(race); return; }
  if (mode === 'pause') { sheet?.remove(); enter('race'); audio.suspend(false); return; }
  if (mode !== 'race' || !race || race.done) return;
  enter('pause'); audio.suspend(true); const r = race;
  sheet = paused({ race: RACES[evi], kind: r.world.kind, far: farOf(r), place: order(r).indexOf(r.player) + 1, time: r.time }, { resume: togglePause, restart: () => void startRace(), quit: () => go(() => openHouse(RACES[evi].house, evi), 'back') }); nav.settle();
}
function reset() { if (mode === 'race' && race && race.count <= 0 && !race.done) race.player.respawn(); }

// ---------------------------------------------------------------- menus
/** Leaves whatever is running for another screen, over the photograph of a race, its empty room, or nothing. */
function leave(m: Mode, race?: number, empty?: 'home' | 'room') { ticket++; stocking?.abort(); stocking = undefined; packed.leave(); bench = undefined; sample?.dispose(); sample = undefined; endRace(); clear(); void need(); audio.menuMusic(true); backdrop(race === undefined ? undefined : RACES[race].id, empty); enter(m); applyQuality(); renderer.setRenderTarget(null); renderer.clear(); }
const go = (open: () => void, way?: Way) => cut(() => { open(); nav.settle(); }, way);
const options = () => { audio.play.open(); settingsSheet(nav.settle); nav.settle(); };
/** The opening, while it lies over the first page. */
let door: ReturnType<typeof opening> | undefined;
/** The race on offer on the first page, once the player has picked another kind of vehicle there. */
let offer: number | undefined;
const homeRace = () => offer ?? nextRace();
function openTitle(first?: HTMLElement | null) {
  hangUp();
  const asked = RACES.findIndex(r => r.id === query.get('cover')); if (asked >= 0) { evi = asked; leave('title', asked); bare(); void shoot(asked, 'title', query.has('empty')); return; } // tools/cover.mjs takes its pictures here
  for (const k of KINDS) if (!owns(shown(k))) pick[k] = lastOf(k, 0); // looking at a locked one does not put you in it
  only = undefined; leg = 0; const next = evi = homeRace(), to = (f: () => void) => () => { audio.unlock(); audio.play.click(); go(f); }; leave('title', next, 'home');
  title({ race: next, mine: shown(RACES[next].kind), fleet: shown }, {
    play: () => { audio.unlock(); audio.play.pick(); evi = next; lineUp(); void startRace(); }, map: to(() => openHouse(RACES[next].house, next)), houses: to(() => openStreet()), friends: to(() => openFriends()), settings: () => { audio.unlock(); options(); },
    change: to(() => openFleet(RACES[next].kind)), fleet: k => to(() => openFleet(k))(), goal: s => to(() => { pick[s.kind] = vehiclesFor(s.kind).indexOf(s); openFleet(s.kind); })(),
  });
  thumb(shown(RACES[next].kind)); /* pulls the way to the race on (wipe.ts), so it is asked for early */ standBy(KINDS.map(shown)); const there = shoot(next, 'title', true); void there.then(() => { for (const k of KINDS) standBy(vehiclesFor(k)); if (mode === 'title' && show) void stockUp(); }); if (!first) { meanwhile(); return; }
  document.getElementById('ui')!.append(first); door = opening(first, { there, lens: s => show?.open(s), gone: () => { door = undefined; if (mode === 'title') meanwhile(); } });
}
/** Open races for a kind of vehicle, the next one worth racing first. */
const raceFor = (k: Kind) => { const all = RACES.map((_, i) => i).filter(i => RACES[i].kind === k && offered(i)), next = homeRace(); return all.includes(next) ? next : all.find(i => !won(i)) ?? all.at(-1); };
/** Every race of a kind may still be locked. Its vehicles can be looked at and chosen all the same; this says what opens the first of them. */
const waitsFor = (k: Kind) => {
  if (raceFor(k) !== undefined) return; const i = RACES.findIndex(r => r.kind === k), h = RACES[i].house, need = RACES[raceNeeds(i)[0].race], many = FLEET[k];
  return need.house === h ? `Win a cup in ${need.title} to race ${many.toLowerCase()}.` : `${many} race in ${HOUSES[h].name}. Win the ${need.title} to get in.`;
};
/** The garage without a race to go to: from the first page, to choose or unlock one, and back. */
function openFleet(k: Kind) { openGarage(raceFor(k) ?? RACES.findIndex(r => r.kind === k), k); }
/** Puts the living picture of a race over the still one as soon as its room is there. On the first page and in the garage only the player's vehicle stands in it. */
async function shoot(i: number, m: Mode, solo: boolean) {
  const mine = ticket, t = TIERS[tier], who = () => m === 'friends' ? ride![choosing()] : solo ? pick[choosing()] : undefined, on = solo ? leg : 0; if (solo) void ahead(...Hero.needs(i, who(), on)); // together with the room, not after it
  let room: Room | undefined; for (let n = 0; !room; n++) { room = await loadRoom(i, renderer, tier).catch(() => undefined); if (mine !== ticket || mode !== m) return; if (!room) { if (n > 5) return; await new Promise(f => setTimeout(f, 1500 * (n + 1))); if (mine !== ticket || mode !== m) return; } } // the line may come back
  const ids = Hero.needs(i, who(), on); await Promise.all([need(...ids), solo && fetchLook(ids[0], bench?.look ?? lookOf(spec(ids[0])))]); if (mine !== ticket || mode !== m) return;
  clear(); show = new Hero(room, i, t.shadow, t.dust, who(), on, solo && (m === 'title' || m === 'friends') && query.get('empty') !== 'room', tier); if (bench) { show.wear(bench.look); show.work(bench.slot, stage()); mix(bench); } if (query.has('empty')) show.empty(); alive();
}
/** While the living picture is on its way, a photograph of the vehicle stands in for it. */
function meanwhile() { if (show) return; const k = choosing(), s = mode === 'friends' ? vehiclesFor(k)[ride![k]] : shown(k); standIn(k, ...standIns(s)); standBy(vehiclesFor(k)); }
/** On the first page, once all is quiet there: the rooms behind the rows of vehicles come into the browser's store, one by one. Not on phones, nor where data is to be saved. */
let stocking: AbortController | undefined;
async function stockUp() {
  const line = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection; if (stocking || touch || line?.saveData || line?.effectiveType && line.effectiveType !== '4g') return;
  const { signal } = stocking = new AbortController(); await new Promise(f => setTimeout(f, 1500)); for (const k of KINDS) { if (signal.aborted) return; await fetchAhead(raceFor(k) ?? RACES.findIndex(r => r.kind === k), signal).catch(() => {}); }
}
/** The street, with the house one has just come out of selected. */
function openStreet(at?: number) { leave('street'); street({ fresh: freshHouses(), at }, { open: h => go(() => openHouse(h)), back: () => { audio.play.menuBack(); go(openTitle, 'back'); }, settings: options, saw: sawHouse }); }
/** The map of a house, with the most useful room selected. */
function openHouse(h: number, at?: number) {
  leave('house'); const mine = racesIn(h), next = nextRace();
  houseMap({ house: h, focus: at ?? (mine.includes(next) ? next : toWin(mine) ?? finalOf(h)), fresh: freshRaces(h) }, { play: i => { audio.unlock(); audio.play.pick(); go(() => openGarage(i)); }, back: () => { audio.play.menuBack(); go(() => openStreet(h), 'back'); }, settings: options, saw: sawRace });
}
function openGarage(i: number, just?: Kind) { evi = i; cast = []; leg = 0; only = just; leave('garage', i, 'room'); drawGarage(); void shoot(i, 'garage', true); }
/** What is being chosen: races with a second leg ask for a vehicle for each. */
const choosing = () => only ?? (leg && RACES[evi].then || RACES[evi].kind);
/** Set while choosing from the first page: the kind of vehicle. */
let only: Kind | undefined;
function onLeg(n: number) { leg = n; drawGarage(); nav.settle(); if (show) void shoot(evi, 'garage', true); }
function garageGo() { audio.unlock(); if (!owns(shown(choosing()))) { unlock(); return; } audio.play.pick(); if (only) { drove(shown(only)); offer = raceFor(only); go(openTitle, 'back'); } else if (!leg && RACES[evi].then) onLeg(1); else { lineUp(); void startRace(); } }
/** Spends stars on the vehicle on show, if there are enough. */
function unlock() { const s = shown(choosing()), ok = buy(s); if (ok) audio.play.bought(); else audio.play.short(); packed.check(); drawGarage(ok ? 'bought' : 'short'); }
function garageBack() { audio.play.menuBack(); if (only) go(openTitle, 'back'); else if (leg) onLeg(0); else go(() => openHouse(RACES[evi].house, evi), 'back'); }
/** Packs a power-up for the race, or takes it out again. */
function pack(id: PowerId) { audio.unlock(); const did = packed.toggle(id); audio.play[did === 'in' ? 'part' : did === 'out' ? 'takeOff' : 'short'](); drawGarage(); return did; }
function drawGarage(news?: 'bought' | 'short') { const k = choosing(), r = RACES[evi], powers = only || r.then && !leg ? undefined : { list: SUITS[r.kind], packed: packed.id }; garage({ powers, race: RACES[evi], list: vehiclesFor(k), at: pick[k], leg, only: only && FLEET[only], waits: only && waitsFor(only), news }, { pick: choose, go: garageGo, back: garageBack, custom: () => openWorkshop(), pack }); meanwhile(); }

/** The workshop is the garage with other things on the table: the room and the vehicle stay where they are. */
let bench: Bench | undefined;
const stage = () => document.querySelector<HTMLElement>('#ui [data-stage]');
function openWorkshop(at?: Slot) {
  const s = shown(choosing()); if (!owns(s)) return; audio.unlock(); audio.play.open(); bench = new Bench(s, at); drawWorkshop(); nav.settle(); if (show) mix(bench);
}
/** A second one, never seen, in paint and with a sticker: it holds the shaders those need, so that the first tap does not stop the page to make them. */
let sample: Model | undefined;
function mix(b: Bench) {
  const { id, color } = b.spec, look = { body: 'cherry', trim: 'milk', side: 'star' }; void fetchLook(id, look).then(() => { if (bench !== b || sample || !show) return; sample = new Model(id, color, look); void prepare(sample.root); });
}
function drawWorkshop(news?: 'on' | 'off' | 'bought' | 'short') {
  const b = bench!; workshop({ spec: b.spec, look: b.look, slot: b.slot, news }, {
    place: s => { if (s === b.slot) return; audio.play.click(); b.slot = s; drawWorkshop(); }, put: id => { const did = b.put(id); if (!did) return; audio.unlock(); audio.play[did === 'off' ? 'takeOff' : PUT[item(id)!.sort]](); show?.wear(b.look); drawWorkshop(did); },
    get: () => { const did = b.get(); if (!did) return; if (did === 'bought') audio.play.bought(); else audio.play.short(); drawWorkshop(did); }, back: closeWorkshop,
  }); show?.work(b.slot, stage());
}
const PUT = { paint: 'paint', part: 'part', sticker: 'sticker' } as const;
/** Whatever was only tried on comes off again. */
function closeWorkshop() {
  const b = bench!, kept = lookOf(b.spec); bench = undefined; sample?.dispose(); sample = undefined; audio.play.menuBack(); if (!sameLook(kept, b.look)) show?.wear(kept); show?.work(); stale(b.spec); drawGarage(); nav.settle();
}
function choose(at: number) { audio.unlock(); audio.play.swap(); pick[choosing()] = at; show?.swap(at); drawGarage(); }
const step = (d: number) => { const k = choosing(), n = vehiclesFor(k).length; choose((pick[k] + d + n) % n); };

// ---------------------------------------------------------------- friends
/** The race to begin with, until somebody has chosen another. */
const TABLE = RACES.findIndex(r => r.id === 'dining');
/** The race of a room; one that this game does not know is the first one. */
const raceOf = (r: RoomState) => Math.max(0, RACES.findIndex(x => x.id === r.race));
/** The line to the room, while there is one; the vehicle of every kind chosen for it, any of them, as their places in the lists; and the code of the link that was opened. */
let link: Link | undefined, ride: Record<Kind, number> | undefined, asked: string | undefined;
const mine = (k: Kind) => vehiclesFor(k)[(ride ??= { ...pick })[k]];
/** All five as they are told to the others. */
const rides = (): Rides => Object.fromEntries(KINDS.map(k => [k, { id: mine(k).id, look: { ...lookOf(mine(k)) } }]));
/** What a friend comes with to a race for this kind; the first of them if this game does not know it. */
const rideOf = (f: Friend, k: Kind) => { const r = f.rides[k], spec = vehiclesFor(k).find(s => s.id === r?.id) ?? vehiclesFor(k)[0]; return { spec, look: tidyLook(spec, r?.look ?? {}, true) }; };
/** The page whose address the player sees: on a phone the game is in a frame of it. */
const page = window.frameElement?.id === 'sideways' ? parent : window;
/** Keeps the code in the address, so that the page can be loaded again, or sent on as it is. */
function address(code?: string) { const u = new URL(page.location.href); for (const k of ['room', 'screen']) u.searchParams.delete(k); if (code) u.searchParams.set('room', code); page.history.replaceState(null, '', u.search.replace(/=(?=&|$)/g, '') || u.pathname); }
function hangUp() { if (link) address(); link?.close(); link = undefined; }
/** The first page of playing with friends. */
function openFriends(say?: string) { hangUp(); ride ??= { ...pick }; const last = RACES.findIndex(r => r.id === store.get('together')); drawRoom(last < 0 ? TABLE : last); drawDoor(say); }
/** The room of a race behind the page, with the vehicle for it. */
function drawRoom(i: number) { evi = i; leg = 0; leave('friends', i, 'home'); meanwhile(); void shoot(i, 'friends', true); }
/** What can be chosen for the race. */
const choice = (): Choosing => { const r = RACES[evi], kind = choosing(); return { race: r, kinds: [r.kind, ...r.then ? [r.then] : []], kind, list: vehiclesFor(kind), at: ride![kind] }; };
const redraw = () => { if (link?.room) drawLobby(); else drawDoor(); };
/** For everybody in the room, or for the one there will be. */
function setRace(i: number) { store.set('together', RACES[i].id); if (i === evi) return; if (link?.room) link.say({ t: 'race', race: RACES[i].id }); else { drawRoom(i); drawDoor(); } }
/** The races chance has not picked yet: each comes up once before any comes again. */
let lots: number[] = [];
const chance = () => { lots = lots.filter(i => i !== evi); if (!lots.length) lots = RACES.map((_, i) => i).filter(i => i !== evi); return lots.splice(Math.floor(Math.random() * lots.length), 1)[0]; };
const picks = {
  pick: (at: number) => { ride![choosing()] = at; audio.unlock(); audio.play.swap(); show?.swap(at); meanwhile(); if (link?.room) link.say({ t: 'me', rides: rides() }); redraw(); },
  kind: (k: Kind) => { if (k === choosing()) return; leg = +(k !== RACES[evi].kind); audio.unlock(); audio.play.pick(); redraw(); void shoot(evi, 'friends', true); },
  race: () => { audio.unlock(); audio.play.open(); races(evi, { back: () => audio.play.menuBack(), pick: i => { audio.play.pick(); setRace(i); nav.settle(); } }); nav.settle(); },
  dice: () => { audio.unlock(); audio.play.pick(); setRace(chance()); },
  back: () => { asked = undefined; address(); audio.play.menuBack(); go(openTitle, 'back'); },
};
function drawDoor(say?: string, busy = false) {
  frontDoor({ ...choice(), ...asked && { race: undefined }, name: store.get('name') ?? '', code: asked, say, busy }, { ...picks, go: ring });
}
const SORRY = { none: 'There is no such room any more. Ask for a new link, or make a room yourself.', full: 'That room is full. Four can play.', lost: 'The connection to the room was lost. Open the link again, or make a new room.' };
/** Goes to a room, or to a new one without a code. */
function ring(name: string, code?: string) {
  audio.unlock(); audio.play.click(); store.set('name', name.trim().slice(0, 12)); link?.close(); const l = link = new Link(code ?? 'new', { name, rides: rides(), ...!code && { race: RACES[evi].id } }); drawDoor(undefined, true);
  l.onRoom = (r, was) => { if (link === l) news(l, r, was); }; l.onWord = (id, s) => { const o = race?.online; if (link !== l || !o || o.round !== l.room?.round) return; const x = race!.racers[o.ids.indexOf(id)]; if (x && isRemote(x)) x.hear(s); };
  l.onDeed = (id, d) => { if (link === l && race?.online && race.online.round === l.room?.round) deed(race, id, d); };
  l.onEnd = why => { if (link !== l) return; const knew = !!l.room; link = undefined; if (why === 'none') { asked = undefined; address(); } const say = why === 'lost' && !knew ? 'The room cannot be reached.' : SORRY[why]; if (mode === 'friends') drawDoor(say); else go(() => openFriends(say), 'back'); };
}
const invite = (l: Link) => `${l.base ?? page.location.origin + page.location.pathname}?room=${l.room!.code}`;
function drawLobby() {
  const l = link!, at = raceOf(l.room!); if (at !== evi) { if (document.querySelector('#ui > .friends[data-of=room]')) audio.play.swap(); drawRoom(at); } const kind = choosing();
  lobby({ ...choice(), race: RACES[evi], room: l.room!, you: l.you, of: f => rideOf(f, kind).spec, link: invite(l) }, { ...picks, start: () => { audio.unlock(); audio.play.pick(); l.say({ t: 'start' }); } });
}
function openLobby() { drawRoom(raceOf(link!.room!)); drawLobby(); }
/** Something in the room has changed. */
function news(l: Link, r: RoomState, was?: RoomState) {
  const me = l.me; if (!was) { asked = undefined; address(r.code); }
  if (r.phase === 'load' && me?.grid !== undefined && r.round !== was?.round) { raceFriends(l, r); return; }
  if (mode === 'friends') { const first = !was; if (was && was.friends.length < r.friends.length) audio.play.gate(); drawLobby(); if (first) nav.settle(); return; }
  const g = race, o = g?.online; if (!g || !o || o.round !== r.round) return;
  o.ids.forEach((id, i) => {
    const x = g.racers[i], f = r.friends.find(f => f.id === id); if (!x || !isRemote(x)) return; if (f?.home && !x.finish) { x.finish = f.home; if (!g.done) g.hud.pop(`${o.names[i]} is home`, '#fffdf5'); }
    if ((!f || f.away) && !x.gone) { x.gone = true; if (!g.done) g.hud.pop(`${o.names[i]} left`, '#fffdf5'); }
  });
  if (r.phase === 'over' && !g.done) { if (mode === 'pause') hold(g); g.done = 1e-3; g.out = true; g.hud.pop('Time is up', '#fffdf5', true); audio.play.lose(); audio.stopMusic(); }
  if (g.done >= 2.6) friendsBoard(g);
}
function raceFriends(l: Link, r: RoomState) {
  evi = raceOf(r); leg = 0; const race = RACES[evi], all = [l.me!, ...r.friends.filter(f => f.id !== l.you && f.grid !== undefined)], rides = [race.kind, ...race.then ? [race.then] : []].map(k => all.map((f, i) => { const { spec: s, look } = rideOf(f, k); return { s, look: i ? tidyLook(s, look, true) : lookOf(s) }; }));
  cast = rides.map(l => l.map(({ s, look }) => visible({ ...s, color: colorOf(s, look) }))); void startRace({ link: l, round: r.round, ids: all.map(f => f.id), names: all.map(f => f.name), grid: all.map(f => f.grid!), looks: rides.map(l => l.map(x => x.look)), seed: r.seed, teller: new Teller(), next: 0 });
}
/** Esc: a menu over a race that goes on. */
function hold(r: Race) {
  if (mode === 'pause') { sheet?.remove(); enter('race'); return; } if (mode !== 'race' || r.done) return; enter('pause'); audio.play.click();
  sheet = holding({ resume: () => hold(r), settings: options, quit: () => { audio.play.menuBack(); go(openTitle, 'back'); } }); nav.settle();
}
function friendsBoard(r: Race) {
  const o = r.online!, { link: l } = o; if (!l.room) return; document.getElementById('touch')!.hidden = true;
  o.board = afterwards({ room: l.room, you: l.you, of: f => r.racers[o.ids.indexOf(f.id)]?.spec ?? rideOf(f, r.world.kind).spec /* as it raced, whatever has been chosen since */, time: !r.out && r.player.finish || undefined /* over the line after time was up does not count, as for the others */ }, { again: () => { audio.play.pick(); l.say({ t: 'start' }); }, lobby: () => { audio.play.click(); go(openLobby, 'back'); }, leave: () => { audio.play.menuBack(); go(openTitle, 'back'); } }, o.board);
}

// ---------------------------------------------------------------- loop
const STAGE_SPARK = ['#fffdf5', '#58f0ff', '#ffb347', '#ff2f8e'], AWARD = { near: ['Close!', '#fffdf5'], clean: ['Clean landing!', '#35c95a'], draft: ['Slipstream!', '#58f0ff'] } as const, SPILT = { flour: 'Flour!', milk: 'Milk!', butter: 'Butter!', ice: 'Wet!', honey: 'Sticky!', crumbs: 'Bumpy!', oil: 'Oil!' }; let awards = 0, landed = -99;
/** How far the front wheels are turned: as the player steers, and out of a slide. */
const wheel = (x: Car) => clamp(x.steerView - x.drifting * 1.25, -1, 1);
/** The shadow under a car, on the road or, beside it, on the `table`: flat under a leaning bike and out to the side it leans to, and level under one in the air, on what is straight below. */
function shade(r: Race, i: number, x: Car, table: boolean) {
  const b = r.blobs[i], bike = x.spec.kind === 'bike', out = Math.sin(x.lean), wide = shadowAt(x.alt)[1];
  if (x.flying) { fwd.set(0, 0, -1).applyQuaternion(x.quat); b.quaternion.setFromAxisAngle(up.set(0, 1, 0), Math.atan2(-fwd.x, -fwd.z)); } else { b.quaternion.copy(x.quat); if (bike) b.quaternion.multiply(level.setFromAxisAngle(ROLL, x.lean)); }
  b.position.copy(x.pos); b.position.y -= x.alt; if (bike) b.position.addScaledVector(right.set(1, 0, 0).applyQuaternion(b.quaternion), out * .45); b.scale.set((bike ? 1 + Math.abs(out) * .9 : 1) * wide, 1, wide);
  drape(b, table ? tableOf(r.world) : r.ground!, x.progress, x.alt);
}
/** Speed and number of landings of each a moment ago. */
const before = new WeakMap<Model, [number, number]>();
/** The body of a car on its springs. The player's own steering already leans it a little; a rival's does not. */
function springs(r: Race, i: number, x: Car, dt: number) {
  const m = r.models[i], p = x.world.path, [was, down] = before.get(m) ?? [x.v, x.landings], landed = x.landings > down; before.set(m, [x.v, x.landings]); if (dt <= 0) { m.ride(0, x.flying, 0); return; }
  const k = p.index(x.progress), turn = x.spec.kind === 'bike' || p.loop[k] ? 0 : clamp(p.k[k] * x.v * x.v * .0006, -.045, .045) * (x.isPlayer ? .5 : 1), hit = m.ride(dt, x.flying, landed ? x.impact : 0, clamp((x.v - was) / dt, -60, 60), turn); if (hit) thud(r, i, hit);
}
function tickRace(r: Race, dt: number, now: number) {
  const p = r.player, w = r.world, plane = flies(w.kind), { online } = r, clock = online && online.link.room?.round === online.round ? online.link.time : undefined;
  if (r.intro && !r.intro.tick(dt)) r.intro = undefined; const seen = r.intro?.at; // where the camera is looking at the course, if it is
  let gas = p instanceof PlayerCar ? p.throttle : 0;
  if (r.count > 0) {
    const a = r.count === 3.6 ? 4 : Math.ceil(r.count - .6); const held = r.intro || online && (clock === undefined || clock < -3); if (online && !held) r.count = clamp(.6 - clock!, 1e-3, 3.599); else if (!held) r.count -= dt; const b = held ? a : Math.ceil(r.count - .6);
    if (b < a && b >= 0) { if (b > 0) { audio.play.count(); r.hud.pop(String(b), '#fffdf5', true); } else { audio.play.go(); r.hud.pop('Go!', '#ffd21f', true); r.count = 0; } }
    r.racers.forEach((x, i) => r.models[i].tick(dt, 0, 0, false)); if (!plane && !r.intro) gas = +readControls(false).gas; // the motor can be tried on the grid
  } else {
    if (clock !== undefined) { dt = clamp(clock - r.time, .001, .25); r.time = clock - dt; } r.time += dt; // with friends the clock never waits, not for a slow computer and not for a page out of sight
    const auto = query.has('auto'), c = p.finish || r.done || mode === 'pause' ? noControls() : auto ? plane ? fly(p as PlayerPlane) : drive(p as PlayerCar) : readControls(plane);
    // Fixed small steps keep handling identical at 30, 60 or 120 fps.
    const steps = Math.max(1, Math.ceil(dt / (1 / 90))), h = dt / steps, knock = (power = .7) => { if (r.shake < .05) { r.shake = .06 + power * .1; audio.play.hit(.3 + power * .6); r.comic.hit(tmp.copy(p.pos).add(V(0, .6, 0)), .3 + power * .6, p.pos); } };
    for (let s = 0; s < steps; s++) { const t = r.time - dt + h * (s + 1); for (const x of r.racers) x.update(h, t, c, p.progress); if (online) nudgeRacers(p, r.racers, knock); else bumpRacers(r.racers, knock); }
    if (online && performance.now() >= online.next) { online.next = performance.now() + 46; online.link.word(online.teller.tell(p, r.time, r.leg)); }
    if (r.home && !p.finish && p.progress > r.home) { r.home = 0; audio.play.lap(); r.hud.pop('Now back!', '#fffdf5'); audio.mood.lead = true; } // what the last lap is elsewhere
    if (switching) { switching = 0; nextLeg(r); tickRace(race!, dt, now); return; } // at once, or one frame would be empty
    if (r.done) { const was = r.done; r.done += dt; if (was < 2.6 && r.done >= 2.6) showResults(); } else giveUp(r, dt);
  }
  const first = r.fresh, body = r.models[0].root; r.fresh = false;
  r.racers.forEach((x, i) => {
    const m = r.models[i], off = x instanceof PlayerCar ? beside(x) : (x instanceof AiCar || x instanceof RemoteCar) && x.offRoad, lost = !!(x as PlayerCar).lost; if (i && m.root.position.distanceTo(x.pos) > 3 + Math.abs(x.v) * dt * 2) for (const t of r.trails) if (t.of === i) t.r.cut(); /* put back from where it fell */ m.root.position.copy(x.pos); m.root.quaternion.copy(x.quat); if (r.ground && x instanceof Car && !lost) { m.stand(off ? tableOf(w) : r.ground, x.progress, x.lean, x.flying, first ? 0 : dt, x.rear); springs(r, i, x, first ? 0 : dt); } else if (x instanceof Car) { m.level(dt); springs(r, i, x, dt); } /* tumbling: as it is */ else if (plane) m.clear(r.world, r.time, first ? 9 : dt); if (r.count <= 0) m.tick(dt, x.v, x instanceof Car ? wheel(x) : x.steerView, x.boosting, plane ? .6 : .28, x instanceof Car && x.flying, x.work);
    if (r.blobs[i] && x instanceof Car) shade(r, i, x, off || lost);
  });
  for (const t of r.trails) { const x = r.racers[t.of], { position, quaternion } = r.models[t.of].root; right.set(1, 0, 0).applyQuaternion(quaternion); t.r.tick(dt, tmp.copy(t.at).applyQuaternion(quaternion).add(position), right, t.always ? r.count <= 0 : x.boosting); }
  right.set(1, 0, 0).applyQuaternion(p.quat); up.set(0, 1, 0).applyQuaternion(p.quat); fwd.set(0, 0, -1).applyQuaternion(p.quat); const bike = p.spec.kind === 'bike'; if (bike) { right.applyAxisAngle(fwd, -p.lean); up.applyAxisAngle(fwd, -p.lean); }

  const car = p instanceof PlayerCar ? p : undefined, table = !!car && beside(car), here = w.path.index(p.progress), air = !!car && (car.airborne || car.lost > 0 || (!table && w.path.gap[here] === 1)), slide = !car || air ? 0 : Math.max(Math.abs(car.drifting), car.skid), quick = Math.abs(p.v), dust = DUST[p.surface];
  if (car && slide > .12 && quick > 4) for (const s of bike ? [0] : [-1, 1]) {
    const at = tmp.copy(p.pos).addScaledVector(right, s * .85).addScaledVector(fwd, bike ? -1.05 : -.8), high = (table ? tableOf(w) : r.ground!).gap(at, p.progress, up); if (high !== high) continue; at.addScaledVector(up, high); r.marks.add(s, at, right, up, car.drifting ? 1 : slide); at.addScaledVector(up, .15);
    if (car.drifting && Math.random() < dt * 34) r.sparks.emit(at, V(-fwd.x * 7, 3, -fwd.z * 7), 3, STAGE_SPARK[car.stage], 1, .1, .3);
    if (Math.random() < dt * 16 * slide) r.sparks.emit(at, V(0, 1.5, 0), 1.2, dust, 1, undefined, undefined, 'dust');
  }
  if (car && car.awards !== awards) { awards = car.awards; if (awards && (car.award !== 'clean' || Math.abs(r.time - landed) > 9)) { const [t, c] = AWARD[car.award]; r.hud.pop(t, c); if (car.award === 'clean') landed = r.time; } }
  if (car && car.slick > .12 && !air && Math.random() < dt * 40 * car.slick) { // whatever it is sliding on flies up
    const spill = w.path.patches.find(q => Math.abs(w.path.delta(p.progress, q.s)) < q.len / 2 + 6); if (spill) { tmp.copy(p.pos).addScaledVector(fwd, -.7); r.sparks.emit(tmp, V(-fwd.x * 3, 2, -fwd.z * 3), 2.2, PATCHES[spill.kind].color, 2, undefined, undefined, 'dust'); }
  }
  const loose = car && (table || p.surface === 'table' || p.surface === 'wood' || p.surface === 'stone');
  if (loose && !air && quick > (table ? 5 : 14) && Math.random() < dt * (table ? 5 + quick * .7 : 16)) { tmp.copy(p.pos).addScaledVector(fwd, -Math.sign(p.v)); r.sparks.emit(tmp, V(0, 1.5, 0), 1.2, dust, 1, undefined, undefined, 'dust'); if (Math.random() < .3) r.debris.kick(tmp, V(), 1); }
  if (bike) { r.streak.tick(dt, now, air ? 0 : p.drifting, body.position, level.setFromAxisAngle(ROLL, p.lean).premultiply(p.quat)); r.streak.mesh.scale.x = .5; } else r.streak.tick(dt, now, plane || air ? 0 : p.drifting, body.position, body.quaternion); r.marks.tick(dt); r.debris.tick(dt);
  r.sparks.tick(dt); r.lines.tick(dt, now, p.boosting && !p.finish, camera.aspect, quiet ? 0 : r.powers.heat); r.room.tick(now, r.time - Math.max(0, r.count) - (r.intro?.left ?? 0), !quiet); for (const w of r.room.works) w.tick(dt, r.racers); r.cat?.tick(dt, p.pos, quiet); if (r.count <= 0) r.cat?.pass(p.pos, p.lap, r.world.path.pos); if (r.rings) r.pickups.ahead(r.rings.clear, 3); r.rings?.tick(dt, now, seen ? w.gates.findIndex(g => !g.gold && g.s > seen) : (p as PlayerPlane).nextGate, seen ?? p.progress, r.time, p instanceof PlayerPlane && !seen ? p : undefined);

  // Under the results the whole picture moves up a little, so that the board and the news do not cover the vehicle.
  if (r.done > 2.6) { const a = innerWidth / innerHeight; camera.setViewOffset(a, 1, 0, (a < 1 ? .19 : .13) * (quiet ? 1 : 1 - (1 - clamp((r.done - 2.6) / .7, 0, 1)) ** 3), a, 1); }
  chase(camera, cam, p, w, { dt, now, intro: clamp(r.count / 3.6, 0, 1), shake: settings.shake ? r.shake : 0, time: r.time, still: quiet }); r.intro?.place(camera); r.shake = Math.max(0, r.shake - dt);
  r.lit += (sunAt(tmp.copy(p.pos).addScaledVector(up, .8), r.room.sun, r.room.windows, w) - r.lit) * damp(14, dt); r.sun.intensity = r.lit * .58; // matches how the room tames its own sunlight
  r.sun.target.position.copy(p.pos).addScaledVector(fwd, 9); r.sun.position.copy(r.sun.target.position).addScaledVector(r.room.sun, 90);
  const caught = r.count > 0 || online ? 0 : r.stars.tick(dt, p, r.time, now);
  if (caught) { r.chain = r.time - r.caught < 1.6 ? r.chain + 1 : 0; r.caught = r.time; r.got += caught; audio.play.pickup(r.chain); r.hud.stars(r.got, caught); r.sparks.emit(tmp.copy(p.pos).addScaledVector(up, .6), V(0, 2, 0), 9, '#ffd21f', 9); }
  const { pocket } = r; if (r.count <= 0) for (const b of pocket.tick(dt)) struck(r, b, 0);
  const found = r.pickups.tick(dt, p, now, !!pocket.slot, id => r.count <= 0 && !r.done && pocket.take(id)); if (found && found !== 'full') { audio.play.picked(); r.hud.pop(POWERS[found].name, POWERS[found].color); r.sparks.emit(tmp.copy(p.pos).addScaledVector(up, .6), V(0, 2, 0), 6, POWERS[found].color, 7); }
  r.powers.tick(dt, now, r.racers, r.models, pocket, r.sparks, r.leg); if (online) r.hud.warn(p.finish || r.done ? undefined : r.powers.danger); const aims = !p.finish && (pocket.slot === 'glue' ? !pocket.shot && !!pocket.aim() : pocket.slot === 'gale' && !!pocket.near().length), ready = aims || pocket.slot === 'turbo' || pocket.slot === 'ram';
  r.hud.power(p.finish ? undefined : pocket.slot, aims, p.finish ? undefined : p.ram > 0 ? { id: 'ram', left: p.ram / RAM } : p.rush > 0 ? { id: 'turbo', left: p.rush / TURBO } : undefined);
  r.dust?.tick(now, camera.position, canvas.height); fast = clamp((p.v - 14) / (plane ? 54 : 32), 0, 1) * (p.boosting ? 1.6 : .8) * (p.finish ? .3 : 1);

  // A rival right in front of the lens would hide the whole race.
  r.racers.forEach((x, i) => { if (!i) return; const d = camera.position.distanceTo(x.pos), root = r.models[i].root; if (plane) root.visible = true; if (plane) { const deep = tmp.copy(x.pos).sub(camera.position).dot(camera.getWorldDirection(fwd)), aside = Math.sqrt(Math.max(0, d * d - deep * deep)); r.models[i].fade(r.intro ? 1 : clamp(Math.max((d - 6) / 3.5, Math.min((aside - 3) / 2, (d - 3) / 2)), 0, 1)); } else { r.models[i].root.visible = d > (r.online ? 4.2 : 3) || !!r.intro; } if (isRemote(x)) { const here = x.leg === r.leg; root.scale.setScalar(Math.max(.001, x.left)); if (!here || !x.left) root.visible = false; if (r.blobs[i]) r.blobs[i].visible = here && x.left > .5; } }); // a rival right before the lens would hide the next hoop; one beside it stays
  r.comic.tick(dt, camera); camera.updateMatrixWorld(); online?.tags?.tick(r.racers.slice(1) as Remote[], camera, r.leg);
  const scrape = car && !air && car['scrape'] > 0 && quick > 2 ? 1 : 0;
  audio.engineTick(p.v, p.tune.top, p.boosting, car ? slide : Math.abs(p.drifting), air, { surface: plane ? 'none' : p.surface, s: p.progress, scrape, ...(car && { throttle: p.boosting ? 1 : gas }), ...(p instanceof PlayerPlane && { dive: -Math.sin(p.pitch), turn: Math.abs(p.steerView), stall: p.droop }), ...(bike && { wheelie: clamp((car?.rear ?? 0) / .3, 0, 1) }), ...(p instanceof PlayerCopter && { climb: p.climb, load: p.load }) });
  if (!r.intro) r.coach.tick(dt, p, r.count, r.time, ready); r.hud.tick(p, order(r).indexOf(p) + 1, r.time, r.racers, frame);
  if (p instanceof PlayerPlane) r.marker?.tick(dt, p, camera, r.time);
  draw(r);
}
function draw(r: Race) {
  if (post && TIERS[tier].taps) post.render(r.scene, camera, { speed: settings.shake ? fast : 0, level: r.room.level, focus: softens(r.room, flies(r.world.kind)) }); else renderer.render(r.scene, camera);
}
function tickMenu(s: Hero, dt: number) {
  s.tick(dt, innerWidth / innerHeight); renderer.toneMappingExposure = s.exposure;
  if (post && TIERS[tier].taps) post.render(s.scene, s.camera, { speed: 0, level: s.level, focus: s.focus }); else renderer.render(s.scene, s.camera);
}
let last = 0;
function loop(ms: number) {
  requestAnimationFrame(loop); const raw = ms - last; if (door?.tick(raw)) return; last = ms; const dt = clamp(raw / 1000, .001, .05); frame++;
  pollPad(mode !== 'race' || !!race?.done);
  if (race && (mode === 'race' || mode === 'pause' && race.online)) { tickRace(race, dt, ms / 1000); if (race.done >= 2.6) develop(renderer); /* the results are up, with a picture of the player's vehicle */ watch(raw); } else if (mode === 'garage' || mode === 'title' || mode === 'friends') { if (show) { tickMenu(show, dt); develop(renderer); } }
}

async function boot() {
  feel(); fetchCat(); initInput(); for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => audio.unlock(), { once: true });
  // The button on the screen goes down with its key.
  const press = (id: string) => { const b = document.getElementById(id); if (!b) return; b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 110); };
  setAction(a => {
    if (mode === 'race' && !race?.done && (a === 'mute' || a === 'pause' || a === 'reset')) press(a === 'mute' ? 'sound' : a);
    if (a === 'use') { usePower(); return; }
    if (a === 'mute') { audio.toggleMute(); return; }
    if (mode === 'race' && !race?.done) { if (a === 'pause') togglePause(); else if (a === 'reset') reset(); return; }
    if (mode === 'garage' && !bench && !document.querySelector('.options') && (a === 'left' || a === 'right' || a === 'up' || a === 'down') && wander(a)) return;
    if (mode === 'friends' && (a === 'left' || a === 'right' || a === 'up' || a === 'down') && walk(a)) return;
    if (a === 'pause') nav.back(); else if (a === 'confirm') nav.confirm(); else if (a === 'left' || a === 'right') { if (bench) steer(a); else if (mode === 'garage' && !document.querySelector('.options')) step(a === 'left' ? -1 : 1); else nav.move(a); } else if (a === 'up' || a === 'down') { if (bench) steer(a); else nav.move(a); }
  });
  addEventListener('resize', () => { /* a new size empties the canvas */ applyQuality(); if (mode === 'pause' && race) draw(race); });
  document.addEventListener('visibilitychange', () => { if (race?.online) { audio.suspend(document.hidden); return; } if (document.hidden && mode === 'race' && !query.has('auto')) togglePause(); });
  // Room murals are drawn with the display font, so it has to be ready first.
  await Promise.all([saved.then(() => { Object.assign(pick, lastAll()); return packed.settle(); }), document.fonts.load('900 40px Tektur').catch(() => {}), document.fonts.load('900 40px "House Rush Display"').catch(() => {}), document.fonts.load('700 20px "Chakra Petch"').catch(() => {})]);
  requestAnimationFrame(loop); const [to, n] = (query.get('screen') ?? 'title').split(':'), i = RACES.findIndex(r => r.id === n);
  // ?screen=street, house:1, garage:kitchen or workshop:tigertail (&place=top) goes straight to a screen, for testing. So does results:gold, or any other case of ui/results_cases.ts.
  if (query.has('race')) {} else if (query.has('room')) { asked = readCode(query.get('room')!); openFriends(asked ? undefined : 'That link has no proper code in it.'); } else if (to === 'street') openStreet(); else if (to === 'house') openHouse(Number(n) || 0); else if (to === 'garage') openGarage(Math.max(0, i)); else if (to === 'workshop' && spec(n)) { const s = spec(n); pick[s.kind] = vehiclesFor(s.kind).indexOf(s); openFleet(s.kind); openWorkshop((query.get('place') ?? undefined) as Slot | undefined); } else if (to === 'results') void import('./ui/results_cases').then(m => m.stage(n, { start: (at, ids) => { evi = at; cast = [ids.map(spec)]; return startRace(); }, race: () => race, cut: () => { cam.cut = true; }, renderer })); else openTitle(query.has('opening') || !query.has('screen') ? document.querySelector<HTMLElement>('.opening') : undefined); nav.settle();
  if (query.has('race')) { const q = query.get('race')!, i = RACES.findIndex(r => r.id === q); evi = i < 0 ? Number(q) || 0 : i; if (query.has('v')) pick[RACES[evi].kind] = Number(query.get('v')); void startRace(); }
}
if (import.meta.env.DEV) Object.assign(window, { __game: { get show() { return show; }, get race() { return race; }, get link() { return link; }, THREE, renderer, camera, perf, get tier() { return [tier, scale]; }, step: (n: number) => { for (let i = 0; i < n && race; i++) tickRace(race, 1 / 60, performance.now() / 1000 + i / 60); } } });
void boot();
