// How easy is each version's language, by the existing level judge (lib/level.ts, "lines a beginner can follow")?
// Background only (Josh, 2026-12-01: "learner ability hasn't been a prompt criteria - its been length and language
// mix"; "you can - i don't mind the investigation"). Sets, in the language only: production step 1 (real visits since
// 11-16), 30c long at level 1, the editor's level-1 cut of level-1 drafts, and its level-1 cut of level-6 drafts.
// A line is what's heard after an answer (reply and next turn); production's is the turn with its English set aside.
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/level-bench.mts <conversations.json> <out.md> [lines=30]
import { readFileSync, writeFileSync } from 'node:fs';
import { cities } from '@/content';
import { beginnerKnows, sampleLines } from '@/lib/level';

type S = { text: string; en: string };
type Turn = { say: S[]; answers: { reply: S[] }[] };
const [convFile, out, nArg] = process.argv.slice(2);
const N = Number(nArg ?? 30);
const mx = process.env.COUNTRY === 'es-mx';
const R = 'tests/experiments/results';
const plain = (s: string) => s.replace(/\*/g, '').trim();
const heard = (trees: { turns: Turn[] }[]) => trees.flatMap((t) => t.turns.slice(1).flatMap((next, i) => t.turns[i].answers.map((a) => plain([...a.reply, ...next.say].map((x) => x.text).join(' '))))).filter(Boolean);

const ids = new Set(cities.map((c) => c.id));
const sents = (s: string) => (s ?? '').split(/(?<=[.!?…])\s+/).map((x) => x.trim()).filter(Boolean);
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim();
const production = (JSON.parse(readFileSync(convFile, 'utf8')) as { city_id: string; prompt_version?: string; turns: { who: string; text?: string; en?: string; steps?: { cluster?: number } }[] }[])
  .filter((c) => ids.has(c.city_id) && !(c.prompt_version ?? '').startsWith('app-tree'))
  .flatMap((c) => c.turns.filter((t) => t.who === 'npc' && t.steps?.cluster === 1 && t.text).map((t) => {
    const en = new Set(sents(t.en ?? '').map(norm));
    return sents(t.text!).filter((x) => !en.has(norm(x))).join(' ');
  })).filter(Boolean);

const c = mx ? 'mx' : 'it';
const sets: Record<string, string[]> = {
  'production, step 1 (real)': production,
  '30c long, level 1': heard(JSON.parse(readFileSync(`${R}/length-nol3-20261201/l1-${c}/trees.json`, 'utf8'))['30c']),
  'edited, level-1 draft': heard(JSON.parse(readFileSync(`${R}/edit-tree-20261201/l1-${c}/edited.json`, 'utf8'))),
  'edited, level-6 draft': heard(JSON.parse(readFileSync(`${R}/edit-v3-20261201/l1-${c}/edited.json`, 'utf8'))),
};
const rows: string[] = [];
for (const [name, lines] of Object.entries(sets)) {
  const pick = sampleLines(lines, N);
  const known = await Promise.all(pick.map((l) => beginnerKnows(l).catch(() => NaN)));
  const ok = known.filter((k) => !isNaN(k));
  const avg = ok.reduce((a, b) => a + b, 0) / Math.max(1, ok.length);
  rows.push(`| ${name} | ${ok.length} | ${Math.round(avg * 100)}% | ${ok.filter((k) => k >= 0.9).length}/${ok.length} |`);
}
const table = [`${mx ? 'Mexico' : 'Italy'}: the level judge on ${N} lines a set`, '', '| set | lines | words a beginner knows, avg | lines a beginner can follow (90%+ words) |', '|---|---|---|---|', ...rows].join('\n');
console.log(table);
writeFileSync(out, table + '\n');
