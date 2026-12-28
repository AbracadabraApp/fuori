// Calibrates the new culture read (tests/conversations/culture-read.ts) on the 2026-11-08 trials whose arms were read by hand at the time
// (docs/prompt-trials.md C3, C4): Don Ramón and Efrén (Mexico) with the here line's facts against the cut versions. The record's own reading:
// C3 "She says what the line gives her and almost nothing else… Don Ramón recites… tells all five in two turns"; C4 "A retold Zeferino on visit 2 of
// all 3 sets. B gave esquites, the market, the bells and mariachis. The count is the same, the kind isn't… a local's talk, not a guidebook's."
// So the read should show the fact-line arms with more reference-style items and more repeats, where the old count shows no difference.
// Reported, not deciding. Run: npx tsx --env-file=.env.local tests/experiments/culture-read-calibrate.mts   (COUNTRY=es-mx)
import fs from 'node:fs';
import { cultureRead } from '../conversations/culture-read';
import { cultureCount, type Visits } from '../conversations/measure';

const dir = new URL('./results/', import.meta.url).pathname;
type Entry = { place: string; label: string; visits: { transcript: string; lines?: unknown }[] };
const FILES: [string, string][] = [['C4', 'c4-run-2026-11-08T0446.json'], ['C3', 'c3-run-2026-11-08T0142.json']];

function toVisits(e: Entry): Visits {
  return e.visits.map((v) => v.transcript.split('\n').filter((l) => /^[^:]{1,40}: /.test(l)).map((l) => {
    const i = l.indexOf(': ');
    const speaker = l.slice(0, i);
    return { who: /^(sam|learner)$/i.test(speaker) ? ('learner' as const) : ('npc' as const), text: l.slice(i + 2) };
  }));
}

const rows: { trial: string; place: string; arm: string; read: Awaited<ReturnType<typeof cultureRead>>; old: number }[] = [];
const jobs: (() => Promise<void>)[] = [];
for (const [trial, f] of FILES) {
  const entries = JSON.parse(fs.readFileSync(dir + f, 'utf8')) as Entry[];
  for (const e of entries) {
    if (!/Ramón|Efrén/.test(e.place)) continue;
    const who = e.place.split(',')[0];
    jobs.push(async () => {
      const visits = toVisits(e);
      const [read, old] = await Promise.all([cultureRead(visits, who), cultureCount(visits, who)]);
      rows.push({ trial, place: who, arm: e.label, read, old: old.length / visits.length });
      console.log(`${trial} ${who} ${e.label} done`);
    });
  }
}
let next = 0;
await Promise.all([0, 1, 2].map(async () => { while (next < jobs.length) await jobs[next++](); }));

const f1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
const out: string[] = ['| Trial | Character | Arm | Sets | Old count / visit | Items / visit | Particular + own / visit | Reference share | Repeats / set | Stable / visit | Noise (gap per visit) |', '|---|---|---|---|---|---|---|---|---|---|---|'];
const keys = [...new Set(rows.map((r) => `${r.trial}|${r.place}|${r.arm.replace(/\d$/, '')}`))].sort();
for (const k of keys) {
  const [trial, place, arm] = k.split('|');
  const rs = rows.filter((r) => r.trial === trial && r.place === place && r.arm.replace(/\d$/, '') === arm);
  const m = (g: (r: (typeof rows)[number]) => number) => rs.reduce((a, r) => a + g(r), 0) / rs.length;
  out.push(`| ${trial} | ${place} | ${arm} | ${rs.length} | ${f1(m((r) => r.old))} | ${f1(m((r) => r.read.items))} | ${f1(m((r) => r.read.particularOwn))} | ${Math.round(100 * m((r) => r.read.referenceShare))}% | ${f1(m((r) => r.read.repeats))} | ${f1(m((r) => r.read.stable))} | ${f1(m((r) => r.read.noise))} |`);
}
fs.mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
fs.writeFileSync(`${dir}culture-read-calibration-${stamp}.json`, JSON.stringify(rows, null, 2));
console.log('\n' + out.join('\n'));
console.log(`\nsaved results/culture-read-calibration-${stamp}.json`);
