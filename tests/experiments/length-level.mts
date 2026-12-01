// Length at level, level 1 first (Josh, 2026-12-01: "lets see if it can hold length"; "pick a level to solve first").
// Josh's table: levels 1–2, one or two sentences then the question. Side by side on the same characters: 30c as live
// ("Speak briefly.") and 30c with that line in its place, worded as one unit so the sentences lead into the question
// (Josh: "it should think of the 2 sentences and question as a unit"). Counted by code: sentences in each turn's say
// list (question included, so 2–3 is in the table), words, replies and the wind-down apart. A direction count, no card.
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/length-level.mts <out dir> [characters=6]
import { mkdirSync, writeFileSync } from 'node:fs';
import { cities, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { writeWholeTree, type Sentence, type TreeTurn } from '@/lib/app-tree';
import { readPromptFile, fill } from '@/lib/prompts/template';
import { withDialogueRules } from '@/lib/dialogue/rules';

const LEVEL = 1;
const LINE = 'At this level, each turn is one or two short sentences that lead into its question.';
const [dir, nArg] = process.argv.slice(2);
const N = Number(nArg ?? 6);
mkdirSync(dir, { recursive: true });

const base = withDialogueRules(fill(readPromptFile('app-tree.md').block('System'), { country: language.card.country, language: language.name }));
if (!base.includes('Speak briefly.')) throw new Error('30c no longer says "Speak briefly."');
const versions = { '30c': base, 'level-line': base.replace('Speak briefly.', LINE) };

// One character from each of the first N shown cities, the first place that has one
const cast = cities.flatMap((c) => { const p = c.places.find((pl) => characterForVisit(c.id, pl.id)); return p ? [characterForVisit(c.id, p.id)!] : []; }).slice(0, N);

const words = (ss: Sentence[]) => ss.reduce((n, s) => n + s.text.replace(/\*/g, '').split(/\s+/).filter(Boolean).length, 0);
const rows: string[] = [];
const out: Record<string, unknown[]> = {};
for (const [name, system] of Object.entries(versions)) {
  const trees = await Promise.all(cast.map(async (c) => {
    try { return { c, tree: await writeWholeTree(c, LEVEL, undefined, new Date(), system) }; }
    catch (e) { console.log(`${name} ${c.name}: ${(e as Error).message}`); return undefined; }
  }));
  out[name] = trees.filter(Boolean).map((t) => ({ who: `${t!.c.name}, ${t!.c.role}`, turns: t!.tree.turns, windDown: t!.tree.windDown }));
  const turns: TreeTurn[] = trees.flatMap((t) => t?.tree.turns ?? []);
  const said = turns.map((t) => t.say.length);
  const inTable = said.filter((n) => n >= 2 && n <= 3).length;
  const replies = turns.flatMap((t) => t.answers.map((a) => a.reply.length));
  const wind = trees.flatMap((t) => (t ? [t.tree.windDown.say.length] : []));
  const avg = (xs: number[]) => (xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)).toFixed(1);
  const dist = (xs: number[]) => Object.entries(xs.reduce<Record<number, number>>((m, x) => ({ ...m, [x]: (m[x] ?? 0) + 1 }), {})).map(([k, v]) => `${k}:${v}`).join(' ');
  rows.push(`| ${name} | ${trees.filter(Boolean).length} | ${inTable}/${said.length} | ${dist(said)} | ${avg(turns.map((t) => words(t.say)))} | ${Math.max(...turns.map((t) => words(t.say)))} | ${avg(replies)} | ${dist(wind)} |`);
}
const table = [`Level ${LEVEL}, ${process.env.COUNTRY ?? 'it'}, ${cast.length} characters: ${cast.map((c) => c.name).join(', ')}`, '',
  '| version | trees | turns 2–3 sentences (Q included) | sentences per turn (n:turns) | words per turn, avg | words, longest turn | reply sentences, avg | wind-down sentences |',
  '|---|---|---|---|---|---|---|---|', ...rows].join('\n');
console.log(table);
writeFileSync(`${dir}/counts.md`, table + '\n');
writeFileSync(`${dir}/trees.json`, JSON.stringify(out, null, 1));
