// The Live session's setup (lib/live-session.ts): what the minted token locks in. No call to Gemini.
import { visits, liveVoiceFor } from '@/content';
import { characterForVisit } from '@/lib/characters/for-visit';
import { liveSetup, liveEnding, END_VISIT } from '@/lib/live-session';

if (!liveVoiceFor('x', 'f')) {
  console.log('live session: skipped, this country has no Live voices yet');
  process.exit(0);
}
const failures: string[] = [];
const v = visits[0];
const c = characterForVisit(v.city.id, v.place.id);
if (!c) failures.push('no character for the first visit');
else {
  const s = liveSetup(c, 0);
  const voice = s.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName;
  if (!voice) failures.push('no voice');
  if (liveSetup(c, 0).generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName !== voice) failures.push('a character should keep one voice');
  if (liveVoiceFor('x', 'f') === liveVoiceFor('x', 'm')) failures.push('a male and a female character should not share a voice');
  if (!s.systemInstruction.parts[0].text.includes(c.name)) failures.push('the prompt does not name the character');
  if (!s.tools[0].functionDeclarations.some((f) => f.name === END_VISIT.name)) failures.push('end_visit is not declared');
  if (!s.outputAudioTranscription) failures.push('the character\'s words are not transcribed');
  if (JSON.stringify(s).includes(process.env.GEMINI_API_KEY ?? '\u0000never')) failures.push('the key is in the setup');
}
// The ending is production's: its Beginner count and the exact words of dialogue.md's Wind down and Close (2026-12-29)
const e = liveEnding();
if (e.windDownAfter !== 7) failures.push(`the wind-down should come after her 7th turn, not ${e.windDownAfter}`);
if (!/almost done/.test(e.windDown) || !/specific reason/.test(e.windDown)) failures.push('the wind-down note is not production\'s');
if (!/say goodbye and stop/.test(e.close)) failures.push('the close note is not production\'s');
if (failures.length) { console.error(failures.join('\n')); process.exit(1); }
console.log('live session setup ok');
