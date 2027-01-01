import type { HomeNap } from './types';
/** Where she sleeps in the picture behind the first page and the garage, by shot in src/hero.ts (race id, or <id>_air). No entry: she is not there.
 *  `view` turns the lens where the shot as it was had no place clear of the logo, the panels and the vehicle. `focus` is only as far as she needs to read as a cat: she stays softer than the vehicle.
 *  An upright page has just one free strip, between the logo and the vehicle, so there the lens is turned in every race. */
export const HOME: Record<string, HomeNap> = {
  /* Family home */
  dining: { /* the sill of the bright window, beside the curtain */ at: [236, -12, -78], ry: -43, size: 34, view: { az: -42, el: 14, focus: 420 }, tall: { at: [236, -12, -84.3], view: { az: -41, el: 9.6, focus: 420 } } },
  living: { /* the coffee table, by the vase */ at: [27, 20.5, -15], ry: 225, size: 20, view: { az: 42.5, el: .5 }, tall: { view: { az: 44, el: 15 } } },
  bedroom: { /* the window sill, over the radiator */ at: [-138, 27, -4], ry: 105, size: 18, view: { el: .8 }, tall: { view: { az: 30, el: 16.3 } } },
  kitchen: { /* the end of the worktop, among the jars */ at: [177, 0, -122], ry: 6, size: 34, view: { az: -32, el: 10, focus: 400 }, tall: { view: { az: -32.5, el: 3, focus: 400 } } },
  garage: { /* on top of the old tyres */ at: [-156, 48, 40], ry: 150, size: 34, light: 1.35, view: { az: -34, el: 2.5, focus: 800 }, tall: { view: { az: -45.5, el: 2.5, focus: 800 } } },
  /* Grandma's house */
  sewing: { /* the back of the armchair */ at: [-140, 19.2, 165], ry: 133, size: 34, view: { az: -40, el: 4, focus: 480 }, tall: { view: { az: -39.5, el: -1.9, focus: 480 } } },
  attic: { /* the old suitcase, under the warm roof */ at: [-31, 19.9, -75], ry: 35, size: 23, view: { az: 44.3, el: 2.4, focus: 315 }, tall: { view: { az: 48, el: 17.2, focus: 315 } } },
  stairs: { /* a carpeted tread */ at: [78, 40.3, -37], ry: -75, size: 17, view: { az: -15, el: 0 }, tall: { /* a little further along it and from a low lens, or she is behind the logo */ at: [80, 40.3, -44], view: { az: -15, el: -6 } } },
  tower: { /* the warm boards under the clock face */ at: [70, 134, -7], ry: -100, size: 13, view: { az: 53.4, el: 18.6, focus: 400 }, tall: { at: [77, 134, -5], size: 12, view: { az: 32.4, el: 31, focus: 400 } } },
  garden: { /* the tiles in the sun */ at: [113, 0, -70], ry: -30, size: 15, view: { az: -57, el: 16.4, focus: 320 }, tall: { /* the floor is under the buttons: the brick ledge by the palm */ at: [135.5, 13, -101.5], ry: -21, view: { az: -74.9, el: 18, focus: 440 } } },
  /* Beach house */
  pool: { /* the bar, between the fruit and the radio: further left the blue ball rolls in front of her */ at: [202, 8, 2], ry: -70, size: 38, light: 1.35, view: { az: 73, el: 6.7, focus: 340 }, tall: { size: 27, light: 1.7, view: { az: 80.5, el: 0, focus: 420 } } },
  balcony: { /* the sun lounger, by the book */ at: [128, 15, 41], ry: -35, size: 13, view: { az: -41, el: .6, focus: 305 }, tall: { view: { az: -47.7, el: 15.6, focus: 305 } } },
  games: { /* on top of the arcade cabinet, where it is warm */ at: [-76, 69.8, -66], ry: 30, size: 18, tall: { ry: 50, view: { az: 78.5, el: 12 } } },
  final: { /* the kitchen worktop, by the tiles */ at: [-187, 46, 12], ry: 90, size: 22, view: { az: 17.5, el: 8, focus: 250 }, tall: { view: { az: 14.8, el: 2.8, focus: 270 } } },
  /* Ice cream van */
  counter: { /* on the carton between the tubs, a size too small for her */ at: [53.4, 10, -46], ry: 25, size: 24, view: { az: 32, el: 0, focus: 300 }, tall: { view: { az: 26, el: 2, focus: 300 } } },
  freezer: { /* a flat carton on the counter in the evening sun, beyond the cold */ at: [62, 5.3, -29.6], ry: -35, size: 27, view: { az: 30, el: 8.5, focus: 900 }, tall: { /* from over the crest, or the rail stands before the lens */ view: { az: 31, el: 7, focus: 900 } } },
  cab: { /* the carton of cones on the passenger seat, as in the race */ at: [-42.5, -5, -158], ry: -150, size: 24, view: { az: -44, el: 5, focus: 300 }, tall: { view: { az: -54, el: 8, focus: 300 } } },
  /* Over the roofs */
  rooftops: { /* on Grandma's chimney, by the warm pots */ at: [47.5, 334, -108.5], ry: 30, size: 22, view: { az: 26.5, el: -9, focus: 420 }, tall: { size: 18, view: { az: 22.5, el: -12.5, focus: 420 } } },
  airmail: { /* on the clean linen in the washing basket */ at: [-455, 9.2, -2], ry: 75, size: 19, view: { az: 23, el: 1.5 }, tall: { view: { az: 20, el: 4 } } },
  lighthouse: { /* the gallery, under the lit lamp */ at: [1340, 293, -216.5], ry: 30, size: 18, view: { az: 15.5, el: 8, focus: 420 }, tall: { view: { az: 3.5, el: 11, focus: 420 } } },
};
