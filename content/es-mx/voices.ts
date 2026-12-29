/**
 * Voices for Mexican characters, by gender and age: each character's voice is
 * assigned once and stored in the city file (`voice:`, scripts/assign-voices.mts),
 * picked from their age group and spread across the city; these pools are what
 * it picks from, and the fallback for anyone without a stored voice.
 *
 * Native Mexican Spanish voices from the ElevenLabs library (Claude,
 * 2026-11-07, with Josh's go-ahead to manage the voices), chosen for
 * conversational delivery and loudness on the library previews (ffmpeg EBU
 * R128): the app turns loud clips down to -20 LUFS but can't boost quiet ones,
 * so Camila (-27) and Eduardo (-27) went. The library has only one older
 * Mexican woman (Azu); Gabiyoya, calm, joins her. Characters: women 11 young,
 * 16 middle-aged, 9 older; men 7, 19, 13.
 *
 * 2026-12-03 (B80): Josh rated the pool by ear, then 13 candidates on the same two lines through the app's model
 * and settings. Alejandro, Beto Viral, Azu (Weak) and Samuel Rosales (rattles) went; the seven he rated Strong and
 * Clean came in: Diego and Lalo (young men), Carlos Mestre, Chris and Nacho (middle-aged men), Ximena and Paloma
 * (older women). The 26 characters on the four removed voices were reassigned (scripts/assign-voices.mts). The
 * numbers in brackets are preview loudness (LUFS); the new seven weren't measured that way.
 */
import type { Gender } from '@/lib/types';

type AgeGroup = 'young' | 'middle' | 'old';

const byAge: Record<Gender, Record<AgeGroup, string[]>> = {
  f: {
    young: [
      'm7yTemJqdIqrcNleANfX', // Ana María - calm, natural (-17.0)
      'ewn5JTa3lNPY8QVuZJi6', // Ana Sofía - conversational (-21.9)
      '9Godp7dNohUvXk6qp0gS', // Regina - casual, conversational (-20.5)
    ],
    middle: [
      'akOBlaKhFd59YlK6xz9u', // Lucia - warm, conversational (-19.9)
      'CQLNn2VcdhTOSAfK3xmF', // Valentina - relaxed, conversational (-17.0)
      '1VQaMRazTeAqnqdb5C33', // Monica Mendez - conversational (-20.4)
    ],
    old: [
      '22dcXdsgE2CBQsk9cnTY', // Ximena - resonant, spirited
      'j3pzCmrdzkT5DUtyT61a', // Paloma - resonant, earthy
      'iBGVhgcEZS6A5gTOjqSJ', // Gabiyoya - calm, conversational (-20.3)
    ],
  },
  m: {
    young: [
      'lLu7VwiNjffLb7HZ3LFW', // Silverio - gentle (-19.2)
      '4rOzDieCbHQQyo9tzqZv', // Diego - warm, conversational
      'MWqKtvxRYrsfKFZfU1He', // Lalo - friendly, conversational
    ],
    middle: [
      'gbTn1bmCvNgk0QEAVyfM', // Enrique M. Nieto - warm, clear, gentle (-15.5)
      'ojGau167OE7nUATM1xDa', // Marto - warm, natural; replaced Hugo M (2026-11-04, too quiet) (-21.8)
      'JgmJ33RuT4tPQOENamHR', // Julián A - calm, conversational (-18.1)
      'lRf3yb6jZby4fn3q3Q7M', // Tony - confident (-17.4)
      '2Vpgw9VLLMQfZcOYVGxD', // Carlos Mestre - middle-aged
      'ayN2ap4mwqC0aY14NsUt', // Chris - approachable, conversational
      'yfzNQS2e99Cx6312hlQF', // Nacho - clear, engaging
    ],
    old: [
      'Rt1JHkPO27QCUX6Nd5bV', // Jorge - raspy, conversational (-24.7)
      'tI1Rufka5gOIKze9KhpE', // Francisco - confident (-19.9)
      'gUzzwyvvop8GQmnl2Akf', // Roberto - calm (-20.7)
      '68nvxRVrtyK9nd4hTKmR', // Pablo Macias - classy (-12.2)
    ],
  },
};

/** Under 35 young, 60 and over old; no age known: middle-aged, the commonest */
function ageGroup(age?: number): AgeGroup {
  if (age === undefined) return 'middle';
  return age < 35 ? 'young' : age >= 60 ? 'old' : 'middle';
}

/** The learner's lines when they tap hear on an answer bubble (B70): a native voice no character uses, so it's never
 *  the character reading the answers (Josh, 2026-11-14: "i don't want the character reading any reply bubbles");
 *  the least-used voice in the language, gender not important (Josh, 2026-12-01). B80 (Josh, 2026-12-02: "Speech
 *  buttons sound like they are spoken into a tin can"; "can you swap to a known character voice"; "1"): Rayito
 *  (y49lIAGrsmQl8dzq2W93), which no character used, measured thin and bright; now Alejandro, a character voice that
 *  measures like the others. The five characters who have it read their own answer bubbles until the app tells the
 *  server who is being visited. B80 again (Josh, 2026-12-02, rated 22 voices by ear on the voice rating page): Alejandro
 *  rated Weak (voice) and only OK (audio); of the voices he rated Strong and Clean, Tony is used by the fewest characters
 *  (5, with Alejandro's 5 the least of the pool), so Tony reads the answers now */
export const learnerVoice = 'lRf3yb6jZby4fn3q3Q7M'; // Tony - confident (-17.4)

export const voices = {
  elevenlabs: {
    f: Object.values(byAge.f).flat(),
    m: Object.values(byAge.m).flat(),
  },
  byAge,

  /** iPhone / browser fallback: preferred Mexican Spanish system voices by name */
  browser: {
    f: ['Paulina', 'Mónica', 'Marisol'],
    m: ['Juan', 'Jorge', 'Diego'],
  },
};

/** Small stable hash so a character keeps the same voice. */
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

export function elevenLabsVoiceFor(characterId?: string, gender?: Gender, age?: number): string | undefined {
  if (!gender) return undefined;
  const pool = byAge[gender][ageGroup(age)];
  return pool[hash(characterId ?? '') % pool.length];
}

/**
 * Pick an installed Spanish browser voice matching the gender, preferring
 * Mexican voices. If none of the right gender is installed it still returns a
 * Spanish voice, with matchesGender: false so the app can tell the learner.
 */
export function browserVoiceFor(
  available: SpeechSynthesisVoice[],
  speechLang: string,
  characterId?: string,
  gender?: Gender
): { voice?: SpeechSynthesisVoice; matchesGender: boolean } {
  const lang = speechLang.slice(0, 2);
  const region = speechLang.toLowerCase();
  const spanish = available.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(lang));
  if (!spanish.length) return { voice: undefined, matchesGender: false };
  // Mexican voices first, then other Spanish
  const ordered = [
    ...spanish.filter((v) => v.lang.replace('_', '-').toLowerCase() === region),
    ...spanish.filter((v) => v.lang.replace('_', '-').toLowerCase() !== region),
  ];
  if (!gender) return { voice: ordered[0], matchesGender: true };
  const names = voices.browser[gender];
  const matching = ordered.filter((v) => names.some((n) => v.name.includes(n)));
  if (!matching.length) return { voice: ordered[0], matchesGender: false };
  return { voice: matching[hash(characterId ?? '') % matching.length], matchesGender: true };
}

/** Gemini Live's Mexican Spanish voices by gender and age (ids and genders from tests/experiments/model-compare/gemini-voices-mexico.json).
 *  2026-12-29 (Josh: "add the voices. Try to map age and gender"): the five the 2026-12 listening test heard (assistant-2, assistant-6,
 *  tutor-3, concierge-2, concierge-7) plus concierge-8, heard there too, and nine whose samples were generated but not yet listened to
 *  (assistant-1, advisor-4, advisor-6, advisor-7, concierge-5, assistant-9, tutor-2, tutor-4, tutor-5). Gender is Google's. Age is a model's
 *  estimate from two samples of each (gemini-3.5-flash-lite hearing the clips): none sounded old, so old characters take the middle voices;
 *  a voice it put in both groups is in both pools. Josh's ear overrules the ages. A character gets one voice by the same stable hash as the
 *  hosted voice. */
type LiveAgeGroup = 'young' | 'middle';
const liveVoices: Record<Gender, Record<LiveAgeGroup, string[]>> = {
  f: {
    young: ['es-419-advisor-7', 'es-419-advisor-6', 'es-419-assistant-1', 'es-419-assistant-2'],
    middle: ['es-419-assistant-6', 'es-419-advisor-4', 'es-419-concierge-5', 'es-419-tutor-3', 'es-419-assistant-2'],
  },
  m: {
    young: ['es-419-assistant-9', 'es-419-concierge-8', 'es-419-tutor-5'],
    middle: ['es-419-concierge-2', 'es-419-concierge-7', 'es-419-tutor-2', 'es-419-tutor-4', 'es-419-concierge-8'],
  },
};

export function liveVoiceFor(characterId?: string, gender?: Gender, age?: number): string {
  const pool = liveVoices[gender ?? 'f'][ageGroup(age) === 'young' ? 'young' : 'middle'];
  return pool[hash(characterId ?? '') % pool.length];
}
