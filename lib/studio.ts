// The Studio (Josh, 2026-12-31): a tester's screen in the app for playing a prompt by voice. Pick a person, see their prompt, edit
// it, talk. This holds who may use it and the prompt a person starts with; app/v1/studio/* are its routes.
//
// It starts a Gemini Live session from text the phone sends, which is what characterForVisit exists to prevent for everyone else
// (lib/characters/for-visit.ts: "anyone could send any sheet and get a general-purpose [model] on our key"). So it is shut unless the
// learner asking is named in STUDIO_LEARNERS, and the person and voice still come from the ids.
import { allCities, language } from '@/content';
import { dialogueWithoutFormat } from '@/lib/beginner';
import { cultureSet } from '@/lib/culture';
import { buildTurnPrompt } from '@/lib/prompts/build-turn-prompt';
import { fill, readPromptFile } from '@/lib/prompts/template';
import type { CharacterSheet } from '@/lib/types';

/** The longest prompt the Studio will start a session from */
export const STUDIO_PROMPT_MAX = 20_000;

/** Learner ids allowed to use the Studio: STUDIO_LEARNERS, separated by commas or spaces. Unset or empty: nobody */
export function studioAllowed(learnerId: string): boolean {
  const list = (process.env.STUDIO_LEARNERS ?? '').split(/[\s,]+/).filter(Boolean);
  return list.includes(learnerId);
}

/**
 * The prompt a person starts with: production's dialogue prompt as a turn reads it (without the reply format), their place notes
 * after the first paragraph, what their city's culture items say, how they hear (Live's line, since this is by voice), and studio.md's
 * English and Level blocks.
 */
export function studioPrompt(character: CharacterSheet, cityId: string, now?: Date): string {
  const studio = readPromptFile('studio.md');
  let system = dialogueWithoutFormat(buildTurnPrompt({ character, transcript: [], now }).system);
  const heard = /They reach you through speech-to-text[^\n]*/;
  if (!heard.test(system)) throw new Error('studio prompt: no speech-to-text line to replace');
  system = system.replace(heard, () => readPromptFile('open-live.md').block('Heard'));

  // The person's own notes about their place: off in every engine today (lib/characters/for-place.ts → HERE_LINES), on here
  const person = allCities.find((c) => c.id === cityId)?.characters?.find((p) => p.id === character.id);
  const facts = cultureSet().filter((it) => it.cityId === cityId).map((it) => it.facts.trim()).join(' ');
  const [first = '', ...rest] = system.split('\n\n');
  const opening = [person?.here && !first.includes(person.here) ? `${first} ${person.here}` : first, facts ? fill(studio.block('Knows'), { facts }) : ''].filter(Boolean);
  return [...opening, ...rest, studio.block('English'), fill(studio.block('Level'), { language: language.name })].join('\n\n');
}
