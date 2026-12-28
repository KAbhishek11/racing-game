// Measures whether vehicles sink into, float over or cut through things, in hidden browsers, and says so in a table. Ends with code 1 if anything is wrong.
//   node tools/clip_run.mjs [stands|covers|races] [race] [race] ...   (all three, and all races, without a name)
// stands: every vehicle on its stand, turned all the way round. covers: the parked vehicles of each race's picture. races: everyone in a race that drives itself; the second leg of one is a line of its own.
// Needs `npx vite --port 5188 --strictPort` running, or BASE=http://localhost:<port>/. AT=3 is how many browsers run at once, LOOKS=70 how often a race is looked at (every 25 frames, about a lap), V=4 another vehicle for the player, VIA="nice" a command to start each browser through.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), env = process.env, asked = process.argv.slice(2), KINDS = ['stands', 'covers', 'races'], LOOKS = Number(env.LOOKS ?? 70);
/** Each race with the kind of vehicle in it, and the kind that comes after. */
const ALL = [...readFileSync(join(here, '../src/races.ts'), 'utf8').matchAll(/\{ id: '(\w+)'.*?kind: '(\w+)'(?:, then: '(\w+)')?/g)].map(m => ({ id: m[1], air: !['car', 'bike'].includes(m[2]), then: m[3] }));
const kinds = KINDS.filter(k => asked.includes(k)), ids = asked.filter(a => !KINDS.includes(a)), odd = ids.filter(id => !ALL.some(r => r.id === id)); if (odd.length || !ALL.length) { console.error('No such race:', odd.join(', '), '\nThere are', ALL.map(r => r.id).join(', ')); process.exit(1); }

/** What passes. Wheels and underside in units (a car is 3 long); nothing may touch a plane. Of a car only what is over .1 above the bottom of the wheel or body counts, and a few edges of that may brush loose things (`high`); in a race that is shown but not judged, as cars do push through crumbs. `share`: of all looks in a race that may be bad, as a wheel hangs over the lip of a jump or rides up a crumb now and then; `deep`: no wheel or underside ever further in than this. */
const OK = { sunk: -.06, float: .15, body: -.03, high: 5, share: { car: .05, air: .01 }, deep: -.3 };
const jobs = (kinds.length ? kinds : KINDS).flatMap(what => ALL.filter(r => !ids.length || ids.includes(r.id)).flatMap(r => what === 'covers' ? [{ what, ...r }] : [{ what, ...r }, ...r.then ? [{ what, ...r, leg: 1, air: r.then !== 'car' }] : []]));

const work = mkdtempSync(join(tmpdir(), 'clip-')), via = env.VIA?.split(' ').filter(Boolean) ?? [];
process.on('exit', () => rmSync(work, { recursive: true, force: true })); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
/** One hidden browser: what the page answered. */
const ask = (n, query, steps) => new Promise((yes, no) => {
  const [cmd, ...args] = [...via, 'node', join(here, 'screen.mjs'), join(work, n + '.jpg'), query, '960', '640', ...steps], p = spawn(cmd, args, { env: { ...env, MAX: env.MAX ?? '240' }, stdio: ['ignore', 'pipe', 'pipe'] }); let said = '', err = '';
  p.stdout.on('data', d => { said += d; }); p.stderr.on('data', d => { err += d; }); p.on('error', no);
  p.on('close', () => { const line = said.split('\n').filter(l => /^[[{]/.test(l)).pop(); line ? yes(JSON.parse(line)) : no(new Error((err || said).trim().split('\n')[0].slice(0, 160) || 'the page said nothing')); });
});
const tool = js => `js:import('/tools/clip.mjs?v=${Date.now()}').then(async c => ${js})`, shown = 'until:!!(window.__game&&__game.show&&__game.show.cast.length)', most = into => Object.entries(into ?? {}).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x.join(' ')).join(', ');
const wrong = (x, air) => [...air ? [] : [x.sunk < OK.sunk && `sunk ${-x.sunk}`, x.float > OK.float && `floats ${x.float}`, x.body < OK.body && `underside in ${-x.body}`], air ? x.cuts > 0 && `cuts ${x.cuts} (${typeof x.into === 'string' ? x.into : most(x.into)})` : x.high > OK.high && `cuts ${x.high} (${most(x.highInto)})${x.highAt ? ` at ${x.highAt} degrees` : ''}`].filter(Boolean).join(', ');
const worst = l => ({ sunk: Math.min(0, ...l.map(x => x.sunk ?? 0)), float: Math.max(0, ...l.map(x => x.float ?? 0)), body: Math.min(0, ...l.map(x => x.body ?? 0)), cuts: Math.max(0, ...l.map(x => x.high ?? x.cuts ?? 0)) });

/** Runs one measurement: the numbers for its line in the table, whether it passed, and the worst places. */
async function measure(j, n) {
  if (j.what === 'races') {
    const r = await ask(n, `race=${j.id}&auto&all&q=0${env.V ? '&v=' + env.V : ''}`, [tool(`c.drive(${LOOKS}, 25, { leg: ${j.leg ?? 0} })`)]), of = r.legs[j.leg ?? 0] ?? { looks: 0, bad: 0 }, all = worst(Object.values(r.ids));
    return { ...all, cuts: j.air ? all.cuts : Math.max(0, ...Object.values(r.ids).map(x => x.high ?? 0)), looks: of.looks, bad: of.bad, ok: of.looks > 0 && of.bad <= of.looks * OK.share[j.air ? 'air' : 'car'] && (j.air || Math.min(all.sunk, all.body) >= OK.deep), notes: [...of.reared ? [`left out: ${of.reared} looks where only the front wheel of a bike was up, by its wheelie (highest ${of.rearedTo})`] : [], ...r.worst.filter(b => b.leg === (j.leg ?? 0)).slice(0, 4).map(b => `${b.id}${b.me ? ' (player)' : ''} at ${b.s} of the lap, ${b.lat} aside: ${wrong(b, b.air) || 'cuts ' + b.cuts}`)] };
  }
  if (j.what === 'covers') {
    const r = await ask(n, `screen=title&cover=${j.id}&all&q=0`, [shown, 'wait:600', tool('c.parked()')]), l = r.cast.map(x => { const [, id, o] = /^(\S+) (.*)$/.exec(x), c = JSON.parse(o), w = Object.values(c.wheels ?? {}); return { id, sunk: Math.min(0, ...w), float: Math.max(0, ...w), body: Math.min(0, c.body ?? 0), cuts: c.cuts, into: c.into, high: c.high, highInto: c.highInto }; });
    return sum(l, j.air);
  }
  const r = await ask(n, `screen=garage:${j.id}&all&q=0`, [shown, ...j.leg ? ['key:Enter', 'until:__game.show&&__game.show.air&&__game.show.cast.length'] : [], tool('c.showroom(12)')]); return sum(r, j.air);
}
function sum(l, air) { const bad = l.filter(x => x.missing || wrong(x, air)); return { ...worst(l), looks: l.length, bad: bad.length, ok: l.length > 0 && !bad.length, notes: bad.map(x => x.missing ? `${x.id}: never came` : `${x.id}${air && x.at ? ` at ${x.at} degrees` : ''}: ${wrong(x, air)}`) }; }

const done = [], start = Date.now(), next = jobs.map((j, n) => ({ j, n }));
await Promise.all(Array.from({ length: Math.max(1, Number(env.AT) || 3) }, async () => { for (let t; (t = next.shift());) { const { j, n } = t; done[n] = { j, ...await measure(j, n).catch(e => ({ failed: e.message, ok: false, notes: [] })) }; if (process.stderr.isTTY) process.stderr.write(`\r${done.filter(Boolean).length} of ${jobs.length} `); } }));

const num = (x, w = 8) => (x === undefined ? '-' : String(+x.toFixed(2))).padStart(w); console.log(`\n${'what'.padEnd(8)}${'race'.padEnd(16)}${'looks'.padStart(6)}${'bad'.padStart(5)}${'sunk'.padStart(8)}${'float'.padStart(8)}${'under'.padStart(8)}${'cuts'.padStart(6)}`);
for (const d of done) { const name = d.j.id + (d.j.leg ? ' (leg 2)' : ''), air = d.j.air; console.log(d.j.what.padEnd(8) + name.padEnd(16) + (d.failed ? `  not measured: ${d.failed}` : num(d.looks, 6) + num(d.bad, 5) + num(air ? undefined : d.sunk) + num(air ? undefined : d.float) + num(air ? undefined : d.body) + num(d.cuts, 6)) + (d.ok ? '  ok' : '  FAIL')); for (const x of d.notes ?? []) console.log('          ' + x); }
const fails = done.filter(d => !d.ok).length; console.log(`\n${fails ? `${fails} of ${done.length} failed` : `All ${done.length} passed`} in ${Math.round((Date.now() - start) / 1000)} s`); process.exit(fails ? 1 : 0);
