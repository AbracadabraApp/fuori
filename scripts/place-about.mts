// One plain line on what each place is (B73; Josh, 2026-11-30: "Never explained where we were"; "Yes" to one line
// saying what the place is), for App Tree's header (lib/app-tree.ts → placeAbout). One call per country over every
// shown place with someone to talk to (not stations), from the place's name, kind, neighbourhood and city and its
// person's here line, which no prompt reads any more. Writes content/<country>/place-about.json, { placeId: line }.
// 2026-11-30: written without Josh choosing the source; the output was moved to tests/experiments/results/place-about-draft/
// and isn't read by the game (Josh: "Ok" to keeping it unread until he decides).
//   COUNTRY=it    npx tsx --env-file=.env.local scripts/place-about.mts
//   COUNTRY=es-mx npx tsx --env-file=.env.local scripts/place-about.mts
import { writeFileSync } from 'node:fs';
import { cities, pack, language } from '@/content';
import { isStation } from '@/lib/content-api';
import { anthropic, CLAUDE_MODEL, logUsage, replyText } from '@/lib/claude';

const places = cities.flatMap((c) => c.places.filter((p) => p.characterId && !isStation(p.id) && p.characterId !== pack.tutor.id).map((p) => {
  const person = c.characters?.find((ch) => ch.id === p.characterId);
  return { id: p.id, text: `${p.id}: ${p.name} (${p.kind}), ${p.neighbourhood}, ${c.name}.${person?.here ? ` Its person's notes: ${person.here}` : ''}` };
}));
const brief = `Below are places in ${language.card.country}, each with its person's notes. For each place, write one plain sentence in English saying what the place is, so that someone standing there knows where they are and why it matters: what kind of place, and what it's known for or whose it was. About the place only, not the person who works there. No dates unless the place is known by one, no instructions, no adjectives of praise, at most 30 words.

Return every place, with its id and its sentence.`;
const schema = { type: 'object', additionalProperties: false, required: ['places'], properties: { places: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'line'], properties: { id: { type: 'string' }, line: { type: 'string' } } } } } };
const res = await anthropic.messages.create({ model: CLAUDE_MODEL, max_tokens: 32000, messages: [{ role: 'user', content: `${brief}\n\n${places.map((p) => p.text).join('\n\n')}` }], output_config: { format: { type: 'json_schema', schema } } } as Parameters<typeof anthropic.messages.create>[0], { timeout: 900_000 }) as Parameters<typeof logUsage>[1] & Parameters<typeof replyText>[0];
logUsage('place-about', res);
const lines = Object.fromEntries((JSON.parse(replyText(res)) as { places: { id: string; line: string }[] }).places.map((x) => [x.id, x.line])) as Record<string, string>;
const missing = places.filter((p) => !lines[p.id]?.trim()).map((p) => p.id);
const kept = Object.fromEntries(places.filter((p) => lines[p.id]?.trim()).map((p) => [p.id, lines[p.id].trim()]));
writeFileSync(`content/${pack.id}/place-about.json`, `${JSON.stringify(kept, null, 2)}\n`);
console.log(`${pack.id}: ${Object.keys(kept).length} of ${places.length} places${missing.length ? `; missing: ${missing.join(', ')}` : ''}`);
