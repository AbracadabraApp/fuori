// One round's visits for the creator loop, for the country COUNTRY selects: the game (fixed) and the genius's
// instructions as the system, the sketch with its traits, the cast's level. Writes <dir>/visits-<country>.json.
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/creator-visits.mts <round dir>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { language, pack } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { writeWholeTree } from '@/lib/app-tree';
import { fill } from '@/lib/prompts/template';
import { withDialogueRules } from '@/lib/dialogue/rules';
import { GAME, CAST } from './creator-game.mjs';

const dir = process.argv[2];
const values = { country: language.card.country, language: language.name };
const system = withDialogueRules(fill(`${GAME}\n\n${readFileSync(join(dir, 'instructions.txt'), 'utf8')}`, values));
const mine = CAST.filter(([c]) => c === pack.id);
const visits = await Promise.all(mine.map(async ([country, where, level]) => {
  const [cityId, placeId] = where.split('/');
  const sheet = characterForVisit(cityId, placeId);
  if (!sheet) throw new Error(`no character at ${where}`);
  return { country, where, level, tree: await writeWholeTree(sheet, level, undefined, new Date(), system, true) };
}));
writeFileSync(join(dir, `visits-${pack.id}.json`), JSON.stringify(visits, null, 1));
console.log(`${pack.id}: ${visits.length} visits`);
