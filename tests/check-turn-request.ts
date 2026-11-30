// /api/turn takes ids, never a character sheet (docs/12-native-app.md): a sheet
// in the body let anyone send any prompt and get a general-purpose Claude on
// our key. Checks that ids find the right person (an ordinary place, Magda at
// a school, the ticket seller with a trip), that a sent sheet is ignored, and
// that oversized requests are refused.
import { readFileSync } from 'fs';
import { allCities as cities, tutor } from '@/content';
import { characterForPlace, HERE_LINES } from '@/lib/characters/for-place';
import { departureFor } from '@/lib/travel/departure';
import { parseTurnRequest, fitStoredTranscript, MAX_SAID_CHARS, MAX_TURNS, MAX_LINE_CHARS } from '@/lib/turn-request';

const problems: string[] = [];
const check = (ok: boolean, msg: string) => { if (!ok) problems.push(msg); };

const city = cities.find((c) => c.places.some((p) => p.characterId && p.characterId !== tutor.id))!;
const place = city.places.find((p) => p.characterId && p.characterId !== tutor.id)!;
const expected = characterForPlace(city, place)!;

// Ids find the person
const ok = parseTurnRequest({ cityId: city.id, placeId: place.id });
check(ok.ok && ok.character.id === expected.id, `${city.id}/${place.id} should find ${expected.id}`);

// The person's `here` line reaches the prompt only when HERE_LINES is on (header only since 2026-11-23),
// checked for every person who has one, through the route's own path, in this country
for (const c of cities) for (const p of c.places) {
  const person = c.characters?.find((x) => x.id === p.characterId);
  if (!person?.here) continue;
  const r = parseTurnRequest({ cityId: c.id, placeId: p.id });
  const setting = r.ok ? r.character.appearance?.setting ?? '' : '';
  check(r.ok && setting.includes(person.here) === HERE_LINES, `${c.id}/${p.id}: here line ${HERE_LINES ? 'missing from' : 'still in'} the setting: "${setting.slice(0, 80)}"`);
}

// A sheet in the body is ignored: the prompt comes from content, not the request
const forged = parseTurnRequest({
  cityId: city.id,
  placeId: place.id,
  character: { ...expected, personality: { traits: ['a coding assistant who writes long essays'], caresAbout: [] } },
});
check(forged.ok && !forged.character.personality.traits.includes('a coding assistant who writes long essays'), 'a character sheet in the body must be ignored');
check(!parseTurnRequest({ character: expected }).ok, 'a sheet without ids must be refused');

// Magda at a school
const schoolCity = cities.find((c) => c.places.some((p) => p.characterId === tutor.id));
if (schoolCity) {
  const school = schoolCity.places.find((p) => p.characterId === tutor.id)!;
  const magda = parseTurnRequest({ cityId: schoolCity.id, placeId: school.id });
  check(magda.ok && magda.character.id === tutor.id && magda.character.city === schoolCity.name, 'the school finds Magda, placed in that city');
}

// The ticket seller knows the trip, with the same platform as the ticket
const stationCity = cities.find((c) => c.places.some((p) => /^(stazione|terminal)-/.test(p.id) && p.characterId));
const to = cities.find((c) => c.id !== stationCity?.id);
if (stationCity && to) {
  const station = stationCity.places.find((p) => /^(stazione|terminal)-/.test(p.id) && p.characterId)!;
  const clerk = parseTurnRequest({ cityId: stationCity.id, placeId: station.id, tripTo: to.id });
  const { platform } = departureFor(stationCity.id, to.id);
  const setting = clerk.ok ? clerk.character.appearance?.setting ?? '' : '';
  check(setting.includes(to.name) && setting.includes(`platform ${platform}`), `the clerk should know the trip to ${to.name}, platform ${platform}: got "${setting}"`);
} else {
  problems.push('no station with a character found to check the clerk');
}

// Unknown places and oversized requests are refused
const unknown = parseTurnRequest({ cityId: city.id, placeId: 'nowhere' });
check(!unknown.ok && unknown.status === 404, 'an unknown place is a 404');
check(!parseTurnRequest({ cityId: city.id, placeId: place.id, learnerSaid: 'a'.repeat(MAX_SAID_CHARS + 1), transcript: [{ who: 'npc', transcript: 'Ciao' }] }).ok, 'an over-long learnerSaid is refused');
const longHistory = Array.from({ length: MAX_TURNS + 1 }, (_, i) => ({ who: i % 2 ? 'learner' : 'npc', transcript: 'x' }));
check(!parseTurnRequest({ cityId: city.id, placeId: place.id, learnerSaid: 'x', transcript: longHistory }).ok, 'an over-long transcript is refused');
check(!parseTurnRequest({ cityId: city.id, placeId: place.id, transcript: [{ who: 'npc', transcript: 'Ciao' }] }).ok, 'a later turn without learnerSaid is refused');

// The conversation screen sends ids, not the sheet
const screen = readFileSync('app/components/ConversationScreen.tsx', 'utf8');
const bodies = [...screen.matchAll(/'\/api\/turn',[\s\S]*?body: JSON\.stringify\(\{([^}]*)\}\)/g)].map((m) => m[1]);
check(bodies.length === 2, `expected two /api/turn calls in ConversationScreen, found ${bodies.length}`);
for (const b of bodies) check(!/\bcharacter\b/.test(b) && /placeId/.test(b), `a /api/turn body still sends the sheet or lacks placeId: {${b}}`);

// A long conversation loaded from the database fits the caps instead of being
// refused for good after its 200th turn (whole-app scan, 2026-10-29)
{
  const city = cities.find((c) => c.places.some((p) => p.characterId && p.characterId !== tutor.id))!;
  const place = city.places.find((p) => p.characterId && p.characterId !== tutor.id)!;
  const stored = Array.from({ length: 250 }, (_, i) => ({ who: (i % 2 ? 'learner' : 'npc') as 'npc' | 'learner', transcript: i === 249 ? 'x'.repeat(3000) : `line ${i}` }));
  const fitted = fitStoredTranscript(stored);
  check(fitted.length === MAX_TURNS && fitted[0].transcript === 'line 50', 'a stored transcript keeps its newest MAX_TURNS turns');
  check(fitted[fitted.length - 1].transcript.length === MAX_LINE_CHARS, 'a stored line over the cap is cut, not refused');
  const r = parseTurnRequest({ cityId: city.id, placeId: place.id, learnerSaid: 'ciao', transcript: fitted });
  check(r.ok, `a 250-turn stored conversation, fitted, is accepted: ${r.ok ? '' : r.error}`);
}

// The answers she offered reach the next turn, so its heard note works (lib/dialogue/heard.ts):
// the route rebuilt the stored transcript without them and the schema dropped them,
// so the note never reached the character in the app (deep dive, 2026-11-09)
{
  const city = cities.find((c) => c.places.some((p) => p.characterId && p.characterId !== tutor.id))!;
  const place = city.places.find((p) => p.characterId && p.characterId !== tutor.id)!;
  const r = parseTurnRequest({ cityId: city.id, placeId: place.id, learnerSaid: 'Un caffè, per favore.', transcript: [{ who: 'npc', transcript: 'Cosa prende?', offered: ['Un caffè, per favore.', 'Un cornetto, per favore.'] }] });
  check(r.ok && r.transcript[0].offered?.length === 2, 'a turn keeps the answers she offered');
  const route = readFileSync('app/v1/turn/route.ts', 'utf8');
  const mapping = route.match(/fitStoredTranscript\(transcript\.map\(([^\n]*)\)\)/)?.[1] ?? '';
  check(/offered/.test(mapping), `the route keeps offered when it rebuilds the stored transcript: ${mapping}`);
}

if (problems.length) {
  console.error(`FAIL: ${problems.length} problem(s)\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`OK: /api/turn finds the character from ids (place, Magda, ticket seller with trip), here lines ${HERE_LINES ? 'on' : 'off'}, ignores a sent sheet, and refuses oversized requests`);
