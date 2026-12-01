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
// Three judgements, one per point of the brief, each its own call so one point doesn't colour the others (Josh, 2026-11-30:
// "Build the three-way head-to-head based on the brief"; "can we get what we want out of the brief clearly without hurting
// what was already working well")
const POINTS = [
  { id: 'place', ask: 'Which visit is more specific to this place and its culture: things true of this real place and its people (its food, customs, history, the work done here), rather than what could be said anywhere in the country?' },
  { id: 'answers', ask: 'Which visit gives the learner better answers to say: answers an adult would use about something specific and real about the place, its food, people or customs, that carry the culture themselves, that they could say again to a real person there, two different real choices each time, at their level? Not a bare yes/no or a stock compliment.' },
  { id: 'ear', ask: 'Which visit could a learner at this level follow better by ear: language and turn length that fit the level, so they catch what is said and can answer?' },
];
const schema = { type: 'object', additionalProperties: false, required: ['better', 'why'], properties: { better: { type: 'string', enum: ['X', 'Y'] }, why: { type: 'string' } } };
const results = (await Promise.all(pairs.flatMap(({ v, b }) => POINTS.map(async (point) => {
  const mineIsX = v.where.length % 2 === 0;
  const [x, y] = mineIsX ? [v, b] : [b, v];
  const res = await anthropic.messages.stream({ model: CLAUDE_MODEL, max_tokens: 16000, messages: [{ role: 'user', content: `Two visits from a spoken game for learning a country's language and culture: the same character, at the same place, for a learner at level ${v.level} of six (level 1 knows almost nothing, level 6 is familiar with the language). The learner hears the character and says one of the two offered answers aloud at each turn; the English in brackets is help.

${point.ask} Say X or Y, and why in one sentence.

# X
${show(x.tree)}

# Y
${show(y.tree)}` }], output_config: { format: { type: 'json_schema', schema } } } as Parameters<typeof anthropic.messages.stream>[0], { timeout: 900_000 }).finalMessage() as Parameters<typeof logUsage>[1] & Parameters<typeof replyText>[0];
  logUsage('head-to-head', res);
  const got = JSON.parse(replyText(res)) as { better: 'X' | 'Y'; why: string };
  return { point: point.id, where: v.where, level: v.level, won: (got.better === 'X') === mineIsX, why: got.why };
}))));
const byPoint = Object.fromEntries(POINTS.map((p) => [p.id, results.filter((x) => x.point === p.id && x.won).length]));
const wins = results.filter((x) => x.won).length;

// Held: the QA goals the bar already passes, on the same visits; a drop of more than one visit is reported as broken
const HELD = ['length', 'yesno', 'personal', 'place', 'where', 'form'];
type Q = { visits: { visit: string; checks: { goal: string; met: boolean }[] }[] };
const qa = (d: string) => (existsSync(join(d, 'qa.json')) ? (JSON.parse(readFileSync(join(d, 'qa.json'), 'utf8')) as Q).visits : []);
// Matched by the character's name and the level (QA writes the visit's name itself, so the rest can differ)
const key = (q: Q['visits'][number]) => `${q.visit.split(',')[0].trim()}|${q.visit.match(/level (\d)/)?.[1]}`;
const mineQ = qa(dir), barQ = qa(barDir).filter((q) => mineQ.some((m) => key(m) === key(q)));
const rate = (vs: Q['visits'], g: string) => vs.filter((q) => q.checks.find((c) => c.goal === g)?.met).length;
if (barQ.length !== mineQ.length) console.log(`held: matched ${barQ.length} of ${mineQ.length} visits in the bar's QA`);
const broken = HELD.filter((g) => rate(barQ, g) - rate(mineQ, g) > 1).map((g) => `${g} ${rate(mineQ, g)}/${mineQ.length} vs ${rate(barQ, g)}/${barQ.length}`);

const name = `${basename(dirname(barDir))}/${basename(barDir)}`;
const n = pairs.length;
writeFileSync(join(dir, 'h2h.json'), JSON.stringify({ bar: barDir, wins, of: results.length, byPoint, pairs: n, broken, results }, null, 1));
const line = `Brief: place ${byPoint.place}/${n}, answers ${byPoint.answers}/${n}, by ear ${byPoint.ear}/${n}. Held: ${broken.length ? `broken ${broken.join(', ')}` : 'everything'} (against ${name})`;
writeFileSync(join(dir, 'h2h.md'), `${line}\n${results.map((x) => `- ${x.won ? 'WON' : 'lost'} ${x.point} ${x.where} level ${x.level}: ${x.why}`).join('\n')}\n`);
console.log(`${dir}: head to head ${line}`);
