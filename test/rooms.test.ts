// @ts-expect-error Node's own types are not installed; this file only runs in Vitest.
import { existsSync, readFileSync } from 'node:fs';
import { RACES } from '../src/races';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Mesh, MeshStandardMaterial } from 'three';
import { describe, expect, it } from 'vitest';

// The Blender exporter once dropped the paint of every material but the first, turning toys and books white.
// A room counts once its light has been baked.
describe.each(RACES.map(r => r.id).filter(id => existsSync(`public/rooms/${id}.hdr`)))('%s room file', id => {
  it('keeps the paint colours and a light map layout on every mesh', async () => {
    const file = readFileSync(`public/rooms/${id}.glb`), gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer, '');
    let painted = 0;
    gltf.scene.traverse(o => {
      const m = o as Mesh; if (!m.isMesh) return; const { color, uv1 } = m.geometry.attributes; expect(color, m.name).toBeDefined(); expect(uv1, m.name).toBeDefined();
      const seen = new Set<string>(); for (let i = 0; i < color.count; i++) seen.add([color.getX(i), color.getY(i), color.getZ(i)].map(v => v.toFixed(2)).join());
      if ((m.material as MeshStandardMaterial).name !== 'sky' && seen.size > 3) painted++;
    });
    expect(painted).toBeGreaterThanOrEqual(4);
  });
});
