// The creator against App Tree, read by a reader (Josh, 2026-11-30: roles — the writer owns the instructions, a reader
// reads visits without seeing them and says in plain words with examples what a learner would notice; "Go").
// `write` (per country): one creator visit for each character App Tree already wrote a visit for in the small +1 run,
// same step. `read`: both visits of each character go to the reader as X and Y (which is which is shuffled and saved),
// with no instructions shown; X is the same prompt for every person; the reader reports, good and bad, no fixes.
//   COUNTRY=it|es-mx npx tsx --env-file=.env.local tests/experiments/creator-reader.mts write <folder> <prompt file>
//   npx tsx --env-file=.env.local tests/experiments/creator-reader.mts read <folder>
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { cities, pack, language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { writeWholeTree, type TreeTurn, type Sentence } from '@/lib/app-tree';
import { fill } from '@/lib/prompts/template';
import { withDialogueRules } from '@/lib/dialogue/rules';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';
import { seedOf } from '@/lib/dialogue/pieces';

type Tree = { header: string; turns: TreeTurn[]; windDown: TreeTurn };
const BASE = 'tests/experiments/results/plus-one-small-20261130-1110';
const STEP = 3;
const [cmd, folder, promptFile] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });

if (cmd === 'write') {
  const base = JSON.parse(readFileSync(join(BASE, `tries-${pack.id}.json`), 'utf8')) as { id: string; base: Tree }[];
  const system = withDialogueRules(fill(readFileSync(promptFile, 'utf8'), { country: language.card.country, language: language.name }));
  const rows = await Promise.all(base.map(async (b) => {
    const city = cities.find((c) => c.places.some((p) => p.characterId === b.id))!;
    const place = city.places.find((p) => p.characterId === b.id)!;
    const creator = await writeWholeTree(characterForVisit(city.id, place.id)!, STEP, undefined, new Date(), system);
    process.stdout.write('.');
    return { country: pack.id, id: b.id, appTree: b.base, creator };
  }));
  console.log('');
  writeFileSync(join(folder, `pairs-${pack.id}.json`), JSON.stringify(rows, null, 1));
} else {
  const pairs = readdirSync(folder).filter((f) => /^pairs-.*\.json$/.test(f)).flatMap((f) => JSON.parse(readFileSync(join(folder, f), 'utf8')) as { country: string; id: string; appTree: Tree; creator: Tree }[]);
  const say = (ss: Sentence[]) => ss.map((s) => `${s.text} (${s.en})`).join(' ');
  const show = (t: Tree) => [...t.turns, t.windDown].map((turn, i) => `${i === t.turns.length ? 'Goodbye' : `Turn ${i + 1}`}: ${say(turn.say)}${turn.answers.map((a, k) => `\n  The learner could say ${'AB'[k]}: ${a.text} (${a.en}) → ${say(a.reply)}`).join('')}`).join('\n');
  const key: Record<string, { X: string; Y: string }> = {};
  const text = pairs.map((p) => {
    // The same way round for every person, so the reader can say what X does differently as a pattern; which way is
    // drawn once per run and saved
    const xFirst = seedOf(`reader|${pairs.length}|${pairs[0]?.id}`) % 2 === 0;
    key[p.id] = xFirst ? { X: 'creator', Y: 'appTree' } : { X: 'appTree', Y: 'creator' };
    const [x, y] = xFirst ? [p.creator, p.appTree] : [p.appTree, p.creator];
    return `# ${p.appTree.header}\n\n## Visit X\n${show(x)}\n\n## Visit Y\n${show(y)}`;
  }).join('\n\n');
  writeFileSync(join(folder, 'reader-key.json'), JSON.stringify(key, null, 1));
  const brief = `You read visits from a voice-first game for learning a country's language and culture. A learner visits a person at their place; the person speaks, and at each turn the learner reads one of two offered answers aloud (or says something of their own), and the person replies. Beginners: these are at level 3 of 6, so the learner knows a little of the language. The English in brackets is shown to help; the person speaks the language.

For each person below there are two visits, X and Y, written two different ways. You haven't seen how either was written, and you shouldn't guess.

Read them as the learner would hear them. Then report in plain words, with short quotes as examples:
- What a learner would enjoy, remember or learn from, in each.
- What a learner would find dull, confusing, odd or off-putting, in each: anything that would make them not want to come back.
- Whether the person sounds like a real person in that place, or like something else (a teacher, a guide, a form being filled in).
- Whether each turn is short enough to follow by ear.
- Across all the people: what X does differently from Y, as a pattern, if there is one.
Don't propose fixes or say how the visits should be written. Don't score. Say what you see.`;
  const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 12000, messages: [{ role: 'user', content: `${brief}\n\n${text}` }] }, { timeout: 900_000 });
  logUsage('creator-reader', res);
  const report = replyText(res);
  writeFileSync(join(folder, 'reader-report.md'), report);
  console.log(report);
}
