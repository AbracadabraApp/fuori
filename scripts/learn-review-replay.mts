// The review card (lib/learn-review.ts) on real Intermediate and Advanced visits, as the game would write it at the
// goodbye: the summary from the visit's first REVIEW_LINES learner lines, then the corrections the tap would ask for. Writes JSON for a look,
// nothing to the database.
//   npx tsx --env-file=.env.local scripts/learn-review-replay.mts --archive=<file.json> [--ids=9bb475b3,a36c2a36] [--out=file.json] [--level=beginner] [visits, default 6]
//   (COUNTRY=es-mx for Mexico; the archive is scripts/archive-conversations.mjs's, in ~/fuori-archive)
import { readFileSync, writeFileSync } from 'node:fs';
import { pack, allCities as cities } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { groupFixes, learnerLines, linesToCorrect, REVIEW_LINES, summaryCard, writeCorrections, writeSummary } from '@/lib/learn-review';
import type { CharacterSheet, Turn } from '@/lib/types';

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const n = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 6);
type Conv = { id: string; started_at: string; character_id: string; city_id: string | null; place_id: string | null; prompt_version: string | null; turns: { who: 'npc' | 'learner'; text: string }[] };
const archive = arg('archive');
if (!archive) throw new Error('pass --archive=<file.json> (scripts/archive-conversations.mjs)');
const all = JSON.parse(readFileSync(archive, 'utf8')) as Conv[];
const ids = arg('ids')?.split(',');
// --level=beginner tries the card on Beginner visits (pass their --ids): the level the writer is told
const level = (arg('level') ?? 'intermediate') as 'beginner' | 'intermediate' | 'advanced';
// Intermediate and Advanced visits carry the character prompt's version alone (Beginner's are "beginner-…")
const notBeginner = /^\d{4}-\d{2}-\d{2}[a-z]?$/;
const visits = all
  .filter((c) => (ids ? ids.some((i) => c.id.startsWith(i)) : notBeginner.test(c.prompt_version ?? '')))
  .filter((c) => c.city_id && c.place_id && c.turns.filter((t) => t.who === 'learner').length >= 5 && characterForVisit(c.city_id, c.place_id))
  .sort((a, b) => b.started_at.localeCompare(a.started_at))
  .slice(0, n);

const results = [];
for (const c of visits) {
  // As the game writes it: the visit up to the character's reply to the learner's REVIEW_LINES-th line
  let seen = 0;
  const upTo = c.turns.findIndex((t) => t.who === 'learner' && ++seen === REVIEW_LINES);
  const cut = upTo < 0 ? c.turns : c.turns.slice(0, upTo + 2);
  const transcript: Turn[] = cut.map((t) => ({ who: t.who, transcript: t.text }));
  // The person the visit was with, even if the place has someone else now
  const character = cities.flatMap((x) => x.characters ?? []).find((x) => x.id === c.character_id) as CharacterSheet | undefined ?? characterForVisit(c.city_id!, c.place_id!)!;
  const scene = { character, cityName: cities.find((x) => x.id === c.city_id)?.name ?? c.city_id!, level, transcript };
  let t0 = Date.now();
  const summary = await writeSummary(scene);
  const summaryMs = Date.now() - t0;
  const card = summaryCard(summary, transcript, c.id, character.name);
  t0 = Date.now();
  const lines = linesToCorrect(summary, learnerLines(transcript).length);
  const fixes = lines.length ? await writeCorrections(scene, lines) : [];
  const correctionsMs = Date.now() - t0;
  const corrections = groupFixes(summary, fixes, transcript);
  results.push({ id: c.id, date: c.started_at.slice(0, 10), character: character.name, role: character.role, city: scene.cityName, place: c.place_id, summaryMs, correctionsMs, card, corrections, written: { summary, fixes }, transcript: c.turns });
  console.log(`${c.id.slice(0, 8)} ${character.name}: ${card.worked.length} worked, ${card.work.length} to work on, ${corrections.groups.reduce((k, g) => k + g.fixes.length, 0)} of ${fixes.length} fixes shown · ${summaryMs} ms + ${correctionsMs} ms`);
}
const out = arg('out') ?? `tests/experiments/out/learn-review-${pack.id}.json`;
writeFileSync(out, JSON.stringify(results, null, 1));
console.log(`wrote ${out}`);
