/**
 * The active country pack. One codebase serves every country; each deployment
 * sets COUNTRY (Railway variable), and next.config.ts passes it to the browser
 * as NEXT_PUBLIC_COUNTRY at build time. Default: it.
 *
 * Code imports country content from here, never from content/<country>/
 * directly, so a second country is a new pack, not a code change.
 * Mexico: docs/mexico-version.md.
 */
import { pack as it } from './it/pack';
import { pack as esMx } from './es-mx/pack';

export const packs = { it, 'es-mx': esMx } as const;
export type CountryId = keyof typeof packs;

function activeCountry(): CountryId {
  const id = process.env.NEXT_PUBLIC_COUNTRY || process.env.COUNTRY || 'it';
  if (!(id in packs)) throw new Error(`COUNTRY "${id}" has no content pack (known: ${Object.keys(packs).join(', ')})`);
  return id as CountryId;
}

export const country: CountryId = activeCountry();
export const pack = packs[country];

export const language = pack.language;
/**
 * Every city, place and character in the files, hidden ones included (Italy's showcase hides most). For finding a
 * saved conversation's or a memory's person by id; never for picking or listing what a learner meets. Only the files
 * listed in tests/check-shown-content.ts may use it (Josh, 2026-11-30: yes to quarantining what isn't shown).
 */
export const allCities = pack.cities;
type City = (typeof pack.cities)[number];
/** A station: its card opens the departures board, and nobody is talked to there (Josh, 2026-11-11: "no ticket seller
 *  in the way"), so its place is shown and its character is never met */
export const isStation = (placeId: string) => placeId.startsWith('stazione-') || placeId.startsWith('terminal-');
type Place = City['places'][number];
/** A place where a conversation opens: one with a character, that isn't a station or the tutor's school */
const opensConversation = (p: Place) => !!p.characterId && !isStation(p.id) && p.characterId !== pack.tutor.id;
/** What a learner can meet: shown cities, their shown places, and the characters they can talk to there. The default
 *  for anything that picks, lists, samples or tests "the cities" (8 of 10 Italian characters a header run drew were
 *  hidden). Cities, places and characters work the same way: all of them in `allCities`, the shown ones here. A
 *  station is a shown place; its ticket seller is not a shown character (Josh, 2026-12-02: two were in a day of trial
 *  runs; "cities / places / characters should work similar -- re all/hidden/playable"). */
export const cities: City[] = pack.cities.filter((c) => !c.hidden).map((c) => {
  const places = c.places.filter((p) => !p.hidden);
  const met = new Set(places.filter(opensConversation).map((p) => p.characterId));
  return { ...c, places, ...(c.characters ? { characters: c.characters.filter((ch) => met.has(ch.id)) } : {}) };
});
/** Every visit a learner can make: a shown place in a shown city with someone to talk to. Draw casts from this. */
export const visits = cities.flatMap((city) => city.places.filter(opensConversation).map((place) => ({ city, place, characterId: place.characterId! })));
export const tutor = pack.tutor;
export const tutorStudio = pack.tutorStudio;
export const onboarding = pack.onboarding;
export const voices = pack.voices;
export const elevenLabsVoiceFor = pack.elevenLabsVoiceFor;
export const liveVoiceFor = pack.liveVoiceFor;
export const learnerVoice = pack.learnerVoice;
export const browserVoiceFor = pack.browserVoiceFor;

/** Image addresses in Cloudflare R2, for the app's API (server only; content/images.ts) */
export { imageListFor } from './images';

/** What the ticket seller knows about a trip (content/stations.ts) */
export { stationsFor, type Stations } from './stations';

/** Where each city sits on the trip map (content/travel-map.ts) */
export { travelMapFor, type TravelMap } from './travel-map';
