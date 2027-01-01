import type { Kind } from '../specs';
import type { Corner } from './corners';

/** What there is to learn. `gas` is what makes a car or a bike go at all, `ease` letting go of it, or braking, for a sharp bend. `fly` is steering with both pairs of keys, `line` small taps to line up with a ring, `bend` holding the key to turn, `turn` the tight turn, which is an extra, `gust` the boost of a paper plane. `lift` is `fly` for a helicopter, `hover` its brake, `land` coming down straight on a bike. `power` is the button for what lies in the slot, told of the first time there is something. */
export type Lesson = 'gas' | 'steer' | 'ease' | 'fly' | 'climb' | 'line' | 'bend' | 'drift' | 'turn' | 'boost' | 'gust' | 'lift' | 'hover' | 'land' | 'rings' | 'stall' | 'reset' | 'power';
/** Kept between races. done: knows how. again: was reminded once, never more. shown: how often it was offered in vain. */
export interface Memory { done: Lesson[]; again: Lesson[]; shown: Partial<Record<Lesson, number>> }
/** Everything the coach can see of the player in one frame. */
export interface Sight {
  /** Seconds left on the countdown, and on the race clock. */ count: number; time: number; finish: boolean;
  /** What the hands are doing. */ ask: { steer: number; pitch: number; gas: boolean; drift: boolean; boost: boolean; brake: boolean; reset: boolean; use?: boolean };
  v: number; steer: number; drifting: number; stage: number; boost: number; boosting: boolean;
  offRoad: boolean; /** Falling, or being put back on the road. */ lost: boolean; wrongWay: boolean; progress: number; ghost: number; /** Leaning on the outside edge of a bend, or sliding out to it. */ wide: boolean;
  /** There is a power-up in the slot that would do something now. */ power?: boolean;
  /** Bend being driven, and the next one with the distance to it. */ here?: Corner; next?: Corner; dist: number;
  /** Rings passed or missed so far, missed in a row, distance to the next and how far above the plane it is. */ gate: number; missed: number; ring: number; rise: number; /** How far to the right of the nose the next ring is, in radians, and whether the plane is heading through it. */ off: number; lined: boolean;
  /** How far a paper plane is into a stall. */ droop: number; /** Seconds until the road ends in a jump, and how long the wheels have been off the ground. */ jump: number; air: number;
  /** The reset button is on screen under a thumb, and points itself out. */ thumbs: boolean;
}
/** What to show. step: for a drift, not yet, holding, or worth letting go; parts: which halves of `fly` are done. */
export interface Prompt { id: Lesson; dir: -1 | 1; good: boolean; step: 'start' | 'hold' | 'go' | 'early'; parts: { steer: boolean; climb: boolean } }

const PLAN: Record<Kind, Lesson[]> = { car: ['reset', 'gas', 'power', 'steer', 'ease', 'drift', 'boost'], bike: ['reset', 'gas', 'power', 'steer', 'land', 'ease', 'drift', 'boost'], copter: ['reset', 'power', 'lift', 'rings', 'line', 'bend', 'climb', 'hover', 'boost', 'turn'], plane: ['reset', 'power', 'fly', 'rings', 'line', 'bend', 'climb', 'boost', 'turn'], paper: ['reset', 'stall', 'power', 'fly', 'rings', 'line', 'bend', 'climb', 'gust', 'turn'] };
/** Seconds of praise, of quiet between two prompts, and the longest one stays up. */
const PRAISE = .9, REST = 1.1, LONG = 9;
/** Seconds a car stands about before somebody who knows the gas is told of it again: on the grid, and later on. */
const IDLE = 2, LATER = 4;
/** Offers in vain before a lesson is dropped, in one race and ever. */
const RACE = 3, EVER = 8;
const real = (c?: Corner, most = 4): c is Corner => !!c && c.dir !== 0 && c.grade > 0 && c.grade <= most && c.angle > 55;

/** Decides what to teach and when. Knows nothing of the page; coach.ts draws what `now` says. */
export class Lessons {
  now?: Prompt;
  private t = 0; private rest = 0; private corner?: Corner; private tries: Partial<Record<Lesson, number>> = {}; private last?: Sight;
  /** Seconds each thing has been done for. */ private did = { steer: 0, climb: 0, drift: 0, turn: 0, burn: 0, brake: 0, dive: 0, hold: 0, gas: 0, ease: 0 };
  private rings = 0; /** Flying: seconds since the last short tap and since a key was held for long, a ring well off to the side still being turned to, and how often each has worked. */ private tap = 9; private long = 9; private wide = false; private taps = 0; private turns = 0; private stuck = 0; private at = 0; private still = 0; private idle = 0; private over = 0; private overAt?: Corner; private full = 0; private bends = 0; private bendAt?: Corner; /** Seconds since the bend of a prompt went by, and since steering alone was learnt. */ private left = 0; private half = 0; private landed = 9;
  constructor(kind: Kind, readonly memory: Memory, private save: (m: Memory) => void) { this.plan = PLAN[kind]; this.wheels = this.plan.includes('gas'); }
  private plan: Lesson[]; private wheels: boolean;

  tick(dt: number, s: Sight): Prompt | undefined {
    const was = this.last ?? s; this.last = s; if (s.finish || s.lost) { this.idle = this.stuck = this.still = 0; return this.now = undefined; }
    const learnt = this.watch(dt, s, was); for (const l of learnt) this.learn(l);
    const n = this.now; this.t += dt; this.rest = Math.max(0, this.rest - dt);
    if (n?.good) { if (this.t > PRAISE) this.drop(n.id === 'gas' ? .2 : REST); return this.now; } // steering is needed straight after the gas
    if (n) {
      if (learnt.includes(n.id)) { n.good = true; this.t = 0; return n; }
      if (n.id === 'gas' && !this.keep('gas', s)) this.drop(); // it goes: told once more, and heard
      else if (this.t > LONG && n.id !== 'gas' || !this.keep(n.id, s)) { this.memory.shown[n.id] = (this.memory.shown[n.id] ?? 0) + 1; this.save(this.memory); this.drop(); }
      else if (this.urgent(n.id, s)) this.drop(0);
      else this.step(n, s);
    }
    if (!this.now && !this.rest) { const id = this.plan.find(l => this.right(l, s)); if (id) this.open(id, s); }
    return this.now;
  }

  private open(id: Lesson, s: Sight) {
    this.tries[id] = (this.tries[id] ?? 0) + 1; this.t = 0; this.corner = s.next;
    if (this.knows(id) && id !== 'gas') { this.memory.again.push(id); this.save(this.memory); }
    if (id === 'line') this.taps = 0; if (id === 'bend') this.turns = 0; this.now = { id, dir: /line|bend|turn/.test(id) ? s.off < 0 ? -1 : 1 : this.corner?.dir === -1 ? -1 : 1, good: false, step: 'start', parts: { steer: this.did.steer > .5, climb: this.did.climb > .4 } }; this.left = 0;
  }
  /** Being stuck comes before anything; a boost can wait for the next straight if a bend is coming up. */
  private urgent(id: Lesson, s: Sight) { const late = /boost|gust|climb|hover/.test(id) && !this.did.burn, i = this.plan.indexOf(id); return this.plan.some((l, j) => j < i && (l === 'reset' || late) && this.right(l, s)); }
  private drop(rest = REST) { this.now = undefined; this.rest = rest; }
  private knows = (l: Lesson) => this.memory.done.includes(l);
  private learn(l: Lesson) { if (!this.knows(l)) { this.memory.done.push(l); this.save(this.memory); } }

  /** Is this the moment for a lesson? */
  private right(l: Lesson, s: Sight): boolean {
    const known = this.knows(l), racing = s.count <= 0, reach = Math.max(20, s.v), tries = this.tries[l] ?? 0;
    if (l === 'reset') return !known && racing && !s.thumbs && this.stuck > 1.5;
    // Without the gas nothing goes at all, so whoever stands about is told again, a few times in a race at most.
    if (l === 'gas') return !s.offRoad && (known ? racing && tries < RACE && this.idle > (s.progress < 5 ? IDLE : LATER) : s.count < 3.3);
    if (l === 'stall') return !known && racing && tries < RACE && s.droop > .15;
    // Known things come back once, if they are clearly not being used.
    if (known && (this.memory.again.includes(l) || !(l === 'drift' && this.bends >= 7 || (l === 'boost' || l === 'gust') && this.full > 12))) return false;
    if (!known && (tries >= RACE || (this.memory.shown[l] ?? 0) >= EVER)) return false;
    if (l === 'steer') return racing && s.v > 8 && !s.offRoad;
    if (l === 'power') return racing && !!s.power && !s.offRoad && s.time > 1;
    if (l === 'fly' || l === 'lift') return s.count < 3.3;
    if (!racing || s.offRoad || s.wrongWay || s.time < 1.5) return false;
    const soon = s.dist < reach * 1.7 && s.dist > reach * .25;
    switch (l) {
      case 'drift': return real(s.next) && soon && s.v > 18 && !s.drifting;
      case 'line': return !s.lined && Math.abs(s.off) > .06 && Math.abs(s.off) < .3 && s.ring > 22 && s.ring < reach * 2.2;
      case 'bend': return Math.abs(s.off) > .45 && Math.abs(s.off) < 1.6 && s.ring > 25;
      case 'turn': return this.knows('line') && this.knows('bend') && !tries && Math.abs(s.off) > .85 && s.ring > 20; // plain steering makes every turn, so this comes last
      case 'land': return s.jump > .9 && s.jump < 1.9 && s.v > 15;
      case 'hover': return s.v > 12 && s.ring > 3 && s.ring < reach * 1.5 && (s.missed > 0 && Math.abs(s.off) > .4 || Math.abs(s.rise) > 7 && Math.abs(s.rise) > s.ring * .7); // when flying on would only take it past
      case 'ease': return this.over >= 1 && real(s.next, 3) && s.dist < reach * 1.8 && s.dist > reach * .6 && s.v > 24;
      case 'rings': return s.ring > 4 && s.ring < reach * 2.4;
      case 'climb': return Math.abs(s.rise) > 2.4 && s.ring > 8 && s.ring < reach * 1.8;
      default: return s.boost > (l === 'gust' ? .34 : .3) && !s.boosting && s.v > 20 && this.clear(s, 1.9) && s.time > 2.5;
    }
  }
  private clear = (s: Sight, ahead: number) => !real(s.here, 5) && (!real(s.next, 5) || s.dist > Math.max(20, s.v) * ahead);
  /** Does it still make sense where the player is now? */
  private keep(l: Lesson, s: Sight): boolean {
    switch (l) {
      case 'steer': case 'fly': case 'lift': return true;
      case 'gas': return !this.knows('gas') || s.ask.gas || s.v < 4;
      case 'reset': return this.stuck > 0; case 'power': return !!s.power;
      case 'stall': return s.droop > .03 || this.did.dive > 0;
      case 'line': return s.ring > 12 && Math.abs(s.off) < .5;
      case 'bend': case 'turn': return Math.abs(s.off) > .2 || this.did.hold > 0;
      case 'drift': return !s.offRoad && (!!s.drifting || s.here === this.corner || s.next === this.corner || this.left < .6);
      case 'land': return s.jump < 2 || s.air > 0 || this.landed < .15;
      case 'hover': return this.did.brake > 0 || s.missed > 0 || Math.abs(s.rise) > 4;
      case 'ease': return s.next === this.corner || s.here === this.corner || this.did.ease > 0;
      case 'rings': return true;
      case 'climb': return s.ring > 3;
      default: return this.did.burn > 0 || s.boost > .12 && !s.offRoad && this.clear(s, .5);
    }
  }
  private step(n: Prompt, s: Sight) {
    if (n.id === 'fly' || n.id === 'lift') n.parts = { steer: this.did.steer > .5, climb: this.did.climb > .4 };
    if (n.id === 'drift') n.step = s.stage ? 'go' : s.ask.drift && s.drifting ? 'hold' : n.step === 'start' ? 'start' : 'early';
  }

  /** Follows what the player does, whatever is on show, and returns what they have just shown they can do. */
  private watch(dt: number, s: Sight, was: Sight): Lesson[] {
    const d = this.did, out: Lesson[] = [], racing = s.count <= 0, n = this.now?.id;
    // Trying the keys while waiting counts for something, but the vehicle has to answer before it is learnt.
    const most = racing ? 9 : .3; if (Math.abs(s.ask.steer) > .3 && (!racing || Math.abs(s.steer) > .15)) d.steer = Math.max(d.steer, Math.min(most, d.steer + dt));
    if (Math.abs(s.ask.pitch) > .3) d.climb = Math.max(d.climb, Math.min(most, d.climb + dt));
    if (!racing) return out;
    d.gas = s.ask.gas && s.v > 4 ? d.gas + dt : 0; if (d.gas > .3) out.push('gas');
    if (was.power && s.ask.use) out.push('power'); if (d.steer > .5) out.push('steer'); if (d.climb > .4) out.push('climb');
    // Half of flying is enough if the other half is not needed yet: climbing has a lesson of its own.
    if (d.steer > .5) { if (n === 'fly' || n === 'lift') this.half += dt; if (d.climb > .4 || this.half > 3.5) out.push('fly', 'lift'); }
    if (n === 'drift') this.left = s.here === this.corner || s.next === this.corner ? 0 : this.left + dt;

    // The slide dies away slowly after letting go; the stage drops at once, and that is when the boost comes.
    if (d.drift > .5 && was.stage > 0 && !s.stage && s.boosting && !s.offRoad) out.push('drift'); d.drift = s.drifting && !s.offRoad ? d.drift + dt : 0;
    if (Math.abs(s.drifting) > .3) this.bends = 0;
    d.turn = s.ask.drift && Math.abs(s.steer) > .4 && Math.abs(s.drifting) > .35 ? d.turn + dt : 0; if (d.turn > .55) out.push('turn');
    const burnt = was.boost - s.boost, lit = s.ask.boost && s.boosting && burnt > 0; d.burn = lit ? d.burn + dt : s.ask.boost ? d.burn : 0;
    if (d.burn > .28) out.push('boost'); if (lit && burnt > .04) out.push('gust');
    this.full = s.boost > .97 && !s.boosting ? this.full + dt : lit ? 0 : this.full;
    d.brake = s.ask.brake && s.v < was.v ? d.brake + dt : 0; if (d.brake > .45) out.push('hover');
    // Slower on purpose, with a sharp bend ahead or still turning into it.
    d.ease = this.wheels && (s.ask.brake || !s.ask.gas) && s.v < was.v && s.v > 14 && !s.offRoad && (real(s.here, 3) || real(s.next, 3) && s.dist < Math.max(20, s.v) * 1.8) ? d.ease + dt : 0; if (d.ease > .22) out.push('ease');
    this.landed = was.air > .35 && !s.air ? 0 : this.landed + dt; if (this.landed < .15 && s.boosting && !s.ask.boost && !s.offRoad) out.push('land'); // only a straight landing gives a push
    d.dive = s.droop > .03 && s.ask.pitch < -.3 ? d.dive + dt : 0; if (d.dive > .35) out.push('stall');
    if (s.gate > was.gate && !s.missed && s.ghost <= was.ghost) this.rings++; if (this.rings >= 2) out.push('rings');
    // A tap that ends lined up, and a key held until a ring to the side has come round to the front.
    const h = Math.sign(s.ask.steer) === Math.sign(was.ask.steer) && Math.abs(s.ask.steer) > .3; if (!h && d.hold > 0 && d.hold < .32) this.tap = 0; else this.tap += dt;
    if (s.lined && !was.lined && s.gate === was.gate && this.tap < .5) { this.taps++; this.tap = 9; } if (this.taps >= (n === 'line' ? 1 : 3)) out.push('line');
    if (s.gate !== was.gate) this.wide = false; if (Math.abs(s.off) > .45) this.wide = true; else if (this.wide && Math.abs(s.off) < .25) { this.wide = false; if (this.long < .4) this.turns++; } if (this.turns >= (n === 'bend' ? 1 : 3)) out.push('bend');
    d.hold = h ? d.hold + dt : 0; this.long = d.hold > .3 ? 0 : this.long + dt;

    // Bends taken without a drift, and bends run too wide.
    if (real(s.here) && this.bendAt !== s.here) { this.bendAt = s.here; this.bends++; } else if (!s.here) this.bendAt = undefined;
    if ((s.wide || s.offRoad && !was.offRoad) && s.here && this.overAt !== s.here) { this.overAt = s.here; this.over++; } else if (!s.here && !s.offRoad) this.overAt = undefined;

    if (Math.abs(s.progress - this.at) > 5) { this.at = s.progress; this.still = 0; } else this.still += dt;
    // A car that is left standing is not stuck, only one that gets nowhere with the gas down. What to do beside the road the screen says itself (hud.ts).
    const trying = !this.wheels || s.ask.gas || s.ask.brake; if (!trying) this.still = 0; this.idle = this.wheels && !trying && !s.ask.boost && Math.abs(s.v) < 2 ? this.idle + dt : 0;
    this.stuck = s.time > 3 && (s.wrongWay || !this.wheels && s.offRoad || this.still > (this.plan === PLAN.copter ? 4 : .8)) ? this.stuck + dt : 0;
    if (s.ask.reset && (n === 'reset' || this.stuck > .5)) { this.stuck = 0; out.push('reset'); }
    return out.filter(l => this.plan.includes(l) && (!this.knows(l) || l === n));
  }
}
