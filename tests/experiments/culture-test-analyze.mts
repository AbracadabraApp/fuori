// Applies the culture read (tests/conversations/culture-read.ts) to the results of model-compare/culture-test.mjs: per arm and character, three visits.
// Run: COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/culture-test-analyze.mts [results file]
import fs from 'node:fs';
import { cultureRead } from '../conversations/culture-read';
import type { Visits } from '../conversations/measure';

const dir = new URL('./model-compare/results/', import.meta.url).pathname;
const file = process.argv[2] ?? dir + fs.readdirSync(dir).filter((f) => /^culture-2.*\.json$/.test(f)).sort().pop();
type Turn = { said: string; text: string };
type Run = { arm: string; id: string; who: string; visit: number; turns?: Turn[]; error?: string };
const runs = (JSON.parse(fs.readFileSync(file, 'utf8')) as Run[]).filter((r) => r.turns);
const sets = new Map<string, Run[]>();
for (const r of runs) sets.set(`${r.arm}|${r.id}`, [...(sets.get(`${r.arm}|${r.id}`) ?? []), r]);

const out: { arm: string; who: string; read: Awaited<ReturnType<typeof cultureRead>>; words: number }[] = [];
const jobs = [...sets.entries()].map(([k, rs]) => async () => {
  const [arm, id] = k.split('|');
  rs.sort((a, b) => a.visit - b.visit);
  const visits: Visits = rs.map((r) => r.turns!.flatMap((t) => [{ who: 'learner' as const, text: t.said }, { who: 'npc' as const, text: t.text }]));
  const words = rs.flatMap((r) => r.turns!).reduce((a, t) => a + t.text.split(/\s+/).length, 0) / rs.flatMap((r) => r.turns!).length;
  out.push({ arm, who: rs[0].who, read: await cultureRead(visits, rs[0].who), words });
  console.log('read', k);
});
let next = 0;
await Promise.all([0, 1, 2].map(async () => { while (next < jobs.length) await jobs[next++](); }));

const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
const row = (label: string, rs: typeof out) => {
  const m = (g: (r: (typeof out)[number]) => number) => rs.reduce((a, r) => a + g(r), 0) / rs.length;
  return `| ${label} | ${rs.length} | ${f1(m((r) => r.words))} | ${f1(m((r) => r.read.items))} | ${f1(m((r) => r.read.particularOwn))} | ${Math.round(100 * m((r) => r.read.referenceShare))}% | ${f1(m((r) => r.read.repeats))} | ${f1(m((r) => r.read.stable))} | ${f1(m((r) => r.read.noise))} |`;
};
const head = '| | Sets | Words / reply | Items / visit | Particular + own / visit | Reference share | Repeats / set (3 visits) | Stable / visit | Noise / visit |\n|---|---|---|---|---|---|---|---|---|';
const arms = ['live', 'claude-same', 'claude-prod'];
const lines = ['By arm (mean over the characters)', head, ...arms.map((a) => row(a, out.filter((o) => o.arm === a)))];
lines.push('', 'By arm and character', head);
for (const a of arms) for (const w of [...new Set(out.map((o) => o.who))]) lines.push(row(`${a} / ${w}`, out.filter((o) => o.arm === a && o.who === w)));
const stamp = file.match(/culture-(.*)\.json/)![1];
fs.writeFileSync(`${dir}culture-read-${stamp}.json`, JSON.stringify(out, null, 2));
fs.writeFileSync(`${dir}culture-read-${stamp}.md`, lines.join('\n'));
console.log('\n' + lines.join('\n'));
