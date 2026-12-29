import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ITEMS, type Look } from '../src/custom/catalog';
import { type Paint, loadSkin, rebands, recipe, recolor, skinned } from '../src/custom/skin';
import { ZONES } from '../src/custom/zones';
import { SPECS } from '../src/specs';

const paints = ITEMS.filter(i => i.sort === 'paint'), load = vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync'), gone: string[] = [], nap = () => new Promise(r => setTimeout(r, 5));
const base = (paper = false): Paint => { const map = new THREE.Texture(), m = { map, ...(paper && { emissiveMap: map, emissive: new THREE.Color('#fff') }) }; return [new THREE.MeshStandardMaterial(m), new THREE.MeshPhysicalMaterial({ ...m, clearcoat: 1 })]; };
type Sent = { uniforms: Record<string, { value: any }>; vertexShader: string; fragmentShader: string };
const compile = (m: THREE.Material) => { const l = THREE.ShaderLib[m instanceof THREE.MeshPhysicalMaterial ? 'physical' : 'standard'], s: Sent = { uniforms: {}, vertexShader: l.vertexShader, fragmentShader: l.fragmentShader }; m.onBeforeCompile(s as never, null as never); return s; };
beforeEach(() => { gone.length = 0; load.mockImplementation(async url => { const t = new THREE.Texture<HTMLImageElement>(); t.name = /(\w+)\.webp/.exec(url)![1]; t.addEventListener('dispose', () => gone.push(t.name)); return t; }); for (const s of SPECS) ZONES[s.id] ??= { body: s.color, trim: '#f0ede4' }; });

describe('paint', () => {
  it('knows how to make every paint out of every colour', () => {
    for (const from of [...Object.values(ZONES).flatMap(z => [z.body, z.trim]), '#000000', '#ffffff', '#7f7f7f']) for (const i of paints) {
      const r = recipe(from, i), { x, y, z, w } = r.pick, o = new THREE.Color(from), of = (c: THREE.Color) => c.r * x + c.g * y + c.b * z;
      expect([x, y, z, w, r.keep, ...r.from.toArray(), ...r.base.toArray(), ...r.to.toArray()].every(Number.isFinite), `${from} ${i.id}`).toBe(true);
      expect(w).toBeGreaterThanOrEqual(.35); expect(w).toBeLessThanOrEqual(1);
      if (from !== '#000000') expect(of(o), `clean ${from}`).toBeCloseTo(1, 3); // the clean old paint is all paint, half of it in shadow half
      expect(of(o.clone().multiplyScalar(.5))).toBeCloseTo(of(o) / 2, 5);
    }
  });
  it('tells white print from coloured paint, but not from white paint', () => {
    const share = (from: string, texel: string) => { const r = recipe(from, paints[0]), c = new THREE.Color(texel); return c.r * r.pick.x + c.g * r.pick.y + c.b * r.pick.z; };
    for (const c of ['#f4b400', '#d5321c', '#1263d6', '#7a35ea', '#1cb84a']) expect(Math.abs(share(c, '#ffffff')), c).toBeLessThan(.02);
    expect(share('#efe9dc', '#ffffff')).toBeGreaterThan(.9);
  });
  it('makes dark paint light without blowing up every grain, and keeps paper dull', () => {
    const by = (id: string) => paints.find(i => i.id === id)!;
    expect(recipe('#15151a', by('milk')).pick.w).toBeLessThan(.5); expect(recipe('#f4b400', by('blueberry')).pick.w).toBe(1);
    expect(recipe('#f4f0e4', by('cherry'), true).base.x).toBeGreaterThan(.75); expect(recipe('#f4f0e4', by('cherry'), true).base.z).toBe(0); expect(recipe('#f4f0e4', by('gold'), true).base.y).toBeGreaterThan(.8);
  });
  it('turns dark print light on dark sheets of paper, and only there', () => {
    const ink = (from: string, id: string, paper = true) => recipe(from, paints.find(i => i.id === id)!, paper).ink;
    for (const id of ['liquorice', 'rubber', 'grape']) { expect(ink('#d9d3c4', id), id).toBe(1); expect(ink('#d9d3c4', id, false), `${id}, not paper`).toBe(0); } // the print of cars and bikes stays as it is
    for (const id of ['milk', 'cherry', 'lemon', 'blueberry', 'nightlight']) expect(ink('#d9d3c4', id), id).toBe(0); expect(ink('#553daf', 'liquorice')).toBe(0); // on a sheet that was dark before, the print is light already
  });
  it('makes what glows a pale plastic with a green light, not another lime', () => {
    const r = recipe('#f4b400', paints.find(i => i.id === 'nightlight')!), lime = recipe('#f4b400', paints.find(i => i.id === 'lime')!), grey = (c: THREE.Color) => Math.min(c.r, c.g, c.b) / Math.max(c.r, c.g, c.b);
    expect(grey(r.to)).toBeGreaterThan(.5); expect(grey(lime.to)).toBeLessThan(.1); expect(grey(r.turn)).toBeLessThan(.2); expect(r.extra.z).toBe(1); expect(recolor('nobody', { body: 'nightlight' }, '#fff')).toBe('#fff');
  });
  it('changes both versions, with one program for all', async () => {
    await loadSkin('tigertail'); await loadSkin('dart'); const a = base(), b = base(true), one = skinned('tigertail', a, { body: 'gold', trim: 'cherry' })!, two = skinned('dart', b, { body: 'beetle' })!, all = [...one, ...two];
    expect(one[0]).toBeInstanceOf(THREE.MeshStandardMaterial); expect(one[1]).toBeInstanceOf(THREE.MeshPhysicalMaterial); expect(new Set(all.map(m => m.customProgramCacheKey())).size).toBe(1); expect(one[0].customProgramCacheKey()).not.toBe(a[0].customProgramCacheKey());
    for (const m of all) { const s = compile(m); for (const w of ['uZones', 'vec4 repaint', 'material.clearcoatRoughness = mix', '#include <lights_physical_fragment>', '#include <opaque_fragment>']) expect(s.fragmentShader).toContain(w); expect(s.vertexShader).toContain('vPaintAt = position'); for (const v of [s.vertexShader, s.fragmentShader]) expect(v).toContain('#include <common>'); }
    expect(new Set([one, two].map(p => compile(p[0]).fragmentShader)).size).toBe(1); expect(compile(one[0]).uniforms.uOn.value.toArray()).toEqual([1, 1]); expect(compile(two[0]).uniforms.uOn.value.toArray()).toEqual([1, 0]);
    // as Model.fades() copies it
    const c = one[1].clone(); c.onBeforeCompile = one[1].onBeforeCompile; c.customProgramCacheKey = one[1].customProgramCacheKey; expect(compile(c).uniforms.uTo).toBe(compile(one[1]).uniforms.uTo); expect(c.map).toBe(a[1].map); [...all, c].forEach(m => m.dispose());
  });
  it('leaves the old paint when there is nothing to change or nothing here', async () => {
    const none: Look[] = [{}, { top: 'duck' }, { body: 'no such paint' }]; await loadSkin('wasp'); for (const l of none) expect(skinned('wasp', base(), l)).toBeUndefined();
    expect(skinned('ringwing', base(), { body: 'gold' })).toBeUndefined(); load.mockRejectedValueOnce(new Error('offline')); await loadSkin('ringwing'); expect(skinned('ringwing', base(), { body: 'gold' })).toBeUndefined();
    await loadSkin('ringwing'); const p = skinned('ringwing', base(), { body: 'gold' })!; expect(p).toBeDefined(); p.forEach(m => m.dispose()); await loadSkin('nobody');
  });
  it('asks once for a picture and lets it go some time after it was last worn', async () => {
    const n = load.mock.calls.length; await Promise.all([loadSkin('gumdrop'), loadSkin('gumdrop')]); await loadSkin('gumdrop'); expect(load.mock.calls.length).toBe(n + 1);
    const ids = ['mudpup', 'noodle', 'sundae', 'minnow', 'bumble', 'looper', 'glider']; for (const id of ids) await loadSkin(id); const kept = skinned('gumdrop', base(), { trim: 'milk' })!, worn = ids.map(id => skinned(id, base(), { body: 'lime' })!); expect(worn.every(Boolean)).toBe(true);
    worn.flat().forEach(m => { m.dispose(); m.dispose(); }); await nap(); expect(gone).toContain('mudpup'); expect(gone).not.toContain('glider'); expect(gone).not.toContain('gumdrop'); expect(new Set(gone).size).toBe(gone.length);
    await loadSkin('mudpup'); expect(skinned('mudpup', base(), { body: 'lime' })).toBeDefined(); kept.forEach(m => m.dispose());
  });
  it('gives blades in a dark shade of the paint as dark a shade of the new one', () => {
    const was = ZONES.dragonfly; ZONES.dragonfly = { body: '#1ba744', trim: '#c9d648' }; const now = recolor('dragonfly', { body: 'blueberry', trim: 'cherry' }, '#0d4a2a'), c = new THREE.Color(now), b = new THREE.Color('#1560d8');
    expect(now).not.toBe('#0d4a2a'); expect(c.b / b.b).toBeGreaterThan(.1); expect(c.b / b.b).toBeLessThan(.3); expect(c.b).toBeGreaterThan(c.g); expect(recolor('dragonfly', { trim: 'cherry' }, '#0d4a2a')).toBe('#0d4a2a');
    for (const grey of ['#2b2d33', '#1c1c20', '#888888', '#000000']) expect(recolor('dragonfly', { body: 'blueberry', trim: 'cherry' }, grey)).toBe(grey); ZONES.dragonfly = was;
  });
  it('gives turning blades their new colours', () => {
    const was = ZONES.bumble; ZONES.bumble = { body: '#ffbe00', trim: '#1a1a1f' };
    expect(rebands('bumble', { body: 'sky' }, [[.5, '#fbc107'], [1, '#2b2d33']])).toEqual([[.5, '#58b9f2'], [1, '#2b2d33']]); expect(recolor('bumble', { trim: 'gold' }, '#1c1c20')).toBe('#f0b02c'); expect(recolor('bumble', { trim: 'gold', body: 'sky' }, '#888888')).toBe('#888888'); expect(recolor('nobody', { body: 'sky' }, '#fbc107')).toBe('#fbc107'); ZONES.bumble = was;
  });
});
