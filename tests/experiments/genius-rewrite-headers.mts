// The header rewrite, proposed by the genius and tried on App Tree trees (Josh, 2026-11-30: "if we rewrite all the
// headers what should we change. Some roles are bad. Maybe some locations"; hiding a place, "particularly stores";
// planted vocabulary out, "2nd risks determinism"; "Go"). Nothing in content/ changes here: the proposals go to Josh.
//   COUNTRY=it    npx tsx --env-file=.env.local tests/experiments/genius-rewrite-headers.mts propose <folder>
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/genius-rewrite-headers.mts propose <folder>
//   npx tsx --env-file=.env.local tests/experiments/genius-rewrite-headers.mts try <folder>   (both countries' proposals)
// propose: one genius call per country over every talkable character (shown, not a station) → proposals-<country>.json.
// try (run once per country, COUNTRY set): PAIRS characters whose header changed get a tree from the old header and one
// from the new (and REPEATS of them a second new tree, to see whether the new words make visits open the same way);
// each tree is checked against the header discovery's list → tries-<country>.json and page.md.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { cities, pack, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { isStation } from '@/lib/content-api';
import { writeWholeTree, type TreeTurn, type Sentence } from '@/lib/app-tree';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
import { seedOf } from '@/lib/dialogue/pieces';
import type { CharacterSheet } from '@/lib/types';

const [cmd, folder] = [process.argv[2], process.argv[3]];
if (!folder || !['propose', 'try'].includes(cmd)) throw new Error('usage: genius-rewrite-headers.mts propose|try <folder>');
mkdirSync(folder, { recursive: true });
const HEADER_LIST = 'tests/experiments/results/genius-headers-20261130-0931/discovery.json';

type Proposal = { id: string; action: 'keep' | 'role' | 'hide'; role: string; words: string; why: string };
async function ask<T>(label: string, content: string, schema: object, maxTokens: number): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: maxTokens, messages: [{ role: 'user', content }], output_config: { format: { type: 'json_schema', schema } } } as Parameters<typeof anthropic.messages.create>[0], { timeout: 900_000 }) as Parameters<typeof logUsage>[1] & Parameters<typeof replyText>[0];
      logUsage(label, res);
      return JSON.parse(replyText(res)) as T;
    } catch (err) {
      if (attempt >= 2) throw err;
      console.error(`${label}: retry after ${(err as Error).message}`);
    }
  }
}
async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i]); } }));
  return out;
}

// Every character a learner can talk to: shown city, shown place, not a station's ticket seller
const talkable = cities.flatMap((c) => c.places.filter((p) => !isStation(p.id)).flatMap((p) => {
  const person = c.characters?.find((ch) => ch.id === p.characterId);
  const sheet = characterForVisit(c.id, p.id);
  return person && sheet && sheet.origin === 'generated' ? [{ city: c, place: p, person, sheet, shownInCity: c.places.filter((x) => !isStation(x.id)).length }] : [];
}));
const header = (s: CharacterSheet) => `${s.name}, ${s.age}, ${s.role}. ${s.appearance?.setting ?? ''} ${s.personality.traits.join(', ')}.`;

if (cmd === 'propose') {
  const list = JSON.parse(readFileSync(HEADER_LIST, 'utf8')) as { faults: { id: string; name: string; definition: string }[]; gold: { id: string; name: string; definition: string }[] };
  const brief = `You're the evil genius behind a voice-first language-learning game set in ${language.card.country}. Learners visit people at places and talk with them in ${language.name}. Each person is given to the model that writes their visits as a header and nothing more: name, age, role, the place (its name, kind and neighbourhood) and a few words about them. Each also has a longer "here" text the model no longer sees (it was cut because its details were repeated word for word every visit).

From twenty visits written from headers, you found what in a header makes visits worse or better:
${[...list.faults, ...list.gold].map((e) => `- ${e.id} ${e.name}: ${e.definition}`).join('\n')}

Now propose a rewrite for every person below. For each, one action:
- "keep": the role and the place are fine; only the words change.
- "role": the role makes poor visits by itself (a church role whose talk becomes candles, a retired man who lectures, a role bound to one product, a national emblem, one more of a role the country already has many of). Give a new role, in ${language.name}, lower case, as a person in that place would be called, drawn from their here text so they stay themselves. The role is shown on screen and is how lessons find people, so change it only where it's worth it.
- "hide": the place itself makes poor visits (a shop where every visit becomes an order, one too many of the same kind in its city). Hiding takes it out of the game. Their city's count of places is given; don't leave a city with fewer than eight without saying so in why.
And for every person not hidden, new words to replace the current ones: a few short phrases, at most twenty words in all, taken from their here text where it has them, saying their rhythm (when their day, week or season turns), one thing their place owns (a ritual, an oddity, a piece of its history), a standard they hold, or the people they know. No adjectives of personality (friendly, curious, enthusiastic, witty), nothing that invites questions about the learner, no lines to say, no lists of words to teach. Plain English, comma-separated.
"why": one short sentence.`;
  const schema = { type: 'object', additionalProperties: false, required: ['proposals'], properties: { proposals: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'action', 'role', 'words', 'why'], properties: { id: { type: 'string' }, action: { type: 'string', enum: ['keep', 'role', 'hide'] }, role: { type: 'string' }, words: { type: 'string' }, why: { type: 'string' } } } } } };
  const people = talkable.map((t) => `## ${t.person.id} (${t.city.name}: ${t.shownInCity} places)\nHEADER: ${header(t.sheet)}\nHERE: ${t.person.here ?? '(none)'}`).join('\n\n');
  console.log(`${pack.id}: ${talkable.length} talkable characters; proposing with ${CLAUDE_MODEL}`);
  const t0 = Date.now();
  const r = await ask<{ proposals: Proposal[] }>('genius-rewrite-headers', `${brief}\n\n# The people (${talkable.length})\n\n${people}`, schema, 64000);
  writeFileSync(join(folder, `proposals-${pack.id}.json`), JSON.stringify(r.proposals, null, 1));
  const by = (a: string) => r.proposals.filter((p) => p.action === a).length;
  console.log(`${r.proposals.length} proposals: keep ${by('keep')}, role ${by('role')}, hide ${by('hide')} (${Math.round((Date.now() - t0) / 1000)} s)`);
} else {
  const PAIRS = Number(process.env.PAIRS ?? 8), REPEATS = Number(process.env.REPEATS ?? 3), STEP = Number(process.env.STEP ?? 3);
  const proposals = JSON.parse(readFileSync(join(folder, `proposals-${pack.id}.json`), 'utf8')) as Proposal[];
  const list = JSON.parse(readFileSync(HEADER_LIST, 'utf8')) as { faults: { id: string; name: string; definition: string }[]; gold: { id: string; name: string; definition: string }[] };
  // Role changes first (they matter most), then the rest, in a fixed shuffled order
  const changed = proposals.filter((p) => p.action !== 'hide' && talkable.some((t) => t.person.id === p.id))
    .sort((a, b) => (a.action === 'role' ? 0 : 1) - (b.action === 'role' ? 0 : 1) || seedOf(a.id) - seedOf(b.id)).slice(0, PAIRS);
  const say = (ss: Sentence[]) => ss.map((s) => `${s.text} (${s.en})`).join(' ');
  const show = (h: string, tree: { turns: TreeTurn[]; windDown: TreeTurn }) => `HEADER: ${h}\n${[...tree.turns, tree.windDown].map((turn, i) => `TURN ${i + 1}: ${say(turn.say)}${turn.answers.map((a, k) => `\n  ${'AB'[k]}) ${a.text} (${a.en}) → ${say(a.reply)}`).join('')}`).join('\n')}`;
  const defs = [...list.faults, ...list.gold].map((e) => `${e.id} ${e.name}: ${e.definition}`).join('\n');
  const gradeSchema = { type: 'object', additionalProperties: false, required: ['checks'], properties: { checks: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'has', 'quote'], properties: { id: { type: 'string' }, has: { type: 'boolean' }, quote: { type: 'string' } } } } } };
  const grade = (text: string) => ask<{ checks: { id: string; has: boolean; quote: string }[] }>('genius-rewrite-grade', `Below is one character's header from a language-learning game, and one visit written from it. And a list of header features, faults (F) and good ones (G). For every entry, say whether this header has it (judged through its visit, by the definition alone; don't stretch it), and quote the line that shows it (empty when it doesn't).\n\n# The list\n${defs}\n\n# The character\n${text}`, gradeSchema, 4000);
  console.log(`${pack.id}: ${changed.length} pairs, ${Math.min(REPEATS, changed.length)} with a second new tree`);
  const tries = await pool(changed, 4, async (p, ) => {
    const t = talkable.find((x) => x.person.id === p.id)!;
    const next: CharacterSheet = { ...t.sheet, role: p.action === 'role' && p.role ? p.role : t.sheet.role, personality: { ...t.sheet.personality, traits: [p.words] } };
    const repeat = changed.indexOf(p) < REPEATS;
    const [oldTree, newTree, newTree2] = await Promise.all([writeWholeTree(t.sheet, STEP), writeWholeTree(next, STEP), repeat ? writeWholeTree(next, STEP) : Promise.resolve(undefined)]);
    const [oldGrade, newGrade] = await Promise.all([grade(show(header(t.sheet), oldTree)), grade(show(header(next), newTree))]);
    process.stdout.write('.');
    return { proposal: p, oldHeader: header(t.sheet), newHeader: header(next), oldTree, newTree, newTree2, oldGrade: oldGrade.checks, newGrade: newGrade.checks };
  });
  console.log('');
  writeFileSync(join(folder, `tries-${pack.id}.json`), JSON.stringify(tries, null, 1));
  // The page, from every country's tries and proposals in the folder
  const allTries = readdirSync(folder).filter((f) => /^tries-.*\.json$/.test(f)).flatMap((f) => JSON.parse(readFileSync(join(folder, f), 'utf8')) as typeof tries);
  const allProps = readdirSync(folder).filter((f) => /^proposals-.*\.json$/.test(f)).map((f) => ({ country: f.slice(10, -5), props: JSON.parse(readFileSync(join(folder, f), 'utf8')) as Proposal[] }));
  const n = (rows: { id: string; has: boolean }[][], id: string) => rows.filter((r) => r.find((c) => c.id === id)?.has).length;
  const first = (tree: { turns: TreeTurn[] }) => say(tree.turns[0]?.say ?? []);
  const lines = [`# Header rewrite: proposals and a try`, '', `Proposed by ${CLAUDE_MODEL} over every talkable character; ${allTries.length} tried as App Tree trees at step ${STEP}, old header against new, checked against the header discovery's list. Nothing in content/ has changed.`, ''];
  for (const { country, props } of allProps) {
    const by = (a: string) => props.filter((p) => p.action === a);
    lines.push(`## ${country}: keep ${by('keep').length}, change role ${by('role').length}, hide ${by('hide').length}`, '', '### Role changes', ...by('role').map((p) => `- **${p.id}** → *${p.role}*. ${p.why} Words: ${p.words}`), '', '### Hide', ...by('hide').map((p) => `- **${p.id}**. ${p.why}`), '', '### New words (keep)', ...by('keep').map((p) => `- ${p.id}: ${p.words}`), '');
  }
  lines.push(`## Old header against new (${allTries.length} characters)`, '', '| entry | old | new |', '|---|---|---|');
  for (const e of [...list.faults, ...list.gold]) lines.push(`| ${e.id} ${e.name} | ${n(allTries.map((t) => t.oldGrade), e.id)} | ${n(allTries.map((t) => t.newGrade), e.id)} |`);
  lines.push('', '## The pairs', '');
  for (const t of allTries) lines.push(`### ${t.proposal.id} (${t.proposal.action})`, `- old: ${t.oldHeader}`, `- new: ${t.newHeader}`, `- old opening: ${first(t.oldTree)}`, `- new opening: ${first(t.newTree)}`, ...(t.newTree2 ? [`- new opening, second tree: ${first(t.newTree2)}`] : []), '');
  writeFileSync(join(folder, 'page.md'), lines.join('\n'));
  console.log(`→ ${join(folder, 'page.md')}`);
  if (!existsSync(join(folder, 'page.md'))) process.exit(1);
}
