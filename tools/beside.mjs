/** Looks at the finished room models once and writes what is beside the road of each car and bike race to src/beside/<id>.ts: node tools/beside.mjs [id ...]. The race has to say `import '../beside/<id>';`. `--look <file.png>` draws the last one from above. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { createServer } from 'vite';

globalThis.ProgressEvent ??= class {}; const args = process.argv.slice(2), dir = decodeURIComponent(new URL('..', import.meta.url).pathname), look = args.includes('--look') ? args.splice(args.indexOf('--look'), 2)[1] : '';
const server = await createServer({ root: dir, configFile: false, logLevel: 'error', server: { middlewareMode: true, watch: null, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, cacheDir: `${process.env.TMPDIR ?? '/tmp'}/vite-beside-${process.pid}` });
const { RACES } = await server.ssrLoadModule('/src/races.ts'), { flies } = await server.ssrLoadModule('/src/specs.ts'), { keyOf, pack, unpack, NONE, DATA, besideOf } = await server.ssrLoadModule('/src/beside.ts'), { barriers } = await server.ssrLoadModule('/src/offroad.ts'), { solidOf, survey } = await server.ssrLoadModule('/tools/survey.ts');
const all = RACES.filter(r => !flies(r.kind)), want = args.length ? all.filter(r => args.includes(r.id)) : all; if (!want.length) { console.error('No car or bike race of that name'); process.exit(1); }
mkdirSync(`${dir}src/beside`, { recursive: true });
for (const r of want) {
  const w = (await r.load()).layout().world, b = readFileSync(`${dir}public/rooms/${r.id}.glb`), t = Date.now(), m = survey(await solidOf(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), w), w), s = pack(m); if (pack(unpack(s)) !== s) throw new Error(`${r.id}: does not read back`); if (/[A-Z0-9]{16}/.test(s)) throw new Error(`${r.id}: looks like a secret key`);
  writeFileSync(`${dir}src/beside/${r.id}.ts`, `import { DATA } from '../beside';\n\n/** What is beside the road of this race. Written by tools/beside.mjs, never by hand. */\nDATA['${keyOf(w.path)}'] = '${s}';\n`);
  console.log(r.id.padEnd(9), `${m.w} x ${m.h}, ${m.floors.length} storeys, ${(s.length / 1024).toFixed(1)} KB, ${Date.now() - t} ms`); if (look) { DATA[keyOf(w.path)] = s; draw(m, w.path, barriers(w.path, besideOf(w.path), 0).at, look); }
}
await server.close(); process.exit(0);

/** Floors by colour, darker where something stands over them; what stands is black. The lines are what the game goes by: lips and rails that hold a car are red, rows of things magenta, with the gaps closed that it closes, and open edges green. */
function draw(m, p, bar, out) {
  const Z = 3, W = m.w * Z, H = m.h * Z, px = Buffer.alloc((W * 3 + 1) * H, 255); for (let y = 0; y < H; y++) px[y * (W * 3 + 1)] = 0;
  const dot = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) px.set(c, y * (W * 3 + 1) + 1 + x * 3); };
  for (let k = 0; k < m.w * m.h; k++) { const top = m.floors.reduce((t, f) => f[k] === NONE ? t : f[k], NONE), h = top * .13, l = m.solid[k] ? .75 : 1, c = top !== NONE ? [0, 2, 4].map(a => (190 + 50 * Math.sin(h + a)) * l) : m.solid[k] ? [30, 30, 30] : undefined; if (c) for (let a = 0; a < Z * Z; a++) dot(k % m.w * Z + a % Z, Math.floor(k / m.w) * Z + Math.floor(a / Z), c); }
  for (let i = 0; i < p.n; i++) if (!p.gap[i] && !p.loop[i]) for (const s of [-1, 1]) for (let o = 0; o < 1; o += .1) {
    const j = (i + 1) % p.n, line = bar[+(s > 0)], on = line[i] < 99, row = on && line[i] > p.hw[i] + .1, to = k => on && line[k] < 99 ? line[k] : on ? line[i] : p.hw[k], at = (a, e = 0) => (p.pos[i][a] + p.right[i][a] * (to(i) + e) * s) * (1 - o) + (p.pos[j][a] + p.right[j][a] * (to(j) + e) * s) * o, put = (x, z, c) => dot(Math.floor((x - m.x0) * 2 * Z), Math.floor((z - m.z0) * 2 * Z), c);
    if (row) for (const e of [0, .25]) put(at('x', e), at('z', e), [255, 0, 220]); else put(at('x'), at('z'), on ? [220, 0, 0] : [0, 150, 0]);
  }
  const part = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }, head = Buffer.alloc(13); head.writeUInt32BE(W); head.writeUInt32BE(H, 4); head.set([8, 2, 0, 0, 0], 8);
  writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', deflateSync(px)), part('IEND', Buffer.alloc(0))]));
}
