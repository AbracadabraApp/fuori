// Culture taught, production against the advised App Tree writer (Josh, 2026-12-01: "run a test for cultural content
// for the new prompt we're building against production. Use the smallest scale that you can get real signal"). The 20
// visits a version already written in vs-prod-20261201 (same characters, levels 1 and 4, both countries); the visit as
// heard down the path the learner took (the first offered answer each time, as the production harness plays), in
// English, read by the existing culture judge (tests/conversations/measure.ts cultureCount). Reported, not deciding.
//   npx tsx --env-file=.env.local tests/experiments/culture-vs-prod.mts it|es-mx
import { readFileSync, writeFileSync } from 'node:fs';
import { cultureCount } from '../conversations/measure';
const R = 'tests/experiments/results/vs-prod-20261201';
const c = process.env.COUNTRY === 'es-mx' ? 'mx' : 'it';
type S = { en: string }; type Turn = { say: S[]; answers: { en: string; reply: S[] }[] };
const rows: { who: string; level: number; version: string; taught: string[] }[] = [];
const jobs: Promise<void>[] = [];
for (const level of [1, 4]) {
  for (const v of JSON.parse(readFileSync(`${R}/prod-${c}-${level}.json`, 'utf8')) as { person: string; turns: { en: string }[] }[]) {
    const lines = v.turns.filter((t) => t.en).map((t) => ({ who: 'npc' as const, text: t.en }));
    jobs.push(cultureCount([lines], v.person).then((taught) => { rows.push({ who: v.person, level, version: 'production', taught }); }));
  }
  for (const t of JSON.parse(readFileSync(`${R}/tree-${c}-${level}/trees.json`, 'utf8')).consultant as { who: string; turns: Turn[]; windDown: Turn }[]) {
    if (t.turns.some((x) => !x.say.length)) continue;
    const lines: { who: 'npc' | 'learner'; text: string }[] = [];
    t.turns.forEach((x, i) => {
      const prev = i ? t.turns[i - 1].answers[0] : undefined;
      if (prev) lines.push({ who: 'learner', text: prev.en });
      lines.push({ who: 'npc', text: [...(prev?.reply ?? []), ...x.say].map((s) => s.en).join(' ') });
    });
    const who = t.who.split(',')[0];
    jobs.push(cultureCount([lines], who).then((taught) => { rows.push({ who, level, version: 'App Tree advised', taught }); }));
  }
}
await Promise.all(jobs);
writeFileSync(`${R}/culture-${c}.json`, JSON.stringify(rows, null, 1));
for (const v of ['production', 'App Tree advised']) {
  const r = rows.filter((x) => x.version === v); const n = r.map((x) => x.taught.length).sort((a, b) => a - b);
  console.log(`${c} ${v}: visits ${r.length}, things taught per visit median ${n[Math.floor(n.length / 2)]}, total ${n.reduce((a, b) => a + b, 0)}`);
}
for (const who of [...new Set(rows.map((r) => r.who))]) console.log(`  ${who}: ${rows.filter((r) => r.who === who).map((r) => `${r.version === 'production' ? 'P' : 'T'} ${r.taught.length}`).join(', ')}`);
