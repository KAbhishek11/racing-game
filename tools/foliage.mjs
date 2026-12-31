// With Vite on :5188 (or BASE), run node tools/foliage.mjs after hills.mjs or after changing the street cameras.
// Blender renders the scenery behind the trees. Three.js builds the new trees.
// The game can sway thousands of sunlit leaves at the cost of its usual wind pass.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

async function render(T, tall, plateURL) {
  const plate = new Image(); plate.src = plateURL; await plate.decode();
  const hills = new Image(); hills.src = '/map/street_hills' + (tall ? '_tall' : '') + '.webp'; await hills.decode();
  const [w, h] = tall ? [675, 1200] : [1600, 900];
  const scene = new T.Scene(), camera = new T.OrthographicCamera(0, w, h, 0, 1, 1000);
  camera.position.z = 500;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(w * 3, h * 3);
  const p = [], rgb = [], indices = [];
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const sun = V(-.58, -.51, .75).normalize();
  let seed = 39;
  const rand = (lo = 0, hi = 1) => lo + T.MathUtils.seededRandom(seed++) * (hi - lo);
  const point = (v, color) => { p.push(v.x, h - v.y, v.z); rgb.push(color.r, color.g, color.b); };
  // Curled lamina, lighter along the upper lip and darker at the petiole.
  function leaf(root, dir, across, color) {
    const n = p.length / 3;
    point(root, color.clone().multiplyScalar(.45));
    for (let i = 1; i <= 3; i++) {
      const t = i / 4, center = root.clone().addScaledVector(dir, t);
      center.y -= Math.sin(Math.PI * t) * dir.length() * .14;
      const width = Math.sin(Math.PI * t) ** .7;
      point(center.clone().addScaledVector(across, width), color);
      point(center.clone().addScaledVector(across, -width), color.clone().multiplyScalar(.8));
    }
    point(root.clone().add(dir), color.clone().multiplyScalar(1.25));
    indices.push(n, n + 1, n + 2, n + 5, n + 6, n + 7);
    for (const j of [n + 1, n + 3]) indices.push(j, j + 1, j + 2, j + 1, j + 2, j + 3);
  }
  // A bough breaks into small fans of leaves. Both the whole crown and the individual
  // fans have a sunward side. Front and back leaves overlap through the depth buffer.
  function bough(x, y, rx, ry, size, shade, light, exposure = 1, depth = 0) {
    const dark = new T.Color(shade), bright = new T.Color(light);
    const count = Math.ceil(rx * ry * 1.07 / size ** 2);
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2), r = rand() ** .5, z = Math.sqrt(1 - r * r);
      const d = V(Math.cos(a) * r, Math.sin(a) * r, z);
      const origin = V(x + d.x * rx, y + d.y * ry, depth + d.z * rx * .65);
      const k = Math.max(0, d.dot(sun)) ** 2 * exposure * rand(.5, 1.1);
      const scale = size * rand(.55, 1.28);
      for (let j = 0; j < 9; j++) {
        const angle = a + j * 2.4;
        const aim = V(Math.cos(angle), Math.sin(angle) + .38, rand(-.7, .7)).normalize();
        const root = origin.clone().addScaledVector(aim, rand(0, 1.1) * scale);
        const across = V(-aim.y, aim.x, rand(-.7, .7)).multiplyScalar(scale * rand(.18, .39));
        const tint = dark.clone().lerp(bright, Math.min(1, k * rand(.25, 1.4)));
        leaf(root, aim.multiplyScalar(scale * rand(.7, 1.4)), across, tint);
      }
    }
  }
  // Rings follow the branch tangent. Unequal radii make longitudinal bark ridges,
  // and the shaded side stays cool even on sunlit trees.
  function wood(path, width, depth, light = 1) {
    const segments = width > 2 ? 29 : 7;
    const line = new T.CatmullRomCurve3(path);
    const rings = path.length * 3;
    const first = p.length / 3;
    const ridges = Array.from({length: segments}, () => rand(.59, 1.19));
    for (let i = 0; i <= rings; i++) {
      const u = i / rings, c = line.getPoint(u), d = line.getTangent(u);
      const across = V(-d.y, d.x, 0).normalize(), front = d.clone().cross(across);
      const radius = width * (.94 - .8 * u + .25 * Math.exp(-10 * u));
      for (let j = 0; j < segments; j++) {
        const a = j / segments * Math.PI * 2 + .28 * Math.sin(u * 5);
        const normal = across.clone().multiplyScalar(Math.cos(a)).addScaledVector(front, Math.sin(a));
        const tint = new T.Color(0x21140f).lerp(new T.Color(0x996340),
          light * Math.max(0, normal.dot(sun)) ** 2 * rand(.31, 1.12) * ridges[j] ** 3);
        const q = c.clone().addScaledVector(normal, radius * ridges[j] * rand(.9, 1.1));
        q.z += depth;
        point(q, tint);
        if (!i) continue;
        const b = first + i * segments, l = b + j, r = b + (j + 1) % segments;
        indices.push(l - segments, r - segments, l, l, r - segments, r);
      }
    }
  }
  const fruit = new T.SphereGeometry(1, 9, 7);
  function apple(c, size, light) {
    const first = p.length / 3;
    for (let i = 0; i < fruit.attributes.position.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(fruit.attributes.position, i);
      const facing = Math.max(0, v.dot(sun));
      const color = new T.Color(0x650b11).lerp(new T.Color(0xff3a13), facing * light)
        .lerp(new T.Color(0xffda91), facing ** 30 * .84);
      point(c.clone().addScaledVector(v, size), color);
    }
    for (const i of fruit.index.array) indices.push(first + i);
  }
  // Fork from a crooked leader into individual limbs. A leaf spray belongs to one
  // branch tip, so illuminated gaps remain open all the way through the canopy.
  function tree(x, y, height, spread, depth, style, flip = 1, exposure = 1) {
    const bearing = style === 'apple', column = style === 'poplar', salt = style === 'olive';
    const shade = bearing ? 0x18351c : salt ? 0x353719 : 0x0d241b;
    const gold = bearing ? 0xcade45 : salt ? 0xe3bc51 : column ? 0x91b444 : 0xbaca4e;
    const twig = Math.min(5.4, Math.max(2.7, height * .022));
    const h = height, w = spread * flip;
    const at = (u, v, z = 0) => V(x + u*w, y - v*h, z);
    const lean = column ? .02 : rand(-.14, .13);
    const stem = [at(0, 0), at(-.025, .11), at(.025 + lean, .27), at(lean, .43),
      at(lean + .11, .61), at(lean + .05, .72), at(lean + .13, .86), at(lean + .04, .97)];
    const girth = h * (column ? .015 : .033);
    wood(stem, girth, depth, exposure * .76);
    if (!column) for (const sign of [-1, 1]) {
      wood([stem[1], at(sign * .039, .028), at(sign * .16, .002)], girth * .63, depth + 1, exposure * .45);
    }
    const limbs = column ? 21 : bearing ? 9 : 12;
    for (let i = 0; i < limbs; i++) {
      const v = (i + rand(-.18, .45)) / limbs;
      const trunk = new T.CatmullRomCurve3(stem).getPoint(.32 + v * .63);
      const side = i % 2 ? 1 : -1;
      const length = w * side * (column ? (1 - v * .8) : Math.sqrt(1 - v * v)) * rand(.36, 1.07);
      const lift = (1 - .59 * v) * rand(.13, .36) * h;
      const reach = rand(-.09, .09) * h;
      const tip = (u, a, z) => trunk.clone().add(V(length * u, -lift * a, z * reach));
      const elbow = tip(.39, rand(.19, .62), .43), fork = tip(.71, rand(.41, .79), .72);
      wood([trunk, tip(.16, rand(.16, .33), .2), elbow, fork, tip(.87, rand(.67, .97), .93), tip(1, 1, 1)], girth * (.58 - v * .35), depth, exposure * .5);
      const sprays = column ? 3 : 6;
      for (let k = 0; k < sprays; k++) {
        const from = k % 2 ? fork : elbow;
        const to = k === 0 ? tip(1, 1, 1) : tip(rand(.24, 1.15), rand(.42, 1.48), rand(.7, 1.5));
        const mid = from.clone().lerp(to, .52).add(V(rand(-4, 4), rand(-3, 5), 1));
        wood([from, mid, to], Math.max(.62, girth * .18), depth, .45);
        const radius = h * (column ? .04 : .081) * rand(.67, 1.32);
        const bright = exposure * (.29 + .61 * v + rand(-.08, .23) - (to.x - x) / spread * .3);
        for (let b = 0; b < 4; b++) {
          const c = to.clone().add(V(radius * rand(-.72, .72), radius * rand(-.57,.4), radius * rand(-.4,.45)));
          const r = radius * rand(.49, .89);
          bough(c.x, c.y, r, r * rand(.58, .92), twig, shade, gold, bright, c.z + depth);
          if (bearing && rand() < .13) apple(V(c.x, c.y + r * .68, depth + c.z + r * .85), rand(2.4, 3.45), exposure);
        }
      }
    }
  }
  // Long split pinnae hang from an arching rib. Upright new spears, sagging old leaves.
  function palm(x, y, radius, exposure) {
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, age = i / 14, length = radius * (.5 + .5 * Math.sqrt(age));
      const arc = t => V(x + Math.cos(a) * t * length,
        y + length * t * (age * 1.16 - 1.7 + t * 1.32 + .25 * Math.sin(a)), Math.sin(a) * t * length);
      const base = new T.Color(0x142b1c), gold = new T.Color(0xb5c537);
      const k = exposure * rand(.46, 1) * (1.06 - age * .52);
      for (let j = 1; j < 34; j++) {
        const t = j / 34, origin = arc(t);
        const width = length * (.05 + .19 * Math.sin(t * Math.PI) ** .6);
        const rib = origin.clone().sub(arc(t - 1 / 34));
        leaf(arc(t - 1 / 34), rib, V(.5, .45, 0), base.clone().lerp(gold, k));
        for (const s of [-1, 1]) {
          if (rand() < .05) continue;
          const aim = V(.45 * Math.cos(a) - s * .7 * Math.sin(a), rand(.55, 1.15) + s * Math.cos(a) * .28, s * Math.cos(a));
          const tint = base.clone().lerp(gold, k * rand(.35, 1.25) * (s < 0 ? .65 : 1));
          leaf(origin, aim.multiplyScalar(width * rand(.73, 1.2)), V(1, -.3, 0).multiplyScalar(length * .019), tint);
        }
      }
    }
  }
  if (!tall) {
    tree(262, 443, 236, 111, -160, 'oak', -1, .79);
    tree(94, 520, 282, 107, -70, 'oak');
    tree(169, 569, 164, 47, 80, 'apple');
    tree(519, 438, 166, 62, -90, 'olive', -1, .74);
    tree(652, 479, 283, 40, -80, 'poplar', 1, .9);
    tree(605, 477, 268, 35, -10, 'poplar', -1, .87);
    tree(628, 516, 121, 29, 70, 'apple', -1, .48);
    tree(865, 383, 161, 87, -90, 'oak', 1, .83);
    tree(1338, 752, 151, 71, 15, 'olive', -1, 1.48);
    palm(1394, 330, 69, 1.14);
    palm(984, 324, 56, .62);
  } else {
    tree(639, 491, 132, 71, -98, 'oak', -1, .85);
    tree(668, 575, 208, 87, 0, 'oak');
    tree(-9, 434, 262, 50, -110, 'oak', -1, .81);
    tree(-24, 756, 210, 66, -30, 'oak');
    tree(12, 912, 204, 47, 30, 'apple');
    tree(304, 577, 93, 32, 60, 'apple', -1, .9);
    tree(459, 460, 75, 65, -90, 'olive', 1, .74);
    palm(366, 249, 48, 1.26);
    palm(60, 252, 44, .63);
  }
  const g = new T.BufferGeometry();
  g.setIndex(indices); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
  scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })));
  renderer.render(scene, camera);
  const canvas = document.createElement('canvas');
  canvas.width = w * 1.6; canvas.height = h * 1.6;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(1.6, 1.6);
  // Replace only the original trees, revealing the ground through the new forks.
  // Respect the outlines of roofs, the swings, van and kite in front of the crowns.
  const patch = tall
    ? 'M-1 150 L38 152 46 185 47 262 70 287 64 465 -1 470 Z M-1 529 L55 554 54 867 -1 876Z M265 469 L322 470 320 556 271 557Z M479 366 L558 359 675 319 675 581 645 582 554 480 493 492Z'
    : 'M-1 203 L386 195 395 292 246 298 228 380 237 526 106 533 75 531 64 427 -1 435Z M429 252 L555 247 601 174 667 141 715 209 673 333 680 501 594 498 496 388Z M826 206 L895 201 958 189 977 319 872 366Z M1232 626 L1328 584 1384 581 1420 689 1368 701 1350 756 1323 756 1312 701 1245 679Z';
  ctx.filter = 'blur(4px)';
  ctx.fill(new Path2D(patch));
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(plate, 0, 0, w, h);
  // The boat behind the gable moves by itself (street_live.ts): open water in its place.
  if (!tall) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.filter = 'blur(1.5px)';
    const k = plate.naturalWidth / w;
    ctx.save(); ctx.clip(new Path2D('M813 196 L910 196 910 262 813 262Z'));
    ctx.drawImage(plate, 912 * k, 190 * k, 40 * k, 74 * k, 800, 190, 112, 74);
    ctx.restore(); ctx.filter = 'none';
  } else {
    // An oak cut by the left edge is baked into the plate as well: water in its place.
    ctx.globalCompositeOperation = 'source-atop';
    const k = plate.naturalWidth / w;
    ctx.drawImage(plate, 46 * k, 140 * k, 24 * k, 124 * k, -1, 140, 48, 124);
  }
  ctx.globalCompositeOperation = 'source-over';
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  // Match the lens falloff and warm grade in tools/blender/street.py.
  const pixels = data.data;
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue;
    const x = (i / 4 % canvas.width) / canvas.width, y = i / pixels.length;
    const k = (1 - .882 * Math.max(0, Math.hypot(x - .5, y - .5) - .34) ** 1.35) / 255;
    const l = (pixels[i] + pixels[i + 1] + pixels[i + 2]) * k / 3;
    for (let j = 0; j < 3; j++) {
      const c = pixels[i + j] * k + [.018, .004, -.022][j] * l + [-.004, 0, .012][j] * (1 - l);
      const a = Math.min(1, Math.max(0, l + (c - l) * 1.12));
      pixels[i + j] = (a * .72 + a * a * (3 - 2 * a) * .28) * 255;
    }
  }
  ctx.putImageData(data, 0, 0);
  // The new woods stand behind the gaps too.
  ctx.globalCompositeOperation = 'source-atop';
  ctx.drawImage(hills, 0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  const occluded = tall
    ? 'M84 605 L274 578 300 581 349 727 439 916 112 912 104 880 78 838 78 664 61 673 58 664Z M319 578 L320 479 311 440 359 322 433 322 484 384 529 531 486 679 319 664Z M0 736 L12 746 0 765Z M9 875 L100 846 100 852 9 882Z'
    : 'M225 382 L244 292 478 278 507 385 459 395 466 429 515 402 618 466 618 585 263 586 234 382Z M668 336 L676 295 676 288 729 174 752 201 804 196 892 349 884 352 884 390 918 404 914 566 673 543 677 337Z M133 429 L144 415 161 430 151 452Z M144 536 L258 515 258 522 144 541Z M1167 459 L1380 459 1381 581 1167 586Z';
  ctx.clip(new Path2D('M0 0 H' + w + 'V' + h + ' H0Z ' + occluded), 'evenodd');
  ctx.drawImage(renderer.domElement, 0, 0, w, h);
  // The far boat goes behind the tree by the gable, so it needs the outline of that crown:
  // the topmost leaf in every column, as hundredths of the picture.
  const crown = [];
  if (!tall) {
    const c = document.createElement('canvas'); c.width = 1600; c.height = 900;
    const g = c.getContext('2d'); g.clip(new Path2D('M0 0H1600V900H0Z ' + occluded), 'evenodd'); g.drawImage(renderer.domElement, 0, 0, w, h);
    const a = g.getImageData(0, 0, 1600, 306).data;
    for (let x = 816; x <= 1050; x += 2) {
      let y = 190; while (y < 306 && a[(y * 1600 + x) * 4 + 3] < 120) y++;
      const gable = 202 + (x - 813.4) * 3.47;
      crown.push([+(x / 16).toFixed(2), +(Math.min(y, gable) / 9).toFixed(2)]);
    }
  }
  renderer.dispose();
  return [canvas.toDataURL('image/webp', .86).split(',')[1], crown];
}

// Retain the exact random sequence of street.py, including the hidden trees.
const plates = `
import bpy, sys, os
sys.path.insert(0, os.path.abspath("tools/blender"))
import street as st
tree = st.H.tree
def bare(*args):
    store = st.H.G
    st.H.G = type(store)()
    tree(*args)
    st.H.G = store
st.H.tree = bare
for view in ('wide','tall'):
    V = st.VIEWS[view]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    st.build(V)
    st.light(V, 8)
    sc = bpy.context.scene
    for o in sc.objects:
        if o.name.startswith(('oak','pop')) and o.location.y < (20 if view == 'wide' else 35):
            o.visible_camera = False
    sc.render.resolution_x, sc.render.resolution_y = V['size']
    sc.cycles.max_bounces = 3
    sc.render.filepath = os.path.abspath(os.path.join(os.environ['OUT'], view + '.png'))
    bpy.ops.render.render(write_still=True)
`;
const work = mkdtempSync('tools/foliage-');
try {
  if (process.env.PLATES) {
    for (const view of ['wide', 'tall']) copyFileSync(join(process.env.PLATES, view + '.png'), join(work, view + '.png'));
  } else {
    execFileSync(process.env.BLENDER || '/Applications/Blender.app/Contents/MacOS/Blender',
      ['-b', '--factory-startup', '--python-exit-code', '1', '--python-expr', plates], { env: { ...process.env, OUT: work }, stdio: 'inherit' });
  }
  for (const tall of [false, true]) {
    const js = `import('/node_modules/three/build/three.module.js').then(T => (${render})(T, ${tall}, '/${work}/${tall ? 'tall' : 'wide'}.png'))`;
    const out = execFileSync('node', ['tools/screen.mjs', join(work, 'view.jpg'), 'screen=street', 1280, 720, 'js:' + js], { encoding: 'utf8', maxBuffer: 5000000 });
    const file = 'public/map/street_leaves' + (tall ? '_tall' : '') + '.webp';
    const [image, crown] = JSON.parse(out.split('\n')[0]);
    writeFileSync(file, Buffer.from(image, 'base64'));
    if (crown.length) {
      // Keep the corners along the roofs and round the open water, renew those along the tree.
      const live = 'src/ui/places/street_live.ts', text = readFileSync(live, 'utf8');
      writeFileSync(live, text.replace(/(const OPEN = \{ far: )(\[\[.*?\]\])/, (_, head, far) => head + JSON.stringify([
        ...JSON.parse(far).filter(([x, y]) => x < 50.9 && y < 22.5), ...crown, [65.68, 33.99],
        ...JSON.parse(far).filter(([x, y]) => x > 64.7 && y < 33.9 && (x < 65.68 || y < 29.42))]).replace(/,/g, ', ')));
    }
    console.log(file);
  }
} finally { rmSync(work, { recursive: true, force: true }); }
