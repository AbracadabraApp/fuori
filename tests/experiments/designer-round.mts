// One round of the designer (docs/creator-designer.md): taught the game and the approved answers to his questions, he
// writes his rules (the game's design, for himself) and then his prompt from them. From round 2 he also has his own
// earlier rules, prompt and visits, from the round he's continuing (chosen by score out of his sight; never why), and is
// asked only whether each is an engaging conversation (Josh, 2026-11-30: "I'd let him go. Maybe just have him read and ask
// if this is an engaging conversation"). Then
// the visits are written from his prompt and judged for Josh and Claude only.
//   npx tsx --env-file=.env.local tests/experiments/designer-round.mts <folder> <round>
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
import type { TreeTurn, Sentence } from '@/lib/app-tree';
import { TAUGHT } from './designer-game.mjs';

const [folder, roundArg] = process.argv.slice(2);
const n = Number(roundArg);
const dir = join(folder, `round-${n}`);
mkdirSync(dir, { recursive: true });
const r = (f: string) => readFileSync(f, 'utf8');
const tag = (t: string, name: string) => t.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1].trim() ?? '';
const say = (ss: Sentence[]) => ss.map((s) => `${s.text} (${s.en})`).join(' ');
const show = (t: { header: string; turns: TreeTurn[]; windDown: TreeTurn }) => [...t.turns, t.windDown].map((turn, i) => `${i === t.turns.length ? 'Goodbye' : `Turn ${i + 1}`}: ${say(turn.say)}${turn.answers.map((a, k) => `\n  The learner could say ${'AB'[k]}: ${a.text} (${a.en}) → ${say(a.reply)}`).join('')}`).join('\n');

// The round he continues from: the best-scoring earlier round (QA's share of goals met), out of his sight
const score = (d: string) => {
  if (!existsSync(join(d, 'qa.json'))) return -1;
  const c = (JSON.parse(r(join(d, 'qa.json'))) as { visits: { checks: { met: boolean }[] }[] }).visits.flatMap((v) => v.checks);
  return c.filter((x) => x.met).length / c.length;
};
const earlier = readdirSync(folder).filter((f) => /^round-\d+$/.test(f) && Number(f.slice(6)) < n).map((f) => join(folder, f));
const from = earlier.sort((a, b) => score(b) - score(a))[0];
const visitsOf = (d: string) => ['visits-es-mx.json', 'visits-it.json'].flatMap((f) => (existsSync(join(d, f)) ? JSON.parse(r(join(d, f))) : [])) as { country: string; level: number; tree: { header: string; turns: TreeTurn[]; windDown: TreeTurn } }[];
const before = from ? `\n\n## Your design so far\n### Your rules\n${r(join(from, 'rules.md'))}\n\n### Your prompt\n${r(join(from, 'instructions.txt'))}\n\n### The visits your prompt made\n${visitsOf(from).map((v) => `# ${v.tree.header.split('.')[0]} (level ${v.level})\n${show(v.tree)}`).join('\n\n')}\n\nRead your visits. Is each one an engaging conversation?` : '';

const res = await anthropic.messages.stream({ model: CLAUDE_MODEL, max_tokens: 32000, messages: [{ role: 'user', content: `${TAUGHT}

## Your questions, and the answers
${r(join(folder, 'questions.md'))}

${r(join(folder, 'answers.md'))}${before}

## Now
First write your rules: the game's design in your own words, for yourself (what a visit is, what makes one good, how the levels grow, what the learner takes away). The characters never see them. Then write your prompt from your rules: the instructions the visit model reads before every visit. Return them between <rules> and </rules> and between <prompt> and </prompt>. If you need to know something more before you can, ask instead, between <questions> and </questions>.` }] }, { timeout: 1_200_000 }).finalMessage();
logUsage('designer-round', res);
const out = replyText(res);
if (tag(out, 'questions') && !tag(out, 'prompt')) { writeFileSync(join(dir, 'questions.md'), `${tag(out, 'questions')}\n`); console.log(`round ${n}: he has questions:\n${tag(out, 'questions')}`); process.exit(0); }
if (!tag(out, 'rules') || !tag(out, 'prompt')) throw new Error(`round ${n}: no <rules> or <prompt>:\n${out.slice(0, 500)}`);
writeFileSync(join(dir, 'rules.md'), `${tag(out, 'rules')}\n`);
writeFileSync(join(dir, 'instructions.txt'), `${tag(out, 'prompt')}\n`);
if (from) writeFileSync(join(dir, 'from.txt'), `${from}\n`);
console.log(`round ${n}: rules ${tag(out, 'rules').split(/\s+/).length} words, prompt ${tag(out, 'prompt').split(/\s+/).length} words${from ? `, continuing ${from}` : ''}`);
for (const country of ['es-mx', 'it']) execFileSync('npx', ['tsx', '--env-file=.env.local', 'tests/experiments/creator-visits.mts', dir], { env: { ...process.env, COUNTRY: country, DESIGNER: '1', ...(n >= 3 ? { NO_TRAITS: '1' } : {}) }, stdio: ['ignore', 'inherit', 'inherit'] });
execFileSync('npx', ['tsx', '--env-file=.env.local', 'tests/experiments/creator-loop.mts', dir, 'judge'], { stdio: ['ignore', 'inherit', 'inherit'] });
