/** A picture of a place with things in it to choose: the street with its houses, or a house with its rooms. */
export type Pt = [x: number, y: number];
/** `area`: the outline of one house or room, clockwise; `edge`: its tight silhouette for the selection line, where `area` is a loose zone; `label`: where its name plate is centred. All in hundredths of the picture's width and height. */
export interface Spot { area: Pt[]; edge?: Pt[]; label: Pt }
export interface View { w: number; h: number; spots: Spot[] }
/** `wide` goes with public/map/<id>.webp and <id>_off.webp, `tall` with <id>_tall.webp and <id>_tall_off.webp. The "off" picture is the same view with every light out, already softened; it shows through where something is locked. */
export interface Place { id: string; wide: View; tall: View }
