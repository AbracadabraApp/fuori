// One round of the designer (docs/ideas/creator-designer.md): taught the game and the approved answers to his questions, he
// writes his rules (the game's design, for himself) and then his prompt from them. From round 2 he also has his own
// earlier rules, prompt and visits, from the round he's continuing (chosen by score out of his sight; never why), and is
// asked only whether each is an engaging conversation (Josh, 2026-11-30: "I'd let him go. Maybe just have him read and ask
// if this is an engaging conversation"). Then
// the visits are written from his prompt and judged for Josh and Claude only.
//   npx tsx --env-file=.env.local tests/experiments/designer-round.mts <folder> <round>
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
import type { TreeTurn, Sentence } from '@/lib/app-tree';
import { TAUGHT, BRIEF } from './designer-game.mjs';
import { MAX_SENTENCES } from './creator-game.mjs';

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
  // The fresh line keeps the best by head-to-head wins against its seed (Josh: "Go"), with a guardrail: questions about the
  // learner's life at 8 of 10 or better; QA's share breaks ties
  if (process.env.FRESH_SEED && existsSync(join(d, 'h2h.json'))) {
    const qv = (JSON.parse(r(join(d, 'qa.json'))) as { visits: { checks: { goal: string; met: boolean }[] }[] }).visits;
    const h = JSON.parse(r(join(d, 'h2h.json'))) as { wins: number; of: number; broken?: string[] };
    // Nothing that worked broken (the three-way head to head reports it); older rounds: the learner-question guardrail
    if (h.broken ? h.broken.length : qv.filter((v) => v.checks.find((c) => c.goal === 'personal')?.met).length < 0.8 * qv.length) return -1;
    const c = qv.flatMap((v) => v.checks);
    return h.wins / h.of + c.filter((x) => x.met).length / c.length / 100;
  }
  const c = (JSON.parse(r(join(d, 'qa.json'))) as { visits: { checks: { met: boolean }[] }[] }).visits.flatMap((v) => v.checks);
  return c.filter((x) => x.met).length / c.length;
};
const earlier = readdirSync(folder).filter((f) => /^round-\d+$/.test(f) && Number(f.slice(6)) < n).map((f) => join(folder, f));
const from = earlier.sort((a, b) => score(b) - score(a))[0];
const visitsOf = (d: string) => ['visits-es-mx.json', 'visits-it.json'].flatMap((f) => (existsSync(join(d, f)) ? JSON.parse(r(join(d, f))) : [])) as { country: string; level: number; tree: { header: string; turns: TreeTurn[]; windDown: TreeTurn } }[];
// A fresh line (Josh, 2026-11-30: "What about starting from scratch but with output from 5"; "Go"): FRESH_SEED=<a round folder>;
// its first round sees only that round's visits, not the rules or prompt that made them, and writes new ones from scratch
const FRESH = process.env.FRESH_SEED;
// The brief (Josh, 2026-11-30): a line with brief-answers.md gets it in front of him every round, with his questions on it
// and the approved answers, and reads his visits against its three points
const briefed = existsSync(join(folder, 'brief-answers.md'));
const brief = briefed ? `\n\n${BRIEF}\n\n## Your questions on it, and the answers\n${r(join(folder, 'brief-response.md'))}\n\n${r(join(folder, 'brief-answers.md'))}` : '';
const ask2 = briefed ? 'Read your visits. Is each one specific to its place and its culture? Are the answers the learner says worth saying? Could a learner at that level follow it by ear?' : 'Read your visits. Is each one an engaging conversation, and could a learner at that level follow it by ear?';
const seeded = FRESH && !from ? `\n\n## Visits from an earlier design of yours\n${visitsOf(FRESH).map((v) => `# ${v.tree.header.split('.')[0]} (level ${v.level})\n${show(v.tree)}`).join('\n\n')}\n\n${ask2} Then design the game again from scratch.` : '';
const before = seeded || (from ? `\n\n## Your design so far\n### Your rules\n${r(join(from, 'rules.md'))}\n\n### Your prompt\n${r(join(from, 'instructions.txt'))}\n\n### The visits your prompt made\n${visitsOf(from).map((v) => `# ${v.tree.header.split('.')[0]} (level ${v.level})\n${show(v.tree)}`).join('\n\n')}\n\n${ask2}` : '');

// Edits from round 4 (Josh, 2026-11-30: "He should make edits. He can stop at 1k words. Each turn just allows 1 addition
// requires 2 deletions"): his prompt is shown numbered by sentence; he returns edits, not a new prompt; code applies them
// and checks at most one addition, which costs two deletions while the prompt is over 1,000 words. Edits to a sentence
// are free. Every round's additions, deletions and edits are logged (edits.md) and he sees the log of earlier rounds.
const EDIT_FROM = FRESH ? 2 : 4, LIMIT = 1000;
// From round 5 (Josh, 2026-11-30: "Should he be able to edit more per test 3 adds 6 deletes"; "Go"): three additions
// while the prompt is over 1,000 words, one at or under it; paid for in characters (below)
const editing = n >= EDIT_FROM && !!from;
const words = (t: string) => t.split(/\s+/).filter(Boolean).length;
// Shrink (Josh, 2026-11-30: "come back and ask him to shrink it"; "Go"): from round 7, a prompt over the limit is shortened
// before he edits it, with the shrink-to-tie request that took 1,024 words to 500 on the first try; code checks the count
const SHRINK_FROM = FRESH ? 1 : 7;
const shrinkLog: string[] = [];
// He cuts by proportion, not to the number (Josh, "Prompts don't count well"): asked for 1,000 from 2,258 words, three tries
// came back at 1,693, 1,655 and 1,587; asked for 1,671, at 2,151, 2,047 and 2,008. So he's always asked for the limit, once a
// round, and whatever comes back is taken if it's shorter; the rounds bring it down to the limit
async function shrink(text: string): Promise<string> {
  const res = await anthropic.messages.stream({ model: CLAUDE_MODEL, max_tokens: 64000, messages: [{ role: 'user', content: `${TAUGHT}

## Your instructions for the visit model (${words(text)} words)
${text}

## Your task
Shorten these instructions to at most ${LIMIT} words so they make the same visits they make now. Don't fix, improve or add anything: only shorten. Merge what repeats, drop what the game facts above already say, and say each thing in fewer words; where something has to go, drop what does least. Keep the same form you wrote them in.

Return them between <instructions> and </instructions>.` }] }, { timeout: 1_200_000 }).finalMessage();
  logUsage('designer-shrink', res);
  const got = tag(replyText(res), 'instructions');
  if (got && words(got) < words(text)) { shrinkLog.push(`Shrunk ${words(text)} → ${words(got)} words.`); console.log(`round ${n}: shrunk ${words(text)} → ${words(got)} words`); return got; }
  console.log(`round ${n}: shrink came back at ${words(got)} words, not shorter; kept ${words(text)}`);
  return text;
}
const start = from ? r(join(from, 'instructions.txt')).trimEnd() : '';
const prev = editing && n >= SHRINK_FROM && words(start) > LIMIT ? await shrink(start) : start;
// Sentences keep their line: a line's sentences are joined back with spaces, lines with newlines
const lines = prev.split('\n').map((line) => (line.trim() ? line.split(/(?<=[.!?])\s+(?=\S)/) : []));
const numbered: { id: number; line: number; text: string }[] = [];
const MAX_ADD = n >= (FRESH ? 2 : 5) && words(prev) > LIMIT ? 3 : 1;
lines.forEach((ss, li) => ss.forEach((t) => numbered.push({ id: numbered.length + 1, line: li, text: t })));
const log = readdirSync(folder).filter((f) => /^round-\d+$/.test(f) && Number(f.slice(6)) < n).sort((x, y) => Number(x.slice(6)) - Number(y.slice(6))).map((f) => join(folder, f, 'edits.md')).filter(existsSync).map((f) => r(f)).join('\n');
type Ops = { add: { after: number; text: string }[]; del: number[]; edit: { id: number; text: string }[] };
function parse(text: string): Ops {
  const ops: Ops = { add: [], del: [], edit: [] };
  for (const line of text.split('\n').map((x) => x.trim()).filter(Boolean)) {
    let m;
    if ((m = /^ADD after (\d+):\s*(.+)$/i.exec(line))) ops.add.push({ after: Number(m[1]), text: m[2] });
    else if ((m = /^DELETE (\d+)/i.exec(line))) ops.del.push(Number(m[1]));
    else if ((m = /^EDIT (\d+):\s*(.+)$/i.exec(line))) ops.edit.push({ id: Number(m[1]), text: m[2] });
  }
  return ops;
}
function apply(ops: Ops): string {
  const out = lines.map(() => [] as string[]);
  for (const s of numbered) {
    if (!ops.del.includes(s.id)) out[s.line].push(ops.edit.find((e) => e.id === s.id)?.text ?? s.text);
    for (const a of ops.add.filter((x) => x.after === s.id)) out[s.line].push(a.text);
  }
  for (const a of ops.add.filter((x) => x.after === 0)) out[0].unshift(a.text);
  return out.map((ss, i) => (lines[i].length ? ss.join(' ') : '')).filter((line, i) => line || !lines[i].length).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
function charges(ops: Ops): { added: number; gone: number } {
  const len = (id: number) => numbered.find((x) => x.id === id)?.text.length ?? 0;
  let added = ops.add.reduce((a, x) => a + x.text.length, 0), gone = [...new Set(ops.del)].reduce((a, id) => a + len(id), 0);
  for (const e of ops.edit) { if (ops.del.includes(e.id)) continue; const d = e.text.length - len(e.id); if (d > 0) added += d; else gone -= d; }
  return { added, gone };
}
function editProblems(ops: Ops): string[] {
  const out: string[] = [];
  const ids = new Set(numbered.map((x) => x.id));
  if (ops.add.length > MAX_ADD) out.push(`${ops.add.length} additions; ${MAX_ADD} allowed`);
  // The character rule (five gone for each added) ran rounds 5-6; from round 7 the limit is a game rule with a shrink step
  if (n < SHRINK_FROM) { const { added, gone } = charges(ops); if (words(prev) > LIMIT && gone < 5 * added) out.push(`you added ${added} characters and removed ${gone}; while the prompt is over ${LIMIT} words, ${5 * added} must go for ${added} added`); }
  for (const id of [...ops.del, ...ops.edit.map((e) => e.id)]) if (!ids.has(id)) out.push(`there is no sentence ${id}`);
  if (!ops.add.length && !ops.del.length && !ops.edit.length) out.push('no edits');
  return out;
}

const ask = (task: string) => anthropic.messages.stream({ model: CLAUDE_MODEL, max_tokens: 64000, messages: [{ role: 'user', content: `${TAUGHT}

## Your questions, and the answers
${r(join(folder, 'questions.md'))}

${r(join(folder, 'answers.md'))}${brief}${before}

${task}` }] }, { timeout: 1_200_000 }).finalMessage();

const FREE = `## Now
First write your rules: the game's design in your own words, for yourself (what a visit is, what makes one good, how the levels grow, what the learner takes away). The characters never see them. Then write your prompt from your rules: the instructions the visit model reads before every visit. Return them between <rules> and </rules> and between <prompt> and </prompt>. If you need to know something more before you can, ask instead, between <questions> and </questions>.`;
const EDITS = `${log ? `## Your edits so far\n${log}\n\n` : ''}## Your prompt, sentence by sentence (${words(prev)} words)
${numbered.map((x) => `[${x.id}] ${x.text}`).join('\n')}

## Now
First write your rules: the game's design in your own words, for yourself; they're yours to rewrite freely. Then edit your prompt. You may edit any sentence. You may add at most ${MAX_ADD === 1 ? 'one new sentence' : `${MAX_ADD} new sentences`}. ${n < SHRINK_FROM ? `While the prompt is over ${LIMIT} words, for every character you add (a new sentence, or an edit that makes a sentence longer) five must go (deleted sentences, or edits that make a sentence shorter).` : `Keep it within ${LIMIT} words.`} Return the rules between <rules> and </rules>, then your edits between <edits> and </edits>, one per line:
EDIT <n>: <the sentence as it should read>
DELETE <n>
ADD after <n>: <the new sentence>
Then between <why> and </why> one line for each edit, deletion or addition saying why.`;

let out = '', prompt = '', ops: Ops = { add: [], del: [], edit: [] }, again = '';
for (let attempt = 0; attempt < 3; attempt++) {
  const res = await ask(editing ? EDITS + again : FREE);
  logUsage('designer-round', res);
  out = replyText(res);
  if (!editing) { prompt = tag(out, 'prompt'); break; }
  ops = parse(tag(out, 'edits'));
  const bad = editProblems(ops);
  if (!bad.length) { prompt = apply(ops); break; }
  again = `\n\n## Your last edits broke the rules: ${bad.join('; ')}\n${tag(out, 'edits')}\nEdit again within the rules.`;
  console.log(`round ${n}: ${bad.join('; ')}; asking again`);
}
if (tag(out, 'questions') && !prompt) { writeFileSync(join(dir, 'questions.md'), `${tag(out, 'questions')}\n`); console.log(`round ${n}: he has questions:\n${tag(out, 'questions')}`); process.exit(0); }
if (!tag(out, 'rules') || !prompt) throw new Error(`round ${n}: no <rules> or prompt:\n${out.slice(0, 500)}`);
// A from-scratch prompt over the limit (the fresh line) is shrunk once
if (!editing && FRESH && words(prompt) > LIMIT) prompt = await shrink(prompt);
// After his edits: if they grew it past where the round started and over the limit, shrink once more
if (editing && n >= SHRINK_FROM && words(prompt) > Math.max(LIMIT, words(prev))) prompt = await shrink(prompt);
writeFileSync(join(dir, 'rules.md'), `${tag(out, 'rules')}\n`);
writeFileSync(join(dir, 'instructions.txt'), `${prompt}\n`);
if (editing) {
  const byId = (id: number) => numbered.find((x) => x.id === id)?.text ?? '?';
  const ch = charges(ops);
  writeFileSync(join(dir, 'edits.md'), `### Round ${n} (${words(prev)} → ${words(prompt)} words; ${ch.added} characters added, ${ch.gone} gone)\n${[
    ...ops.add.map((a) => `- Added after ${a.after}: ${a.text}`),
    ...[...new Set(ops.del)].map((id) => `- Deleted ${id}: ${byId(id)}`),
    ...ops.edit.map((e) => `- Edited ${e.id}: ${byId(e.id)} → ${e.text}`),
  ].join('\n')}${shrinkLog.length ? `\n${shrinkLog.join(' ')}` : ''}\nWhy:\n${tag(out, 'why')}\n`);
}
if (from) writeFileSync(join(dir, 'from.txt'), `${from}\n`);
console.log(`round ${n}: rules ${words(tag(out, 'rules'))} words, prompt ${words(prompt)} words${editing ? ` (from ${words(prev)}; ${ops.add.length} added, ${new Set(ops.del).size} deleted, ${ops.edit.length} edited)` : ''}${from ? `, continuing ${from}` : ''}`);
// Both countries at once, then QA per visit, no reader (Josh, 2026-11-30: "maybe we just separate read from the chain. I want
// the creator to churn")
const run = (args: string[], env: NodeJS.ProcessEnv) => new Promise<void>((ok, fail) => spawn('npx', args, { env, stdio: ['ignore', 'inherit', 'inherit'] }).on('exit', (code) => (code ? fail(new Error(`${args.join(' ')}: exit ${code}`)) : ok())));
const writeVisits = () => Promise.all(['es-mx', 'it'].map((country) => run(['tsx', '--env-file=.env.local', 'tests/experiments/creator-visits.mts', dir], { ...process.env, COUNTRY: country, DESIGNER: '1', ...(n >= 3 || FRESH ? { NO_TRAITS: '1' } : {}) })));
await writeVisits();
// The limit, checked by code before QA (Josh, 2026-11-30: "You could also stop on limit line going over and tell him why it
// failed"): every turn the learner hears (the reply, what comes next, the question) against its level's limit; if any is
// over, he's shown each one and revises his prompt, the visits are written again, up to two fixes
const overLimit = () => visitsOf(dir).filter((v) => !(v as { problems?: string[] }).problems).flatMap((v) => {
  const t = v.tree.turns;
  const heard = [t[0]?.say ?? [], ...t.slice(1).flatMap((turn, i) => t[i].answers.map((a) => [...a.reply, ...turn.say]))];
  return heard.map((ss, i) => ({ ss, i })).filter(({ ss }) => ss.length > MAX_SENTENCES[v.level]).map(({ ss, i }) => `- ${v.tree.header.split(',')[0]}, level ${v.level}, turn ${i === 0 ? 1 : Math.ceil(i / 2) + 1}: ${ss.length} sentences, limit ${MAX_SENTENCES[v.level]}: ${ss.map((x) => x.text).join(' ')}`);
});
for (let fix = 0; fix < 2; fix++) {
  const over = overLimit();
  if (!over.length) break;
  console.log(`round ${n}: ${over.length} turns over the limit; back to him (fix ${fix + 1})`);
  const res = await anthropic.messages.stream({ model: CLAUDE_MODEL, max_tokens: 64000, messages: [{ role: 'user', content: `${TAUGHT}${brief}

## Your instructions for the visit model (${words(prompt)} words)
${prompt}

## Your visits broke the limit
Every turn the learner hears (your reply to their answer, what comes next and the question) must fit its level's sentence count. These turns didn't:
${over.slice(0, 12).join('\n')}${over.length > 12 ? `\n(and ${over.length - 12} more)` : ''}

Revise your instructions so every turn fits, changing only what's needed, within ${LIMIT} words. Return them between <instructions> and </instructions>, then between <why> and </why> one line on what you changed.` }] }, { timeout: 1_200_000 }).finalMessage();
  logUsage('designer-limit-fix', res);
  const fixed = tag(replyText(res), 'instructions');
  if (!fixed) break;
  prompt = words(fixed) > LIMIT ? await shrink(fixed) : fixed;
  writeFileSync(join(dir, 'instructions.txt'), `${prompt}\n`);
  writeFileSync(join(dir, `limit-fix-${fix + 1}.md`), `${over.length} turns over the limit\n${over.join('\n')}\n\nWhy: ${tag(replyText(res), 'why')}\n`);
  await writeVisits();
}
const still = overLimit().length;
if (still) console.log(`round ${n}: ${still} turns still over the limit after the fixes`);
await run(['tsx', '--env-file=.env.local', 'tests/experiments/creator-loop.mts', dir, 'judge'], { ...process.env, NO_READER: '1' });
if (FRESH) await run(['tsx', '--env-file=.env.local', 'tests/experiments/head-to-head.mts', FRESH, dir], { ...process.env });
// Did this round beat the best before it? The churn stops after two rounds that don't (Josh, 2026-11-30: "Go")
const bestBefore = Math.max(-1, ...earlier.map(score));
console.log(score(dir) > bestBefore ? `IMPROVED on the best earlier round` : `NOT IMPROVED on the best earlier round`);
