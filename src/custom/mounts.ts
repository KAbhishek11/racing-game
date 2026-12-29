/** Where a part is fastened: x, y, z in the axes of the model, its size, and its tilt in degrees: nose up, over to its left, to its left. */
export type Place = [x: number, y: number, z: number, size?: number, pitch?: number, roll?: number, yaw?: number];
/** The places on a vehicle that parts share. Beside them stand the parts that need one of their own there. */
type Spot = /** What stands in the middle on top; on a helicopter, what hangs from its belly. */ 'top' | /** The crown of a rider's head, for what is shaped to go round a helmet. */ 'helmet' | /** Bonnet or engine. */ 'hood' | /** What stands up: at a rear corner, out of the line the chase camera looks along. */ 'pole' | /** Soft things that stream: high at the back. */ 'tie' | /** What drags along the ground: low at the back, clear of the flames. */ 'hook' | /** The wind-up key. */ 'key' | /** Lies on the skin, to one side. */ 'rocket';
const SPOT: Record<string, Spot> = { mohawk: 'helmet', ears: 'helmet', spikes: 'helmet', horns: 'helmet', scoop: 'hood', blower: 'hood', flag: 'pole', streamers: 'tie', foxtail: 'tie', banner: 'tie', windsock: 'tie', kitetail: 'tie', ribbon: 'tie', paperchain: 'tie', buttonstring: 'tie', cans: 'hook', windkey: 'key', bottlerocket: 'rocket' };

// Measured on the skin of the models with rays from above, behind and below, then set by eye. A helmet is a ball, and its size here is that of the ball. A banner is towed askew, so that the camera behind sees its face; under a helicopter's tail to the side without the rotor. Where a flame burns right below, all that streams goes askew.
const MOUNTS: Record<string, Partial<Record<string, Place>>> = {
  tigertail: { top: [0, .77, .05, .85, 4, -1], lamps: [0, .5, -.62, .9], hood: [0, .92, .5, .8], cases: [0, .93, .45, .75], sign: [0, .8, 0, .8], spoiler: [0, 1, 1.2, .75], spare: [0, 1.1, 1.36, .75], pole: [.6, .97, 1.2, .8], hook: [0, .25, .79], key: [0, .4, .79, .8], rocket: [-.45, 1.03, 1.1, .9, -4], pipes: [0, .47, .9, .8] },
  plumcrunch: { top: [0, 1.02, .15, .85, -7], lamps: [0, .94, -.22, .85], hood: [0, .49, -.95, .85], cases: [0, 1.02, .1, .65, -5], sign: [0, 1.03, .2, .85], spoiler: [0, .95, .74, .85], spare: [0, .92, 1.41, .8], pole: [.55, .96, 1.15, .8], hook: [0, .25, 1.09], key: [0, .82, 1.15, .8], rocket: [-.75, .98, .75, .9, 4], pipes: [0, .66, 1.36, .85] },
  gumbrick: { top: [0, .79, 0, .9, -3], lamps: [0, .79, -.12, .75], hood: [0, .87, .65, .75], cases: [0, .81, .05, .75], sign: [0, .8, .05, .8], spoiler: [0, .97, 1.1, .75], spare: [0, .85, 1.28, .75], pole: [.35, .95, 1.15, .8], hook: [0, .2, .86], key: [0, .72, .86, .7], rocket: [-.5, .93, 0, .9, 5, -41], pipes: [0, .62, .8, 1.1] },
  bluezipper: { top: [0, .94, .3, .75, 2, -2], lamps: [0, .8, -.12, .7], hood: [0, .41, -.8, .6], cases: [0, .92, .42, .6, 12], sign: [0, .96, .25, .75], spoiler: [0, .88, 1.35, .75], spare: [0, .95, 1.59, .75], pole: [.5, .85, 1.4, .8], hook: [0, .2, 1.11], key: [0, .85, 1.4, .8, -55], rocket: [-.35, .92, 1.35, .9, -6], pipes: [0, .46, .45, .85] },
  mudpup: { top: [0, 1.67, .05], lamps: [0, .8, -1.66, .8], hood: [0, 1.2, -1, .95], cases: [0, 1.67, .02, .8], sign: [0, 1.67, .05, 1], spoiler: [0, 1.18, 1.2, .95], spare: [-.3, 1, 1.34, .8], pole: [.5, 1.22, 1.1, .8], hook: [0, .62, 1.41], key: [-.35, 1.05, 1.31, .75], rocket: [-.5, 1.29, .8, .9, 1, 32], pipes: [0, .86, 1.27, .9] },
  tinrocket: { top: [-.79, .92, .8, .75], lamps: [0, .79, -.35, .85], hood: [0, .73, -.8, .9], cases: [-.79, .92, .8, .5], sign: [0, .75, -.62, .9], spoiler: [0, .66, 1.35, .85], spare: [0, .74, 1.32, .7, -40], pole: [.18, .54, 1.35, .8], hook: [0, .22, 1.27], key: [0, .63, 1.35, .6, -50], rocket: [-.26, .81, .4, .85, 3, 26], pipes: [0, .52, .05, 1] },
  noodle: { top: [0, 1.06, .6, .85], lamps: [0, .6, -1.02, .7], hood: [0, .51, -1.1, .65], cases: [0, 1.07, .6, .75], sign: [0, 1.07, .6, .85], spoiler: [0, 1.14, 1.42, .75], spare: [0, 1.2, 1.61, .75], pole: [.3, 1.13, 1.5, .8], hook: [0, .12, 1.76], key: [0, .85, 1.3, .7], rocket: [-.2, 1.2, 1.45, .9], pipes: [0, .9, .7, .75] },
  nightowl: { top: [0, .99, .12, 1, 19], hood: [0, 1.16, -.45, .75], cases: [0, 1.26, .84, .65, -16], spoiler: [0, 1.34, 1.2, .8], pole: [.2, 1.31, 1.3, .8], hook: [0, .3, 1.12], key: [0, 1.33, 1.15, .7, -55], rocket: [-.5, 1.15, .8, .9, -4, 12], pipes: [0, .55, 1.12, .8] },
  sundae: { top: [0, 1.13, 1, .8, 2], lamps: [0, 1.08, -.95, 1], hood: [0, .54, -1.36, .65, -15], cases: [0, 1.13, -.4, .95], sign: [0, 1.13, -.45, 1], spoiler: [0, 1.12, 1.05, .9], spare: [0, .85, 1.2, .85], pole: [.4, 1.11, 1, .8], hook: [0, .22, 1.56], key: [0, .85, 1.12, .8], rocket: [-.35, 1.19, .6, .9, 0, 3], pipes: [0, .55, 1.2, .95] },
  starhopper: { top: [0, 1.07, -.3, .9, 4], lamps: [0, 1.05, -.55, .85], hood: [0, .55, -1.05, .85], cases: [0, 1.14, .75, .7], sign: [0, 1.1, -.25, .85], spoiler: [0, 1.1, .5, .8], spare: [0, .48, 1.31, .7], pole: [.78, .82, 1.2, .8], hook: [0, .3, 1.23], key: [0, .45, 1.29, .65], rocket: [-.8, .91, .6, .9, -1], pipes: [0, .98, .7, .65] },

  mudhopper: { top: [0, 1.9, -.05, .65, 2, -1], helmet: [0, 1.95, -.05, .4], pole: [0, 1.25, 1.32, .75], tie: [0, 1.28, 1.49], hook: [0, .62, 1.44], key: [0, 1.26, 1.35, .65, -50], saddlebags: [0, 1.2, .95, 1], teddy: [0, 1.18, .85, .9] },
  doubleshot: { top: [0, 1.83, -.1, .65, 2, -1], helmet: [0, 1.87, -.1, .45], pole: [0, 1.1, 1.15, .75], tie: [0, .95, 1.35], hook: [0, .62, 1.56], key: [0, .85, 1.45, .7, -25], saddlebags: [0, 1.2, .9, .85], teddy: [0, 1.2, .82, .9] },
  milkround: { top: [0, 1.85, .33, .65, -9], helmet: [0, 1.89, .35, .43], pole: [.24, .96, 1.5, .75], tie: [0, 1.2, 1.55], hook: [0, .62, 1.36], key: [0, 1.08, 1.56, .65], saddlebags: [0, .96, 1.1, 1.2], teddy: [0, 1.24, 1.12, .85] },
  pinkbolt: { top: [0, 1.7, -.25, .65, 4, -1], helmet: [0, 1.74, -.27, .5], pole: [0, 1.35, 1.3, .75], tie: [0, 1.32, 1.46], hook: [0, 1.02, 1.42], key: [0, 1.35, 1.32, .65, -40], saddlebags: [0, 1.27, .95, .95], teddy: [0, 1.24, .82, .85] },
  parcelpost: { top: [0, 1.88, .22, .65, 0, -1], helmet: [0, 1.92, .22, .45], pole: [.3, 1.61, 1.25, .7], tie: [0, 1.45, 1.36], hook: [0, .62, 1.38], key: [0, 1.25, 1.37, .8], saddlebags: [0, 1.56, .98, 1.15], teddy: [0, 1.76, 1.05, .85] },
  longweekend: { top: [0, 1.71, .7, .65, 4, -1], helmet: [0, 1.75, .7, .4], pole: [.24, 1.17, 1.3, .75], tie: [0, 1.05, 1.41], hook: [0, .72, 1.59], key: [0, .93, 1.38, .7], saddlebags: [0, 1.05, 1, 1.05], teddy: [0, 1.18, 1.22, .8] },
  redseventy: { top: [0, 1.7, -.18, .65, 14, -1], helmet: [0, 1.75, -.2, .4], pole: [0, 1.17, 1.15, .75], tie: [0, 1, 1.42], hook: [0, .62, 1.52], key: [0, .87, 1.39, .7, -25], saddlebags: [0, 1.22, .92, .9], teddy: [0, 1.22, .85, .9] },
  starroller: { top: [0, 1.87, .1, .65, 4], helmet: [0, 1.91, .08, .5], pole: [.1, 1.1, 1.2, .75], tie: [0, .82, 1.31], hook: [0, .8, 1.31], key: [0, 1.13, 1.2, .65, -60], saddlebags: [0, 1.17, .98, .85], teddy: [0, 1.16, .8, .9] },

  wasp: { top: [0, .58, -.15, .75, -3], tie: [0, 1, 1.17, 1, 0, 0, 32], key: [-.65, .09, .7, .8, -55], rocket: [-.8, .18, .5, 1, 0, -5], banner: [0, 1, 1.17, 1, 0, 0, 24] },
  longnose: { top: [0, .6, .3, .85], tie: [.27, .85, 1.48], key: [0, .53, .75, .75, -55], rocket: [-.8, .08, .6, 1, -1, 14], banner: [.27, .85, 1.48, 1, 0, 0, 24] },
  twinfang: { top: [0, .5, .3, .85, 3, -1], tie: [0, .3, 1.16], key: [0, .15, 1.24, .8], rocket: [-1.1, .13, .3, 1, 0, 3], banner: [0, .3, 1.16, 1, 0, 0, 24] },
  redkite: { top: [0, .52, .58, .8, -2], tie: [0, .03, 1.09], key: [0, .1, 1.09, .75], rocket: [-.95, .29, .35, 1, 0, -12], banner: [0, .03, 1.09, 1, 0, 0, 24] },
  puddle: { top: [0, 1.38, .12, .95, 3], tie: [0, .95, 2.28], key: [0, .95, 2.28, .75], rocket: [-.7, 1.44, .05, 1, 7, -3], banner: [0, .95, 2.28, 1, 0, 0, 24] },
  biscuit: { top: [0, 1.25, -.55, .9], tie: [0, .9, 2.34], key: [0, .9, 2.34, .75], rocket: [-.9, 1.35, -.7, 1, 0, -6], banner: [0, .9, 2.34, 1, 0, 0, 24] },
  ringwing: { top: [0, .45, .88, .8, -22], tie: [0, .02, 1.89], key: [0, .44, 1.35, .75, -50], rocket: [-1.1, .35, .25, 1, 8, 26], banner: [0, .02, 1.89, 1, 0, 0, 24] },
  kingfisher: { top: [0, .64, -.2, .8, 5], tie: [0, .1, 1.14], key: [0, .03, 1.17, .7], rocket: [-1, .23, .35, 1, 5, -8], banner: [0, .1, 1.14, 1, 0, 0, 24] },
  hotpepper: { top: [0, .62, .2, .85, 7, -1], tie: [0, 1.12, 1.86], key: [0, .12, 1.4, .65], rocket: [-.82, .48, .2, 1, -1], banner: [0, 1.12, 1.86, 1, 0, 0, 24] },
  moonliner: { top: [0, .61, -.25, .9, -3], tie: [0, 1.05, 1.75, 1, 0, 0, 32], key: [0, .98, 1.75, .7], rocket: [-.9, .11, .4, 1, 0, -6], banner: [0, 1.05, 1.75, 1, 0, 0, 24] },

  bumble: { top: [0, -.15, 0, 1.15], tie: [0, .4, 2.49], key: [0, -.05, .4, .7], banner: [0, .4, 2.49, 1, 0, 0, -22] },
  redladder: { top: [0, -.17, 0, 1.15], tie: [0, .7, 2.15], key: [0, .26, 1.1, .7], banner: [0, .7, 2.15, 1, 0, 0, -22] },
  minnow: { top: [0, -.07, -.1, 1], tie: [0, .5, 1.89], key: [0, .55, 1.15, .65, -80], banner: [0, .5, 1.89, 1, 0, 0, -22] },
  dragonfly: { top: [0, -.03, -.2, 1.15], tie: [0, .65, 2.53], key: [0, .58, 1.75, .75, -75], banner: [0, .65, 2.53, 1, 0, 0, -22] },
  doublewhisk: { top: [0, -.06, 0, 1.15], tie: [0, .72, 1.61], key: [0, .9, 1.58, .65, -12], banner: [0, .72, 1.61, 1, 0, 0, -22] },
  gumdrop: { top: [0, -.1, 0, 1.15], tie: [0, .5, 2.28], key: [0, -.05, .68, .65], banner: [0, .5, 2.28, 1, 0, 0, -22] },
  nightshift: { top: [0, -.1, 0, 1.15], tie: [0, .35, 2.01], key: [0, .61, 1.6, .75, -70], banner: [0, .35, 2.01, 1, 0, 0, -22] },
  clockwork: { top: [0, -.13, 0, 1.15], tie: [0, .7, 2.28], key: [0, .19, 1.75, .6, -70], banner: [0, .7, 2.28, 1, 0, 0, -22] },

  dart: { paperclip: [0, .01, -.95, 1.25, -3, 0], peg: [0, .09, .75, .85, -4], bow: [0, .1, .75, 1, -4], crane: [0, .14, .75, 1.45, -4], tie: [0, -.14, 1.87] },
  glider: { paperclip: [.42, .21, -1.02, 1.25, 13, 8], peg: [0, .14, .1, .85, -2], bow: [0, .15, .1, 1, -2], crane: [0, .19, .1, 1.45, -2], tie: [0, -.14, 1.22] },
  looper: { paperclip: [0, .14, -1.3, 1.25, -3, 0], peg: [0, .19, .15, .85, 4], bow: [0, .19, .15, 1, 4], crane: [0, .24, .15, 1.45, 4], tie: [0, -.14, 1.69] },
  mapwing: { paperclip: [0, .03, -1.35, 1.25, 10, 0], peg: [0, .07, .35, .85, -4], bow: [0, .07, .35, 1, -4], crane: [0, .12, .35, 1.45, -4], tie: [0, -.14, 1.77] },
  newsflyer: { paperclip: [.32, .12, -1.42, 1.25, -1, 11], peg: [0, .13, .1, .85, -4], bow: [0, .14, .1, 1, -4], crane: [0, .18, .1, 1.45, -4], tie: [0, -.14, 1.74] },
  giftwrap: { paperclip: [.45, .16, -1.38, 1.25, -1, 15], peg: [0, .09, .1, .85, -2], bow: [0, .1, .1, 1, -2], crane: [0, .14, .1, 1.45, -2], tie: [0, .04, 1.6, .8, -10] },
  tuneglider: { paperclip: [.45, .16, -1.12, 1.25, 15, 10], peg: [0, .07, -.2, .85, -3], bow: [0, .07, -.2, 1, -3], crane: [0, .12, -.2, 1.45, -3], tie: [0, -.14, 1.3] },
  blueprint: { paperclip: [0, -.02, -1.35, 1.25, -2, 0], peg: [0, .02, .3, .85, -2], bow: [0, .03, .3, 1, -2], crane: [0, .07, .3, 1.45, -2], tie: [0, -.14, 1.7] },
  swallow: { paperclip: [0, .02, -1.25, 1.25, -2, 0], peg: [0, .04, -.3, .85, -2], bow: [0, .04, -.3, 1, -2], crane: [0, .09, -.3, 1.45, -2], tie: [0, -.08, .48] },
  goldfoil: { paperclip: [0, .04, -1.35, 1.25, -1, 0], peg: [0, .06, .3, .85, -4], bow: [0, .06, .3, 1, -4], crane: [0, .11, .3, 1.45, -4], tie: [0, -.14, 1.47] },
};
export const mountOf = (id: string, item: string): Place | undefined => MOUNTS[id]?.[item] ?? MOUNTS[id]?.[SPOT[item] ?? 'top'];
