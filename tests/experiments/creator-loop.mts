// The creator loop (Josh, 2026-11-30: a loop, not an assembly line; "the evil genius is creating the game. He can't
// decide just to play the character"; "There's just one genius"; "It's a learning game that teaches language and
// culture"; no fault list, or only faults that recur across passes; the game facts: spoken, multilingual, levels, short
// for a total beginner to medium for someone familiar; "Set up one trial run").
// One round: the genius's current way of making visits → ten visits (the same characters every round, both countries,
// a mix of levels) → a reader, who doesn't see the instructions, says in plain words what a learner would notice → the
// genius sees everything so far and rewrites its way of working as freely as it likes. The game facts are fixed.
//   npx tsx --env-file=.env.local tests/experiments/creator-loop.mts <folder> [rounds]
// <folder>/round-0/instructions.txt is the start (the first creator draft); each round writes round-N/ and the next
// round's instructions. Visits are written per country in child processes (COUNTRY selects the content).
// Length (Josh, 2026-11-30: "I'd add the nudge and then cap if it doesn't hold"): the genius is told why short
// instructions matter here and to take out what QA no longer needs, and sees each round's word count; no cap yet.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
import type { TreeTurn, Sentence } from '@/lib/app-tree';
import { GAME, GOALS, LEVELS, MAX_SENTENCES } from './creator-game.mjs';

const [folder, roundsArg] = process.argv.slice(2);
const ROUNDS = ['bar', 'rejudge', 'capped', 'cast', 'judge'].includes(roundsArg) ? 0 : Number(roundsArg ?? 1);

const say = (ss: Sentence[]) => ss.map((s) => `${s.text} (${s.en})`).join(' ');
const show = (t: { header: string; turns: TreeTurn[]; windDown: TreeTurn }) => [...t.turns, t.windDown].map((turn, i) => `${i === t.turns.length ? 'Goodbye' : `Turn ${i + 1}`}: ${say(turn.say)}${turn.answers.map((a, k) => `\n  The learner could say ${'AB'[k]}: ${a.text} (${a.en}) → ${say(a.reply)}`).join('')}`).join('\n');
const r = (f: string) => readFileSync(f, 'utf8');
// What the learner hears before each turn of theirs: the first turn's lines, then the reply to each answer and the next turn
const heard = (t: { turns: TreeTurn[] }) => [t.turns[0].say, ...t.turns.slice(1).flatMap((turn, i) => t.turns[i].answers.map((a) => [...a.reply, ...turn.say]))].filter(Boolean);
const judged = GOALS.filter((g) => !('counted' in g));
/** The editor's rules, checked by code (as tests/experiments/genius-loop.mts did; Josh, 2026-11-30: "Use 500. Go"): the
 *  cap, plain sentences (no lists, headings, bullets or tables), no country or language named */
function editorProblems(text: string, cap: number): string[] {
  const out: string[] = [];
  const n = text.split(/\s+/).filter(Boolean).length;
  if (!text) out.push('no <instructions>');
  if (n > cap) out.push(`${n} words, over ${cap}`);
  if (/^\s*([-*•|]|\d+[.)]|#)/m.test(text)) out.push('a list, heading, bullet or table');
  if (/\b(Italy|Italian|Mexico|Mexican|Spanish|Italia|México|italiano|español)\b/i.test(text)) out.push('names a country or language');
  return out;
}

/** Share of all goal checks met in a judged round, 0 when it hasn't been judged */
const score = (d: string) => {
  if (!existsSync(join(d, 'qa.json'))) return 0;
  const checks = (JSON.parse(r(join(d, 'qa.json'))) as { visits: { checks: { met: boolean }[] }[] }).visits.flatMap((v) => v.checks);
  return checks.filter((c) => c.met).length / checks.length;
};
const pct = (x: number) => `${Math.round(x * 100)}%`;
const tag = (t: string, name: string) => t.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1].trim() ?? '';

async function ask(label: string, content: string, maxTokens: number): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      // Streamed, so a large max_tokens is allowed (20 visits: the reader's thinking used all of 32,000 and wrote nothing)
      const res = await anthropic.messages.stream({ model: CLAUDE_MODEL, max_tokens: Math.max(maxTokens, 64000), messages: [{ role: 'user', content }] }, { timeout: 1_800_000 }).finalMessage();
      logUsage(label, res);
      return replyText(res);
    } catch (err) {
      if (attempt >= 2) throw err;
      console.error(`${label}: retry after ${(err as Error).message}`);
    }
  }
}

/** Reader, QA and the length count on the visits in `dir` (visits-<country>.json); writes reader.md, qa.json, qa.md */
async function judge(dir: string) {
  const all = JSON.parse(r(join(dir, 'visits-es-mx.json'))).concat(JSON.parse(r(join(dir, 'visits-it.json')))) as { country: string; where: string; level: number; tree: { header: string; turns: TreeTurn[]; windDown: TreeTurn }; problems?: string[] }[];
  // A visit still broken after its rewrites is an engine fault, not the instructions': left out of the reader, QA and
  // the genius, and named in qa.md (round 2: Isabella's one-turn visit read as "cut off for length")
  const broken = all.filter((v) => v.problems), visits = all.filter((v) => !v.problems);
  const text = visits.map((v) => `# ${v.tree.header.split('.')[0]} (${v.country === 'it' ? 'Italy' : 'Mexico'}, level ${v.level})\n${show(v.tree)}`).join('\n\n');
  // Already judged (a rerun of the genius's step): read it back, no calls
  if (existsSync(join(dir, 'qa.json'))) {
    const done = JSON.parse(r(join(dir, 'qa.json'))) as { visits: { visit: string; checks: { goal: string; met: boolean; count: number; quote: string }[] }[] };
    return { text, missed: done.visits.flatMap((v) => v.checks.filter((c) => !c.met).map((c) => `${v.visit}: ${c.goal}`)) };
  }
  // The reader: no instructions, the game as a learner meets it, plain words with quotes, no fixes
  // The reader is out of the designer's chain (Josh, 2026-11-30: "maybe we just separate read from the chain"): NO_READER
  if (!process.env.NO_READER) {
  const report = await ask('creator-loop-reader', `You read visits from a spoken game for learning a country's language and culture. A learner visits a character at their place; the character speaks, and at each turn the learner says one of two offered answers aloud, and the character replies. Beginners climb six levels: level 1 is a total beginner, level 6 is someone familiar with the language. The English in brackets is there to help; the character speaks the language.

Read each visit as the learner would hear it. Say in plain words, with short quotes:
- what a learner would enjoy, remember or learn from;
- what they'd find dull, confusing, odd or off-putting, or that would make them not want to come back;
- whether the character sounds like a real person in that place;
- whether it can be followed by ear at its level.
Then, across all of them, what's good and what's wrong that comes up more than once. Don't propose fixes and don't score.

${text}`, 32000);
  writeFileSync(join(dir, 'reader.md'), report);
  }
  // QA: each visit against Josh's goals, met or not, with the line that shows it; the round passes when all are met
  const qaSchema = { type: 'object', additionalProperties: false, required: ['visits'], properties: { visits: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['visit', 'checks'], properties: { visit: { type: 'string' }, checks: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['goal', 'met', 'count', 'quote'], properties: { goal: { type: 'string', enum: judged.map((g) => g.id) }, met: { type: 'boolean' }, count: { type: 'integer' }, quote: { type: 'string' } } } } } } } } };
  // QA per visit, all at once (Josh, 2026-11-30: "Output1 to reader qa, output2 to reader qa"; "Yes"): each visit is judged on
  // its own anyway; one call for all of them took ~2 min and overflowed at 20 visits
  const one = (v: (typeof visits)[number]) => `# ${v.tree.header.split('.')[0]} (${v.country === 'it' ? 'Italy' : 'Mexico'}, level ${v.level})\n${show(v.tree)}`;
  const qa = { visits: await Promise.all(visits.map(async (v) => {
    const res = await anthropic.messages.stream({ model: CLAUDE_MODEL, max_tokens: 16000, messages: [{ role: 'user', content: `You check visits from a spoken game for learning a country's language and culture against the designer's goals. For this visit (named by its heading) and every goal, say whether the visit meets it; for the counting goals give the count; for a goal not met, quote the worst line; for a goal met, leave the quote empty. Judge by the goal alone; for language, judge the visit by its level's line below.\n\n# Goals\n${judged.map((g) => `- ${g.id}: ${g.goal}`).join('\n')}\n\n# The levels\n${LEVELS}\n\n# The visit\n${one(v)}` }], output_config: { format: { type: 'json_schema', schema: qaSchema } } } as Parameters<typeof anthropic.messages.stream>[0], { timeout: 900_000 }).finalMessage() as Parameters<typeof logUsage>[1] & Parameters<typeof replyText>[0];
    logUsage('creator-loop-qa', res);
    const got = JSON.parse(replyText(res)) as { visits: { visit: string; checks: { goal: string; met: boolean; count: number; quote: string }[] }[] };
    if (got.visits.length !== 1) throw new Error(`QA returned ${got.visits.length} visits for one`);
    return got.visits[0];
  })) };
  // Length by code: the longest turn against the level's limit, the band's top plus one (MAX_SENTENCES)
  if (qa.visits.length !== visits.length) throw new Error(`QA returned ${qa.visits.length} visits for ${visits.length}`);
  qa.visits.forEach((q, i) => {
    const v = visits[i], longest = heard(v.tree).sort((a, b) => b.length - a.length)[0] ?? [];
    q.checks.unshift({ goal: 'length', met: longest.length <= MAX_SENTENCES[v.level], count: longest.length, quote: `${longest.length} sentences, limit ${MAX_SENTENCES[v.level]}: ${longest.map((x) => x.text).join(' ')}` });
  });
  writeFileSync(join(dir, 'qa.json'), JSON.stringify(qa, null, 1));
  const missed = qa.visits.flatMap((v) => v.checks.filter((c) => !c.met).map((c) => `${v.visit}: ${c.goal}${c.count ? ` (${c.count})` : ''}: "${c.quote}"`));
  const qaText = `QA against the designer's goals: ${missed.length ? `${missed.length} goals missed` : 'every visit met every goal'}.\n${GOALS.map((g) => `- ${g.id} (${g.goal}): met in ${qa.visits.filter((v) => v.checks.find((c) => c.goal === g.id)?.met).length} of ${qa.visits.length}`).join('\n')}${broken.length ? `\nLeft out, broken after rewrites (not the instructions' fault): ${broken.map((v) => `${v.where} level ${v.level}`).join(', ')}` : ''}${missed.length ? `\nMissed:\n${missed.map((m) => `- ${m}`).join('\n')}` : ''}`;
  writeFileSync(join(dir, 'qa.md'), `${qaText}\n`);
  console.log(qaText.split('\n').slice(0, GOALS.length + 1).join('\n'));
  return { text, missed };
}

// The bar (Josh, 2026-11-30: "When I say production I mean app tree"; "30a"; "We can do both"): App Tree's own visits for
// the same cast, judged the same way, once, beside the rounds; the genius doesn't see them.
//   npx tsx --env-file=.env.local tests/experiments/creator-loop.mts <folder> bar 30a|30b
// The judge's own noise (Josh, 2026-11-30: "Go"): a round's visits judged again in a folder of their own
//   npx tsx --env-file=.env.local tests/experiments/creator-loop.mts <folder> rejudge <round>
// Best against capped (Josh, 2026-11-30: "Best vs. capped"): the best round's instructions condensed to a word cap by the
// genius, and the same instructions as they are, each writing fresh visits for the cast, judged the same way. The best
// round's own visits were its luckiest draw, so it's written again rather than compared as it stood.
//   npx tsx --env-file=.env.local tests/experiments/creator-loop.mts <folder> capped <round> <words>
// The deployment candidate on new characters (Josh, 2026-11-30: "3A vs 500 with new characters"; "Use 20"): App Tree 30a
// and the 500-word instructions, each writing visits for the cast in <cast file>, judged the same way
//   npx tsx --env-file=.env.local tests/experiments/creator-loop.mts <folder> cast <cast file> <instructions file>
if (roundsArg === 'cast') {
  const [castFile, instructions] = process.argv.slice(4);
  const env = { ...process.env, CREATOR_CAST: castFile };
  const bar = join(folder, 'cast-30a'), mine = join(folder, 'cast-500');
  for (const d of [bar, mine]) mkdirSync(d, { recursive: true });
  writeFileSync(join(mine, 'instructions.txt'), r(instructions));
  for (const country of ['es-mx', 'it']) {
    if (!existsSync(join(bar, `visits-${country}.json`))) execFileSync('npx', ['tsx', '--env-file=.env.local', 'tests/experiments/creator-bar.mts', bar, '30a'], { env: { ...env, COUNTRY: country }, stdio: ['ignore', 'inherit', 'inherit'] });
    if (!existsSync(join(mine, `visits-${country}.json`))) execFileSync('npx', ['tsx', '--env-file=.env.local', 'tests/experiments/creator-visits.mts', mine], { env: { ...env, COUNTRY: country }, stdio: ['ignore', 'inherit', 'inherit'] });
    console.log(`${country}: visits written`);
  }
  for (const d of [bar, mine]) { if (!existsSync(join(d, 'qa.json'))) await judge(d); console.log(`${d}: ${pct(score(d))}`); }
  process.exit(0);
}
if (roundsArg === 'capped') {
  const [k, words] = process.argv.slice(4), from = join(folder, `round-${k}`);
  const again = join(folder, `again-round-${k}`), capped = join(folder, `capped-round-${k}-${words}`);
  mkdirSync(again, { recursive: true });
  mkdirSync(capped, { recursive: true });
  writeFileSync(join(again, 'instructions.txt'), r(join(from, 'instructions.txt')));
  // The cap is checked by code (the first try, asked for 500, came back at 959): over it, asked again with the count
  let out = '', over = '';
  for (let attempt = 0; attempt < 3; attempt++) {
  // Shrink to tie, not to improve (Josh, 2026-11-30: "We aren't trying to optimize the prompt. We are only shrinking with
  // best chance of tying"; "have the prompt count the words"): no reader or QA reports, which invited fixing; the
  // instructions and the task last, so the limit is the last thing read; the genius counts its words before it answers
  out = await ask('creator-loop-genius', `${GAME}

The designer's goals for every visit, which QA checks:
${GOALS.map((g) => `- ${g.goal}`).join('\n')}

## Your instructions for making visits (${r(join(from, 'instructions.txt')).split(/\s+/).filter(Boolean).length} words)
${r(join(from, 'instructions.txt'))}${over}

## Your task
Shorten these instructions to at most ${words} words so they make the same visits they make now, and score the same on the goals. Don't fix, improve or add anything: only shorten. Merge what repeats, drop what the game facts above already say, and say each thing in fewer words; where something has to go, drop what does least for the goals. Write plain sentences: no lists, headings, bullet points or tables; no lists of words or phrases to ban or require; no words of any language and no country or language named (the app fills in {language} and {country}).

Before you answer, count the words of your rewrite. If it's over ${words}, cut again and count again. Return the rewrite between <instructions> and </instructions>, its word count between <count> and </count>, then between <why> and </why> a few sentences on what you cut.`, 16000);
    const bad = editorProblems(tag(out, 'instructions'), Number(words));
    if (!bad.length) break;
    // Its last answer goes back with the reasons, as genius-loop.mts did: without it, each try started over (777, 815, 915)
    over = `\n\n## Your last rewrite (you counted ${tag(out, 'count') || 'nothing'}; it is ${tag(out, 'instructions').split(/\s+/).filter(Boolean).length} words)\n${tag(out, 'instructions')}\n\nIt broke the rules: ${bad.join('; ')}. Cut from it.`;
    console.log(`capped: ${bad.join('; ')} (it counted ${tag(out, 'count')}); asking again`);
  }
  const next = tag(out, 'instructions');
  const bad = editorProblems(next, Number(words));
  if (bad.length) throw new Error(`no rewrite within the rules after three tries: ${bad.join('; ')}`);
  if (!next) throw new Error(`no <instructions>:\n${out.slice(0, 500)}`);
  writeFileSync(join(capped, 'instructions.txt'), `${next}\n`);
  writeFileSync(join(capped, 'why.md'), `${tag(out, 'why')}\n\n(It counted ${tag(out, 'count')} words.)\n`);
  console.log(`capped: ${next.split(/\s+/).filter(Boolean).length} words`);
  await Promise.all([again, capped].filter((dir) => !existsSync(join(dir, 'visits-it.json'))).map(async (dir) => {
    for (const country of ['es-mx', 'it']) execFileSync('npx', ['tsx', '--env-file=.env.local', 'tests/experiments/creator-visits.mts', dir], { env: { ...process.env, COUNTRY: country }, stdio: ['ignore', 'inherit', 'inherit'] });
  }));
  for (const dir of [again, capped]) { if (!existsSync(join(dir, 'qa.json'))) await judge(dir); console.log(`${dir}: ${pct(score(dir))}`); }
  process.exit(0);
}
// Judge any folder of visits (the designer's rounds: tests/experiments/designer-round.mts)
//   npx tsx --env-file=.env.local tests/experiments/creator-loop.mts <dir> judge
if (roundsArg === 'judge') {
  await judge(folder);
  console.log(`${folder}: ${pct(score(folder))}`);
  process.exit(0);
}
if (roundsArg === 'rejudge') {
  const from = join(folder, `round-${process.argv[4]}`), dir = join(folder, `rejudge-round-${process.argv[4]}`);
  mkdirSync(dir, { recursive: true });
  for (const f of ['visits-es-mx.json', 'visits-it.json']) writeFileSync(join(dir, f), r(join(from, f)));
  await judge(dir);
  process.exit(0);
}
if (roundsArg === 'bar') {
  const version = process.argv[4];
  const dir = join(folder, `bar-${version}`);
  mkdirSync(dir, { recursive: true });
  for (const country of ['es-mx', 'it']) execFileSync('npx', ['tsx', '--env-file=.env.local', 'tests/experiments/creator-bar.mts', dir, version], { env: { ...process.env, COUNTRY: country }, stdio: ['ignore', 'inherit', 'inherit'] });
  await judge(dir);
  process.exit(0);
}

const start = Number(readdirSync(folder).filter((f) => /^round-\d+$/.test(f)).map((f) => f.slice(6)).sort((a, b) => Number(b) - Number(a))[0] ?? 0);
for (let n = start; n < start + ROUNDS; n++) {
  const dir = join(folder, `round-${n}`);
  if (!existsSync(join(dir, 'instructions.txt'))) throw new Error(`no ${dir}/instructions.txt`);
  console.log(`round ${n}: writing ten visits`);
  // The visits, one child process per country (the content pack is chosen at start-up)
  if (!existsSync(join(dir, 'visits-it.json'))) for (const country of ['es-mx', 'it']) execFileSync('npx', ['tsx', '--env-file=.env.local', 'tests/experiments/creator-visits.mts', dir], { env: { ...process.env, COUNTRY: country }, stdio: ['ignore', 'inherit', 'inherit'] });
  const { text, missed } = await judge(dir);
  if (!missed.length) { console.log(`round ${n} passes QA: stopping`); break; }
  // Keep the best (Josh, 2026-11-30: "Yes to both"): a round that scores below the best so far isn't built on; the genius
  // rewrites from the best round's instructions, seeing everything including this round
  const rounds = Array.from({ length: n + 1 }, (_, k) => ({ k, score: score(join(folder, `round-${k}`)) }));
  const best = rounds.reduce((a, b) => (b.score >= a.score ? b : a));
  const base = best.k === n ? '' : `\n\nThis round met ${pct(rounds[n].score)} of the goals; your best so far is round ${best.k} (${pct(best.score)}). Start from round ${best.k}'s instructions, not this round's: rewrite those, using what this round showed.`;
  console.log(`round ${n}: ${pct(rounds[n].score)}; best round ${best.k} (${pct(best.score)})`);
  // The genius: everything so far, free to rewrite as much as it likes
  const history = Array.from({ length: n + 1 }, (_, k) => {
    const d = join(folder, `round-${k}`);
    return `## Round ${k}\n### Your instructions (${r(join(d, 'instructions.txt')).split(/\s+/).filter(Boolean).length} words)\n${r(join(d, 'instructions.txt'))}${existsSync(join(d, 'why.md')) ? `\n### What you changed and why\n${r(join(d, 'why.md'))}` : ''}${existsSync(join(d, 'reader.md')) ? `\n### The reader's report on its visits\n${r(join(d, 'reader.md'))}` : ''}${existsSync(join(d, 'qa.md')) ? `\n### QA\n${r(join(d, 'qa.md'))}` : ''}`;
  }).join('\n\n');
  const out = await ask('creator-loop-genius', `${GAME}

The designer's goals for every visit, which QA checks each round (the loop ends when every visit meets every one):
${GOALS.map((g) => `- ${g.goal}`).join('\n')}

Below is how you've been making visits, round by round: your instructions, what you changed and why, what a reader, who never sees your instructions, said about the visits, and QA's check against the goals. This round's ten visits follow.

Your instructions are read in full before every visit, and whatever they say shows up in every visit: each added rule tends to become a habit. Keep them as short as the game allows. When you add something, take out something QA shows is no longer needed.

Rewrite your instructions for the next round. Change as much or as little as you think the game needs: rewrite them whole, try a different shape, or go back to something from an earlier round. They must keep what the game is, above.${base} Return them between <instructions> and </instructions>, then between <why> and </why> a few sentences: what you changed, and what you expect the visits to do differently.

${history}

## This round's visits
${text}`, 32000);
  const next = tag(out, 'instructions');
  if (!next) throw new Error(`round ${n}: no <instructions>:\n${out.slice(0, 500)}`);
  const nd = join(folder, `round-${n + 1}`);
  mkdirSync(nd, { recursive: true });
  writeFileSync(join(nd, 'instructions.txt'), `${next}\n`);
  writeFileSync(join(nd, 'why.md'), `${tag(out, 'why')}\n`);
  console.log(`round ${n} done → ${nd}/instructions.txt (${next.split(/\s+/).length} words)`);
}
