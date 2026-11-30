// Fault and gold discovery by the genius (Josh, 2026-11-30: "I'd like both fault and gold discovery to be determined by
// the evil genius"; "Genius ID, genius grade -> you and I review"). Two steps, no prompt rewriting:
//   1. ID: the genius reads real visits and names what's wrong for a learner (faults) and what's worth more of (gold),
//      each with a definition and quotes. It isn't shown our bug list (Josh, 2026-11-30, on Claude's advice: a list of
//      known faults becomes what it looks for); only the goal and what Josh has settled as not a fault. Known vs new is
//      marked in review.
//   2. Grade: a separate call, which never sees the ID's reasoning or any prompt, reads one visit at a time against the
//      definitions and counts each fault and gold moment, with quotes.
// The result is a page for Claude and Josh to review; nothing is kept or dropped by the script.
//   npx tsx --env-file=.env.local tests/experiments/genius-discover.mts [archive.json]
//   MIN_LINES=4 (the learner's lines a visit needs) LIMIT=20 (newest visits read)
//   Round 2 on: PREV=<last round's folder> RULINGS=<file of Josh's and Claude's rulings on it> IDS=1 (ID runs; 2 in round 1)
// Real transcripts hold learners' own lines: the results are written to ~/fuori-archive/, not to git.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, chmodSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';

type Turn = { who: 'npc' | 'learner'; text?: string; transcript?: string; en?: string; translation?: string; parts?: { kind?: string; text: string; en?: string }[]; hard?: boolean };
type Conv = { id: string; learner_id: string; character_id: string; city_id: string; place_id: string; prompt_version: string; started_at: string; turns: Turn[] };
type Entry = { id: string; name: string; definition: string; learner: string; source: string; examples: { visit: string; quote: string }[] };
type Discovery = { faults: Entry[]; gold: Entry[] };
type Grade = { visit: string; counts: { id: string; n: number; quotes: string[] }[] };

const archiveDir = join(homedir(), 'fuori-archive');
const file = process.argv[2] ?? join(archiveDir, readdirSync(archiveDir).filter((f) => f.endsWith('.json') && f.includes('conversations')).sort().at(-1)!);
const MIN_LINES = Number(process.env.MIN_LINES ?? 4);
const LIMIT = Number(process.env.LIMIT ?? 20); // Josh, 2026-11-30: "Cut the number of dialogues to 20" (cost)
const raw = JSON.parse(readFileSync(file, 'utf8'));
const all: Conv[] = raw.conversations ?? raw;
const learnerLines = (c: Conv) => c.turns.filter((t) => t.who === 'learner').length;
// Visits to places: the welcome, lessons and Magda are other things (no tests of Magda without Josh's yes)
const visits = all
  .filter((c) => learnerLines(c) >= MIN_LINES && !/^(lesson|magda|welcome)/.test(c.prompt_version ?? ''))
  .sort((a, b) => b.started_at.localeCompare(a.started_at))
  .slice(0, LIMIT);

const short = (id: string) => id.slice(0, 8);
function level(v: string) {
  if (v.startsWith('app-tree')) return `App Tree ${v.split('/').at(-1)}`;
  const step = v.match(/\+C(\d)/)?.[1];
  return v.startsWith('beginner') ? `Beginner step ${step ?? '?'}` : v.includes('Beginner') ? 'Beginner' : 'Intermediate';
}
function show(c: Conv) {
  const lines = c.turns.map((t) => {
    const text = (t.text ?? t.transcript ?? '').trim();
    if (t.who === 'learner') return `LEARNER: ${text}`;
    const en = (t.en ?? t.translation ?? '').trim();
    const answers = (t.parts ?? []).filter((p) => p.kind === 'answer' || !p.kind).map((p) => `${p.text}${p.en ? ` (${p.en})` : ''}`);
    return `CHARACTER: ${text}${en && en !== text ? `\n  [English shown: ${en}]` : ''}${answers.length ? `\n  [answers offered: ${answers.join(' | ')}]` : ''}`;
  });
  return `## Visit ${short(c.id)} · ${c.character_id} · ${c.city_id}/${c.place_id} · ${level(c.prompt_version)} · ${c.started_at.slice(0, 10)}\n${lines.join('\n')}`;
}

// Josh's rulings that something is NOT a fault (docs/bugs.md → Kept; CLAUDE.md; his words in memory), so the genius
// doesn't spend entries on them. Not a list of faults: those it finds itself
const SETTLED = [
  'At Beginner the character speaks a lot of English with phrases in the language: that is the design, with less English at each step.',
  'A short English gloss right after a phrase in the language ("Es el corazón, the heart of old Mazatlán") is intended, and a single verb or adjective in the language inside an English sentence is liked ("nice on the ear").',
  'Beginners read an offered answer aloud: that is how the level works.',
  'Not correcting every mistake is fine; mishearings make bad corrections.',
  'Topics that come back across visits help learning; the fault would be a visit that replays an earlier one as if it were new.',
  "The world doesn't have to be factually verifiable (fares, the origin of a dish); the language the learner is taught must be correct.",
  'Alcohol in scenes is fine.',
  'A character who switches to more English when asked is doing the right thing.',
].map((l) => `- ${l}`).join('\n');

const entrySchema = {
  type: 'object', additionalProperties: false, required: ['id', 'name', 'definition', 'learner', 'source', 'examples'],
  properties: {
    id: { type: 'string' }, name: { type: 'string' }, definition: { type: 'string' }, learner: { type: 'string' }, source: { type: 'string', enum: ['rule', 'character', 'both'] },
    examples: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['visit', 'quote'], properties: { visit: { type: 'string' }, quote: { type: 'string' } } } },
  },
};
const discoverySchema = { type: 'object', additionalProperties: false, required: ['faults', 'gold'], properties: { faults: { type: 'array', items: entrySchema }, gold: { type: 'array', items: entrySchema } } };
const gradeSchema = {
  type: 'object', additionalProperties: false, required: ['counts'],
  properties: { counts: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'n', 'quotes'], properties: { id: { type: 'string' }, n: { type: 'integer' }, quotes: { type: 'array', items: { type: 'string' } } } } } },
};

// What production decides by rule, not the character (Josh, 2026-11-30: "Note idioms is currently rule driven. Many
// others"): so an entry can say whether its cause is a rule, the character, or both. Facts from the code, not hints
const RULES = `Some of what you'll read is decided by the game's rules, not by the character (in the Beginner visits; Intermediate has only the ending rules):
- Each character turn is given one setup note. "Opener" (the first turn): "open with your place or what you're doing right now, and ask them about that, not about them. Give them two short answers they could say back." "Two answers": "ask about what's here or what you're doing, and offer two answers." "Two questions to ask": "don't ask them anything: carry on… and give them two short questions they could ask you about what you just told them." "Comment": "end not on a question but on one short comment… Give them two short answers they could say back." "No answers": "give no answers: end on one short question in the language they can answer in their own words."
- Offered answers: "each a different idea, each two short sentences a local would say: one replying to you, then one keeping the talk going. Where an answer needs their name, a place or a number you don't know, write …"
- About one visit in three, the fourth character turn is an idiom turn: an idiom from the game's hand-written store, its literal words in English, and "what do you think it means?" with two answers.
- The ending: at the learner's 7th reply the character is told "The conversation is almost done and you've enjoyed it. Invite them to see you again for a specific reason."; at the 8th, "say goodbye and stop", whatever is going on. The goodbye turn's two answers are goodbyes.
- How much is in English at each Beginner step is set by code, sentence by sentence.`;

const ID_BRIEF = `You're the evil genius behind a voice-first language-learning game. Learners visit people in places in Italy or Mexico and talk with them: the character speaks, the learner answers by voice. Beginners climb six steps: at the lowest the character speaks mostly English with phrases in the language, and offers two answers to say back; each step takes English away. Intermediate learners talk freely. The goal is that the learner learns the country, its language and its culture, by talking with real people about real things; and that the visits feel right: alive, natural, worth coming back to.

Below are real visits, played by real learners (the game's designer and his family). The learner's lines are speech-to-text, so mishearings are the recognizer's, not the learner's. Sometimes the learner speaks to the character about the conversation itself ("that's a yes/no question"): treat those as the learner telling you what's wrong.

Read every visit. Then decide, yourself, what is wrong and what is good:
- faults: anything a learner would find wrong, dull, confusing, unnatural, unhelpful for learning, or that would make them not come back. Patterns over one-offs, but a single severe instance counts.
- gold: moments worth having more of: what makes a visit alive, teaches well, or feels like a real person.

${RULES}

For each entry: a short id (F1, F2… or G1, G2…), a name, a definition precise enough that someone else could count it in a visit they've never seen without your examples, what it does to the learner, its source ("rule" when a rule above produces it, "character" when the character does it on its own, "both" when a rule invites it and the character's way of doing it makes it), and two to four examples (visit id and an exact quote). Don't pad: as many entries as there really are. Don't merge different things to keep the list short, and don't split one thing to make it long.

The designer has already settled that these are not faults:
${SETTLED}`;

async function ask<T>(label: string, content: string, schema: object, maxTokens: number): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: maxTokens, messages: [{ role: 'user', content }], output_config: { format: { type: 'json_schema', schema } } } as Parameters<typeof anthropic.messages.create>[0], { timeout: 600_000 }) as Awaited<ReturnType<typeof anthropic.messages.create>> & { usage: { input_tokens: number; output_tokens: number } };
      logUsage(label, res as Parameters<typeof logUsage>[1]);
      return JSON.parse(replyText(res as Parameters<typeof replyText>[0])) as T;
    } catch (err) {
      if (attempt >= 2) throw err;
      console.error(`${label}: retry after ${(err as Error).message}`);
    }
  }
}

function gradeBrief(d: Discovery, v: string) {
  const defs = [...d.faults, ...d.gold].map((e) => `${e.id} ${e.name}: ${e.definition}`).join('\n');
  return `Below is one visit from a voice-first language-learning game (a character speaks; a learner answers by voice; the learner's lines are speech-to-text). And a list of things to count, faults (F) and good moments (G), each with its definition.

For every entry in the list, count how many times it happens in this visit by its definition alone (0 if never; count instances, not turns, unless the definition says per turn), and quote each instance exactly (at most three quotes). Count only what the definition describes; don't stretch it.

# The list
${defs}

# The visit
${v}`;
}

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i]); } }));
  return out;
}

const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 13).replace('T', '-');
const outDir = join(archiveDir, `genius-discover-${stamp}`);
mkdirSync(outDir, { recursive: true });
const shown = visits.map(show);
console.log(`${visits.length} visits from ${file.split('/').at(-1)}; ID with ${CLAUDE_MODEL}`);
const t0 = Date.now();
// The ID twice, apart (Josh, 2026-11-30: "Twice"): if the two lists agree, discovery finds real things. Run A is graded;
// run B is listed beside it for the review to match by hand
// Round 2 on: last round's list and the rulings on it; the rulings are fixed, the rest is the genius's to revise
const prev = process.env.PREV ? readFileSync(join(process.env.PREV, 'discovery.json'), 'utf8') : '';
const rulings = process.env.RULINGS ? readFileSync(process.env.RULINGS, 'utf8') : '';
const revise = prev ? `\n\n# Last round\nYou wrote this list last round. The designer and his assistant reviewed it; their rulings below are fixed: apply every one. Then revise the rest by the visits: keep, sharpen, merge, split or add entries as the visits show, and renumber freely.\n\n## Last round's list\n${prev}\n\n## Rulings\n${rulings}` : '';
const idContent = `${ID_BRIEF}${revise}\n\n# The visits\n\n${shown.join('\n\n')}`;
const IDS = Number(process.env.IDS ?? (prev ? 1 : 2));
const runs = await Promise.all(Array.from({ length: IDS }, () => ask<Discovery>('genius-discover-id', idContent, discoverySchema, 32000)));
const [discovery] = runs;
const second = runs[1] ?? { faults: [], gold: [] };
writeFileSync(join(outDir, 'discovery.json'), JSON.stringify(discovery, null, 1));
writeFileSync(join(outDir, 'discovery-b.json'), JSON.stringify(second, null, 1));
console.log(`ID A: ${discovery.faults.length} faults, ${discovery.gold.length} gold; B: ${second.faults.length} faults, ${second.gold.length} gold (${Math.round((Date.now() - t0) / 1000)} s)`);

const grades = await pool(visits, 6, async (c) => {
  const g = await ask<{ counts: Grade['counts'] }>('genius-discover-grade', gradeBrief(discovery, show(c)), gradeSchema, 8000);
  process.stdout.write('.');
  return { visit: short(c.id), counts: g.counts } as Grade;
});
console.log('');
writeFileSync(join(outDir, 'grades.json'), JSON.stringify(grades, null, 1));

// The page: each entry with its definition, how many visits it's in and how often, the ID's examples and the grader's quotes
const levelOf = new Map(visits.map((c) => [short(c.id), level(c.prompt_version)]));
function block(e: Entry) {
  const hits = grades.map((g) => ({ visit: g.visit, c: g.counts.find((x) => x.id === e.id) })).filter((h) => h.c && h.c.n > 0);
  const total = hits.reduce((s, h) => s + h.c!.n, 0);
  const quotes = hits.slice(0, 4).flatMap((h) => h.c!.quotes.slice(0, 1).map((q) => `  - ${h.visit} (${levelOf.get(h.visit)}): "${q}"`));
  return `### ${e.id}. ${e.name} (source: ${e.source})\n**In ${hits.length} of ${visits.length} visits, ${total} times.** ${e.definition}\n*For the learner:* ${e.learner}\n*Genius's examples:*\n${e.examples.map((x) => `  - ${x.visit}: "${x.quote}"`).join('\n')}\n*Grader's quotes:*\n${quotes.join('\n') || '  - none'}\n`;
}
const byVisits = (e: Entry) => grades.filter((g) => (g.counts.find((x) => x.id === e.id)?.n ?? 0) > 0).length;
const page = `# Genius discovery, ${stamp}\n\n${visits.length} real visits (${MIN_LINES}+ learner lines, newest first, from ${file.split('/').at(-1)}): ${[...new Set(visits.map((c) => level(c.prompt_version)))].map((l) => `${l} ${visits.filter((c) => level(c.prompt_version) === l).length}`).join(', ')}. ID and grade by ${CLAUDE_MODEL}, separate calls; nothing kept or dropped by the script.\n\n## Faults\n\n${[...discovery.faults].sort((a, b) => byVisits(b) - byVisits(a)).map(block).join('\n')}\n## Gold\n\n${[...discovery.gold].sort((a, b) => byVisits(b) - byVisits(a)).map(block).join('\n')}${IDS < 2 ? '' : `\n## The second ID (run B, not graded), to match against A\n\n${[...second.faults, ...second.gold].map((e) => `- **${e.id}. ${e.name}.** ${e.definition}`).join('\n')}`}\n`;
writeFileSync(join(outDir, 'page.md'), page);
for (const f of ['discovery.json', 'discovery-b.json', 'grades.json', 'page.md']) chmodSync(join(outDir, f), 0o600);
console.log(`→ ${outDir}/page.md (${Math.round((Date.now() - t0) / 1000)} s)`);
