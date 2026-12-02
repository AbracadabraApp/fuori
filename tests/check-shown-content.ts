// What isn't shown stays out of the way (Josh, 2026-11-30: "Should we have a better way to quarantine non active
// content?"; "Yes"). `cities` from @/content is what a learner can meet: shown cities, shown places, their characters.
// `allCities` is everything in the files, hidden included, for finding a saved conversation's or a memory's person by
// id and for checks of every file; only the files below may use it. A header run drew 8 hidden Italian characters of 10
// from the old `cities`, which held everything.
//   npm run test:shown-content            COUNTRY=es-mx npm run test:shown-content
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { cities, allCities, visits, isStation } from '@/content';

const ALLOWED = new Set([
  'content/index.ts',
  // Finding a person, place or city by id (a saved conversation, a memory, a lesson's partner, the welcome's character)
  'lib/beginner.ts', 'lib/characters/by-id.ts', 'lib/characters/for-visit.ts', 'lib/conversation-record.ts', 'lib/conversation/sweep.ts',
  'lib/culture.ts', 'lib/learn-card-writer.ts', 'lib/learn-review.ts', 'lib/learner-level.ts', 'lib/lesson.ts', 'lib/level-up.ts', 'lib/remember.ts',
  'lib/study-export.ts', 'lib/weather.ts', 'lib/welcome.ts', 'app/v1/learn/route.ts', 'app/v1/turn/route.ts',
  // What the app downloads, and the switched-off web pages: each filters hidden itself
  'lib/content-api.ts', 'app/page.tsx', 'app/components/CityPicker.tsx',
  // Checks of every city file, and scripts that read any city or a real visit's person
  'tests/check-images.ts', 'tests/check-image-prompts.ts', 'tests/check-image-list.ts', 'tests/check-roles.ts', 'tests/check-voices.ts',
  'tests/check-feed-order.ts', 'tests/check-turn-request.ts', 'tests/check-level-trial.ts', 'tests/check-shown-content.ts',
  'scripts/here-lines.mts', 'scripts/learn-card-replay.mts', 'scripts/learn-review-replay.mts',
]);
const problems: string[] = [];
const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? (/node_modules|results|\.next/.test(p) ? [] : walk(p)) : /\.(ts|tsx|mts|mjs)$/.test(f) ? [p] : []; });
for (const f of ['lib', 'app', 'tests', 'scripts'].flatMap(walk)) {
  if (ALLOWED.has(f)) continue;
  // The name imported from @/content, not a local variable of the same name
  if (/import\s*\{[^}]*\ballCities\b[^}]*\}\s*from\s*'@\/content'|\ballCities\b[^;]*await import\('@\/content'\)/.test(readFileSync(f, 'utf8'))) problems.push(`${f} uses allCities: hidden content belongs only to lookups by id and checks of every file (add it to ALLOWED in tests/check-shown-content.ts if that's what it is)`);
}
// The shown view holds nothing hidden; every shown place's character is there, except a station's, who is never met
// (Josh, 2026-12-02: characters work like cities and places; two ticket sellers had been in a day of trial runs)
for (const c of cities) {
  if (c.hidden) problems.push(`${c.id}: a hidden city in cities`);
  for (const p of c.places) {
    if (p.hidden) problems.push(`${c.id}/${p.id}: a hidden place in cities`);
    const there = !!c.characters?.some((ch) => ch.id === p.characterId);
    if (p.characterId && c.characters && !isStation(p.id) && !there) problems.push(`${c.id}/${p.id}: its character is missing from cities`);
    if (isStation(p.id) && there) problems.push(`${c.id}/${p.id}: a station's ticket seller in cities`);
  }
}
// The visits are the shown characters, one each, and no station among them
for (const v of visits) if (isStation(v.place.id) || v.city.hidden || v.place.hidden) problems.push(`${v.city.id}/${v.place.id}: not a visit a learner can make`);
const shownIds = new Set(cities.flatMap((c) => (c.characters ?? []).map((ch) => ch.id)));
for (const v of visits) if (!shownIds.has(v.characterId)) problems.push(`${v.city.id}/${v.place.id}: its character is in visits and not in cities`);
if (new Set(visits.map((v) => v.characterId)).size !== shownIds.size) problems.push(`visits has ${new Set(visits.map((v) => v.characterId)).size} characters, cities ${shownIds.size}`);
const count = (cs: typeof cities) => cs.reduce((n, c) => n + (c.characters?.length ?? 0), 0);
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`OK: shown content (${count(cities)} of ${count(allCities)} characters shown)`);
