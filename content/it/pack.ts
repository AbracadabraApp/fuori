/**
 * The Italian country pack: everything country-specific, in one object.
 * content/index.ts picks the active pack by COUNTRY.
 */
import { language } from './language';
import { cities as allCities } from './cities';
import { showcase, homeCities } from './showcase';
import { magda, magdaStudio } from './characters/magda';
import { voices, elevenLabsVoiceFor, browserVoiceFor, learnerVoice, liveVoiceFor } from './voices';
import { onboarding } from './onboarding';
import type { CityPantry } from '@/lib/types';

/** Every city and place: hidden: true on places the showcase leaves out (and on
 *  any city with no showcase list); more: true on cities after "Mostra altro" */
const cities: CityPantry[] = allCities
  .map((city) => {
    const shown = showcase[city.id];
    return {
      ...city,
      hidden: !shown,
      more: !homeCities.includes(city.id),
      places: city.places.map((p) => ({ ...p, hidden: !shown || !shown.includes(p.id) })),
    };
  })
  // First-screen cities in homeCities order, then the rest in file order
  .sort((a, b) => {
    const ia = homeCities.indexOf(a.id), ib = homeCities.indexOf(b.id);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });

export const pack = {
  /** Folder under content/ (prompts, characters) */
  id: 'it',
  /** Folder under public/ for city, place and portrait images */
  images: '/images',
  language,
  cities,
  /** Magda: the one character who teaches. One id everywhere, so her memory and
   *  the learner's Reviews follow them; placed at whichever school they visit. */
  tutor: magda,
  /** Where her lessons happen: not in any city (lib/tutor.ts) */
  tutorStudio: magdaStudio,
  /** Colours of the station ticket: Italian rail green, red accent, pale green security stripes */
  ticketTheme: { band: '#1d5c3a', bandInk: '#ffffff', stripe: 'rgba(29, 92, 58, 0.09)', accent: '#b8252f' },
  /** What the trip sounds like on the ticket-and-map page: a train on rails (Josh, 2026-11-16). One of the app's bundled sounds */
  travelSound: 'rails',
  /** Kinds of place that are open spaces or landmarks, where nobody is
   *  selling and there's time to talk: the app puts one in the first few cards
   *  of a city's daily order (Josh, 2026-11-08) */
  openKinds: ['piazza', 'park', 'garden', 'church', 'chiesa', 'chapel', 'landmark', 'viewpoint', 'museum', 'catacombs', 'cultural site', 'university', 'street'],
  /** The greeter's fixed lines, voice and framing (docs/onboarding-design.md) */
  onboarding,
  voices,
  elevenLabsVoiceFor,
  liveVoiceFor,
  learnerVoice,
  browserVoiceFor,
};
