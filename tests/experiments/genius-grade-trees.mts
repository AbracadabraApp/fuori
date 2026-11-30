// App Tree against production in the same terms (Josh, 2026-11-30: "Yes"): the fault and gold list the genius found in
// real production visits (genius-discover.mts, round 2), graded on App Tree trees (genius-headers.mts gen), one call per
// tree with the same grading brief, so the share of visits each entry is in can be set side by side.
//   npx tsx --env-file=.env.local tests/experiments/genius-grade-trees.mts <discovery folder> <trees folder>
// The discovery folder is in ~/fuori-archive (its examples quote learners); only its definitions are read here.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TreeTurn, Sentence } from '@/lib/app-tree';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';

type Entry = { id: string; name: string; definition: string };
type Tree = { country: string; id: string; header: string; turns: TreeTurn[]; windDown: TreeTurn };
const [discDir, treeDir] = [process.argv[2], process.argv[3]];
const d = JSON.parse(readFileSync(join(discDir, 'discovery.json'), 'utf8')) as { faults: Entry[]; gold: Entry[] };
const prodGrades = JSON.parse(readFileSync(join(discDir, 'grades.json'), 'utf8')) as { visit: string; counts: { id: string; n: number }[] }[];
const trees: Tree[] = readdirSync(treeDir).filter((f) => /^trees-.*\.json$/.test(f)).flatMap((f) => JSON.parse(readFileSync(join(treeDir, f), 'utf8')));

const say = (ss: Sentence[]) => ss.map((s) => `${s.text} (${s.en})`).join(' ');
const show = (t: Tree) => `HEADER: ${t.header}\n${[...t.turns, t.windDown].map((turn, i) => `CHARACTER (turn ${i + 1}${i === t.turns.length ? ', wind-down' : ''}): ${say(turn.say)}${turn.answers.length ? `\n  [answers offered: ${turn.answers.map((a) => `${a.text} (${a.en})`).join(' | ')}]` : ''}${turn.answers.map((a, k) => `\n  if the learner says ${'AB'[k]}: CHARACTER: ${say(a.reply)}`).join('')}`).join('\n')}`;
const defs = [...d.faults, ...d.gold].map((e) => `${e.id} ${e.name}: ${e.definition}`).join('\n');
// The same brief as the production grade, said for a visit written ahead: both replies at each fork are read
const brief = (v: string) => `Below is one visit from a voice-first language-learning game (a character speaks; a learner answers by voice), written ahead as a tree: each character turn offers two answers, and the character's reply to each is given; the visit then goes on from either. There are no learner lines of their own. And a list of things to count, faults (F) and good moments (G), each with its definition.

For every entry in the list, count how many times it happens in this visit by its definition alone (0 if never; count instances, not turns, unless the definition says per turn), and quote each instance exactly (at most three quotes). Count only what the definition describes; don't stretch it. An entry that needs a learner's own words (a garble, a request, a complaint) is 0.

# The list
${defs}

# The visit
${v}`;
const schema = { type: 'object', additionalProperties: false, required: ['counts'], properties: { counts: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'n', 'quotes'], properties: { id: { type: 'string' }, n: { type: 'integer' }, quotes: { type: 'array', items: { type: 'string' } } } } } } };

async function grade(t: Tree) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 16000, messages: [{ role: 'user', content: brief(show(t)) }], output_config: { format: { type: 'json_schema', schema } } } as Parameters<typeof anthropic.messages.create>[0], { timeout: 600_000 }) as Parameters<typeof logUsage>[1] & Parameters<typeof replyText>[0];
      logUsage('genius-grade-trees', res);
      return { id: t.id, counts: (JSON.parse(replyText(res)) as { counts: { id: string; n: number; quotes: string[] }[] }).counts };
    } catch (err) {
      if (attempt >= 2) throw err;
      console.error(`retry: ${(err as Error).message}`);
    }
  }
}
const out: Awaited<ReturnType<typeof grade>>[] = [];
let next = 0;
await Promise.all(Array.from({ length: 6 }, async () => { while (next < trees.length) { const t = trees[next++]; out.push(await grade(t)); process.stdout.write('.'); } }));
console.log('');
writeFileSync(join(treeDir, 'grades-vs-production.json'), JSON.stringify(out, null, 1));
const share = (rows: { counts: { id: string; n: number }[] }[], id: string) => rows.filter((r) => (r.counts.find((c) => c.id === id)?.n ?? 0) > 0).length / rows.length;
const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(4);
const quote = (id: string) => out.flatMap((r) => (r.counts.find((c) => c.id === id)?.quotes ?? []).slice(0, 1)).slice(0, 2).map((q) => `"${q.slice(0, 90)}"`).join(' · ');
const lines = [`Share of visits with each entry: production (${prodGrades.length} real visits) vs App Tree (${out.length} trees, step 3)`, ''];
for (const [title, list] of [['FAULTS', d.faults], ['GOLD', d.gold]] as const) {
  lines.push(title);
  for (const e of list) lines.push(`${pct(share(prodGrades, e.id))} → ${pct(share(out, e.id))}  ${e.id} ${e.name}${share(out, e.id) > 0 ? `\n              ${quote(e.id)}` : ''}`);
  lines.push('');
}
writeFileSync(join(treeDir, 'vs-production.txt'), lines.join('\n'));
console.log(lines.join('\n'));
