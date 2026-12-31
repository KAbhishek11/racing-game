import * as T from 'three';
import { addArt, cloth, fill, grain, random, type Ctx } from './art';

const jackets = [
  '96352d',
  '234965',
  'c88c2f',
  '365e4a',
  'e5d9bf',
  '783853',
  '302f38',
  'b55e2a',
  '547e93',
  '899457',
  'f0e8cd',
  '533c68',
  'ad7250',
  '226864',
  '383f29',
];
const titles = [
  'The Red Kite',
  'Night Flights',
  'Summer Club',
  'Wild Garden',
  'The Long Way',
  'Moon Parade',
  'MOTORS',
  'Fox Hollow',
  'Rain Atlas',
  'Little Seeds',
  'The Town Clock',
  'Stardust',
  'The Paper Boat',
  'Ocean Birds',
  'Woodland',
  'Fire Engines',
  'Sea of Stars',
  'Honey Hill',
  'Forest Trails',
  'Cloud Studies',
  'The Velvet Box',
  'Deep Space',
  'ORBIT',
  'Wind & Water',
  'Field Notes',
  'Old Maps',
  'Dream Train',
  'The Copper Key',
  'Tide Pools',
  'Evergreen',
];

function print(c: Ctx) {
  const r = random(417);
  titles.forEach((title, i) => {
    c.save();
    c.translate((i % 15) * 64, i < 15 ? 0 : 384);
    c.beginPath();
    c.rect(0, 0, 64, 384);
    c.clip();
    const color = '#' + jackets[i % 15],
      ink = [2, 4, 9, 10].includes(i % 15) ? '#392421' : i % 3 ? '#f5deac' : '#efbe62';
    fill(c, color);
    const band = i % 4 === 1;
    if (band) fill(c, ink, 0, 49, 64, 208);
    for (const y of i % 3 ? [17, 23, 345, 351] : [31, 264, 327, 337]) {
      fill(c, '#180b0944', 0, y + 3, 64, 4);
      fill(c, ink, 0, y, 64, y % 2 ? 2 : 4);
    }
    c.save();
    c.translate(32, 153);
    c.rotate(Math.PI / 2);
    c.fillStyle = band ? color : ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = i % 3 === 0 ? 'bold 26px sans-serif' : i % 3 === 1 ? 'italic bold 30px Georgia' : 'bold 29px Georgia';
    c.fillText(title, 0, 0, 184);
    c.restore();
    c.strokeStyle = ink;
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(32, 295, 15, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = ink;
    c.font = 'bold 20px Georgia';
    c.textAlign = 'center';
    c.fillText(['✦', '❧', '◆', '⚓'][i % 4], 32, 302);
    const shade = c.createLinearGradient(0, 0, 64, 0);
    shade.addColorStop(0, '#170800ad');
    shade.addColorStop(0.11, '#1e0b0022');
    shade.addColorStop(0.31, '#fff9df23');
    shade.addColorStop(0.74, '#ffffff00');
    shade.addColorStop(1, '#1c0900ac');
    c.fillStyle = shade;
    c.fillRect(0, 0, 64, 384);
    for (let j = 0; j < 95; j++) fill(c, '#f8e3b055', r() * 64, (j % 2 ? 384 : 0) + (j % 2 ? -1 : 1) * r() ** 3 * 13, r() * 6, 1);
    c.restore();
  });
  cloth(c, 0.22, 0, 0, 960, 768);
  // Last column is the exposed paper, in warm and cool stocks.
  for (let i = 0; i < 2; i++) {
    fill(c, i ? '#eaddbd' : '#f6edd6', 960, i * 384, 64, 384);
    for (let x = 960; x < 1024; x += 1 + r() * 3) fill(c, '#77513255', x, i * 384, 1, 384);
  }
  // Cloth cover under the reading glasses on the living-room coffee table.
  c.save();
  c.translate(128, 896);
  fill(c, '#9b3929', -128, -128, 256, 256);
  c.strokeStyle = '#edbe77';
  c.lineWidth = 2;
  c.strokeRect(-111, -116, 222, 232);
  c.strokeRect(-107, -112, 214, 224);
  c.fillStyle = '#ffdfa5';
  c.font = 'bold 28px Georgia';
  c.textAlign = 'center';
  c.fillText('The Red Kite', 0, -75, 188);
  c.beginPath();
  c.moveTo(0, -29);
  c.bezierCurveTo(-50, 8, 65, 28, -12, 93);
  c.stroke();
  c.rotate(0.32);
  c.beginPath();
  c.moveTo(0, -56);
  c.lineTo(44, -30);
  c.lineTo(0, 25);
  c.lineTo(-44, -30);
  c.fill();
  c.fillStyle = '#5b2921';
  c.beginPath();
  c.moveTo(0, -56);
  c.lineTo(44, -30);
  c.lineTo(0, 25);
  c.fill();
  c.restore();
  cloth(c, 0.2, 0, 768, 256, 256);
  grain(c, 0.09, 0, 0, 1024, 1024);
}

// Each shelf was exported as part of a larger mesh. Read the rectangular
// front of each binding, retaining its exact tilt and baked lighting.
const shelves: Record<string, (x: number, y: number, z: number) => number> = {
  // Signed outward axis (1 = x, 3 = z).
  dining: (x, y, z) => (x < -205 && y >= 20 && Math.abs(z) < 76 ? 1 : z > 148 && x < -103 && x > -212 ? -3 : 0),
  living: (x, y, z) => {
    if (x < -121 && z > -57 && z < -42 && y > 61) return 1;
    if (z > 87 && x > -16 && x < 6 && y > 69) return -3;
    if (x > -22 && x < -2 && z > -3 && z < 13 && y > 20 && y < 28) return 3;
    return x > 59 && x < 75 && z > -72 && z < 3 && y < 72 ? (x < 67 ? -1 : 1) : 0;
  },
  bedroom: (x, y, z) => (x > 121 && x < 126 && z > -34 && z < 22 && y < 44 ? -1 : 0),
  final: (x, y, z) => (Math.abs(x + 40) < 8 && z > 73 && z < 133 && y > 31 && y < 90 ? (x < -40 ? -1 : 1) : 0),
};
const labels = new Set(['d9c48c', 'e9d59a', 'f4efe2', '2a2622']);
const colors = jackets.map((hex) => new T.Color('#' + hex));

export function bindBooks(id: string, meshes: T.Mesh[], material: (name: string, page: string) => T.Material) {
  const shelf = shelves[id];
  if (!shelf) return;
  const dining = id === 'dining';
  for (const mesh of meshes) {
    const page = mesh.userData.page;
    if (page !== (dining || id === 'final' ? 'room' : 'furn') || (mesh.material as T.Material).name !== (dining ? 'matte' : 'satin')) continue;
    const { position: p, color, uv1 } = mesh.geometry.attributes,
      index = mesh.geometry.index;
    if (!index || !uv1) continue;
    const positions: number[] = [],
      normals: number[] = [],
      light: number[] = [],
      uv: number[] = [],
      indices: number[] = [],
      oldLabels: number[] = [];
    const recent: number[] = [];
    const a = new T.Vector3(),
      b = new T.Vector3(),
      d = new T.Vector3(),
      tint = new T.Color();
    for (let i = 0; i < index.count; i += 3) {
      const v = index.getX(i),
        axis = shelf(p.getX(v), p.getY(v), p.getZ(v));
      if (!axis) continue;
      const flat = axis === 3;
      tint.fromBufferAttribute(color, v);
      if (labels.has(tint.getHexString())) {
        oldLabels.push(i);
        continue;
      }
      // Only the triangle whose short edge runs left to right along the bottom.
      for (let j = 0; j < 3; j++) {
        const l = index.getX(i + j),
          r = index.getX(i + ((j + 1) % 3)),
          t = index.getX(i + ((j + 2) % 3));
        a.fromBufferAttribute(p, l);
        b.fromBufferAttribute(p, r).sub(a);
        const w = b.length();
        const span = flat ? -b.y : axis === 1 ? -b.z : axis === -1 ? b.z : -b.x;
        if (w < 0.55 || w > 4.6 || span < 0.94 * w) continue;
        d.fromBufferAttribute(p, t).sub(a);
        const height = flat ? d.x : d.y;
        if (height < 8.4 || height > 31) continue;
        const right = d.dot(b) > w * w * 0.5;
        if (right) d.sub(b);
        if (Math.abs(d.dot(b)) > 0.02 * w * d.length()) continue;
        const n = new T.Vector3().crossVectors(b, d).normalize();
        if ((Math.abs(axis) === 1 ? n.x : n.z) * Math.sign(axis) < 0.96) continue;
        let tile = 0,
          best = Infinity;
        colors.forEach((c, k) => {
          const e = (c.r - tint.r) ** 2 + (c.g - tint.g) ** 2 + (c.b - tint.b) ** 2;
          if (e < best) {
            best = e;
            tile = k;
          }
        });
        if (best > 0.1) continue;
        let row = Math.abs(Math.round(a.x * 11 + a.z * 17)) % 2;
        if (recent.includes(tile + 15 * row)) row = 1 - row;
        recent.push(tile + 15 * row);
        if (recent.length > 6) recent.shift();
        if (flat && a.y > 25) {
          tile = 0;
          row = 0;
        }
        const origin = new T.Vector2(uv1.getX(l), uv1.getY(l)),
          across = new T.Vector2(uv1.getX(r), uv1.getY(r)).sub(origin);
        const up = new T.Vector2(uv1.getX(t), uv1.getY(t)).sub(origin);
        if (right) up.sub(across);
        const point = (u: number, y: number, depth: number, slope: number, paper = false) => {
          const q = a.clone().addScaledVector(b, u).addScaledVector(d, y).addScaledVector(n, depth);
          const normal = paper
            ? d.clone().normalize()
            : n
                .clone()
                .addScaledVector(b, slope / w)
                .normalize();
          positions.push(...q.toArray());
          normals.push(...normal.toArray());
          // The former raised labels cast baked shadows. Sample the clean cloth between them.
          light.push(
            ...origin
              .clone()
              .addScaledVector(across, u)
              .addScaledVector(up, dining ? Math.min(y, 1) : 0.24 + 0.28 * y)
              .toArray(),
          );
          uv.push(
            ((paper ? 15 : tile) * 64 + 1 + (flat ? 1 - u : u) * 62) / 1024,
            (row * 384 + 2 + (paper ? -depth / 21 : flat ? y : 1 - y) * 380) / 1024,
          );
        };
        const strip = () => {
          const k = positions.length / 3;
          indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
        };
        for (let s = 0; s <= 6; s++) {
          const u = s / 6,
            depth = 0.025 + 0.055 * w * 4 * u * (1 - u);
          if (s < 6) strip();
          for (const y of [0, 1]) point(u, y, depth, 0.22 * (2 * u - 1));
        }
        if (flat && a.y > 25) {
          strip();
          for (const z of [-0.38, -9])
            for (const y of [1, 0]) {
              point(-0.25 / w, y, z, 0);
              normals.splice(-3, 3, 0, 1, 0);
              uv.splice(-2, 2, z > -1 ? 0.002 : 0.248, y ? 0.998 : 0.752);
            }
        }
        if (dining) {
          // Tops of the dining-room books were plain solid blocks.
          const reach = axis === 1 ? a.x + 226.7 : 173 - a.z;
          strip();
          for (const u of [0.09, 0.91]) for (const z of [-0.35, -reach + 0.4]) point(u, 1 + 0.035 / d.length(), z, 0, true);
        }
      }
    }
    if (!indices.length) continue;
    if (oldLabels.length) {
      const drop = new Set(oldLabels);
      mesh.geometry.setIndex(Array.from(index.array).filter((_, i) => !drop.has(i - (i % 3))));
    }
    const geometry = new T.BufferGeometry();
    for (const [key, data, size] of [
      ['position', positions, 3],
      ['normal', normals, 3],
      ['uv', uv, 2],
      ['uv1', light, 2],
      ['color', new Float32Array(positions.length).fill(1), 3],
    ] as const)
      geometry.setAttribute(key, new T.Float32BufferAttribute(data, size));
    geometry.setIndex(indices);
    addArt({ bindings: [1024, 1024, print] });
    const books = new T.Mesh(geometry, material('art_bindings', page));
    books.name = 'Bindings';
    books.receiveShadow = true;
    books.userData.page = page;
    mesh.parent!.add(books);
    meshes.push(books);
    if (id === 'living') {
      // The existing reading glasses are hollow frames. Two shallow convex
      // lenses catch the window reflection without a refraction render pass.
      const lenses = new T.BufferGeometry(),
        pos: number[] = [],
        faces: number[] = [];
      for (const side of [-1, 1]) {
        const center = pos.length / 3;
        pos.push(side * 1.9, 0.085, 0);
        for (let j = 0; j < 24; j++) {
          const angle = (j * Math.PI) / 12;
          pos.push(side * 1.9 + 1.48 * Math.cos(angle), 0, 1.18 * Math.sin(angle));
          faces.push(center, center + 1 + ((j + 1) % 24), center + 1 + j);
        }
      }
      lenses.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      lenses.setIndex(faces);
      lenses.computeVertexNormals();
      lenses.rotateY(0.5).translate(-12, 27.4, 3.5);
      const glass = new T.MeshStandardMaterial({ color: 0xc0dadd, roughness: 0.06, transparent: true, opacity: 0.24, depthWrite: false });
      glass.name = 'lenses';
      const specs = new T.Mesh(lenses, glass);
      mesh.parent!.add(specs);
      meshes.push(specs);
    }
  }
}
