// Counts a filled reading sheet (path-read.mts's output with its Retell and Wince lines written in; method in
// docs/reading-visits.md): visits with something to retell, visits with a wince, and each named cause with the visits
// and turns it was seen in. A tag that isn't in reading-causes.mts stops the count, so a cause is always one of the
// named ones or a new one added on purpose.
//   npx tsx tests/experiments/reading-tally.mts <sheet.md> [key.json]
// With the key from a blind sheet (path-read.mts, KEY=), the counts are given per file.
//
// The lines:  **Retell:** named: the cuccìa for Santa Lucia; arrives: ends at the oven    (or: none)
//             **Wince:** t2 handover: "ask me whatever you want"; t5 world!: market at night    (or: none)
// A "!" after a wince's cause marks one a player would stop the visit over.
import { readFileSync } from 'node:fs';
import { RETELL, WINCE } from './reading-causes.mjs';

const [sheet, keyFile] = process.argv.slice(2);
if (!sheet) throw new Error('give a filled reading sheet');
const key: Record<string, string> = keyFile ? JSON.parse(readFileSync(keyFile, 'utf8')) : {};

type Mark = { cause: string; turn?: number; stops: boolean; note: string };
type Visit = { n: string; who: string; step: number; retell?: Mark[]; wince?: Mark[] };
const visits: Visit[] = [];
const items = (line: string) => line.replace(/^\*\*\w+:\*\*/, '').split(';').map((s) => s.trim()).filter(Boolean);

for (const line of readFileSync(sheet, 'utf8').split('\n')) {
  const head = line.match(/^## (\d+)\. (.+), step (\d)$/);
  if (head) { visits.push({ n: head[1], who: head[2], step: Number(head[3]) }); continue; }
  const v = visits.at(-1);
  if (!v) continue;
  const where = `visit ${v.n} (${v.who})`;
  if (line.startsWith('**Retell:**')) {
    v.retell = items(line).filter((x) => x !== 'none').map((x) => {
      const m = x.match(/^([\w-]+):\s*(.+)$/);
      if (!m || !RETELL[m[1]]) throw new Error(`${where}: "${x}" isn't "cause: what", with a cause from RETELL (${Object.keys(RETELL).join(', ')})`);
      return { cause: m[1], stops: false, note: m[2] };
    });
    if (!items(line).length) throw new Error(`${where}: Retell is empty; write "none" when there is nothing`);
  }
  if (line.startsWith('**Wince:**')) {
    v.wince = items(line).filter((x) => x !== 'none').map((x) => {
      const m = x.match(/^t(\d)\s+([\w-]+)(!?):\s*(.+)$/);
      if (!m || !WINCE[m[2]]) throw new Error(`${where}: "${x}" isn't "t<turn> cause: what", with a cause from WINCE (${Object.keys(WINCE).join(', ')})`);
      return { turn: Number(m[1]), cause: m[2], stops: !!m[3], note: m[4] };
    });
    if (!items(line).length) throw new Error(`${where}: Wince is empty; write "none" when there is nothing`);
  }
}
const unread = visits.filter((v) => !v.retell || !v.wince);
if (unread.length) throw new Error(`not read yet: ${unread.map((v) => v.n).join(', ')}`);

const groups = keyFile ? [...new Set(Object.values(key))] : [''];
for (const g of groups) {
  const vs = g ? visits.filter((v) => key[v.n] === g) : visits;
  if (g) console.log(`\n# ${g}`);
  const steps = [...new Set(vs.map((v) => v.step))].sort();
  const by = (f: (v: Visit) => boolean) => steps.map((s) => `step ${s}: ${vs.filter((v) => v.step === s && f(v)).length} of ${vs.filter((v) => v.step === s).length}`).join(', ');
  console.log(`\n${vs.length} visits read`);
  console.log(`Something to retell: ${vs.filter((v) => v.retell!.length).length} (${by((v) => v.retell!.length > 0)})`);
  console.log(`No wince: ${vs.filter((v) => !v.wince!.length).length} (${by((v) => !v.wince!.length)})`);
  console.log(`A wince a player would stop over: ${vs.filter((v) => v.wince!.some((w) => w.stops)).length}`);
  for (const [title, list, pick] of [['Retell', RETELL, (v: Visit) => v.retell!], ['Wince', WINCE, (v: Visit) => v.wince!]] as const) {
    console.log(`\n${title}, by cause (visits; marks)`);
    const rows = Object.keys(list).map((cause) => {
      const hits = vs.flatMap((v) => pick(v).filter((m) => m.cause === cause).map((m) => ({ v, m })));
      return { cause, visits: new Set(hits.map((h) => h.v.n)).size, hits };
    }).filter((r) => r.hits.length).sort((a, b) => b.visits - a.visits);
    for (const r of rows) {
      console.log(`- ${r.cause}: ${r.visits} visits; ${r.hits.length} marks`);
      for (const h of r.hits) console.log(`    ${h.v.n}. ${h.v.who}${h.m.turn ? `, turn ${h.m.turn}` : ''}${h.m.stops ? ' (stops)' : ''}: ${h.m.note}`);
    }
    if (!rows.length) console.log('- none');
  }
}
