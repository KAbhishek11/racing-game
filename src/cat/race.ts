import type { Nap } from './types';
/** Where she sleeps while a race goes on, by race id. Every lap brings her into the driver's view for a moment or two, beside the middle of the picture, with her face that way, and always clear of the course (test/naps.test.ts). No entry: she is not there. */
export const RACE: Record<string, Nap> = {
  dining: { /* the lower shelf, between the stacking rings and the books, over the far bend. It is dim there, hence the light */ at: [-218.5, 21, -40], ry: 90, size: 24, light: 2 },
  living: { /* the green pouf by the sofa */ at: [-73, 10.6, -48], ry: 110, size: 20 },
  bedroom: { /* the beanbag, clear of the way past the bunk */ at: [-61.5, 9.5, 94], ry: 60, size: 21 },
  garage: { /* the folded blanket on the crate, in the sun beyond the paint tins */ at: [-24, 22, -55], ry: 60, size: 28 },
  kitchen: { /* the stool by the start, near her dish */ at: [-14, -31.4, 92], ry: 85, size: 36 },
  sewing: { /* the top of the armchair in the corner */ at: [-128.5, 19.3, 172.5], ry: 143, size: 36 },
  attic: { /* the brass bed, by the pillow */ at: [-176, 16.3, -.5], ry: 90, size: 18 },
  stairs: { /* the cushion under the great window: as long as the seat is deep */ at: [124.1, 59.4, -44], ry: -90, size: 12 },
  tower: { /* the end of the window seat, in the sun */ at: [84, 18, -11], ry: -90, size: 15 },
  garden: { /* the sunny tiles by the brick kerb, clear of the fountain and its jets */ at: [-77, 0, 86], ry: 165, size: 20 },
  pool: { /* the cabinet, between the jug and the lemons */ at: [214, 8, -59], ry: -90, size: 38, light: 1.7 },
  balcony: { /* the towel at the foot of the lounger */ at: [143, 15.5, 40], ry: -130, size: 14 },
  games: { /* the folded blanket on the window seat */ at: [137, 21.9, 8], ry: -65, size: 18 },
  final: { /* the kitchen worktop, between the lemons and the jars: clear of the car leg and the plane leg */ at: [-182, 46, -54], ry: 90, size: 22 },
  counter: { /* the carton in the corner by the freezer, in the last of the sun */ at: [-96, 23, 181], ry: 60, size: 30 },
  freezer: { /* the crate in the corner of the bench, on a towel, where the warm evening light still comes: from down in the cold one looks up at her */ at: [-96, 24.6, 181], ry: 100, size: 27 },
  cab: { /* the carton of cones on the passenger seat, beside the road over it */ at: [-42.5, -5, -158], ry: -150, size: 24 },
  rooftops: { /* on the clipped hedge behind the Family Home */ at: [-694, 37, -160], ry: 110, size: 17 },
  airmail: { /* On a cushion on the roof of Grandma's back kitchen, by the warm flue. */ at: [-15, 88.7, -174], ry: 160, size: 24 },
  lighthouse: { /* the warm skylight on the roof of the Beach House */ at: [790, 287, -96], ry: 90, size: 20 },
};
