// Fixed-field trees (B71; Josh, 2026-11-30: "Just complete"): do whole trees come back whole? The creator loop's cast,
// twice each, App Tree's own prompt; counts trees with problems (treeProblems), nothing else.
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/fixed-tree-complete.mts
import { pack } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { writeWholeTree, treeProblems, TREE_TURNS } from '@/lib/app-tree';
import { CAST } from './creator-game.mjs';

const mine = CAST.filter(([c]) => c === pack.id).flatMap((c) => [c, c]);
const results = await Promise.all(mine.map(async ([, where, level]) => {
  const [cityId, placeId] = where.split('/');
  const tree = await writeWholeTree(characterForVisit(cityId, placeId)!, level);
  return { where, level, turns: tree.turns.length, problems: treeProblems(tree, TREE_TURNS - 1) };
}));
for (const r of results) console.log(`${r.where} L${r.level}: ${r.turns} turns${r.problems.length ? `, ${r.problems.join('; ')}` : ''}`);
console.log(`${pack.id}: ${results.filter((r) => r.problems.length).length} of ${results.length} trees with problems`);
