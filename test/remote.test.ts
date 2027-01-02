import { describe, expect, it } from 'vitest';
import { drive, fly } from '../src/bot';
import { PlayerCar } from '../src/car';
import { type Player, makeFriends, makePlayer, nudgeRacers } from '../src/field';
import { RemoteCar, RemotePlane, Teller, isRemote, makeRemote } from '../src/net/remote';
import { WORD } from '../src/net/talk';
import { newFrame } from '../src/path';
import { PlayerPlane } from '../src/plane';
import { RACES } from '../src/races';
import type { World } from '../src/racers';
import { SPECS } from '../src/specs';
import { dice } from './people';
import { practice } from './practice';

const DT = 1 / 60, spec = SPECS.find(s => s.kind === 'car')!, of = (w: World) => SPECS.find(s => s.kind === w.kind)!, pilot = (p: Player) => p instanceof PlayerPlane ? fly(p) : drive(p), layoutOf = async (id: string) => (await RACES.find(r => r.id === id)!.load()).layout();
/** A race by one, or its first seconds, as another sees it with words that take `delay` seconds and up to `jitter` more, `lose` of which never come. */
function watch(delay: number, jitter = 0, lose = 0, w = practice(), limit = 200, taps = false) {
  const me = makePlayer(of(w), w), seen = makeRemote(of(w), w), tell = new Teller(), luck = dice(7), post: [number, number[]][] = []; if (me instanceof PlayerPlane) me.place(-8, 0); else me.progress = -8; seen.place(-8, 0);
  const off: number[] = [], turned: number[] = [], speeds: number[] = []; let t = 0, next = 0, last = seen.pos.clone(), far = 0;
  while (!me.finish && t < limit) {
    const c = pilot(me); if (taps) for (const k of ['steer', 'pitch'] as const) c[k] = Math.abs(c[k]) > .2 ? Math.sign(c[k]) : 0; me.update(DT, t += DT, c); if (t >= next) { next = t + .05; const s = tell.tell(me, t, 0); if (luck() >= lose) post.push([t + delay + luck() * jitter, JSON.parse(JSON.stringify(s))]); }
    for (let i = 0; i < post.length;) if (post[i][0] <= t) seen.hear(post.splice(i, 1)[0][1]); else i++;
    seen.update(DT, t); if (t > 1) { off.push(seen.pos.distanceTo(me.pos)); turned.push(seen.quat.angleTo(me.quat)); speeds.push(seen.pos.distanceTo(last) / DT); far = Math.max(far, Math.abs(seen.reached - me.reached)); } last = seen.pos.clone();
  }
  const at = (x: number[], k: number) => x.sort((a, b) => a - b)[Math.floor((x.length - 1) * k)]; return { done: !!me.finish, half: at(off, .5), most: at(off, .95), worst: at(off, 1), fast: at(speeds, 1), turn: at(turned, .95), far, seen, me };
}
describe('a friend\'s car', () => {
  it('is where its driver has it, when words come at once', () => { const r = watch(.005); expect(r.done).toBe(true); expect(r.half).toBeLessThan(.15); expect(r.most).toBeLessThan(.6); });
  it('stays close over the internet, with late and lost words', () => { const r = watch(.08, .06, .03); expect(r.half).toBeLessThan(.7); expect(r.most).toBeLessThan(2.6); });
  it('glides, and never leaps about', () => { const r = watch(.08, .06, .03); expect(r.fast).toBeLessThan(160); });
  it('drops old and muddled words', () => { const c = new RemoteCar(spec, practice()), at = (t: number, p: number) => { const s = Array(WORD).fill(0); s[0] = t; s[1] = p; s[11] = 1; return s; }; c.place(0, 0); c.hear(at(5, 50)); c.hear(at(4, 20)); c.hear([6, 90]); c.hear([...at(7, 90).slice(1), NaN]); c.update(DT, 5); expect(c.progress).toBeCloseTo(50, 1); });
  it('stands still and fades when there is no word, and comes back', () => { const c = new RemoteCar(spec, practice()), s = Array(WORD).fill(0); s[11] = 1; s[2] = 30; s[12] = 30; c.hear(s); c.update(DT, .2); expect(c.progress).toBeCloseTo(6); c.update(DT, 3); expect(c.progress).toBeLessThan(13); expect(c.v).toBe(0); expect(c.ghost).toBeGreaterThan(0); const n = [...s]; n[0] = 3; n[1] = 15; c.hear(n); c.update(DT, 3.02); expect(c.ghost).toBe(0); });
});

/** The player and one friend, who is flown or driven by a second player in a browser of its own: what either says is heard `late` seconds after. */
function pair(w: World, leg = 0) {
  const { player, racers } = makeFriends([of(w), of(w)], [0, 1], w, leg ? { v: 30 } : undefined), friend = racers[1]; if (!isRemote(friend)) throw new Error(); const other = makePlayer(of(w), w), tell = new Teller(), post: [number, number[]][] = [], hits: [string, number][] = []; friend.onStruck = (k, side) => hits.push([k, side]);
  const state = { t: 0, next: 0, leg, late: .1, mute: false }; if (other instanceof PlayerPlane) other.place(20, 0); else { other.progress = 20; other.update(1e-5, 0, drive(other)); }
  const run = (seconds: number, each = () => {}) => { for (let n = Math.round(seconds / DT); n > 0; n--) {
    const t = state.t += DT; if (t >= state.next && !state.mute) { state.next = t + .05; post.push([t + state.late, tell.tell(other, t, state.leg)]); } while (post[0]?.[0] <= t) friend.hear(post.shift()![1]); friend.update(DT, t); each();
  } };
  return { player, racers, friend, other, hits, state, run };
}
/** Puts the player this far to the side of the friend, at the same place on the course. */
function beside(p: Player, o: RemoteCar | RemotePlane, d: number) { if (p instanceof PlayerPlane) { p.place(o.progress, 0); p.world.path.frame(o.progress, frame); p.pos.copy(o.pos).addScaledVector(frame.right, d); } else { p.progress = o.progress; p.lateral = o.lateral + d; p.update(1e-5, 0, drive(p)); } p.step = DT; }
const frame = newFrame();

describe('friends of every kind', () => {
  for (const [id, half, most, turn] of [['garage', .6, 2, .6], ['freezer', .6, 2, .6], ['living', .6, 1.8, .6], ['rooftops', .4, 1.2, .3], ['bedroom', .5, 1.3, .6], ['tower', .5, 1.3, .7]] as const) it(`stay close over the internet: ${id}`, async () => {
    const r = watch(.08, .06, .03, (await layoutOf(id)).world, 45); expect(r.half).toBeLessThan(half); expect(r.most).toBeLessThan(most); expect(r.turn).toBeLessThan(turn); expect(r.fast).toBeLessThan(160); expect(r.far).toBeLessThan(4);
  });
  for (const id of ['living', 'bedroom', 'tower']) it(`stay close when flown with keys, which are all or nothing: ${id}`, async () => { const r = watch(.08, .06, .03, (await layoutOf(id)).world, 45, true); expect(r.half).toBeLessThan(.95); expect(r.most).toBeLessThan(2.8); });
  it('lean and lift their front wheel like their rider does, and turn their rotor as hard', async () => {
    const b = watch(.005, 0, 0, (await layoutOf('garage')).world, 12); expect(b.seen.lean).toBeCloseTo(b.me.lean, 1); expect((b.seen as RemoteCar).rear).toBeCloseTo((b.me as PlayerCar).rear, 1);
    const c = watch(.005, 0, 0, (await layoutOf('tower')).world, 12); expect(c.seen.work).toBeCloseTo(c.me.work, 1);
  });
  for (const id of ['', 'garage', 'living', 'tower']) describe(id || 'practice', async () => {
    const w = id ? (await layoutOf(id)).world : practice();
    it('show what has struck them at once, tell of it once, and then go by their own word', () => {
      const { player, friend, other, hits, run } = pair(w); expect(friend.struck('glue', player)).toBe(false); /* not heard of yet */ run(.5); beside(player, friend, -3);
      expect(friend.struck('knock', player)).toBe(true); expect(hits).toEqual([['knock', 1]]); expect(friend.woe?.kind).toBe('knock'); expect(friend.struck('glue', player)).toBe(false);
      run(.2); other.woe = { kind: 'knock', t: 0, side: -1 }; let gaps = 0; run(1.3, () => { if (!friend.woe) gaps++; }); expect(gaps).toBe(0); expect(friend.woe!.side).toBe(-1); expect(friend.woe!.t).toBeCloseTo(1.5, 1);
      other.woe = undefined; run(.3); expect(friend.woe).toBeUndefined(); expect(friend.struck('glue', player)).toBe(false); run(1.6); expect(friend.struck('glue', player)).toBe(true); run(.7); expect(friend.woe).toBeUndefined(); // never took it
    });
    it('cannot be struck after the flag, when gone, or when nothing is heard', () => {
      const a = pair(w); a.run(.5); a.friend.finish = 9; expect(a.friend.struck('glue', a.player)).toBe(false); a.friend.finish = 0; a.state.mute = true; a.run(1); expect(a.friend.struck('glue', a.player)).toBe(false); expect(a.friend.ghost).toBeGreaterThan(0);
      const b = pair(w); b.run(.5); b.friend.gone = true; expect(b.friend.struck('glue', b.player)).toBe(false); b.run(1); expect(b.friend.left).toBe(0); expect(b.hits).toEqual([]);
    });
    it('carry their turbo and their ram', () => { const a = pair(w); a.run(.3); expect(a.friend.rush + a.friend.ram).toBe(0); a.other.rush = 2; a.other.ram = 3; a.run(.3); expect(a.friend.rush).toBeGreaterThan(0); expect(a.friend.ram).toBeGreaterThan(0); a.other.rush = a.other.ram = 0; a.run(.3); expect(a.friend.rush + a.friend.ram).toBe(0); });
    it('are knocked away by an armed player, and only push back otherwise', () => {
      const a = pair(w), ev: string[] = []; a.run(.5); a.player.onEvent = e => ev.push(e); const near = a.player instanceof PlayerPlane ? 2 : w.kind === 'bike' ? .5 : .9, at = a.friend.pos.clone(); let bumps = 0;
      beside(a.player, a.friend, near); const from = a.player.pos.distanceTo(at); for (let i = 0; i < 20; i++) { nudgeRacers(a.player, a.racers, () => bumps++); if (a.player instanceof PlayerPlane) a.player.pos.addScaledVector(a.player.air, DT); } expect(bumps).toBe(a.player instanceof PlayerPlane ? 1 : 0); /* cars side by side at one speed only rub */ expect(a.hits).toEqual([]); expect(a.friend.pos.distanceTo(at)).toBe(0); expect(a.player.pos.distanceTo(at)).toBeGreaterThan(from + .1);
      a.player.ram = 5; beside(a.player, a.friend, near + 1.2); a.player.ghost = 1; nudgeRacers(a.player, a.racers, () => {}); expect(a.hits).toEqual([['knock', -1]]); expect(a.player.ram).toBe(0); expect(ev).toContain('ram');
      const b = pair(w); b.run(.5); b.player.ram = 5; beside(b.player, b.friend, near); b.friend.gone = true; b.run(DT); nudgeRacers(b.player, b.racers, () => {}); expect(b.hits).toEqual([]); expect(b.player.ram).toBeGreaterThan(0);
    });
    it('leave the picture for another leg of the race, ahead of everybody in this one', () => {
      const a = pair(w); a.run(.5); a.state.leg = 1; a.run(1); expect(a.friend.leg).toBe(1); expect(a.friend.left).toBe(0); expect(a.friend.ghost).toBeGreaterThan(0); expect(a.friend.reached).toBeGreaterThan(w.path.length * w.laps); expect(a.friend.struck('glue', a.player)).toBe(false);
      const b = pair(w, 1); expect(b.friend.left).toBe(0); b.state.leg = 0; b.run(1); expect(b.friend.left).toBe(0); expect(b.friend.reached).toBeLessThan(b.player.reached); b.state.leg = 1; b.run(1); expect(b.friend.left).toBe(1); expect(b.friend.pos.distanceTo(b.other.pos)).toBeLessThan(.5);
    });
  });
  it('line up in every race, each in a place of their own', async () => {
    for (const r of RACES) { const l = (await r.load()).layout(); for (const [w, carry] of [[l.world, undefined], [l.next, { v: 40 }]] as const) if (w) {
      const { player, racers } = makeFriends(Array(4).fill(of(w)), [2, 0, 3, 1], w, carry); racers.forEach((a, i) => racers.slice(i + 1).forEach(b => expect(a.pos.distanceTo(b.pos), r.id).toBeGreaterThan(w.kind === 'bike' ? 2 : 2.4)));
      let hit = 0; player.onEvent = e => { if (e === 'hit') hit++; }; for (let t = DT; t < 2; t += DT) player.update(DT, t, pilot(player)); expect(hit, r.id).toBe(0); expect(player.progress, r.id).toBeGreaterThan(carry ? 40 : 2);
    } }
  });
});
