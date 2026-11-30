// Every character gets a voice that matches their gender, and characters in the same city don't all share one voice.
import { allCities as cities, voices, elevenLabsVoiceFor, browserVoiceFor, language } from '@/content';
import { characterForPlace } from '@/lib/characters/for-place';
import { elevenLabsError } from '@/lib/voice/providers/elevenlabs';
import { voiceNote, FuoriError } from '@/lib/errors';
import { voiceForCharacter } from '@/lib/voice/early-voice';

const problems: string[] = [];
let checked = 0;

for (const city of cities) {
  const used = new Set<string>();
  for (const place of city.places) {
    const c = characterForPlace(city, place);
    if (!c) continue;
    checked++;
    if (!c.gender) { problems.push(`${c.name} (${city.name}) has no gender`); continue; }
    // The voice /v1/speak uses: the stored one, else picked by gender and age
    const v = voiceForCharacter(c.id);
    const stored = city.characters?.find((x) => x.id === c.id)?.voice;
    if (stored && v !== stored) problems.push(`${c.name} (${city.name}): the server doesn't use their stored voice`);
    if (!stored && v !== elevenLabsVoiceFor(c.id, c.gender, c.age)) problems.push(`${c.name} (${city.name}): no stored voice and the server picked another`);
    if (!v) { problems.push(`${c.name} (${city.name}) has no voice`); continue; }
    used.add(v);
    if (!voices.elevenlabs[c.gender].includes(v)) problems.push(`${c.name} (${city.name}) got a ${c.gender === 'f' ? 'male' : 'female'} voice`);
    // Where voices are grouped by age (Italy, 2026-11-07), a voice from the character's own group
    const byAge = (voices as { byAge?: Record<string, Record<string, string[]>> }).byAge;
    if (byAge && c.age !== undefined) {
      const group = c.age < 35 ? 'young' : c.age >= 60 ? 'old' : 'middle';
      if (!byAge[c.gender][group].includes(v)) problems.push(`${c.name} (${city.name}, ${c.age}) got a voice outside the ${group} group`);
    }
  }
  if (checked > 5 && used.size < 2) problems.push(`${city.name}: every character has the same voice`);
  // Stored voices are spread per city (scripts/assign-voices.mts): at most 3 people on one voice
  const counts = new Map<string, number>();
  for (const x of city.characters ?? []) if (x.voice) counts.set(x.voice, (counts.get(x.voice) ?? 0) + 1);
  for (const [voice, n] of counts) if (n > 3) problems.push(`${city.name}: ${n} people share voice ${voice}`);
}

// Phone fallback: a stock iPhone has only Alice. A man must still be heard,
// but the app must know the gender is wrong (Salvatore became a woman silently).
const fake = (name: string) => ({ name, lang: language.speechLang }) as SpeechSynthesisVoice;
const [woman, man] = [voices.browser.f[0], voices.browser.m[0]];
const stock = browserVoiceFor([fake(woman)], language.speechLang, 'salvatore', 'm');
if (stock.voice?.name !== woman || stock.matchesGender) problems.push(`Only ${woman} installed: a male character should get ${woman} with matchesGender false`);
const withMan = browserVoiceFor([fake(woman), fake(man)], language.speechLang, 'salvatore', 'm');
if (withMan.voice?.name !== man || !withMan.matchesGender) problems.push(`With ${man} installed, a male character should get ${man}`);
if (!voiceNote(null, false, 'm')?.includes('male')) problems.push('No note when a man gets a female phone voice');
if (voiceNote(null, true, 'm') !== null) problems.push('Note shown when nothing went wrong');

// ElevenLabs reports a used-up quota as 401, which must not read as a bad key
const quota = elevenLabsError(401, '{"detail":{"status":"quota_exceeded","message":"This request exceeds your quota."}}');
if (quota.reason !== 'quota') problems.push(`Quota 401 classified as ${quota.reason}`);
if (elevenLabsError(401, '{"detail":{"status":"invalid_api_key"}}').reason !== 'auth') problems.push('Bad key not classified as auth');
if (elevenLabsError(429, 'too many requests').reason !== 'rate-limit') problems.push('429 not classified as rate-limit');
const quotaNote = voiceNote(new FuoriError('402: ElevenLabs character quota used up (401)', 'E-TEST', 'server', 'voice', 402), true, 'f');
if (!quotaNote?.includes('quota') || !quotaNote.includes('E-TEST')) problems.push('Quota failure note should say quota and show the code');

if (problems.length) {
  console.error(problems.slice(0, 15).join('\n'));
  process.exit(1);
}
console.log(`OK: ${checked} characters each have a voice matching their gender`);
