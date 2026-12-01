// Designer prompts against 30a on Josh's two goals only (Josh, 2026-11-30: "specificity of place and cultural content… and
// second would be the quality of the answers"; the by-ear limit was Claude's, dropped). Visits already written; one call per
// pair picks the better visit on each goal. Only the six characters every round shares. For a squint, not a verdict.
//   npx tsx --env-file=.env.local tests/experiments/vs-30a.mts <30a folder> <round folder>...
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
import type { TreeTurn, Sentence } from '@/lib/app-tree';

const [barDir, ...dirs] = process.argv.slice(2);
type V = { where: string; level: number; tree: { header: string; turns: TreeTurn[]; windDown: TreeTurn }; problems?: string[] };
const load = (d: string) => ['visits-es-mx.json', 'visits-it.json'].flatMap((f) => (existsSync(join(d, f)) ? JSON.parse(readFileSync(join(d, f), 'utf8')) : [])).filter((v: V) => !v.problems) as V[];
const say = (ss: Sentence[]) => ss.map((s) => `${s.text} (${s.en})`).join(' ');
const show = (t: V['tree']) => [...t.turns, t.windDown].map((turn, i) => `${i === t.turns.length ? 'Goodbye' : `Turn ${i + 1}`}: ${say(turn.say)}${turn.answers.map((a, k) => `\n  The learner could say ${'AB'[k]}: ${a.text} (${a.en}) → ${say(a.reply)}`).join('')}`).join('\n');
const bar = load(barDir);
// The six characters of the six-visit cast: the ones every round has
const shared = (v: V) => dirs.every((d) => load(d).some((x) => x.where === v.where && x.level === v.level));
const schema = { type: 'object', additionalProperties: false, required: ['place', 'answers', 'why'], properties: { place: { type: 'string', enum: ['X', 'Y'] }, answers: { type: 'string', enum: ['X', 'Y'] }, why: { type: 'string' } } };

const rows = await Promise.all(dirs.map(async (dir) => {
  const pairs = load(dir).filter(shared).map((v) => ({ v, b: bar.find((x) => x.where === v.where && x.level === v.level) })).filter((p): p is { v: V; b: V } => !!p.b);
  const results = await Promise.all(pairs.map(async ({ v, b }) => {
    const mineIsX = v.where.length % 2 === 0;
    const [x, y] = mineIsX ? [v, b] : [b, v];
    const res = await anthropic.messages.stream({ model: CLAUDE_MODEL, max_tokens: 16000, messages: [{ role: 'user', content: `Two visits from a spoken game for learning a country's language and culture: the same character, at the same place, for a learner at level ${v.level} of six. The learner hears the character and says one of the two offered answers aloud at each turn; the English in brackets is help.

1. Place: which visit is more specific to this place and its culture: things true of this real place and its people (its food, customs, history, the work done here), rather than what could be said anywhere in the country?
2. Answers: which visit gives the learner better answers to say: answers an adult would use for a question about something specific and real about the place, its food, people or customs, not a bare yes/no, or a stock compliment?

Say X or Y for each, and why in one sentence.

# X
${show(x.tree)}

# Y
${show(y.tree)}` }], output_config: { format: { type: 'json_schema', schema } } } as Parameters<typeof anthropic.messages.stream>[0], { timeout: 900_000 }).finalMessage() as Parameters<typeof logUsage>[1] & Parameters<typeof replyText>[0];
    logUsage('vs-30a', res);
    const got = JSON.parse(replyText(res)) as { place: 'X' | 'Y'; answers: 'X' | 'Y'; why: string };
    return { where: v.where, level: v.level, place: (got.place === 'X') === mineIsX, answers: (got.answers === 'X') === mineIsX, why: got.why };
  }));
  return { dir, n: results.length, place: results.filter((r) => r.place).length, answers: results.filter((r) => r.answers).length, results };
}));
writeFileSync(join(barDir, 'vs-30a.json'), JSON.stringify(rows, null, 1));
for (const r of rows) console.log(`${r.dir.replace(/.*results\//, '')}: place ${r.place}/${r.n}, answers ${r.answers}/${r.n} against 30a`);
