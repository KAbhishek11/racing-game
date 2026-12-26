/** Pretend players for the tests: they play the way people do, not the way the computer does. */
import { V, newFrame } from '../src/path';
import { clearLine, PlayerCar } from '../src/car';
import { PlayerPlane } from '../src/plane';
import { Controls, gatePos, noControls } from '../src/racers';

const DT = 1 / 60, hold = (c: Partial<Controls>): Controls => ({ ...noControls(), ...c });
/** Small repeatable random numbers. */
export const dice = (seed: number) => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const turn = (d: number) => Math.atan2(Math.sin(d), Math.cos(d));
/** Someone on a keyboard: sees the road a quarter of a second late, misjudges it, and only knows full left, nothing and full right. The clumsy one also holds on too long at times; the average one is half as sloppy, leaves small errors alone, goes round most of what is in the way and uses boost. */
export function driver(seed: number, slop: number): (c: PlayerCar, t: number) => Controls {
  const r = dice(seed), seen: [number, number][] = [], f = newFrame(); let noise = 0, next = 0, key = 0;
  return (c, t) => {
    c.world.path.frame(c.progress + 7 + c.v * .22, f);
    const to = f.pos.addScaledVector(f.right, slop < 1 ? clearLine(c) : 0).sub(c.pos), fwd = V(0, 0, -1).applyQuaternion(c.quat), right = V(1, 0, 0).applyQuaternion(c.quat);
    seen.push([t, Math.atan2(to.dot(right), to.dot(fwd))]);
    while (seen.length > 1 && seen[1][0] <= t - .25) seen.shift();
    if (t >= next) { noise = (r() + r() - 1) * .3 * slop; const e = seen[0][1] + noise; key = Math.abs(e) < (slop < 1 ? .2 : .12) ? 0 : Math.sign(e); next = t + (r() < .08 * slop - .04 * (1 - slop) ? .6 : .12 + r() * .12); }
    return hold({ steer: key, boost: slop < 1 && !key && c.boost > (c.boosting ? .05 : .5) });
  };
}
/** Someone on a keyboard: only full stick or none, changes their mind a few times a second at best, misjudges the aim, and lets go when they feel the nose is about to come round. Higher slop is clumsier. */
export function pilot(seed: number, slop: number): (p: PlayerPlane, t: number) => Controls {
  const r = dice(seed), f = newFrame(), h = V(); let next = 0, kx = 0, ky = 0, hard = false, boost = false, yaw = NaN, spin = 0, nose = 0, climb = 0;
  return (p, t) => {
    if (yaw !== yaw) { yaw = p.yaw; nose = p.pitch; } spin += (turn(p.yaw - yaw) / DT - spin) * .25; yaw = p.yaw; climb += ((p.pitch - nose) / DT - climb) * .25; nose = p.pitch;
    if (t >= next) {
      const w = p.world, g = w.gates[p.nextGate % Math.max(1, w.gates.length)], d = g ? w.path.delta(p.progress, g.s) : -1; w.path.frame(p.progress + 9 + p.v * .35, f); if (d > 0 && d < 30) gatePos(g, t, f.pos); h.copy(f.pos).sub(p.pos);
      let bend = 0; for (let d = 3; d < 27; d += 4) bend = Math.max(bend, Math.abs(w.path.k[w.path.index(p.progress + d)])); const off = () => (r() + r() - 1) * .22 * slop;
      const x = turn(yaw - Math.atan2(-h.x, -h.z)) + spin * .22 + off(), y = Math.atan2(h.y, Math.hypot(h.x, h.z)) - nose - climb * .2 + off();
      kx = Math.abs(x) < .07 ? 0 : Math.sign(x); ky = Math.abs(y) < .07 ? 0 : Math.sign(y); hard = Math.abs(x) > .35 && bend > .04; boost = Math.abs(x) < .12 && bend < .02 && p.boost > (p.boosting && !p.padTime ? .05 : .6); next = t + .07 + r() * .2 * slop;
    }
    return hold({ steer: kx, pitch: ky, drift: hard, boost });
  };
}
