// @ts-expect-error Node's own types are not installed; this file only runs in Vitest.
import { readFileSync } from 'node:fs';
import { type Mesh, type MeshStandardMaterial, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { describe, expect, it } from 'vitest';
import { BREEZE, type Part, blown, loosen } from '../src/breeze';

// The wind picks its pieces by boxes in the room. After a change to a room a box can lie empty, or cut a piece in two.
describe.each(Object.keys(BREEZE).filter(id => BREEZE[id].parts))('wind in the %s', id => {
  it('finds every piece, and tears none', async () => {
    const file = readFileSync(`public/rooms/${id}.glb`), gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer, ''), breeze = BREEZE[id], met = new Set<string>();
    gltf.scene.updateMatrixWorld(true); const p = new Vector3(), way = new Vector3(), beat = new Vector3(), meshes: [string, Mesh][] = [];
    for (const node of gltf.scene.children) node.traverse(o => { const m = o as Mesh; if (m.isMesh) meshes.push([`${node.name.replace(/[._]\d+$/, '')}/${(m.material as MeshStandardMaterial).name.replace(/\.\d+$/, '')}`, m]); });
    for (const [name, m] of meshes) {
      const before = m.geometry.index!.count, cut = loosen(breeze, name, m, () => m.material as MeshStandardMaterial); if (!cut) continue; expect(m.geometry.index!.count + cut.geometry.index!.count, name).toBe(before);
      const { position, air } = cut.geometry.attributes; let worst = 0; const at = new Vector3(), moves: (Vector3 | undefined)[] = [], part: Part[] = [];
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i).applyMatrix4(cut.matrixWorld); const on = blown(breeze, name, p, way, beat); moves.push(on ? way.clone() : undefined); if (!on) continue;
        breeze.parts!.forEach((q, k) => q.of.forEach(([n, b], j) => { if (n === name && p.x >= b[0] && p.x <= b[3] && p.y >= b[1] && p.y <= b[4] && p.z >= b[2] && p.z <= b[5]) { met.add(`${k} ${j}`); part[i] ??= q; } }));
        expect(at.fromBufferAttribute(air, i).transformDirection(cut.matrixWorld).dot(way.clone().normalize()) > .99 || way.length() < 1e-3, name).toBe(true);
      }
      // A corner outside the box stands still. That is right where the wind would not move it anyway, as at the foot of a stem.
      const ix = cut.geometry.index!; for (let i = 0; i < ix.count; i += 3) { const t = [0, 1, 2].map(k => ix.getX(i + k)), in_ = t.find(k => moves[k]), q = in_ !== undefined && part[in_]; if (!q) continue;
        for (const k of t) if (!moves[k] && blown({ parts: [{ ...q, of: [[name, [-1e4, -1e4, -1e4, 1e4, 1e4, 1e4]]] }] }, name, p.fromBufferAttribute(position, k).applyMatrix4(cut.matrixWorld), way, beat)) { const gap = Math.min(way.length(), moves[in_!]!.length()); if (gap > worst) { worst = gap; at.copy(p); } } }
      expect(worst, `${name} is cut in two near ${at.toArray().map(Math.round)}`).toBeLessThan(.05);
    }
    expect(met.size, [...met].join()).toBe(breeze.parts!.reduce((n, q) => n + q.of.length, 0));
  }, 30000);
});
