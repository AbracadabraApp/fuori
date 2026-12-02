// B70 (Josh, 2026-11-30: "hear the answer link using system voice change to 11labs"): an answer bubble's hear asks
// /v1/speak for the id "learner", which plays the country's learnerVoice: a native voice no character, the greeter
// or Magda uses, so the character never reads the answers. Run per country (COUNTRY=es-mx).
// B80 (Josh, 2026-12-02: "can you swap to a known character voice"; "1"): Mexico's is now a character voice, so a few
// characters may share it (SHARED at most); the greeter still may not.
import { cities, learnerVoice, pack, onboarding } from '@/content';
import { voiceForCharacter, LEARNER_VOICE_ID } from '@/lib/voice/early-voice';
import { characterForVisit } from '@/lib/characters/for-visit';

const problems: string[] = [];
if (!/^[A-Za-z0-9]{20}$/.test(learnerVoice)) problems.push(`learnerVoice should be an ElevenLabs voice id, got ${learnerVoice}`);
if (voiceForCharacter(LEARNER_VOICE_ID) !== learnerVoice) problems.push('voiceForCharacter("learner") should give learnerVoice');
const people = cities.flatMap((c) => c.places.flatMap((p) => { const ch = characterForVisit(c.id, p.id); return ch ? [ch] : []; }));
const same = people.filter((ch) => voiceForCharacter(ch.id) === learnerVoice).map((ch) => ch.name);
const SHARED = 5;
if (same.length > SHARED) problems.push(`more than ${SHARED} characters share the learner's voice: ${same.join(', ')}`);
if (voiceForCharacter(onboarding.guide.id) === learnerVoice) problems.push('the greeter shares the learner\'s voice');
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`OK: ${pack.id} learner voice, used by ${same.length} of ${people.length} characters${same.length ? ` (${same.join(', ')})` : ''}`);
