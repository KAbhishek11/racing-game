// Makes the pictures of the rooms for the house maps: every real, lit game room as a cutaway model, seen from the same angle, and a dark blurred twin for while it is shut.
// Needs `npx vite --port 5188 --strictPort` running. Uses a hidden, muted browser of its own.
//   node tools/mapart.mjs [all | dining,living,...]              writes public/map/*.webp and src/ui/mapart.ts (the other rooms keep their numbers)
//   node tools/mapart.mjs <rooms> <folder> [corners]             only tries: pictures on a loud colour and a sheet go to the folder; corners = seen from all four sides
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * unit: real centimetres in one unit of the room (rooms for planes are built at half size). x, y, z: inner faces of the walls, floor and ceiling. yaw: corner looked in from.
 * lid: how far below the ceiling the walls are cut (real cm). zone, lidzone: loose parts standing this close to a wall or ceiling that is cut away go with it (real cm).
 * drop: loose parts lying wholly inside such a box [x0, x1, y0, y1, z0, z1] are left out. keep: the same, but wins. shell: how the model is finished. lawn: ground round the house. lit: boxes that get at least so much light, for floor that was baked black under things left out here. at: middle of the open space.
 */
const ROOMS = {
  dining: { house: 0, unit: 1, x: [-230, 230], y: [-92, 138], z: [-180, 180], yaw: 225 },
  living: { house: 0, unit: 2, x: [-130, 130], y: [0, 108], z: [-96, 96], yaw: 315, drop: [[-60, 60, -1, 60, 60, 97], [56, 90, -1, 26, 76, 97]], lit: [[-62, 62, -1, 1, 60, 97, .9], [60, 92, -1, 1, 74, 97, .9]] },
  bedroom: { house: 0, unit: 2, x: [-140, 140], y: [0, 117], z: [-110, 110], yaw: 315, drop: [[-141, -90, 20, 118, -8, 48]] },
  kitchen: { house: 0, unit: 1, x: [-262, 206], y: [-92, 152], z: [-160, 217], yaw: 315, drop: [[-262, 150, -93, 152, 140, 246]], lit: [[-262, 206, -93, -91, 140, 246, .78]] },
  sewing: { house: 1, unit: 1, x: [-170, 236], y: [-76, 158], z: [-156, 196], yaw: 45, drop: [[140, 237, -77, 130, -145, 130]], lit: [[165, 237, -77, -75, -130, 130, .4]] },
  attic: { house: 1, unit: 2, x: [-195, 195], y: [0, 130], z: [-90, 90], yaw: 315, shell: 'attic', knee: 24, lidzone: 0, lid: 0, under: '#8a5226', lit: [[-196, 196, -2, 2, 70, 92, .55], [-196, -184, -2, 25, -92, -70, .4]], beams: [-135, -80, -25, 30, 85, 140].map(x => [x - 2.5, x + 2.5, 56, 61]) },
  stairs: { house: 1, unit: 2, x: [-130, 130], y: [0, 172], z: [-100, 100], yaw: 315, lid: 18 },
  garden: { house: 1, unit: 2, x: [-138, 138], y: [0, 106], z: [-110, 110], yaw: 45, shell: 'garden', lawn: 28, zone: 10, lid: 2, lidzone: 0, sky: '#cfeee6', drop: [[-130, 139, 94, 120, -111, 111], [-139, 139, 97, 120, -100, 111]], grass: '#8fc23a' },
  pool: { house: 2, unit: 1, x: [-245, 245], y: [-80, 160], z: [-190, 190], yaw: 135 },
  balcony: { house: 2, unit: 2, x: [-186, 190], y: [0, 148], z: [-133.5, 137], yaw: 45, shell: 'terrace', zone: 0, lid: 0, lidzone: 0, up: [36, -35], at: [70, 0, 30] },
  games: { house: 2, unit: 2, x: [-150, 150], y: [0, 104], z: [-95, 95], yaw: 45, cut: 3.5, drop: [[98, 138, 37, 82, 78, 97], [-127, 127, 88, 97, -20, 12]] },
  final: { house: 2, unit: 2, x: [-200, 200], y: [0, 140], z: [-135, 135], yaw: 225, lid: 20, lidzone: 54, drop: [[-202, -160, -1, 141, -110, 105], [-60, 60, 88, 141, -12, 12]], lit: [[-201, -160, -1, 1, -110, 105, .62]] },
};
const WIDE = 900, EDGE = 5, WALL = 14, wide = r => (r.x[1] - r.x[0] + r.z[1] - r.z[0] + 2 * WALL / r.unit + 2 * (r.lawn ?? 0)) * r.unit * Math.SQRT1_2;
for (const r of Object.values(ROOMS)) r.scale = (WIDE - 2 * EDGE - 4) / Math.max(...Object.values(ROOMS).filter(o => o.house === r.house).map(wide)); // picture points per real centimetre, one for each house

/** Runs in the page. */
async function picture(c) {
  const { THREE: T, renderer, race } = __game, R = race.room, SS = 2.5, V = (x, y, z) => new T.Vector3(x, y, z), th = c.wall / c.unit;
  const shell = c.shell ?? 'room', a = c.yaw * Math.PI / 180, nx = Math.sign(Math.sin(a)), nz = Math.sign(Math.cos(a)), [y0, y1] = c.y, top = y1 - (c.lid ?? 9) / c.unit;
  const far = { x: nx > 0 ? c.x[0] : c.x[1], z: nz > 0 ? c.z[0] : c.z[1] }, near = { x: nx > 0 ? c.x[1] : c.x[0], z: nz > 0 ? c.z[1] : c.z[0] }, cut = c.cut ?? 3 / c.unit;

  // Loose parts: triangles that share corners. Those standing against the walls and ceiling that are cut away go with them.
  R.tick(0, 0); const meshes = []; R.group.updateMatrixWorld(true); R.group.traverse(o => { if (o.isMesh) meshes.push(o); });
  const zone = (c.zone ?? 26) / c.unit, inBox = (b, q) => b[0] >= q[0] && b[1] <= q[1] && b[2] >= q[2] && b[3] <= q[3] && b[4] >= q[4] && b[5] <= q[5];
  const gone = b => (c.under && b[3] < y0 + .6 && b[1] - b[0] > 350) || !c.keep?.some(q => inBox(b, q)) && !(shell === 'garden' && b[3] < 16) && ((nx > 0 ? b[0] > near.x - zone : b[1] < near.x + zone) || (nz > 0 ? b[4] > near.z - zone : b[5] < near.z + zone) || b[2] > y1 - (c.lidzone ?? 16) / c.unit + (c.lidzone === 0 ? 1e6 : 0) || (b[3] > y0 + .6 && !!c.drop?.some(q => inBox(b, q))));
  for (const m of meshes) {
    if (m.material.name === 'sky') { m.visible = false; continue; }
    const g = m.geometry, p = g.attributes.position;
    if (!m.userData.parts) {
      const full = g.index ? g.index.array.slice() : Uint32Array.from({ length: p.count }, (_, i) => i), up = new Int32Array(p.count), seen = new Map(), v = V(), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, w = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); v.toArray(w, i * 3); const k = `${Math.round(v.x * 50)},${Math.round(v.y * 50)},${Math.round(v.z * 50)}`; up[i] = seen.get(k) ?? (seen.set(k, i), i); }
      for (let i = 0; i < full.length; i += 3) { const q = root(full[i]); up[root(full[i + 1])] = q; up[root(full[i + 2])] = q; }
      const boxes = new Map(); for (let i = 0; i < p.count; i++) { const q = root(i); let b = boxes.get(q); if (!b) boxes.set(q, b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]); for (let k = 0; k < 3; k++) { b[k * 2] = Math.min(b[k * 2], w[i * 3 + k]); b[k * 2 + 1] = Math.max(b[k * 2 + 1], w[i * 3 + k]); } }
      m.userData.parts = { full, of: Array.from({ length: full.length / 3 }, (_, i) => boxes.get(root(full[i * 3]))) };
    }
    const { full, of } = m.userData.parts, out = []; of.forEach((b, i) => { if (!gone(b)) out.push(full[i * 3], full[i * 3 + 1], full[i * 3 + 2]); }); g.setIndex(new T.BufferAttribute(Uint32Array.from(out), 1)); m.visible = out.length > 0; m.frustumCulled = false;
  }

  // Sides nobody sees in the race were baked black. Here they get a little light, so they read as wood and cloth in the shade.
  const lawn = c.lawn ?? 0, open = shell !== 'room' && shell !== 'attic', nX = near.x + nx * (open ? lawn : -cut), nZ = near.z + nz * (open ? lawn : -cut), ox = far.x - nx * th, oz = far.z - nz * th, slope = (y1 - (c.knee ?? 0)) / c.z[1], slack = 9;
  const side = (axis, sign, v) => new T.Plane(axis === 'x' ? V(-sign, 0, 0) : axis === 'y' ? V(0, -sign, 0) : V(0, 0, -sign), sign * v); // keeps what lies before v, going in the direction of sign
  const planes = [side('x', nx, nX), side('z', nz, nZ), side('y', 1, top), side('x', -nx, ox - nx), side('z', -nz, shell === 'terrace' ? far.z : oz - nz)];
  if (shell === 'terrace') planes.push(side('y', -1, -3)); if (shell === 'attic') planes.push(new T.Plane(V(0, -1, -slope * nz).divideScalar(Math.hypot(1, slope)), (y1 - slack) / Math.hypot(1, slope)));
  renderer.localClippingEnabled = true;
  for (const m of new Set(meshes.map(o => o.material))) {
    m.clippingPlanes = planes; if (m.isShaderMaterial) { m.clipping = false; }
    if (m.lightMap && !m.userData.lifted) { m.userData.lifted = true; const was = m.onBeforeCompile, key = m.customProgramCacheKey();
      m.onBeforeCompile = (s, r) => { was(s, r); s.fragmentShader = s.fragmentShader.replace('irradiance += bakedE;', `{ vec3 up = (viewMatrix * vec4(0., 1., 0., 0.)).xyz; float fill = uLevel * ${(c.fill ?? .4).toFixed(3)} * (.72 + .28 * dot(nonPerturbedNormal, up)), e = dot(bakedE, vec3(.333)); bakedE += vec3(1.02, .96, 1.06) * fill * exp(-e / max(fill, 1e-5)); ${(c.lit ?? []).length ? 'vec3 at = (inverse(viewMatrix) * vec4(-vViewPosition, 1.)).xyz;' : ''} ${(c.lit ?? []).map(q => `if (all(greaterThan(at, vec3(${[q[0], q[2], q[4]].map(k => k.toFixed(2))}))) && all(lessThan(at, vec3(${[q[1], q[3], q[5]].map(k => k.toFixed(2))})))) bakedE = max(bakedE, vec3(1.08, .98, .84) * uLevel * ${q[6].toFixed(3)});`).join(' ')} } irradiance += bakedE;`); };
      m.customProgramCacheKey = () => key + 'lifted'; m.needsUpdate = true; }
  }

  // The model's own parts: a dark slab, a low kerb where the near walls stood, cut edges of the far walls, and daylight behind their windows.
  const s = new T.Scene(), flat = (geo, color) => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color, toneMapped: false, side: T.DoubleSide })); s.add(m); return m; };
  const block = (x0, x1, ya, yb, z0, z1, col) => { if (x0 > x1) [x0, x1] = [x1, x0]; if (z0 > z1) [z0, z1] = [z1, z0]; const X = nx > 0 ? x1 : x0, Z = nz > 0 ? z1 : z0, q = (p, k) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); flat(g, k); };
    q([[x0, yb, z0], [x1, yb, z0], [x1, yb, z1], [x0, yb, z1]], col[0]); q([[X, ya, z0], [X, yb, z0], [X, yb, z1], [X, ya, z1]], col[1]); q([[x0, ya, Z], [x0, yb, Z], [x1, yb, Z], [x1, ya, Z]], col[2]); };
  const face = (col, ...p) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3)); g.setIndex(p.slice(2).flatMap((_, i) => [0, i + 1, i + 2])); flat(g, col); };
  const CUT = ['#fff3dc', '#e3cfae', '#cbb395'], SLAB = [c.under ?? '#2e1c12', '#7a5a41', '#553c2a'], kerb = 5 / c.unit, deep = 26 / c.unit, sky = c.sky ?? '#cfeaf2', ex = nX + nx * th, ez = nZ + nz * th, base = open ? y0 - (shell === 'garden' ? 5 : 2) : y0;
  block(ox, ex, base - deep, base - .4, oz, ez, SLAB); // slab, and the kerb round it
  if (open) { block(nX, ex, base - .4, base + kerb * .5, oz, ez, CUT); block(ox, ex, base - .4, base + kerb * .5, nZ, ez, CUT); } else { block(nX, ex, y0 - .4, y0 + kerb, oz, ez, CUT); block(ox, ex, y0 - .4, y0 + kerb, nZ, ez, CUT); }
  if (shell === 'room' || shell === 'garden') {
    const wx = shell === 'garden' ? near.x : ex, wz = shell === 'garden' ? near.z : ez, foot = shell === 'garden' ? base : y0;
    face(CUT[0], [ox, top, oz], [far.x, top, oz], [far.x, top, wz], [ox, top, wz]); face(CUT[0], [ox, top, oz], [ox, top, far.z], [wx, top, far.z], [wx, top, oz]); // tops
    face(CUT[2], [ox, foot, wz], [far.x, foot, wz], [far.x, top, wz], [ox, top, wz]); face(CUT[1], [wx, foot, oz], [wx, foot, far.z], [wx, top, far.z], [wx, top, oz]); // ends
    if (shell === 'room') { face(CUT[1], [far.x, y0, nZ], [far.x, top, nZ], [far.x, top, ez], [far.x, y0, ez]); face(CUT[2], [nX, y0, far.z], [nX, top, far.z], [ex, top, far.z], [ex, y0, far.z]); }
    else { const f = ['#8f8674', '#a89a84', '#857867']; block(far.x, near.x, base, y0 - .3, far.z, near.z, f); }
    const bx = ox - nx * 1.5, bz = oz - nz * 1.5, up = top - 2; face(sky, [bx, foot, bz], [bx, up, bz], [bx, up, wz], [bx, foot, wz]); face(sky, [bx, foot, bz], [bx, up, bz], [wx, up, bz], [wx, foot, bz]); // a little behind the panes
  }
  if (c.grass) { const g = [[ox, base + .3, oz], [nX, base + .3, oz], [nX, base + .3, nZ], [ox, base + .3, nZ]]; face(c.grass, ...g); Object.assign(s.children.at(-1).material, { transparent: true, opacity: .5 }); }
  if (shell === 'terrace') { // cut edge of the house wall and of the upper terrace
    face('#a06a45', [ox + .2, base, far.z], [ox + .2, top, far.z], [ox + .2, top, nZ], [ox + .2, base, nZ]); const [up, edge] = c.up, cream = ['#fff3dc', '#efdfc4', '#dcc8a8'];
    face(CUT[0], [ox, top, far.z], [far.x, top, far.z], [far.x, top, nZ], [ox, top, nZ]); face(CUT[2], [ox, base, nZ], [far.x, base, nZ], [far.x, top, nZ], [ox, top, nZ]); face(cream[2], [far.x, base, nZ - .5], [far.x, up - .5, nZ - .5], [edge, up - .5, nZ - .5], [edge, base, nZ - .5]);
  }
  let peak = V(far.x, top, far.z);
  if (shell === 'attic') { // the far half of the roof stays, cut open along the ridge
    const k = c.knee, C = [-nz * slack / 2 / slope, y1 - slack / 2], l = Math.hypot(1, slope), D = [C[0] - nz * th / l, C[1] + th * slope / l], B = [far.z, k], E = [oz, k + th * .35], N = [nz * Math.abs(near.z), k - slack]; peak = V(far.x, C[1], C[0]);
    const p = (x, q) => [x, q[1], q[0]];
    face(CUT[0], p(ox, C), p(ex, C), p(ex, D), p(ox, D)); face(CUT[1], p(ex, C), p(ex, B), p(ex, E), p(ex, D)); face(CUT[1], [ex, y0, far.z], p(ex, B), p(ex, E), [ex, y0, oz]); // roof and low wall
    face(CUT[2], p(nX, C), p(ex, C), p(ex, B), p(nX, B)); face(CUT[2], p(nX, B), p(ex, B), [ex, y0, far.z], [nX, y0, far.z]);
    face(CUT[0], p(far.x, N), p(far.x, C), p(ox, C), p(ox, N)); face(CUT[2], p(far.x, N), p(ox, N), [ox, y0, N[0]], [far.x, y0, N[0]]); face(sky, p(ox, N), p(ox, C), p(ox, B), [ox, y0, far.z], [ox, y0, N[0]]); face(CUT[0], p(far.x, N), p(ox, N), [ox, N[1], ez], [far.x, N[1], ez]); face(CUT[2], [ox, y0, ez], [far.x, y0, ez], [far.x, N[1], ez], [ox, N[1], ez]); face(CUT[1], [far.x, y0, nZ], [far.x, y0, ez], [far.x, N[1], ez], [far.x, N[1], nZ]);
    const cutAt = y => nz * (y1 - slack - y) / slope - nz * .1; for (const [a0, a1, b0, b1] of c.beams) face('#d9a066', [a0, b0, cutAt(b0)], [a1, b0, cutAt(b0)], [a1, b1, cutAt(b1)], [a0, b1, cutAt(b1)]); // sawn ends of the tie beams
    face('#6b4a34', p(ox, D), p(ex, D), p(ex, E), p(ox, E)); face('#5c4a3a', [ox, y0, far.z - nz], [ex, y0, far.z - nz], [ex, k, far.z - nz], [ox, k, far.z - nz]);
  }

  s.environment = R.env; const sun = new T.DirectionalLight(R.sunColor, .58); sun.position.copy(R.sun).multiplyScalar(500); s.add(sun, R.group); s.updateMatrixWorld(true);
  const px = c.scale * c.unit * SS, mid = V((c.x[0] + c.x[1]) / 2, (y0 + top) / 2, (c.z[0] + c.z[1]) / 2), W = 2 * Math.ceil(c.frame[0] * SS / 2), H = 2 * Math.ceil(c.frame[1] * SS / 2);
  const cam = new T.OrthographicCamera(-W / 2 / px, W / 2 / px, H / 2 / px, -H / 2 / px, 1, 8000); cam.position.copy(mid).addScaledVector(V(Math.sin(a), c.pitch, Math.cos(a)).normalize(), 3000); cam.lookAt(mid); cam.updateMatrixWorld(true);
  const canvas = (w, h) => { const e = document.createElement('canvas'); e.width = w; e.height = h; return [e, e.getContext('2d', { willReadFrequently: true })]; };
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.setRenderTarget(null); renderer.setClearColor(0, 0);
  const [big, b] = canvas(W, H), [probe, pb] = canvas(200, Math.round(200 * H / W)); let light = c.light ?? 1.3;
  for (let i = 0; i < (c.light ? 1 : 3); i++) { // exposes until every room is about equally bright
    renderer.toneMappingExposure = R.exposure * light; renderer.render(s, cam); pb.clearRect(0, 0, 200, probe.height); pb.drawImage(renderer.domElement, 0, 0, 200, probe.height); const q = pb.getImageData(0, 0, 200, probe.height).data; let sum = 0, n = 0;
    for (let k = 0; k < q.length; k += 4) if (q[k + 3] > 200) { sum += q[k] * .3 + q[k + 1] * .59 + q[k + 2] * .11; n++; } if (i < 2 && !c.light) light = Math.max(1, Math.min(2.6, light * Math.pow((c.aim ?? .46) * 255 * n / sum, 1.3)));
  }
  b.drawImage(renderer.domElement, 0, 0); s.remove(R.group);
  const im = b.getImageData(0, 0, W, H), d = im.data; let l = W, r = 0, t = H, u = 0; const sat = c.sat ?? 1.1; const lift = c.lift ?? .86;
  for (let i = 0, k = 0; i < d.length; i += 4, k++) { if (d[i + 3] < 8) continue; const x = k % W, y = k / W | 0; if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > u) u = y;
    const Y = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255, g = Math.pow(Math.max(Y, .001), lift) / Math.max(Y, .001) * 255; for (let j = 0; j < 3; j++) d[i + j] = Math.max(0, Math.min(255, (Y + (d[i + j] / 255 - Y) * sat) * g)); }
  b.putImageData(im, 0, 0);
  const pad = Math.ceil((c.edge + 2) * SS), w = Math.round((r - l + 2 * pad) / SS), h = Math.round((u - t + 2 * pad) / SS);
  const [crop, cx] = canvas(Math.round(w * SS), Math.round(h * SS)); cx.drawImage(big, pad - l, pad - t);
  const small = (of, w2) => { const [e, x] = canvas(w2, Math.round(h * w2 / w)); x.imageSmoothingQuality = 'high'; x.drawImage(of, 0, 0, e.width, e.height); return [e, x]; };
  const [clear] = small(crop, w);

  // Shut: the same room with its light off, seen as through frosted glass, but with the very same outline.
  const n = 300, q = n / w, [shut, sx] = canvas(n, Math.round(h * q)), [small1] = small(crop, n); for (let i = 0; i < 4; i++) { sx.filter = `blur(${[34, 22, 14, 10][i] * q}px)`; sx.drawImage(small1, 0, 0); } sx.filter = 'none';
  const di = sx.getImageData(0, 0, n, shut.height), e = di.data; for (let i = 0; i < e.length; i += 4) { const Y = e[i] * .3 + e[i + 1] * .59 + e[i + 2] * .11; for (let j = 0; j < 3; j++) e[i + j] = (Y + (e[i + j] - Y) * 1.05) * [.56, .6, .7][j]; e[i + 3] = 255; }
  sx.putImageData(di, 0, 0); sx.globalCompositeOperation = 'destination-in'; sx.drawImage(small1, 0, 0);

  const at = (x, y, z) => { const v = V(x, y, z).project(cam); return [((v.x + 1) * W / 2 - l + pad) / SS / w, ((1 - v.y) * H / 2 - t + pad) / SS / h].map(k => Math.round(k * 1000) / 1000); };
  const web = (e, q) => new Promise(y => e.toBlob(async k => { const f = new FileReader(); f.onload = () => y(f.result); f.readAsDataURL(k); }, 'image/webp', q));
  const floor = [[far.x, far.z], [nX, far.z], [nX, nZ], [far.x, nZ]]; if (nx * nz < 0) floor.splice(1, 3, floor[3], floor[2], floor[1]); // clockwise on the picture
  return { open: await web(clear, .82), shut: await web(shut, .8), art: { w, h, floor: floor.map(p => at(p[0], y0, p[1])), at: at(...(c.at ?? [mid.x, y0, mid.z])), top: at(peak.x, peak.y, peak.z) } };
}

const [which = 'all', folder, corners] = process.argv.slice(2), ids = which === 'all' ? Object.keys(ROOMS) : which.split(','), root = join(dirname(fileURLToPath(import.meta.url)), '..'), base = process.env.BASE ?? 'http://localhost:5188/';
const work = mkdtempSync(join(tmpdir(), 'mapart-')), dir = folder ?? join(root, 'public/map'); mkdirSync(dir, { recursive: true });
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--mute-audio', '--disable-breakpad', '--disable-crash-reporter', `--crash-dumps-dir=${join(work, 'crash')}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--remote-debugging-pipe', `--user-data-dir=${join(work, 'profile')}`, '--window-size=640,480', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
let said = ''; chrome.stderr.on('data', d => { said += d; });
const end = code => { chrome.kill(); setTimeout(() => { try { rmSync(work, { recursive: true, force: true }); } catch {} process.exit(code); }, 800); };
chrome.on('exit', c => { if (c) { console.error('Chrome stopped:', said.slice(-1500)); end(1); } });
setTimeout(() => { console.error('Out of time'); end(1); }, 300000).unref();
let id = 0, buf = Buffer.alloc(0); const wait = new Map(), errors = [];
chrome.stdio[4].on('data', d => { buf = Buffer.concat([buf, d]); let i; while ((i = buf.indexOf(0)) >= 0) { const m = JSON.parse(buf.subarray(0, i)); buf = buf.subarray(i + 1); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.yes(m.result); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 900)); } });
const send = (method, params = {}, sessionId) => new Promise((yes, no) => { wait.set(++id, { yes, no }); chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
const nap = ms => new Promise(r => setTimeout(r, ms));
const page = async url => { const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId: s } = await send('Target.attachToTarget', { targetId, flatten: true }); await send('Runtime.enable', {}, s); await send('Page.enable', {}, s); await send('Emulation.setDeviceMetricsOverride', { width: 640, height: 480, deviceScaleFactor: 1, mobile: false }, s); if (url) await send('Page.navigate', { url }, s);
  return { js: async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; }, close: () => send('Target.closeTarget', { targetId }) }; };
const save = (name, data) => { const b = Buffer.from(data.split(',')[1], 'base64'); writeFileSync(join(dir, name), b); return b.length; };
/** Lays pictures out on a loud colour. */
const sheet = (list, cols, scale) => `(async () => { const L = ${JSON.stringify(list)}, I = await Promise.all(L.map(async u => { const i = new Image(); i.src = u; await i.decode(); return i; })), k = ${scale}, w = Math.max(...I.map(i => i.width)) * k + 30, h = Math.max(...I.map(i => i.height)) * k + 30, c = document.createElement('canvas'); c.width = w * ${cols}; c.height = h * Math.ceil(I.length / ${cols}); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#ff2f8e'; x.fillRect(0, 0, c.width, c.height); I.forEach((i, n) => x.drawImage(i, (n % ${cols}) * w + (w - i.width * k) / 2, Math.floor(n / ${cols}) * h + (h - i.height * k) / 2, i.width * k, i.height * k)); return c.toDataURL('image/jpeg', .9); })()`;

try {
  const file = join(root, 'src/ui/mapart.ts'), arts = {}, opens = [], shuts = []; let bytes = 0;
  if (existsSync(file)) for (const m of readFileSync(file, 'utf8').matchAll(/^ {2}(\w+): (\{ w: .*\}),$/gm)) arts[m[1]] = m[2];
  for (const id of ids) for (let go = 0; ; go++) {
    const p = await page(`${base}?mute&race=${id}&auto&all&q=2`), t0 = Date.now(), made = [];
    try {
      while (!await p.js('!!(window.__game && __game.race)').catch(() => false)) { if (Date.now() - t0 > 30000) throw new Error('never started'); await nap(100); } await nap(200);
      for (const yaw of corners ? [45, 135, 225, 315] : [ROOMS[id].yaw]) made.push([yaw, await p.js(`(${picture})(${JSON.stringify({ ...ROOMS[id], yaw, edge: EDGE, wall: WALL, pitch: .8, frame: [1100, 1100] })})`)]);
    } catch (e) { await p.close(); if (go > 3) throw new Error(id + ': ' + e.message); await nap(1500); continue; } // a file saved by somebody reloads the page
    for (const [yaw, r] of made) {
      opens.push(r.open); shuts.push(r.shut); if (folder && !corners) save(id + '_big.jpg', await p.js(sheet([r.open], 1, 1)));
      if (!folder) { const n = save(id + '.webp', r.open), m = save(id + '_shut.webp', r.shut), j = v => JSON.stringify(v).replace(/,/g, ', '); bytes += n + m; arts[id] = `{ w: ${r.art.w}, h: ${r.art.h}, floor: ${j(r.art.floor)}, at: ${j(r.art.at)}, top: ${j(r.art.top)} }`; console.log(id, r.art.w + 'x' + r.art.h, Math.round(n / 1024) + ' KB', Math.round(m / 1024) + ' KB'); }
      else console.log(id, yaw, r.art.w + 'x' + r.art.h, Math.round(r.open.length * .75 / 1024) + ' KB');
    }
    await p.close(); break;
  }
  const p = await page(); if (folder) { save(`sheet${corners ? '_' + ids.join('_') : ''}.jpg`, await p.js(sheet(opens, corners ? 2 : Math.min(4, opens.length), corners ? .9 : .5))); if (!corners) save('shut.jpg', await p.js(sheet(shuts, 4, 1))); }
  else { console.log('together', Math.round(bytes / 1024), 'KB'); writeFileSync(file, `// Written by tools/mapart.mjs together with public/map/*.webp. Do not edit by hand.
export interface RoomArt { w: number; h: number; /** Shape of the floor in the picture, as fractions of its width and height, clockwise from the far corner. */ floor: [number, number][]; /** Middle of the open space, where the badge or vehicle marker goes. */ at: [number, number]; /** Highest point of the walls. */ top: [number, number] }
/** Rooms of one house share one scale and one viewing angle, so their pictures fit next to each other at the same zoom. */
export const ROOM_ART: Record<string, RoomArt> = {
${Object.keys(ROOMS).filter(i => arts[i]).map(i => `  ${i}: ${arts[i]},`).join('\n')}
};
/** The shut picture is smaller and blurred, but has the same frame and outline as the open one. */
export const roomPicture = (id: string, shut = false) => \`\${import.meta.env.BASE_URL}map/\${id}\${shut ? '_shut' : ''}.webp\`;
`); }
  if (errors.length) console.log('Page errors:', [...new Set(errors)].slice(0, 5).join('\n')); end(0);
} catch (e) { console.error(e.message, errors.slice(0, 5).join('\n'), said.slice(-400)); end(1); }
