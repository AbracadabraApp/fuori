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
/** What a learner can meet: shown cities, their shown places, and those places' characters. The default for anything
 *  that picks, lists, samples or tests "the cities" (8 of 10 Italian characters a header run drew were hidden) */
export const cities: City[] = pack.cities.filter((c) => !c.hidden).map((c) => {
  const places = c.places.filter((p) => !p.hidden);
  const met = new Set(places.map((p) => p.characterId).filter(Boolean));
  return { ...c, places, ...(c.characters ? { characters: c.characters.filter((ch) => met.has(ch.id)) } : {}) };
});
export const tutor = pack.tutor;
export const tutorStudio = pack.tutorStudio;
export const onboarding = pack.onboarding;
export const voices = pack.voices;
export const elevenLabsVoiceFor = pack.elevenLabsVoiceFor;
export const learnerVoice = pack.learnerVoice;
export const browserVoiceFor = pack.browserVoiceFor;

/** Image addresses in Cloudflare R2, for the app's API (server only; content/images.ts) */
export { imageListFor } from './images';

/** What the ticket seller knows about a trip (content/stations.ts) */
export { stationsFor, type Stations } from './stations';

/** Where each city sits on the trip map (content/travel-map.ts) */
export { travelMapFor, type TravelMap } from './travel-map';
