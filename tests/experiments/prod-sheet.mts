// Saved production visits (culture-vs-prod.mts's prod-*.json: the path already played, turn by turn) as a reading sheet
// in path-read.mts's form, so production is read the same way as a tree (docs/reading-visits.md). The answer said isn't
// saved; the next turn's first words show which it was.
//   npx tsx tests/experiments/prod-sheet.mts <prod.json>… > <sheet.md>
import { readFileSync } from 'node:fs';

type T = { setup: string; line: string; answerTexts: string[] };
type V = { step: number; person: unknown; turns: T[] };
const visits = process.argv.slice(2).flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as V[]);
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
visits.forEach((v, n) => {
  console.log(`\n## ${n + 1}. ${typeof v.person === 'string' ? v.person : (v.person as { name: string }).name}, step ${v.step}\n`);
  v.turns.forEach((t, i) => {
    console.log(`**${i + 1}. Heard** (${words(t.line)} words): ${t.line}`);
    if (t.answerTexts.length) console.log(`**Answers:** ${t.answerTexts.join('  |  ')}`);
    console.log(`**Code sees:** ${/\?\s*$/.test(t.line.trim()) ? 'ends on a question' : 'ends on a statement'}; ${t.setup}\n`);
  });
  console.log('**Retell:** \n**Wince:** ');
});
