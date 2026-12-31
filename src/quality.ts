/** How finely the game is drawn: a tier of features, and a share of its full resolution. */
export interface Rung { tier: number; scale: number }

/** Resolution goes first, in small steps, then a tier of features. Never more than one tier below where the device starts, or everything loses its smooth edges. */
export const ladder = (start: number): Rung[] => [start, start - 1].filter(t => t >= 0).flatMap(t => [1, .88, .76, .66].map(scale => ({ tier: t, scale })));

/** Milliseconds a frame may take, how long is looked at in one go, how many bad looks in a row it takes, and how long it waits before it tries more again. It waits twice as long each time that fails. */
const SLOW = 20, LOOK = 1600, BAD = 2, WAIT = 8e3, LONGEST = 24e4;
/** After so many steps down, which is into the tier below, without the frames getting this much quicker, the picture is not what holds them up: a browser saving power, or another program. */
const STEPS = 4, GAIN = .9;

/**
 * Trades detail for smoothness while the game runs, and gives it back when the computer has time again.
 * A single hitch means nothing. More resolution is tried in the middle of a race, but another tier only between races, as it takes a moment to set up.
 */
export class Governor {
  private at = 0; private now = 0; private frames: number[] = []; private sum = 0; private bad = 0;
  /** For each rung: not before this time, and how long it was kept away last. */ private until: number[]; private kept: number[];
  /** Where the present fall began, and how slow it was there. */ private fall?: { at: number; ms: number }; private capped = 0;
  readonly rungs: Rung[];
  constructor(start: number) { this.rungs = ladder(start); this.until = this.rungs.map(() => 0); this.kept = this.rungs.map(() => 0); }
  get rung() { return this.rungs[this.at]; }
  /** Middle frame time of the last look. */ ms = 16.7;

  /** One frame of a race took `ms`. True if the picture has to change. */
  frame(ms: number): boolean {
    if (ms > 250) return false; this.now += ms; this.sum += ms; this.frames.push(ms); if (this.sum < LOOK) return false;
    this.ms = this.frames.sort((a, b) => a - b)[this.frames.length >> 1]; this.sum = 0; this.frames = [];
    if (this.ms <= SLOW) { this.bad = 0; this.fall = undefined; this.capped = 0; return this.rise(false); }
    if (this.now < this.capped || ++this.bad < BAD) return false; this.bad = 0; this.fall ??= { at: this.at, ms: this.ms };
    if (this.at - this.fall.at >= STEPS && this.ms > this.fall.ms * GAIN) { this.at = this.fall.at; for (let i = this.at; i < this.until.length; i++) this.until[i] = 0; this.fall = undefined; this.capped = this.now + 6e4; return true; }
    if (this.at === this.rungs.length - 1) return false;
    this.kept[this.at] = Math.min(LONGEST, Math.max(WAIT, this.kept[this.at] * 2)); this.until[this.at] = this.now + this.kept[this.at]; this.at++; return true;
  }
  /** Before a race is set up, after `ms` without one: as good as it may be. True if the picture has to change. */
  fresh(ms = 0): boolean { this.now += ms; this.bad = this.sum = 0; this.frames = []; this.fall = undefined; return this.rise(true); }

  private rise(far: boolean) {
    const was = this.at; while (this.at > 0 && this.now >= this.until[this.at - 1] && (far || this.rungs[this.at - 1].tier === this.rung.tier)) { this.at--; if (!far) break; }
    return this.at !== was;
  }
}
