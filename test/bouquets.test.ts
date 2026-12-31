// @ts-expect-error Node's own types are not installed; this file only runs in Vitest.
import { readFileSync } from 'node:fs';
import { type Mesh, type MeshStandardMaterial, Vector2, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { expect, it } from 'vitest';
import { BREEZE, loosen } from '../src/breeze';
import { addBouquet } from '../src/bouquets';

it.each(['living', 'dining', 'sewing'])('replaces the %s arrangement without cutting neighbouring props', async id => {
  const file = readFileSync(`public/rooms/${id}.glb`);
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '');
  scene.updateMatrixWorld(true);
  const meshes: Mesh[] = [];
  for (const node of scene.children) node.traverse(o => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    m.userData.page = node.name;
    meshes.push(m);
  });
  for (const mesh of [...meshes]) {
    const m = mesh.material as MeshStandardMaterial;
    const part = loosen(BREEZE[id], mesh.userData.page + '/' + m.name, mesh, () => m);
    if (part) { part.userData.page = mesh.userData.page; meshes.push(part); }
  }
  const original = meshes.map(m => m.geometry.index!);
  addBouquet(id, scene, meshes, false, { value: new Vector2() });
  const [pot, blooms] = meshes.slice(original.length);
  const p = new Vector3();
  let removed = 0;
  original.forEach((old, i) => {
    const m = meshes[i], index = m.geometry.index!;
    if (index === old) return;
    const used = new Set(index.array);
    const a = m.geometry.attributes.position;
    for (const j of old.array) {
      if (used.has(j)) continue;
      p.fromBufferAttribute(a, j).applyMatrix4(m.matrixWorld).sub(pot.position);
      expect(p.y >= -.3 && p.y < 48 && Math.hypot(p.x, p.z) < 15).toBe(true);
      removed++;
    }
    // A partially removed prop would have a triangle with both kept and cut vertices.
    let partial = 0;
    for (let j = 0; j < old.count; j += 3) {
      const kept = [0, 1, 2].filter(k => used.has(old.getX(j + k))).length;
      if (kept === 1 || kept === 2) partial++;
    }
    expect(partial).toBe(0);
  });
  expect(removed).toBeGreaterThan(1000);
  for (const m of [pot, blooms]) {
    const { position, normal } = m.geometry.attributes;
    expect(m.geometry.index!.array.every(i => i < position.count)).toBe(true);
    expect(normal.array.every(Number.isFinite)).toBe(true);
  }
  expect(!!blooms.geometry.attributes.air).toBe(id === 'living');
  const lite: Mesh[] = [];
  addBouquet(id, scene, lite, true, { value: new Vector2() });
  const triangles = (m: Mesh) => m.geometry.index!.count / 3;
  expect(triangles(lite[0]) + triangles(lite[1])).toBeLessThan(.6 * (triangles(pot) + triangles(blooms)));
});
