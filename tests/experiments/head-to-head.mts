// Head to head (Josh, 2026-11-30: the 91% has little headroom; "Go"): a round's visits beside a bar's, the same character at
// the same level, shown as X and Y in an order fixed per pair, versions hidden. A judge picks the better conversation for the
// learner. The score is the round's wins out of the pairs; no ceiling, so a better design shows even when both pass every goal.
// Reported, never deciding on its own (CLAUDE.md: a judge only where nothing else can see it).
//   npx tsx --env-file=.env.local tests/experiments/head-to-head.mts <bar round folder> <round folder>
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
import type { TreeTurn, Sentence } from '@/lib/app-tree';

const [barDir, dir] = process.argv.slice(2);
type V = { country: string; where: string; level: number; tree: { header: string; turns: TreeTurn[]; windDown: TreeTurn }; problems?: string[] };
const load = (d: string) => ['visits-es-mx.json', 'visits-it.json'].flatMap((f) => (existsSync(join(d, f)) ? JSON.parse(readFileSync(join(d, f), 'utf8')) : [])) as V[];
const say = (ss: Sentence[]) => ss.map((s) => `${s.text} (${s.en})`).join(' ');
const show = (t: V['tree']) => [...t.turns, t.windDown].map((turn, i) => `${i === t.turns.length ? 'Goodbye' : `Turn ${i + 1}`}: ${say(turn.say)}${turn.answers.map((a, k) => `\n  The learner could say ${'AB'[k]}: ${a.text} (${a.en}) → ${say(a.reply)}`).join('')}`).join('\n');
const bar = load(barDir), mine = load(dir);
const pairs = mine.filter((v) => !v.problems).map((v) => ({ v, b: bar.find((x) => x.where === v.where && x.level === v.level && !x.problems) })).filter((p) => p.b) as { v: V; b: V }[];
// The order is fixed per pair, so a rerun asks the same question: the round's visit is X when the place's name is even in length
const schema = { type: 'object', additionalProperties: false, required: ['better', 'why'], properties: { better: { type: 'string', enum: ['X', 'Y'] }, why: { type: 'string' } } };
const results = await Promise.all(pairs.map(async ({ v, b }) => {
  const mineIsX = v.where.length % 2 === 0;
  const [x, y] = mineIsX ? [v, b] : [b, v];
  const res = await anthropic.messages.stream({ model: CLAUDE_MODEL, max_tokens: 16000, messages: [{ role: 'user', content: `Two visits from a spoken game for learning a country's language and culture: the same character, at the same place, for a learner at level ${v.level} of six (level 1 knows almost nothing, level 6 is familiar with the language). The learner hears the character and says one of the two offered answers aloud at each turn; the English in brackets is help.

Which visit is better for the learner: the conversation they'd rather keep going, that they could follow by ear at this level, and that leaves them able to say real things to real people there? Say X or Y, and why in one sentence.

# X
${show(x.tree)}

# Y
${show(y.tree)}` }], output_config: { format: { type: 'json_schema', schema } } } as Parameters<typeof anthropic.messages.stream>[0], { timeout: 900_000 }).finalMessage() as Parameters<typeof logUsage>[1] & Parameters<typeof replyText>[0];
  logUsage('head-to-head', res);
  const got = JSON.parse(replyText(res)) as { better: 'X' | 'Y'; why: string };
  return { where: v.where, level: v.level, won: (got.better === 'X') === mineIsX, why: got.why };
}));
const wins = results.filter((x) => x.won).length;
const name = `${basename(dirname(barDir))}/${basename(barDir)}`;
writeFileSync(join(dir, 'h2h.json'), JSON.stringify({ bar: barDir, wins, of: results.length, results }, null, 1));
writeFileSync(join(dir, 'h2h.md'), `Head to head against ${name}: ${wins} of ${results.length}\n${results.map((x) => `- ${x.won ? 'WON' : 'lost'} ${x.where} level ${x.level}: ${x.why}`).join('\n')}\n`);
console.log(`${dir}: head to head ${wins} of ${results.length} against ${name}`);
