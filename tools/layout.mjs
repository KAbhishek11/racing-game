/** Writes race layouts as JSON so Blender can model rooms around them: node tools/layout.mjs [id ...]. Only the named races are loaded, so an unfinished one never gets in the way. */
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const root = new URL('..', import.meta.url).pathname, dir = decodeURIComponent(root), out = `${dir}tools/.cache/layout`; mkdirSync(out, { recursive: true });
const ids = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(`${dir}src/races`).map(f => f.replace(/\.ts$/, '')).filter(f => !f.startsWith('_') && !f.endsWith('_art'));
const server = await createServer({ root: dir, configFile: false, logLevel: 'error', server: { middlewareMode: true, watch: null, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, cacheDir: `${process.env.TMPDIR ?? '/tmp'}/vite-layout-${process.pid}` });
const r = n => +n.toFixed(4), v = p => [r(p.x), r(p.y), r(p.z)];
const { trackLayout } = await server.ssrLoadModule('/src/track.ts');
const world = w => {
  const p = w.path, { colliders: _, ...track } = trackLayout(p);
  return { kind: w.kind, laps: w.laps, halfWidth: p.halfWidth, ds: p.ds, length: r(p.length), bounds: w.bounds,
    frames: Array.from({ length: p.n }, (_, i) => ({ p: v(p.pos[i]), r: v(p.right[i]), u: v(p.up[i]), t: v(p.tan[i]), gap: p.gap[i], loop: p.loop[i], wall: p.wall[i], surf: p.surface[i], hw: r(p.hw[i]), base: Number.isNaN(p.base[i]) ? null : r(p.base[i]) })),
    pads: p.pads, patches: p.patches, hops: p.hops, surfaces: p.surfaces, narrows: p.def.narrows ?? [], grounds: p.def.grounds ?? [],
    gates: w.gates.map(g => ({ p: v(g.pos), d: v(g.dir), r: g.r, gold: !!g.gold })), movers: w.movers, winds: w.winds,
    solids: w.colliders.map(c => c.t === 'box' ? { min: v(c.min), max: v(c.max) } : c), ...track };
};
let bad = 0;
for (const id of ids) try {
  const l = (await server.ssrLoadModule(`/src/races/${id}.ts`)).layout();
  writeFileSync(`${out}/${id}.json`, JSON.stringify({ id, sun: l.sun, windows: l.windows, open: l.open, ...world(l.world), ...(l.next && { next: world(l.next) }) }));
  console.log(id, `lap ${l.world.path.length.toFixed(0)}, tightest bend radius ${(1 / l.world.path.maxK).toFixed(1)}`);
} catch (e) { bad++; console.error(id, e.message.split('\n')[0]); }
await server.close(); process.exit(bad && ids.length === 1 ? 1 : 0);
