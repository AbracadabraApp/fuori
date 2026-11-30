// One App Tree visit from the author prompt (Josh, 2026-11-30: "treat the app writer as the creator with theses ideas. The
// character is just a template he will bring to life"; "May need step instructions to get turn, q, a/a, turn"; "Run
// once and review"). Writes one tree for one character from a prompt file, the header as App Tree's.
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/author-one.mts <folder> <city>/<place> [step]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { language } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { writeWholeTree, type Sentence } from '@/lib/app-tree';
import { fill } from '@/lib/prompts/template';
import { withDialogueRules } from '@/lib/dialogue/rules';

const [folder, where, stepArg] = process.argv.slice(2);
const [cityId, placeId] = where.split('/');
const sheet = characterForVisit(cityId, placeId);
if (!sheet) throw new Error(`no character at ${where}`);
const step = Number(stepArg ?? 3);
const system = withDialogueRules(fill(readFileSync(join(folder, 'author-prompt.txt'), 'utf8'), { country: language.card.country, language: language.name }));
const tree = await writeWholeTree(sheet, step, undefined, new Date(), system);
writeFileSync(join(folder, `${sheet.id}.json`), JSON.stringify(tree, null, 1));
const say = (ss: Sentence[]) => ss.map((s) => `${s.text} (${s.en})`).join(' ');
console.log(`HEADER: ${tree.header}\n`);
[...tree.turns, tree.windDown].forEach((t, i) => {
  console.log(`${i === tree.turns.length ? 'WIND-DOWN' : `TURN ${i + 1}`} (${t.say.reduce((n, s) => n + s.text.length + s.en.length + 2, 0)} chars): ${say(t.say)}`);
  t.answers.forEach((a, k) => console.log(`   ${'AB'[k]}) ${a.text} (${a.en})\n      → ${say(a.reply)}`));
});
