/** Radius of the hump at the top of a ramp and of the hollow at its foot. Over the hump gravity alone holds a car down up to about 39 per second, a little over the usual speed. */
const CREST = 48, SAG = 26;
/** Heights for a stretch of road that goes from y0 to y1 as gently as its length allows: x, z in, course points out. The first and last point are the level ends. */
export function ramp(y0: number, y1: number, way: [number, number][]): [number, number, number][] {
  const s = [0]; for (let i = 1; i < way.length; i++) s.push(s[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
  const l = s[s.length - 1], h = Math.abs(y1 - y0), up = y1 > y0, both = CREST + SAG, slope = (l - Math.sqrt(Math.max(0, l * l - 2 * both * h))) / both, low = Math.min(y0, y1);
  /** Height at a distance u from the foot. */
  const at = (u: number) => u < SAG * slope ? u * u / 2 / SAG : u > l - CREST * slope ? h - (l - u) ** 2 / 2 / CREST : SAG * slope * slope / 2 + (u - SAG * slope) * slope;
  return way.map(([x, z], i) => [x, low + at(up ? s[i] : l - s[i]), z]);
}
