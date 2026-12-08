/**
 * What learners waited on turns, from the live logs of both services (Josh, 2026-12-08: "Let's profile the data before
 * a new table. A script should be able to catch them."):
 *
 *   npm run profile:turns                      # every deployment Railway still lists (about 20 per service)
 *   npm run profile:turns -- --since=2026-12-05 --slow=3000
 *
 * Reads the `turn-timing` lines /v1/turn writes and joins each to its `turn` line (prompt version, setup, step) by id.
 * Groups by service, engine (production, App Tree, Intermediate 13), and kind: an opening, a reply written ahead
 * (draft used) or a reply written when asked. For each group: how many, median, p90, slowest, and how many passed the
 * slow line; then which step of the turn the slow ones spent most of their time in, and the slowest turns one by one.
 * What the logs can't tell, and a snapshot per turn would: the app's switches (engine, step, chips), what the learner
 * said, which answers were offered, why a draft missed. Smoke, bench and replay traffic is in the logs too: it is
 * dropped when its id starts with `measure-` (scripts/measure-turn.ts, the bench); smoke and replay traffic can't be told apart and stays in.
 */
import { execFileSync } from 'child_process';

const arg = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const since = arg('since') ?? '';
const slow = Number(arg('slow') ?? 4000);
const SERVICES = [
  { name: 'Fuori', country: 'Italy' },
  { name: 'Afuera', country: 'Mexico' },
];

function railway(args: string[]): string {
  return execFileSync('railway', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
}

interface Line { event?: string; id?: string; timestamp?: string; ms?: Record<string, number>; turn?: string; draft?: string; promptVersion?: string; setup?: string; cluster?: number; streamed?: string;
  // Added 2026-12-08 (lib/conversation/take-turn.ts trace, app/v1/turn/route.ts facts); absent from older lines
  app?: string; engineHdr?: string; stepHdr?: string; chipsHdr?: number; chipsSent?: number; chipsStarred?: number; saidWords?: number; treeHow?: string; treeOffered?: number; draftOffered?: number; draftWhy?: string }
interface Row { why: string; app: string; chipsHdr: number | undefined; chipsSent: number | undefined; service: string; id: string; at: string; engine: string; kind: string; setup: string; step: number | undefined; total: number; laps: Record<string, number> }

const engineOf = (promptVersion?: string) => (!promptVersion ? 'unlabelled' : promptVersion.startsWith('app-tree') ? 'tree' : promptVersion.startsWith('intermediate-13') ? 'intermediate-13' : 'production');
const q = (v: number[], p: number) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : NaN; };
const sec = (ms: number) => (Number.isNaN(ms) ? '-' : (ms / 1000).toFixed(1) + 's');

const rows: Row[] = [];
let deploymentsRead = 0;
for (const { name, country } of SERVICES) {
  const deployments = JSON.parse(railway(['deployment', 'list', '--service', name, '--json'])) as { id: string; status: string }[];
  const seen = new Set<string>();
  const timing = new Map<string, Line>();
  const turn = new Map<string, Line>();
  for (const d of deployments.filter((x) => ['SUCCESS', 'REMOVED', 'CRASHED', 'FAILED'].includes(x.status))) {
    let out = '';
    try { out = railway(['logs', d.id, '--service', name, '--lines', '5000', '--json']); } catch { continue; }
    deploymentsRead++;
    for (const raw of out.split('\n')) {
      if (!raw.startsWith('{') || seen.has(raw)) continue;
      seen.add(raw);
      let l: Line;
      try { l = JSON.parse(raw) as Line; } catch { continue; }
      if (!l.id || l.id.startsWith('measure-') || (since && (l.timestamp ?? '') < since)) continue;
      if (l.event === 'turn-timing' && l.ms) timing.set(l.id, l);
      else if (l.event === 'turn') turn.set(l.id, l);
    }
  }
  for (const [id, t] of timing) {
    const info = turn.get(id);
    const kind = t.turn === 'opening' ? 'opening' : t.draft === 'used' ? 'reply, written ahead' : 'reply, written when asked';
    rows.push({ why: [t.draftWhy, t.treeHow].filter(Boolean).join(' / ') || '-', app: t.app ?? '', chipsHdr: t.chipsHdr, chipsSent: t.chipsSent, service: country, id, at: t.timestamp ?? '', engine: engineOf(info?.promptVersion), kind, setup: info?.setup ?? '-', step: info?.cluster, total: t.ms?.total ?? 0, laps: t.ms ?? {} });
  }
}

console.log(`${rows.length} turns with an id, ${deploymentsRead} deployments read${since ? `, since ${since}` : ''}; slow = over ${sec(slow)}\n`);

const groups = new Map<string, Row[]>();
for (const r of rows) {
  const k = `${r.service} · ${r.engine} · ${r.kind}`;
  groups.set(k, [...(groups.get(k) ?? []), r]);
}
console.log('group'.padEnd(58), 'n'.padStart(4), 'median'.padStart(7), 'p90'.padStart(7), 'slowest'.padStart(8), 'slow'.padStart(6));
for (const [k, g] of [...groups].sort()) {
  const t = g.map((r) => r.total);
  console.log(k.padEnd(58), String(g.length).padStart(4), sec(q(t, 0.5)).padStart(7), sec(q(t, 0.9)).padStart(7), sec(Math.max(...t)).padStart(8), `${t.filter((x) => x > slowTotal()).length}`.padStart(6));
}
function slowTotal() { return slow; }

const slowRows = rows.filter((r) => r.total > slow);
console.log(`\n${slowRows.length} slow turns. The step of the turn that took most of each:`);
const dominant: Record<string, number> = {};
for (const r of slowRows) {
  const laps = Object.entries(r.laps).filter(([k]) => !['total', 'claudeFirstToken', 'claudeLine'].includes(k));
  const [lap] = laps.sort((a, b) => b[1] - a[1])[0] ?? ['?'];
  dominant[lap] = (dominant[lap] ?? 0) + 1;
}
console.log(Object.entries(dominant).sort((a, b) => b[1] - a[1]).map(([k, v]) => `  ${k.padEnd(12)} ${v}`).join('\n') || '  none');

console.log('\nThe 15 slowest turns:');
for (const r of [...rows].sort((a, b) => b.total - a.total).slice(0, 15)) {
  const laps = Object.entries(r.laps).filter(([k]) => k !== 'total').map(([k, v]) => `${k} ${v}`).join(', ');
  console.log(`  ${sec(r.total).padStart(6)}  ${r.at.slice(0, 16)}  ${r.service.padEnd(6)} ${r.engine.padEnd(15)} ${r.kind.padEnd(26)} ${r.setup.padEnd(10)} step ${r.step ?? '-'}  [${laps}]`);
}

// What the new log fields say (lines from builds of the server before 2026-12-08 have none)
const withWhy = rows.filter((r) => r.why !== '-');
console.log(`\nWhy each reply was written when asked, from the log fields (${withWhy.length} turns have them):`);
const asked = withWhy.filter((r) => r.kind === 'reply, written when asked' || r.kind === 'opening');
const byWhy = new Map<string, number[]>();
for (const r of asked) byWhy.set(`${r.kind.replace('reply, written ', '')}: ${r.why}`, [...(byWhy.get(`${r.kind.replace('reply, written ', '')}: ${r.why}`) ?? []), r.total]);
for (const [k, t] of [...byWhy].sort((a, b) => b[1].length - a[1].length)) console.log(`  ${k.padEnd(52)} ${String(t.length).padStart(3)} turns, median ${sec(q(t, 0.5))}, slowest ${sec(Math.max(...t))}`);
if (!asked.length) console.log('  none yet: needs the release of the log fields');

const chipAsked = rows.filter((r) => r.chipsHdr === 1);
console.log(`\nWord chips: ${chipAsked.length} turns arrived with x-fuori-chips: 1 (${rows.filter((r) => r.chipsHdr === 0).length} without).`);
if (chipAsked.length) {
  console.log(`  chips sent on ${chipAsked.filter((r) => (r.chipsSent ?? 0) > 0).length} of them; by build: ${[...new Set(chipAsked.map((r) => r.app || 'no build'))].map((a) => `${a} ${chipAsked.filter((r) => (r.app || 'no build') === a).length}`).join(', ')}`);
}
