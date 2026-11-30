// The creator loop's bar: App Tree's own visits for the loop's cast, written as the engine writes them, for the country
// COUNTRY selects. 30a is what's live (origin/live's prompt, traits in the header); 30b is main's (no traits, B72).
// Writes <dir>/visits-<country>.json and the prompt it used.
//   COUNTRY=es-mx npx tsx --env-file=.env.local tests/experiments/creator-bar.mts <dir> 30a|30b
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pack } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { writeWholeTree, treeProblems } from '@/lib/app-tree';
import { readPromptFile, setPromptOverride } from '@/lib/prompts/template';
import { CAST } from './creator-game.mjs';

const [dir, version] = process.argv.slice(2);
if (version !== '30a' && version !== '30b') throw new Error('version is 30a or 30b');
if (version === '30a') {
  const live = execFileSync('git', ['show', `origin/live:content/${pack.id}/prompts/app-tree.md`], { encoding: 'utf8' });
  setPromptOverride('app-tree.md', () => live);
}
const used = readPromptFile('app-tree.md');
if (used.version !== `2026-11-${version}`) throw new Error(`app-tree.md is ${used.version}, not 2026-11-${version}`);
writeFileSync(join(dir, `app-tree-${pack.id}.md`), used.block('System'));
const traits = version === '30a';

const visits = await Promise.all(CAST.filter(([c]) => c === pack.id).map(async ([country, where, level]) => {
  const [cityId, placeId] = where.split('/');
  const sheet = characterForVisit(cityId, placeId);
  if (!sheet) throw new Error(`no character at ${where}`);
  // As the loop does (B71): a short visit is written again, up to twice
  for (let attempt = 0; ; attempt++) {
    const tree = await writeWholeTree(sheet, level, undefined, new Date(), undefined, traits);
    const problems = treeProblems(tree, 3);
    if (!problems.length || attempt >= 2) return { country, where, level, tree, ...(problems.length ? { problems } : {}) };
    console.error(`${where} level ${level}: rewriting a short visit (${problems.join('; ')})`);
  }
}));
writeFileSync(join(dir, `visits-${pack.id}.json`), JSON.stringify(visits, null, 1));
console.log(`${pack.id} bar ${version}: ${visits.length} visits`);
