// One round's visits for the creator loop, for the country COUNTRY selects: the game (fixed) and the genius's
// instructions as the system, the sketch with its traits, the cast's level. Writes <dir>/visits-<country>.json.
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/creator-visits.mts <round dir>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { language, pack } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { writeWholeTree, treeProblems } from '@/lib/app-tree';
import { fill } from '@/lib/prompts/template';
import { withDialogueRules } from '@/lib/dialogue/rules';
import { GAME, CAST } from './creator-game.mjs';

const dir = process.argv[2];
const values = { country: language.card.country, language: language.name };
// The designer's prompt is the whole system (docs/ideas/creator-designer.md): the creator loop's game facts went in front of
// the genius's instructions; the designer was taught the game and writes the visit model's instructions himself
const own = readFileSync(join(dir, 'instructions.txt'), 'utf8');
const system = withDialogueRules(fill(process.env.DESIGNER ? own : `${GAME}\n\n${own}`, values));
const mine = CAST.filter(([c]) => c === pack.id);
const one = async ([country, where, level]: (typeof mine)[number]) => {
  const [cityId, placeId] = where.split('/');
  const sheet = characterForVisit(cityId, placeId);
  if (!sheet) throw new Error(`no character at ${where}`);
  // B71: a short visit (a turn missing, an answer with no reply) is written again, up to twice, so the reader and the
  // genius never judge an engine fault as the instructions' (round 0 had three one-turn visits)
  for (let attempt = 0; ; attempt++) {
    // NO_TRAITS (Josh, 2026-11-30: "Do 3"): the header as the engine sends it since 30b, no traits (B72)
    const tree = await writeWholeTree(sheet, level, undefined, new Date(), system, !process.env.NO_TRAITS);
    const problems = treeProblems(tree, 3); // at least three turns: the genius may set fewer turns at low levels, but never one
    if (!problems.length || attempt >= 2) return { country, where, level, tree, ...(problems.length ? { problems } : {}) };
    console.error(`${where} level ${level}: rewriting a short visit (${problems.join('; ')})`);
  }
};
// The first visit alone, so it writes the cached system the rest read
const first = await one(mine[0]);
const visits = [first, ...(await Promise.all(mine.slice(1).map(one)))];
writeFileSync(join(dir, `visits-${pack.id}.json`), JSON.stringify(visits, null, 1));
console.log(`${pack.id}: ${visits.length} visits`);
