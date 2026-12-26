// Written by tools/mapart.mjs together with public/map/*.webp. Do not edit by hand.
export interface RoomArt { w: number; h: number; /** Shape of the floor in the picture, as fractions of its width and height, clockwise from the far corner. */ floor: [number, number][]; /** Middle of the open space, where the badge or vehicle marker goes. */ at: [number, number]; /** Highest point of the walls. */ top: [number, number] }
/** Rooms of one house share one scale and one viewing angle, so their pictures fit next to each other at the same zoom. */
export const ROOM_ART: Record<string, RoomArt> = {
  dining: { w: 767, h: 718, floor: [[0.444, 0.324], [0.957, 0.667], [0.556, 0.935], [0.043, 0.592]], at: [0.5, 0.632], top: [0.444, 0.031] },
  living: { w: 842, h: 750, floor: [[0.57, 0.293], [0.96, 0.566], [0.431, 0.937], [0.041, 0.664]], at: [0.5, 0.617], top: [0.57, 0.03] },
  bedroom: { w: 924, h: 818, floor: [[0.556, 0.289], [0.964, 0.577], [0.444, 0.944], [0.037, 0.656]], at: [0.5, 0.618], top: [0.556, 0.028] },
  kitchen: { w: 788, h: 744, floor: [[0.55, 0.331], [0.959, 0.601], [0.451, 0.938], [0.042, 0.667]], at: [0.501, 0.636], top: [0.55, 0.03] },
  sewing: { w: 629, h: 607, floor: [[0.468, 0.344], [0.954, 0.659], [0.533, 0.931], [0.047, 0.617]], at: [0.5, 0.64], top: [0.468, 0.034] },
  attic: { w: 917, h: 735, floor: [[0.674, 0.212], [0.969, 0.442], [0.327, 0.943], [0.031, 0.713]], at: [0.5, 0.579], top: [0.817, 0.037] },
  stairs: { w: 755, h: 769, floor: [[0.56, 0.382], [0.959, 0.627], [0.44, 0.945], [0.041, 0.701]], at: [0.5, 0.665], top: [0.56, 0.027] },
  garden: { w: 894, h: 770, floor: [[0.453, 0.255], [0.969, 0.629], [0.548, 0.935], [0.032, 0.56]], at: [0.5, 0.56], top: [0.453, 0.027] },
  pool: { w: 612, h: 570, floor: [[0.559, 0.322], [0.958, 0.59], [0.442, 0.936], [0.043, 0.668]], at: [0.501, 0.631], top: [0.559, 0.033] },
  balcony: { w: 888, h: 788, floor: [[0.423, 0.285], [0.972, 0.671], [0.577, 0.949], [0.028, 0.563]], at: [0.558, 0.716], top: [0.423, 0.016] },
  games: { w: 680, h: 588, floor: [[0.396, 0.274], [0.961, 0.682], [0.605, 0.938], [0.041, 0.53]], at: [0.501, 0.611], top: [0.396, 0.032] },
  final: { w: 919, h: 781, floor: [[0.408, 0.262], [0.97, 0.675], [0.592, 0.953], [0.03, 0.54]], at: [0.5, 0.609], top: [0.408, 0.024] },
};
/** The shut picture is smaller and blurred, but has the same frame and outline as the open one. */
export const roomPicture = (id: string, shut = false) => `${import.meta.env.BASE_URL}map/${id}${shut ? '_shut' : ''}.webp`;
