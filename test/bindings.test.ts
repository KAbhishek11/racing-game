// @ts-expect-error Node's own types are not installed; this file only runs in Vitest.
import { readFileSync } from 'node:fs';
import { Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { expect, it } from 'vitest';
import { bindBooks } from '../src/bindings';

it.each(['dining', 'living', 'bedroom', 'final'])('fits curved bindings to the %s shelves in one batch', async id => {
  const file = readFileSync(`public/rooms/${id}.glb`);
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '');
  const meshes: Mesh[] = [];
  for (const page of scene.children) page.traverse(o => {
    if (o instanceof Mesh) { o.userData.page = page.name; meshes.push(o); }
  });
  bindBooks(id, meshes, name => new MeshStandardMaterial({ name }));
  const batches = meshes.filter(m => m.name === 'Bindings');
  expect(batches).toHaveLength(1);
  const { attributes: { position, normal, uv, uv1 }, index } = batches[0].geometry;
  expect(index!.count / 3).toBeGreaterThan(120);
  expect(index!.count / 3).toBeLessThan(2000);
  for (const attr of [uv, uv1]) {
    expect(attr.count).toBe(position.count);
    expect(attr.array.every(n => n >= 0 && n <= 1)).toBe(true);
  }
  // Keep front faces visible from the same side that receives the room light.
  const point = (i: number) => new Vector3().fromBufferAttribute(position, index!.getX(i));
  let minimum = 1;
  for (let i=0; i<index!.count; i+=3) {
    const a = point(i), n = point(i+1).sub(a).cross(point(i+2).sub(a)).normalize();
    minimum = Math.min(minimum, n.dot(new Vector3().fromBufferAttribute(normal,index!.getX(i))));
  }
  expect(minimum).toBeGreaterThan(.95);
});
