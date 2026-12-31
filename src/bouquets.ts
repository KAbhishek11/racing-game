import * as THREE from 'three';
import { BREEZE, VERTEX, blown } from './breeze';

const TAU = Math.PI * 2;
type Setting = {
  at: [number, number, number]; page: string; pottery: string; stems: string;
  height: number; width: number; reach: number; rise: number; count: number;
  glaze: string; band: string; petals: string[];
};

// Same footprints and shadows as the arrangements in the baked room models.
const arrangements: Record<string, Setting> = {
  living: { at: [18, 20.5, -4], page: 'furn', pottery: 'gloss', stems: 'leaf',
    height: 13, width: 5.5, reach: 5, rise: 13, count: 9, glaze: '#38838b', band: '#df996d', petals: ['#fff1dc', '#ff8868', '#ffbec0', '#ffc055'] },
  dining: { at: [123, -12, -156], page: 'room', pottery: 'gloss', stems: 'satin',
    height: 20, width: 5.6, reach: 9.2, rise: 25, count: 8, glaze: '#cfdfdf', band: '#265e86', petals: ['#ffb435', '#fb664a', '#fff0d5'] },
  sewing: { at: [62, 7.5, -107], page: 'props', pottery: 'glaze', stems: 'matte',
    height: 11.6, width: 5.1, reach: 5.8, rise: 10, count: 13, glaze: '#f2e5cb', band: '#37588a', petals: ['#c06286', '#ffc591', '#e98767', '#f3d7bb'] },
};

/** Each GLB page batches many objects by finish. Keep every triangle outside the arrangement. */
function clearFlowers(meshes: THREE.Mesh[], s: Setting) {
  const origin = new THREE.Vector3(...s.at), p = new THREE.Vector3();
  for (const m of meshes) {
    const name = (m.material as THREE.Material).name;
    if (m.userData.page !== s.page || ![s.pottery, s.stems, 'matte'].includes(name)) continue;
    const g = m.geometry, a = g.attributes.position, ix = g.index, pot = name === s.pottery;
    const inside = new Uint8Array(a.count);
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).sub(origin);
      if (pot ? p.y >= -.3 && p.y <= s.height + .2 && p.x ** 2 + p.z ** 2 < (s.width + .15) ** 2
        : p.y > s.height * .65 && p.y < s.height + s.rise + 4 && p.x ** 2 + p.z ** 2 < (s.reach * 1.65 + 2) ** 2) inside[i] = 1;
    }
    const keep: number[] = [], n = ix?.count ?? a.count;
    for (let i = 0; i < n; i += 3) {
      const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2;
      if (!(inside[a] && inside[b] && inside[c])) keep.push(a, b, c);
    }
    if (keep.length !== n) g.setIndex(keep);
  }
}

/** A repeating brush-painted sprig, slip rings and gilt hairlines. UVs follow the
 * height of the pot so the design stays continuous across changes in curvature. */
function slip(s: Setting) {
  const width = 96, height = 256, paint = new Uint8Array(width * height * 4);
  const ground = new THREE.Color(s.glaze), band = new THREE.Color(s.band), gold = new THREE.Color('#f6c565');
  const light = ground.clone().lerp(band, .72), dark = ground.clone().lerp(band, .96);
  for (const color of [ground, band, gold, light, dark]) color.convertLinearToSRGB().multiplyScalar(255);
  let seed = 427;
  for (let x = 0; x < width; x++) {
    const u = (x + .5) / width, angle = u * TAU, wave = .008 * Math.sin(angle * 2) + .006 * Math.sin(angle * 3 + .4);
    for (let y = 0; y < height; y++) {
      const t = (y + .5) / height + .12 * wave;
      let c = ground;
      if (t < .055 || t > .945 || t > .265 && t < .308 || t > .513 && t < .522) c = band;
      if (t > .984 || Math.abs(t - .287) < .005 || Math.abs(t - .248) < .004 || Math.abs(t - .932) < .004) c = gold;
      if (t > .32 && t < .51) {
        const h = (t - .412) * 3.2;
        if (Math.abs(h - .066 * Math.sin(angle)) < .009) c = gold;
        for (let j = 0; j < 4; j++) {
          const side = j % 2 ? -1 : 1, start = .06 + j * .22, a = (u - start) / .23;
          if (a <= 0 || a >= 1) continue;
          const d = (h - .066 * Math.sin(start * TAU)) * side - .19 * a;
          if (Math.abs(d) < .064 * Math.sin(Math.PI * a)) c = d > 0 ? dark : light;
        }
        if ((u - .47) ** 2 + (h - .215) ** 2 < .0016) c = gold;
      }
      seed = (seed * 16807) % 2147483647;
      const grain = .98 + .035 * seed / 2147483647 + .01 * Math.sin(t * 155);
      const i = 4 * (x + y * width);
      paint[i] = Math.min(255, grain * c.r); paint[i + 1] = Math.min(255, grain * c.g); paint[i + 2] = Math.min(255, grain * c.b); paint[i + 3] = 255;
    }
  }
  const map = new THREE.DataTexture(paint, width, height);
  map.wrapS = THREE.RepeatWrapping; map.repeat.x = 8; map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  return map;
}

/** Wheel-thrown ceramic with a foot, fluted belly, painted slip and a rolled lip. */
function vessel(s: Setting, lite: boolean) {
  // Radius, relative height. Close the dark inner wall below the stems.
  const profile = [[.62, 0], [.68, .02], [.68, .045], [.65, .055], [.74, .095], [.85, .16],
    [.92, .23], [.95, .27], [.96, .29], [.98, .33], [.994, .39], [1, .43], [.995, .48],
    [.97, .55], [.92, .61], [.82, .68], [.7, .74], [.55, .81], [.48, .86], [.46, .9],
    [.48, .94], [.53, .969], [.56, .98], [.56, .993], [.54, 1], [.47, 1], [.43, .98], [.38, .9], [.42, .81], [0, .8]];
  const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r * s.width, y * s.height)), lite ? 32 : 64);
  const p = geo.attributes.position, colors: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = i % profile.length, y = profile[k][1], a = Math.atan2(p.getX(i), p.getZ(i));
    const flute = Math.cos(a * 16) * (k < 20 ? Math.sin(y * Math.PI) ** 2 : 0);
    const r = 1 + .018 * flute;
    p.setXYZ(i, p.getX(i) * r, p.getY(i), p.getZ(i) * r);
    geo.attributes.uv.setY(i, y);
    const shade = (k >= 26 ? .45 / (k - 25) : .57 + .43 * Math.min(1, y * 2.3)) * (1 + flute * .09);
    colors.push(shade, shade, shade);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  // Smooth the lighting across the UV seam.
  const n = geo.attributes.normal, last = n.count - profile.length;
  for (let i = 0; i < profile.length; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(n, i).add(new THREE.Vector3().fromBufferAttribute(n, i + last)).normalize();
    n.setXYZ(i, v.x, v.y, v.z); n.setXYZ(i + last, v.x, v.y, v.z);
  }
  return geo;
}

/** All blossoms, foliage and stems in one indexed mesh. Each row of a petal curves across
 * its midrib and each blossom has a local axis leaning out toward the light. */
function flowers(s: Setting, lite: boolean) {
  const xyz: number[] = [], rgb: number[] = [], faces: number[] = [];
  const vertex = (p: THREE.Vector3, c: THREE.Color, shade: number) => {
    xyz.push(p.x, p.y, p.z); rgb.push(c.r * shade, c.g * shade, c.b * shade);
  };
  function strip(origin: THREE.Vector3, out: THREE.Vector3, up: THREE.Vector3, size: number, lift: number, color: THREE.Color, leaf = false) {
    const across = out.clone().cross(up).normalize(), rows = lite ? 4 : 9;
    for (let i = 0; i <= rows; i++) {
      const t = .5 - .5 * Math.cos(i / rows * Math.PI), curve = Math.sin(t * Math.PI);
      const width = .009 + .4 * Math.pow(curve, leaf ? .92 : .48) * (leaf ? .68 : .64 + t * .65);
      const mid = origin.clone().addScaledVector(out, size * t).addScaledVector(up, size * t * (lift + (leaf ? .88 : -.35) * (1 - t)));
      for (let j = -1; j <= 1; j++) {
        const k = xyz.length / 3;
        vertex(mid.clone().addScaledVector(across, j * size * width).addScaledVector(up, Math.abs(j) * size * curve * (leaf ? .085 : .054)),
          color, (.42 + t * .79) * (j ? .86 : 1.12));
        if (i && j > -1) faces.push(k - 4, k - 1, k, k - 4, k, k - 3);
      }
    }
  }
  const stem = new THREE.Color('#61853b'), leaf = new THREE.Color('#659a46'), pollen = new THREE.Color('#ffbf39');
  for (let i = 0; i < s.count; i++) {
    const a = 2.4 * i + .52, r = Math.sqrt((i + .12) / s.count), outward = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const end = outward.clone().multiplyScalar(r * s.reach);
    end.y = s.height + s.rise * (1 - .37 * r * r + .085 * Math.sin(i * 4));
    const size = s.rise * (s.height === 20 ? .16 : .211) * (1 + .12 * Math.cos(i * 3.4));
    const axis = outward.clone().multiplyScalar(r * 1.5); axis.y = 1; axis.normalize();
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), front = axis.clone().cross(side);
    for (let j = 0; j <= 5; j++) {
      const t = j / 5, stemPoint = end.clone().multiplyScalar(.14 + .86 * t * t);
      stemPoint.y = THREE.MathUtils.lerp(s.height * .84, end.y, t);
      for (let n = 0; n < 5; n++) {
        const k = xyz.length / 3, b = n * TAU / 5;
        vertex(stemPoint.clone().add(new THREE.Vector3(Math.cos(b), 0, Math.sin(b)).multiplyScalar(.066 * size)), stem, .55 + .45 * t);
        const next = n === 4 ? k - 4 : k + 1;
        if (j) faces.push(k - 5, k, next, k - 5, next, next - 5);
      }
      if (j === 3 || (j === 2 && i % 2)) {
        const d = outward.clone().addScaledVector(side, j === 3 ? .85 : -.85).normalize();
        strip(stemPoint, d, new THREE.Vector3(0, 1, 0), size * 1.68, j === 3 ? .24 : -.16, leaf, true);
      }
    }
    const petal = new THREE.Color(s.petals[i % s.petals.length]);
    for (let j = 0; j < (lite ? 8 : 14); j++) {
      const inner = j >= 8, b = a + (inner ? j / 6 + .05 : j / 8) * TAU;
      const dir = front.clone().multiplyScalar(Math.cos(b)).addScaledVector(side, Math.sin(b));
      strip(end, dir, axis, size * (inner ? .66 : 1 + .08 * Math.sin(7 * j)), (inner ? .58 : .22) + .105 * Math.cos(j * 4 + i), petal);
    }
    const center = xyz.length / 3;
    const disc = (angle: number, radius: number, h: number) => end.clone().addScaledVector(axis, size * h)
      .addScaledVector(side, size * radius * Math.sin(angle)).addScaledVector(front, size * radius * Math.cos(angle));
    vertex(disc(0, 0, .28), pollen, .61);
    const sides = lite ? 9 : 16;
    for (let ring = 0; ring < 3; ring++) for (let j = 0; j < sides; j++) {
      const k = xyz.length / 3, next = j === sides - 1 ? k + 1 - sides : k + 1;
      vertex(disc(j * TAU / sides, [.15, .26, .3][ring], [.26, .2, .08][ring]), pollen, [.86, .67, .23][ring]);
      if (!ring) faces.push(center, next, k);
      else faces.push(k - sides, next, k, k - sides, next - sides, next);
    }
    // Small raised florets in a golden-angle spiral.
    if (!lite) for (let j = 0; j < 34; j++) {
      const a = j * 2.4, r = .278 * Math.sqrt(j / 34), h = .28 - 1.37 * r * r;
      const point = disc(a, r, h), k = xyz.length / 3;
      vertex(point.clone().addScaledVector(axis, size * (.046 + .013 * Math.sin(j))), pollen, 1.6);
      for (let q = 0; q < 4; q++) {
        const b = Math.PI * q / 2 + a;
        vertex(point.clone().addScaledVector(side, size * .042 * Math.sin(b)).addScaledVector(front, size * .042 * Math.cos(b)), pollen, .4);
        faces.push(k, k + (q + 1) % 4 + 1, k + q + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  geo.setIndex(faces); geo.computeVertexNormals();
  return geo;
}

export function addBouquet(id: string, group: THREE.Group, meshes: THREE.Mesh[], lite: boolean, air: THREE.IUniform) {
  const s = arrangements[id]; if (!s) return;
  clearFlowers(meshes, s);
  for (const pot of [true, false]) {
    const g = pot ? vessel(s, lite) : flowers(s, lite);
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: pot ? .24 : .78, side: pot ? THREE.FrontSide : THREE.DoubleSide });
    if (pot) {
      const map = slip(s); m.map = map;
      g.addEventListener('dispose', () => map.dispose());
    }
    const sway = !pot && id === 'living';
    if (sway) {
      const p = new THREE.Vector3(), offset = new THREE.Vector3(...s.at), way = new THREE.Vector3(), beat = new THREE.Vector3();
      const motion: number[] = [], phase: number[] = [], pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).add(offset); way.setScalar(0);
        blown(BREEZE.living, 'furn/leaf', p, way, beat);
        motion.push(way.x, way.y, way.z); phase.push(beat.x, beat.y, beat.z);
      }
      g.setAttribute('air', new THREE.Float32BufferAttribute(motion, 3));
      g.setAttribute('beat', new THREE.Float32BufferAttribute(phase, 3));
      m.defines = { ...m.defines, AIR: '' };
    }
    // The room panorama lights static props. The directional light follows the player.
    m.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nreflectedLight.directDiffuse = vec3(0.); reflectedLight.directSpecular = vec3(0.);');
      if (sway) {
        shader.uniforms.uAir = air;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + VERTEX.head)
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERTEX.body);
      }
    };
    m.customProgramCacheKey = () => 'bouquet' + Number(sway);
    m.name = pot ? 'stoneware' : 'bouquet';
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(...s.at); group.add(mesh); mesh.updateMatrixWorld(true); meshes.push(mesh);
  }
}
